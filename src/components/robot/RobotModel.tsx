import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useJourneyOn } from '../space/useJourneyOn';

/** Trạng thái chuyển động dùng chung giữa phần điều khiển (HTML) và mô hình 3D. */
export interface RobotMotion {
  speed: number; // 0..1 độ nhanh đang đi
  facing: number; // góc quay mong muốn (radian): 0 = nhìn ra người xem
  jumpAt: number; // thời điểm (performance.now) bắt đầu nhảy
  waveAt: number; // thời điểm bắt đầu vẫy tay
  dragging: boolean;
}

/**
 * Robot hình người Unitree G1 (v4.4: đầu trắng, mặt kính mờ, vầng sáng quanh đầu, chữ AIUNI phát sáng trên ngực).
 * Mô hình: unitree_ros/robots/g1_description (g1_29dof_rev_1_0), © Unitree Robotics, giấy phép BSD 3-Clause.
 * Đã chuyển URDF + STL sang glTF, giữ nguyên cây khớp; ở đây xoay từng khớp để đi, nhảy, vẫy tay.
 * File đặt đuôi .wasm để máy chủ xem thử phục vụ dạng nhị phân; nội dung là glTF nhị phân.
 */

const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) || './';
const URL_G1 = `${BASE}space/g1-v47.wasm`;
useGLTF.preload(URL_G1);

type Joint = { node: THREE.Object3D; base: THREE.Quaternion; axis: THREE.Vector3 };

const HEIGHT = 2.45; // chiều cao trong khung robot (đơn vị cảnh)

