import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { DESTS, GALAXY_POS, ISS, RealPlanets } from './RealBodies';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars, useGLTF, useProgress } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Cảnh vũ trụ dùng chung cho toàn bộ website AIUNI — viết lại phần trải nghiệm bay tàu con thoi
 * theo phong cách trunghieuai.io.vn (Ver 4):
 * - Quỹ đạo Grand Odyssey 12 điểm mốc: Dải Thiên Hà → Mặt Trời → 8 Hành tinh → Mặt Trăng → Trái Đất → Trạm ISS
 * - Đường bay centripetal CatmullRomCurve3 (1200 phân đoạn LUT) + smoothP đồng bộ không giật
 * - Cú đảo vòng quay đầu vật lý 180° nghiêng cánh 62° kèm camera Bezier khi người xem đổi chiều bay
 * - Chế độ neo đậu (Docking Hold) trước cửa Trạm ISS chờ nhấn phím SPACE để vào khoang AIUNI
 * - Giữ nguyên tối ưu hiệu năng v4.8 (Warmup shader, giới hạn cỡ hạt, ẩn tinh vân khi bay sát, AdaptiveRes)
 */

export interface JourneyState {
  p: number;        // tiến độ hành trình 0..1
  arrived: boolean; // đã vào khoang trạm AIUNI
  docked: boolean;  // đang neo đậu trước cửa trạm ISS, chờ nhấn SPACE
  dir: 1 | -1;      // +1: bay tiến tới trạm AIUNI | -1: quay đầu bay ngược về điểm xuất phát
  turning: boolean; // đang thực hiện cú đảo vòng 180° vật lý
  resetAt: number;  // timestamp khi bấm "Bay lại hành trình"
  orbit: number;    // góc bay quanh trạm mong muốn (khi xoay khung)
  dest: number;     // điểm đến trên bản đồ sao (-1 = bay quanh trạm)
}

export const STATION_POS = new THREE.Vector3(0, 0, -215);

/**
 * Quỹ đạo bay 12 điểm mốc (centripetal Catmull-Rom + 1200 LUT divisions cho chuyển động siêu mượt):
 * Dải Thiên Hà → Mặt Trời → Sao Thủy → Sao Kim → Sao Hỏa → Sao Mộc → Sao Thổ → Sao Thiên Vương → Sao Hải Vương → Mặt Trăng → Trái Đất → Trạm ISS
 */
const FLIGHT_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(18, 16, 206),     // 0.00 Cất cánh lướt trên Dải Thiên Hà (Milky Way)
    new THREE.Vector3(14, 15, 158),     // 0.06 Lướt qua các cánh tay xoắn ốc Dải Thiên Hà
    new THREE.Vector3(14, 17, 108),     // 0.12 Lướt sát Mặt Trời rực sáng
    new THREE.Vector3(10, 14, 62),
    new THREE.Vector3(4, 11, 28),       // 0.20 Lướt qua Sao Thủy (Mercury)
    new THREE.Vector3(-26, 12, 8),      // 0.28 Lướt qua Sao Kim (Venus)
    new THREE.Vector3(-48, 8, -28),
    new THREE.Vector3(-74, -4, -68),    // 0.36 Lướt qua Sao Hỏa (Mars)
    new THREE.Vector3(-82, -6, -124),
    new THREE.Vector3(-52, 10, -178),   // 0.45 Lướt qua Sao Mộc (Jupiter)
    new THREE.Vector3(-50, 18, -252),
    new THREE.Vector3(12, 32, -272),    // 0.54 Lướt qua Sao Thổ & vành đai (Saturn)
    new THREE.Vector3(68, 22, -292),
    new THREE.Vector3(88, 12, -216),    // 0.63 Lướt qua Sao Thiên Vương & vành đai băng (Uranus)
    new THREE.Vector3(102, 2, -174),
    new THREE.Vector3(88, -6, -134),    // 0.72 Lướt qua Sao Hải Vương (Neptune)
    new THREE.Vector3(78, -11, -110),
    new THREE.Vector3(70, -10, -146),   // 0.81 Cận cảnh Mặt Trăng (The Moon)
    new THREE.Vector3(44, -5, -178),
    new THREE.Vector3(20, -1, -186),    // 0.90 Lướt qua đường chân trời Trái Đất (Earth)
    new THREE.Vector3(0, 4, -189),      // 1.00 Điểm neo đậu cuối trước cửa Trạm ISS
  ],
  false,
  'centripetal',
  0.5
);
FLIGHT_CURVE.arcLengthDivisions = 1200;
const CURVE_TOTAL_LEN = FLIGHT_CURVE.getLength();