/** Chữ AIUNI phát sáng cho ngực robot (vẽ tại chỗ). */
function chestTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 190px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
  g.shadowColor = 'rgba(56,189,248,1)';
  g.shadowBlur = 38;
  g.fillStyle = '#38bdf8';
  g.fillText('AIUNI', 512, 136);
  g.shadowBlur = 14;
  g.fillStyle = '#0369a1';
  g.fillText('AIUNI', 512, 136);
  g.shadowBlur = 0;
  g.fillStyle = '#0ea5e9';
  g.fillText('AIUNI', 512, 132);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Ảnh vầng sáng tròn, mờ dần ra mép (vẽ tại chỗ, không tải ảnh ngoài). */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(186,230,253,0.9)');
  r.addColorStop(0.35, 'rgba(125,211,252,0.45)');
  r.addColorStop(0.7, 'rgba(56,189,248,0.12)');
  r.addColorStop(1, 'rgba(56,189,248,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function G1({ motion }: { motion: React.MutableRefObject<RobotMotion> }) {
  const { scene } = useGLTF(URL_G1);
  const root = useRef<THREE.Group>(null);
  const phase = useRef(0);
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);

  const { model, joints, mats } = useMemo(() => {
    const white = new THREE.MeshPhysicalMaterial({ color: '#e7ebf1', metalness: 0.3, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    const dark = new THREE.MeshStandardMaterial({ color: '#272c36', metalness: 0.65, roughness: 0.38 });
    // Mặt kính mờ: xanh khói, hơi trong, nhám nhẹ, có ánh sáng phát ra rất nhẹ
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: '#9fb4c8', metalness: 0.1, roughness: 0.38, // v4.7: bỏ transmission (tốn thêm một lượt vẽ cả cảnh mỗi khung hình)
      clearcoat: 1, clearcoatRoughness: 0.35, emissive: '#38bdf8', emissiveIntensity: 0.12, transparent: true, opacity: 0.92,
    });
    const glowTex = glowTexture();
    const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 });
    const chestTex = chestTexture();
    const chestMat = new THREE.MeshBasicMaterial({ map: chestTex, transparent: true, depthWrite: false, toneMapped: false });
    const m = scene.clone(true);
    let logo: THREE.Mesh | null = null;
    const joints: Record<string, Joint> = {};
    let head: THREE.Mesh | null = null;
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
        const name = (mesh.material as THREE.Material).name;
        // Đầu đổi sang trắng cùng màu thân để không chìm vào nền tối
        const isHead = mesh.name.includes('head_link') || (mesh.parent?.name ?? '').includes('head_link');
        if (isHead) head = mesh;
        if (mesh.name.includes('logo_link') || (mesh.parent?.name ?? '').includes('logo_link')) logo = mesh;
        if (mesh !== logo) mesh.material = name === 'dark' && !isHead ? dark : white;
      }
      const ud = o.userData as { type?: string; axis?: number[] };
      if (ud && ud.type === 'revolute' && ud.axis) {
        joints[o.name] = { node: o, base: o.quaternion.clone(), axis: new THREE.Vector3(...ud.axis).normalize() };
      }
    });
    if (head) {
      const h = head as THREE.Mesh;
      h.geometry.computeBoundingBox();
      const bb = h.geometry.boundingBox!;
      const c = bb.getCenter(new THREE.Vector3());
      const hs = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      // Tấm kính ôm phía trước mặt (hệ URDF: x là phía trước, z là phía trên)
      const g = new THREE.SphereGeometry(1, 48, 24, Math.PI - 0.95, 1.9, Math.PI / 2 - 0.42, 0.7);
      g.rotateX(Math.PI / 2);
      const visor = new THREE.Mesh(g, visorMat);
      visor.scale.set(hs.x * 1.04, hs.y * 1.02, hs.z * 1.0);
      visor.position.copy(c);
      h.add(visor);
      // Vầng sáng quanh đầu
      const glow = new THREE.Sprite(glowMat);
      const r = Math.max(hs.x, hs.y, hs.z);
      glow.scale.setScalar(r * 6);
      glow.position.copy(c);
      glow.renderOrder = -1;
      glow.name = 'head_glow';
      h.add(glow);
    }
    if (logo) {
      // Ẩn chữ gốc của mô hình, đặt bảng chữ AIUNI phát sáng đúng chỗ đó trên ngực
      const lg = logo as THREE.Mesh;
      lg.geometry.computeBoundingBox();
      const bb = lg.geometry.boundingBox!;
      const c = bb.getCenter(new THREE.Vector3());
      const sz = bb.getSize(new THREE.Vector3());
      const w = sz.y * 1.6;
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), chestMat);
      // mặt phẳng nhìn về phía trước (URDF +x), chiều ngang theo +y, chiều dọc theo +z
      plate.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
      plate.position.set(bb.max.x + sz.y * 0.03, c.y, c.z);
      plate.renderOrder = 2;
      lg.add(plate);
      lg.material = new THREE.MeshBasicMaterial({ visible: false });
    }
    // Hệ trục URDF (x trước, y trái, z lên) -> three (z ra người xem, x phải, y lên)
    const wrap = new THREE.Group();
    wrap.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
    wrap.add(m);
    const holder = new THREE.Group();
    holder.add(wrap);
    const box = new THREE.Box3().setFromObject(holder);
    const s = HEIGHT / (box.max.y - box.min.y);
    holder.scale.setScalar(s);
    holder.position.y = -box.min.y * s;
    return { model: holder, joints, mats: [white, dark, visorMat, glowMat, glowTex, chestMat, chestTex] as { dispose: () => void }[] };
  }, [scene]);
  useEffect(() => () => mats.forEach((x) => x.dispose()), [mats]);

  const set = (name: string, angle: number) => {
    const j = joints[name];
    if (!j) return;
    j.node.quaternion.copy(j.base).multiply(tmpQ.setFromAxisAngle(j.axis, angle));
  };

  useFrame((state, dt) => {
    const m = motion.current;
    const t = state.clock.elapsedTime;
    const now = performance.now();
    phase.current += dt * (4 + m.speed * 8);
    const sw = Math.sin(phase.current) * m.speed; // -1..1
    const jt = (now - m.jumpAt) / 600;
    const jumping = jt >= 0 && jt <= 1;
    const tuck = jumping ? Math.sin(jt * Math.PI) : 0;
    const waveT = (now - m.waveAt) / 1200;
    const waving = waveT >= 0 && waveT <= 1;

    if (root.current) {
      const cur = root.current.rotation.y;
      let d = m.facing - cur;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      root.current.rotation.y = cur + d * Math.min(1, dt * 10);
      const bob = m.speed > 0.05 ? Math.abs(Math.sin(phase.current)) * 0.05 : Math.sin(t * 2) * 0.015;
      const hover = m.dragging ? 0.3 + Math.sin(t * 6) * 0.05 : 0;
      root.current.position.y = (jumping ? Math.sin(jt * Math.PI) * 0.85 : 0) + bob + hover;
      root.current.rotation.z = m.dragging ? Math.sin(t * 5) * 0.08 : 0;
    }

    // Chân: dáng đứng hơi khuỵu như G1 thật, bước đi xen kẽ, nhảy co gối
    const crouch = 0.28 + tuck * 0.9 + (m.dragging ? 0.5 : 0);
    for (const [side, k] of [['left', 1], ['right', -1]] as const) {
      const s = sw * k;
      const hip = -0.16 - crouch * 0.55 - s * 0.55;
      const knee = crouch + Math.max(0, s) * 0.8;
      set(`${side}_hip_pitch_joint`, hip);
      set(`${side}_knee_joint`, knee);
      set(`${side}_ankle_pitch_joint`, -(hip + knee) * 0.92);
      set(`${side}_hip_roll_joint`, 0.02 * k);
    }

    // Tay: vung ngược chân, khuỷu hơi gập; vẫy tay phải; giơ hai tay khi bị nhấc lên
    for (const [side, k] of [['left', 1], ['right', -1]] as const) {
      let pitch = -sw * k * 0.6 + 0.15;
      let roll = 0.22 * k;
      let elbow = 0.75 + Math.abs(sw) * 0.2;
      if (m.dragging) {
        pitch = -2.4 + Math.sin(t * 10 + k) * 0.15;
        roll = 0.35 * k;
        elbow = 0.3;
      } else if (waving && side === 'right') {
        pitch = -0.6;
        roll = -1.75 + Math.sin(t * 14) * 0.15;
        elbow = 0.9 + Math.sin(t * 14) * 0.45;
      } else if (jumping) {
        pitch = -0.9 * tuck;
        roll = 0.4 * k;
      }
      set(`${side}_shoulder_pitch_joint`, pitch);
      set(`${side}_shoulder_roll_joint`, roll);
      set(`${side}_elbow_joint`, elbow);
    }

    // Thân xoay nhẹ khi đứng yên, xoắn theo bước khi đi
    set('waist_yaw_joint', Math.sin(t * 0.7) * 0.18 * (1 - m.speed) + sw * 0.12);
  });

  return (
    <group ref={root}>
      <primitive object={model} />
    </group>
  );
}

export default function RobotModel({ motion }: { motion: React.MutableRefObject<RobotMotion> }) {
  // v4.7: chỉ vẽ khi robot đang hiện trên màn hình (ẩn trên điện thoại hoặc cuộn khuất thì dừng vẽ)
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const journeyOn = useJourneyOn();
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} style={{ width: '100%', height: '100%', pointerEvents: 'none' }}>
    <Canvas
      dpr={[1, 1.5]}
      frameloop={visible && !journeyOn ? 'always' : 'never'}
      camera={{ position: [0, 0.25, 6.2], fov: 28 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ pointerEvents: 'none' }}
      onCreated={({ gl }) => {
        (window as unknown as { __aiuniRobotGL?: unknown }).__aiuniRobotGL = gl;
      }}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={2.4} />
      <pointLight position={[-3, 2, 2]} intensity={10} color="#93c5fd" />
      <pointLight position={[2, -1, 3]} intensity={4} color="#fbbf24" />
      <Environment resolution={64}>
        <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 4, 3]} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#38bdf8" position={[-4, 1, 2]} scale={[2, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#f59e0b" position={[4, 0, 2]} scale={[2, 3, 1]} />
      </Environment>
      <group position={[0, -1.18, 0]}>
        <Suspense fallback={null}>
          <G1 motion={motion} />
        </Suspense>
      </group>
      <mesh position={[0, -1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.6, 32]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.2} />
      </mesh>
    </Canvas>
    </div>
  );
}