const UP = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const START_SHIP = FLIGHT_CURVE.getPointAt(0.018);

interface TurnState {
  curve: THREE.CatmullRomCurve3;
  t: number;
  duration: number;
  camStart: THREE.Vector3;
  camMid: THREE.Vector3;
  camEnd: THREE.Vector3;
  bankSign: number;
}

/* ---------- Kết cấu vẽ bằng canvas (không dùng ảnh ngoài) ---------- */

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function panelTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#16245c';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#4d6fd6';
  g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 16) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 128);
    g.stroke();
  }
  for (let y = 0; y <= 128; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  g.strokeStyle = '#d4a63a';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 122);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** v4.8: giới hạn kích thước hạt trên màn hình để hạt sát camera không phình to gây tụt FPS. */
function capPointSize(maxPx: number) {
  return (sh: { vertexShader: string }) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>\n  gl_PointSize = min(gl_PointSize, ${maxPx.toFixed(1)});`
    );
  };
}

/* ---------- Dải Thiên Hà xoắn ốc (điểm xuất phát) ---------- */

function Galaxy({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const inside = new THREE.Color('#ffd994');
    const mid = new THREE.Color('#ff7ab6');
    const outside = new THREE.Color('#60a5fa');
    const radius = 112;
    const branches = 4;
    for (let i = 0; i < count; i++) {
      const r = Math.pow(Math.random(), 1.6) * radius;
      const branch = ((i % branches) / branches) * Math.PI * 2;
      const spin = (r / radius) * 5.2;
      const rnd = () => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.38 * r;
      pos[i * 3] = Math.cos(branch + spin) * r + rnd();
      pos[i * 3 + 1] = rnd() * 0.25;
      pos[i * 3 + 2] = Math.sin(branch + spin) * r + rnd();
      const k = r / radius;
      const c = k < 0.4 ? inside.clone().lerp(mid, k / 0.4) : mid.clone().lerp(outside, (k - 0.4) / 0.6);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, [count]);
  const tex = useMemo(blobTexture, []);
  useEffect(() => () => {
    geo.dispose();
    tex.dispose();
  }, [geo, tex]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.014;
  });
  return (
    <group position={GALAXY_POS} rotation={[0.72, -0.18, 0.18]}>
      <points ref={ref} geometry={geo}>
        <pointsMaterial
          size={1.65}
          onBeforeCompile={capPointSize(18)}
          customProgramCacheKey={() => 'cap18'}
          map={tex}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.88}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      {/* Lõi sáng rực của Dải Thiên Hà */}
      <sprite scale={[52, 52, 1]}>
        <spriteMaterial map={tex} color="#ffcf8a" transparent opacity={0.68} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

/* ---------- Tinh vân dọc đường bay (mờ dần khi camera bay sát) ---------- */

function Nebulae({ count }: { count: number }) {
  const tex = useMemo(blobTexture, []);
  const items = useMemo(() => {
    const palette = ['#7c3aed', '#2563eb', '#db2777', '#0ea5e9', '#a855f7', '#f472b6'];
    return Array.from({ length: count }, (_, i) => {
      const p = FLIGHT_CURVE.getPointAt(Math.random());
      const off = new THREE.Vector3((Math.random() - 0.5) * 70, (Math.random() - 0.5) * 34, (Math.random() - 0.5) * 30);
      if (off.length() < 9) off.setLength(9 + Math.random() * 6);
      const s = 18 + Math.random() * 42;
      return { pos: p.add(off), s, color: palette[i % palette.length], o: 0.1 + Math.random() * 0.16 };
    });
  }, [count]);
  useEffect(() => () => tex.dispose(), [tex]);
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    for (let i = 0; i < g.children.length; i++) {
      const sp = g.children[i] as THREE.Sprite;
      const n = items[i];
      const d = sp.position.distanceTo(camera.position);
      const k = THREE.MathUtils.smoothstep(d, n.s * 0.6, n.s * 1.6);
      (sp.material as THREE.SpriteMaterial).opacity = n.o * k;
      sp.visible = k > 0.01;
    }
  });
  return (
    <group ref={group}>
      {items.map((n, i) => (
        <sprite key={i} position={n.pos} scale={[n.s, n.s * 0.7, 1]}>
          <spriteMaterial map={tex} color={n.color} transparent opacity={n.o} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  );
}

/* ---------- Bụi sao dọc quỹ đạo (cảm giác tốc độ bay) ---------- */

function Dust({ count }: { count: number }) {
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const p = FLIGHT_CURVE.getPointAt(Math.random());
      pos[i * 3] = p.x + (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 24;
      pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 20;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <points geometry={geo}>
      <pointsMaterial
        size={0.14}
        color="#c7d2fe"
        transparent
        opacity={0.8}
        depthWrite={false}
        onBeforeCompile={capPointSize(6)}
        customProgramCacheKey={() => 'cap6'}
      />
    </points>
  );
}

/* ---------- Tàu con thoi thật của NASA ----------
 * Mô hình: NASA 3D Resources, "Space Shuttle (D)" (github.com/nasa/NASA-3D-Resources), nén meshopt.
 * File đặt đuôi .wasm để máy chủ xem thử phục vụ dạng nhị phân; nội dung là glTF nhị phân. */

const SHUTTLE_URL = `${((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) || './'}space/shuttle-v47.wasm`;
useGLTF.preload(SHUTTLE_URL);

function ShuttleShip({ flame }: { flame: React.MutableRefObject<number> }) {
  const { scene } = useGLTF(SHUTTLE_URL);
  const ex = useRef<THREE.Group>(null);
  const revealRef = useRef<THREE.Group>(null);
  const readyAt = useRef<number>(performance.now());

  const model = useMemo(() => {
    const m = scene.clone(true);
    // trục mô hình: x mũi tàu, y sải cánh, z lên -> mũi +z, lên +y
    const wrap = new THREE.Group();
    wrap.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0))
    );
    wrap.add(m);
    const holder = new THREE.Group();
    holder.add(wrap);
    const box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const k = 4.2 / size.z;
    holder.scale.setScalar(k);
    holder.position.set(-c.x * k, -c.y * k, -c.z * k);
    holder.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && 'roughness' in mat) {
          mat.side = THREE.DoubleSide;
          if (typeof mat.metalness === 'number') mat.metalness = Math.min(mat.metalness, 0.25);
          mat.roughness = Math.max(Math.min(mat.roughness, 0.7), 0.45);
          mat.envMapIntensity = 0.65;
        }
      }
    });
    return holder;
  }, [scene]);

  useFrame((state) => {
    // Hiệu ứng hiện tàu mượt (easeOutCubic) như trunghieuai.io.vn
    if (revealRef.current && readyAt.current > 0) {
      const u = Math.min(1, (performance.now() - readyAt.current) / 480);
      const eased = 1 - Math.pow(1 - u, 3);
      revealRef.current.scale.setScalar(1.42 * (0.01 + 0.99 * eased));
      if (u >= 1) readyAt.current = -1;
    }
    const f = Math.max(0.35, 0.72 + flame.current * 0.85 + Math.sin(state.clock.elapsedTime * 28) * 0.08);
    if (ex.current) ex.current.scale.set(1, 1, f);
  });

  return (
    <group ref={revealRef} scale={1.42}>
      <primitive object={model} />
      {/* 3 luồng lửa plasma động cơ chính RS-25 căn chuẩn tâm 3 loa phụt đuôi tàu */}
      <group ref={ex} position={[0, -0.18, -2.02]}>
        {[
          [0, 0.14],
          [-0.17, -0.09],
          [0.17, -0.09],
        ].map(([x, y]) => (
          <group key={`${x}${y}`} position={[x, y, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.54]}>
              <coneGeometry args={[0.125, 1.08, 16]} />
              <meshBasicMaterial color="#60a5fa" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.32]}>
              <coneGeometry args={[0.065, 0.64, 14]} />
              <meshBasicMaterial color="#fff7ed" transparent opacity={0.94} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/* ---------- Trạm không gian dự phòng trong lúc nạp ISS ---------- */

function SpaceStation() {
  const ref = useRef<THREE.Group>(null);
  const panel = useMemo(panelTexture, []);
  const ring = useRef<THREE.Mesh>(null);
  useEffect(() => () => panel.dispose(), [panel]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.03;
    if (ring.current) ring.current.rotation.z += dt * 0.12;
  });
  const white = <meshStandardMaterial color="#e5e7eb" metalness={0.5} roughness={0.35} />;
  return (
    <group ref={ref} position={STATION_POS} rotation={[0.12, 0.4, 0]}>
      <mesh>
        <boxGeometry args={[34, 0.9, 0.9]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.35} />
      </mesh>
      {[-15, -10.5, 10.5, 15].map((x) =>
        [-1, 1].map((s) => (
          <mesh key={`${x}${s}`} position={[x, s * 6.4, 0]}>
            <boxGeometry args={[3.6, 11, 0.08]} />
            <meshStandardMaterial map={panel} metalness={0.6} roughness={0.25} emissive="#0b1a4d" emissiveIntensity={0.4} />
          </mesh>
        ))
      )}
      <mesh position={[0, -1.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 12, 24]} />
        {white}
      </mesh>
      <mesh ref={ring} position={[0, -1.6, 0]}>
        <torusGeometry args={[6.4, 0.32, 14, 80]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, -1.6, 8.3]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.8, 0.09, 12, 40]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- Camera + Tàu con thoi bay theo phong cách trunghieuai.io.vn ---------- */

function Rig({ state }: { state: React.MutableRefObject<JourneyState> }) {
  const { camera } = useThree();
  const ship = useRef<THREE.Group>(null);
  const flame = useRef(0);
  const lookTarget = useRef(FLIGHT_CURVE.getPointAt(0.032).clone());
  const smoothP = useRef(state.current.p || 0);
  const lastP = useRef(state.current.p || 0);
  const smoothBank = useRef(0);
  const orbitAngle = useRef(0.6);
  const currentDir = useRef<1 | -1>(state.current.dir || 1);
  const lastResetAt = useRef(state.current.resetAt || 0);
  const turnRef = useRef<TurnState | null>(null);
  const initialized = useRef(false);

  // Vật nháp dùng lại mỗi khung hình (tránh cấp phát bộ nhớ gây khựng)
  const tmp = useMemo(
    () => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      c: new THREE.Vector3(),
      d: new THREE.Vector3(),
      t1: new THREE.Vector3(),
      t2: new THREE.Vector3(),
      cross: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      goal: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      bankQ: new THREE.Quaternion(),
    }),
    []
  );

  // Ngoại suy tuyến tính sạch ở 2 đầu quỹ đạo (u < 0 hoặc u > 1) để camera không giật
  const sampleRoute = (u: number, out: THREE.Vector3) => {
    if (u < 0) {
      FLIGHT_CURVE.getPointAt(0, out);
      FLIGHT_CURVE.getTangentAt(0, tmp.d);
      out.addScaledVector(tmp.d, u * CURVE_TOTAL_LEN);
      return out;
    }
    if (u > 1) {
      FLIGHT_CURVE.getPointAt(1, out);
      FLIGHT_CURVE.getTangentAt(1, tmp.d);
      out.addScaledVector(tmp.d, (u - 1) * CURVE_TOTAL_LEN);
      return out;
    }
    return FLIGHT_CURVE.getPointAt(u, out);
  };

  // Khởi tạo cú đảo vòng quay đầu vật lý 180° nghiêng cánh (~62°) + camera cung Bezier
  const startUTurn = (fromDir: 1 | -1, toDir: 1 | -1) => {
    if (!ship.current) return;
    const p = Math.min(0.999, Math.max(0.001, state.current.p));
    const anchor = ship.current.position.clone();
    const oldFwd = FLIGHT_CURVE.getTangentAt(p).multiplyScalar(fromDir).normalize();
    const right = new THREE.Vector3().crossVectors(oldFwd, UP);
    if (right.lengthSq() < 0.001) right.set(1, 0, 0);
    right.normalize();
    const localUp = new THREE.Vector3().crossVectors(right, oldFwd).normalize();

    // Cung vòng giọt nước 180° ngay trước tầm nhìn camera
    const side = toDir < 0 ? 1 : -1;
    const R = 5.2;
    const p0 = anchor.clone();
    const p1 = anchor.clone().addScaledVector(oldFwd, R * 0.95).addScaledVector(right, side * R * 0.35).addScaledVector(localUp, 1.0);
    const p2 = anchor.clone().addScaledVector(oldFwd, R * 1.15).addScaledVector(right, side * R * 1.15).addScaledVector(localUp, 2.2);
    const p3 = anchor.clone().addScaledVector(oldFwd, R * 0.25).addScaledVector(right, side * R * 1.15).addScaledVector(localUp, 1.2);
    const endTarget = sampleRoute(p + toDir * 0.018, new THREE.Vector3());

    const turnCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, endTarget], false, 'centripetal', 0.5);
    const camEnd = sampleRoute(p - toDir * 0.004, new THREE.Vector3());
    camEnd.y += 2.2;

    // Đẩy camera lệch ra ngoài cung lượn ở đỉnh để nhìn rõ tàu con thoi nghiêng cánh đảo 180°
    const camMid = anchor
      .clone()
      .addScaledVector(oldFwd, -R * 1.1)
      .addScaledVector(right, -side * R * 0.9)
      .addScaledVector(localUp, 5.2);

    turnRef.current = {
      curve: turnCurve,
      t: 0,
      duration: 1.25,
      camStart: camera.position.clone(),
      camMid,
      camEnd,
      bankSign: side,
    };
    state.current.turning = true;
  };

  // Căn chuẩn khung hình 0 ngay vị trí cất cánh trên Dải Thiên Hà (không bị giật lúc mới vào)
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (!state.current.arrived && ship.current) {
      FLIGHT_CURVE.getPointAt(0, tmp.c);
      tmp.c.y += 2.1;
      camera.position.copy(tmp.c);
      FLIGHT_CURVE.getPointAt(0.018, ship.current.position);
      FLIGHT_CURVE.getPointAt(0.032, lookTarget.current);
      ship.current.lookAt(lookTarget.current);
      camera.lookAt(lookTarget.current);
    }
  }, [camera, state, tmp]);

  useFrame((s, rawDt) => {
    const dt = Math.min(0.033, rawDt);
    const st = state.current;
    const t = s.clock.elapsedTime;
    const sh = ship.current;

    // 1. Xử lý khi bấm "Bay lại hành trình"
    if ((st.resetAt || 0) !== lastResetAt.current) {
      lastResetAt.current = st.resetAt;
      turnRef.current = null;
      st.turning = false;
      currentDir.current = st.dir || 1;
      smoothP.current = 0;
      lastP.current = 0;
      smoothBank.current = 0;
      FLIGHT_CURVE.getPointAt(0, tmp.c);
      tmp.c.y += 2.1;
      camera.position.copy(tmp.c);
      if (sh) {
        sh.scale.setScalar(1);
        FLIGHT_CURVE.getPointAt(0.018, sh.position);
        FLIGHT_CURVE.getPointAt(0.032, lookTarget.current);
        sh.lookAt(lookTarget.current);
      }
    }

    // 2. Phát hiện đổi chiều bay → kích hoạt cú đảo vòng 180° vật lý
    const desiredDir: 1 | -1 = st.dir || 1;
    if (!st.arrived && !st.docked && desiredDir !== currentDir.current) {
      const fromDir = currentDir.current;
      currentDir.current = desiredDir;
      startUTurn(fromDir, desiredDir);
    }

    // 3. Một biến smoothP đồng bộ duy nhất → triệt tiêu rung lag giữa camera và tàu con thoi
    const pAlpha = 1 - Math.exp(-7.5 * dt);
    if (!turnRef.current) {
      smoothP.current += (st.p - smoothP.current) * pAlpha;
    }
    const dP = Math.abs(smoothP.current - lastP.current) / Math.max(dt, 0.001);
    lastP.current = smoothP.current;
    flame.current += (Math.min(1, dP * 7) - flame.current) * (1 - Math.exp(-5 * dt));

    if (st.arrived) {
      // Đã vào trạm: StationHub điều khiển điểm đến (0..7) hoặc quay quanh ISS
      if (st.dest >= 0) {
        const d = DESTS[Math.min(DESTS.length - 1, st.dest)];
        const narrow = s.size.width < 768;
        const dist = d.r * d.dist * (narrow ? 1.25 : 1);
        tmp.a.set(d.view[0], d.view[1], d.view[2]).normalize();
        tmp.c.copy(d.pos).addScaledVector(tmp.a, dist);
        tmp.c.y += Math.sin(t * 0.25) * d.r * 0.04;
        camera.position.lerp(tmp.c, Math.min(1, dt * 1.1));

        const fwd = tmp.b.copy(d.pos).sub(camera.position).normalize();
        const right = tmp.right.crossVectors(fwd, UP).normalize();
        const camUp = tmp.up.crossVectors(right, fwd);
        const goal = tmp.goal.copy(d.pos);
        if (narrow) goal.addScaledVector(camUp, -d.r * 0.85);
        else goal.addScaledVector(right, -d.r * 0.95);
        lookTarget.current.lerp(goal, Math.min(1, dt * 1.6));

        if (sh) {
          const sc = THREE.MathUtils.lerp(sh.scale.x, Math.max(1.1, d.r / 6.8), Math.min(1, dt * 1.5));
          sh.scale.setScalar(sc);
          const sa = t * 0.22;
          const R = d.r * 1.7;
          tmp.a.set(d.pos.x + Math.cos(sa) * R, d.pos.y + d.r * 0.25 + Math.sin(t * 0.5), d.pos.z + Math.sin(sa) * R);
          const far = sh.position.distanceTo(tmp.a) > d.r * 0.8;
          tmp.b.set(d.pos.x + Math.cos(sa + 0.1) * R, tmp.a.y, d.pos.z + Math.sin(sa + 0.1) * R);
          if (far) tmp.b.copy(tmp.a);
          sh.position.lerp(tmp.a, Math.min(1, dt * (far ? 1.1 : 2)));
          tmp.m.lookAt(tmp.b, sh.position, UP);
          tmp.q.setFromRotationMatrix(tmp.m);
          tmp.q.multiply(tmp.bankQ.setFromAxisAngle(Z_AXIS, -0.35));
          sh.quaternion.slerp(tmp.q, Math.min(1, dt * 2));
          flame.current = Math.max(flame.current, far ? 1 : 0.35);
        }
      } else {
        orbitAngle.current += (st.orbit + t * 0.02 - orbitAngle.current) * Math.min(1, dt * 1.2);
        const a = orbitAngle.current;
        tmp.c.set(STATION_POS.x + Math.sin(a) * 44, STATION_POS.y + 9 + Math.sin(t * 0.2) * 1.5, STATION_POS.z + Math.cos(a) * 44);
        camera.position.lerp(tmp.c, Math.min(1, dt * 1.2));
        lookTarget.current.lerp(STATION_POS, Math.min(1, dt * 1.5));
        if (sh) {
          sh.scale.setScalar(THREE.MathUtils.lerp(sh.scale.x, 1, Math.min(1, dt * 2)));
          const sa = t * 0.25;
          tmp.a.set(STATION_POS.x + Math.cos(sa) * 18, STATION_POS.y + 3 + Math.sin(t * 0.5), STATION_POS.z + Math.sin(sa) * 18);
          tmp.b.set(STATION_POS.x + Math.cos(sa + 0.1) * 18, tmp.a.y, STATION_POS.z + Math.sin(sa + 0.1) * 18);
          sh.position.lerp(tmp.a, Math.min(1, dt * 2));
          tmp.m.lookAt(tmp.b, sh.position, UP);
          tmp.q.setFromRotationMatrix(tmp.m);
          tmp.q.multiply(tmp.bankQ.setFromAxisAngle(Z_AXIS, -0.35));
          sh.quaternion.slerp(tmp.q, Math.min(1, dt * 2));
        }
      }
    } else if (turnRef.current && sh) {
      // Cú đảo vòng quay đầu vật lý 180° nghiêng cánh theo đường cong 3D
      const tr = turnRef.current;
      tr.t = Math.min(1, tr.t + dt / tr.duration);
      const u = tr.t;
      const ease = u * u * (3 - 2 * u); // Smoothstep C1

      tr.curve.getPointAt(ease, tmp.a);
      const aheadS = Math.min(0.999, ease + 0.025);
      tr.curve.getPointAt(aheadS, tmp.b);
      if (ease > 0.97) {
        const pNow = Math.min(0.999, Math.max(0.001, st.p));
        sampleRoute(pNow + currentDir.current * 0.032, tmp.b);
      }

      sh.scale.setScalar(THREE.MathUtils.lerp(sh.scale.x, 1, Math.min(1, dt * 4)));
      sh.position.lerp(tmp.a, Math.min(1, dt * 12));
      tmp.m.lookAt(tmp.b, sh.position, UP);
      tmp.q.setFromRotationMatrix(tmp.m);
      // Nghiêng cánh ~62° vào cua, trả thẳng cánh khi hoàn tất vòng đảo
      const bankAngle = -tr.bankSign * Math.sin(ease * Math.PI) * 1.08;
      tmp.q.multiply(tmp.bankQ.setFromAxisAngle(Z_AXIS, bankAngle));
      sh.quaternion.slerp(tmp.q, Math.min(1, dt * 10));

      // Camera trượt theo cung Bezier bậc 2 quan sát toàn cảnh cú lượn 180° rồi bám lại sau đuôi tàu
      const inv = 1 - ease;
      tmp.c.set(
        inv * inv * tr.camStart.x + 2 * inv * ease * tr.camMid.x + ease * ease * tr.camEnd.x,
        inv * inv * tr.camStart.y + 2 * inv * ease * tr.camMid.y + ease * ease * tr.camEnd.y,
        inv * inv * tr.camStart.z + 2 * inv * ease * tr.camMid.z + ease * ease * tr.camEnd.z
      );
      camera.position.lerp(tmp.c, Math.min(1, dt * 4.5));
      lookTarget.current.lerp(sh.position, Math.min(1, dt * 6));
      flame.current = Math.max(flame.current, 0.95);

      if (tr.t >= 1) {
        turnRef.current = null;
        st.turning = false;
      }
    } else if (st.docked && sh) {
      // Neo đậu ngay trước cửa Trạm không gian ISS, chờ người dùng nhấn phím SPACE để vào trạm!
      const u = Math.min(1, dt * 2.2);
      const sway = Math.sin(t * 0.35);
      tmp.c.set(STATION_POS.x + sway * 7, STATION_POS.y + 6.5 + Math.cos(t * 0.5) * 0.8, STATION_POS.z + 39);
      tmp.a.set(STATION_POS.x + 2.2 + sway * 1.4, STATION_POS.y + 2.4 + Math.sin(t * 0.8) * 0.45, STATION_POS.z + 25);

      sh.scale.setScalar(THREE.MathUtils.lerp(sh.scale.x, 1, Math.min(1, dt * 3)));
      camera.position.lerp(tmp.c, u);
      lookTarget.current.lerp(STATION_POS, u * 1.2);
      sh.position.lerp(tmp.a, u * 1.4);

      tmp.m.lookAt(STATION_POS, sh.position, UP);
      tmp.q.setFromRotationMatrix(tmp.m);
      tmp.q.multiply(tmp.bankQ.setFromAxisAngle(Z_AXIS, sway * 0.08));
      sh.quaternion.slerp(tmp.q, u * 1.5);
      flame.current = Math.min(flame.current, 0.22);
    } else if (sh) {
      // Góc nhìn bám đuôi (locked chase rig) bất biến theo FPS, điều khiển bằng smoothP đồng bộ -> 60fps mượt tuyệt đối
      const posAlpha = 1 - Math.exp(-9.0 * dt);
      const rotAlpha = 1 - Math.exp(-6.5 * dt);
      const bankAlpha = 1 - Math.exp(-3.2 * dt);

      const p = Math.min(0.999, Math.max(0, smoothP.current));
      const d = currentDir.current; // +1 bay tiến tới ISS, -1 bay ngược hướng mũi về điểm xuất phát
      const shipP = p + d * 0.018;
      const lookP = shipP + d * 0.014;
      const camP = p - d * 0.003;

      sampleRoute(shipP, tmp.a);
      sampleRoute(lookP, tmp.b);
      sampleRoute(camP, tmp.c);
      tmp.c.y += 2.1 + Math.sin(t * 0.55) * 0.1;

      sh.scale.setScalar(THREE.MathUtils.lerp(sh.scale.x, 1, Math.min(1, dt * 3)));
      camera.position.lerp(tmp.c, posAlpha);
      lookTarget.current.lerp(tmp.b, posAlpha);
      sh.position.lerp(tmp.a, posAlpha);

      // Hướng mũi theo tiếp tuyến 3D thực của quỹ đạo (không phụ thuộc trễ vị trí -> hết lắc mũi)
      const clampShipP = Math.min(0.985, Math.max(0.015, shipP));
      FLIGHT_CURVE.getTangentAt(clampShipP, tmp.t1).multiplyScalar(d).normalize();
      FLIGHT_CURVE.getTangentAt(Math.min(0.999, Math.max(0.001, clampShipP + d * 0.016)), tmp.t2).multiplyScalar(d).normalize();

      // Độ cong rẽ ngang cross(t1, t2).y quyết định góc nghiêng cánh mượt mà
      tmp.cross.crossVectors(tmp.t1, tmp.t2);
      const targetBank = THREE.MathUtils.clamp(-tmp.cross.y * 5.2, -0.52, 0.52);
      smoothBank.current += (targetBank - smoothBank.current) * bankAlpha;

      tmp.d.copy(sh.position).add(tmp.t1);
      tmp.m.lookAt(tmp.d, sh.position, UP);
      tmp.q.setFromRotationMatrix(tmp.m);
      tmp.q.multiply(tmp.bankQ.setFromAxisAngle(Z_AXIS, smoothBank.current));
      sh.quaternion.slerp(tmp.q, rotAlpha);
    }

    camera.lookAt(lookTarget.current);
  });

  return (
    <group ref={ship} position={START_SHIP}>
      <Suspense fallback={null}>
        <ShuttleShip flame={flame} />
      </Suspense>
    </group>
  );
}

/** v4.7: báo tiến độ tải (mô hình, ảnh hành tinh) cho màn hình chờ ngoài khung 3D */
function LoadReporter() {
  const { progress, active, total } = useProgress();
  useEffect(() => {
    const done = !active && (total === 0 || progress >= 100);
    window.dispatchEvent(new CustomEvent('space:progress', { detail: { progress: done ? 100 : progress, done } }));
  }, [progress, active, total]);
  return null;
}

/**
 * v4.8: khởi tạo trước. Khi tải xong: biên dịch sẵn shader của MỌI vật thể (kể cả vật chưa lọt vào khung hình)
 * và đẩy sẵn từng ảnh lên GPU, mỗi khung hình một ảnh, để lúc bay qua không bị khựng.
 */
function Warmup() {
  const { gl, scene, camera } = useThree();
  const { active, progress } = useProgress();
  const st = useRef({ ready: false, frames: 0, passes: 0, queue: [] as THREE.Texture[] });
  useEffect(() => {
    if (!active && progress >= 100) st.current.ready = true;
  }, [active, progress]);
  const pass = () => {
    const off: THREE.Object3D[] = [];
    const texs = new Set<THREE.Texture>();
    scene.traverse((o) => {
      if (o.frustumCulled) {
        o.frustumCulled = false;
        off.push(o);
      }
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) {
        for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) texs.add(v as THREE.Texture);
      }
    });
    try {
      gl.compile(scene, camera);
    } catch {
      /* bỏ qua */
    }
    off.forEach((o) => (o.frustumCulled = true));
    st.current.queue.push(...texs);
  };
  useFrame(() => {
    const s = st.current;
    const t = s.queue.shift();
    if (t) gl.initTexture(t);
    if (!s.ready || s.passes >= 2) return;
    s.frames++;
    if ((s.passes === 0 && s.frames >= 20) || (s.passes === 1 && s.frames >= 140)) {
      pass();
      s.passes++;
      if (s.passes === 1) window.dispatchEvent(new CustomEvent('space:warm'));
    }
  });
  return null;
}

/** v4.8: tự hạ độ phân giải, chỉ sau 5 giây khởi động, tối đa 2 bậc, không tăng lại */
function AdaptiveRes({ setDpr }: { setDpr: (f: (d: number) => number) => void }) {
  const acc = useRef({ t: 0, n: 0, steps: 0, start: performance.now() });
  useFrame((_, dt) => {
    const a = acc.current;
    if (a.steps >= 2 || performance.now() - a.start < 5000) return;
    a.t += dt;
    a.n++;
    if (a.t >= 2.5) {
      const fps = a.n / a.t;
      a.t = 0;
      a.n = 0;
      if (fps < 40) {
        a.steps++;
        setDpr((d) => Math.max(0.7, +(d * 0.8).toFixed(2)));
      }
    }
  });
  return null;
}

function startDpr(lite: boolean) {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = lite || (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4;
  const cap = weak ? 1 : 1.25;
  return Math.min(window.devicePixelRatio || 1, cap);
}

export default function SpaceScene({ state, lite }: { state: React.MutableRefObject<JourneyState>; lite: boolean }) {
  const [maxDpr] = useState(() => startDpr(lite));
  const [dpr, setDpr] = useState(maxDpr);
  const [adaptive] = useState(() => !/[?&]perf=fixed/.test(window.location.search));
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [18, 18.1, 206], fov: 55, near: 0.1, far: 1350 }}
      gl={{ antialias: !lite && maxDpr <= 1.25, alpha: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.setClearColor('#03040d');
        (window as unknown as { __aiuniGL?: unknown }).__aiuniGL = gl;
      }}
    >
      {adaptive && <AdaptiveRes setDpr={setDpr} />}
      <Warmup />
      <LoadReporter />
      <fog attach="fog" args={['#03040d', 240, 780]} />
      <ambientLight intensity={0.45} />
      <hemisphereLight args={['#dbeafe', '#0f172a', 0.45]} />
      <directionalLight position={[160, 110, -120]} intensity={2.3} color="#fff3d6" />
      <directionalLight position={[-60, -20, 60]} intensity={0.65} color="#818cf8" />
      <Stars radius={520} depth={180} count={lite ? 1600 : 3200} factor={5} saturation={0.4} fade speed={0.4} />
      <Galaxy count={lite ? 2800 : 5600} />
      <Nebulae count={lite ? 10 : 18} />
      <Dust count={lite ? 280 : 600} />
      <Suspense fallback={<SpaceStation />}>
        <ISS />
      </Suspense>
      <Suspense fallback={null}>
        <RealPlanets dest={state} />
      </Suspense>
      <Rig state={state} />
    </Canvas>
  );
}
