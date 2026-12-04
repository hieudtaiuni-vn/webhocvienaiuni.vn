import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Trạm ISS và các hành tinh dùng dữ liệu thật (bố cục quỹ đạo Grand Loop chuẩn phong cách trunghieuai.io.vn):
 * - Mô hình ISS: NASA 3D Resources (github.com/nasa/NASA-3D-Resources), "International Space Station (ISS) (B)".
 * - Bề mặt Sao Hỏa, Sao Mộc, Sao Thổ, Sao Kim, Sao Hải Vương: NASA 3D Resources / Images and Textures.
 * - Trái Đất (ngày, đêm, mây, địa hình, phản xạ biển) và Mặt Trăng: bộ ảnh mẫu của three.js (gốc NASA Blue Marble).
 */

const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) || './';
const A = (f: string) => `${BASE}space/${f}`;
// Mô hình ISS (định dạng .glb) được đặt tên đuôi .wasm để máy chủ xem thử phục vụ đúng dạng nhị phân; nội dung vẫn là glTF nhị phân.

export const STATION = new THREE.Vector3(0, 0, -215);
export const EARTH_POS = new THREE.Vector3(-10, -78, -235);
export const GALAXY_POS = new THREE.Vector3(4, -30, 128);

/** Các thiên thể trên tuyến bay Dải Thiên Hà → Hệ Mặt Trời → Trạm ISS (không phải điểm đến của khoang). */
export const SUN = { pos: new THREE.Vector3(-44, 24, 96), r: 14 };
export const MERCURY = { pos: new THREE.Vector3(-26, 10, 34), r: 8.5 };
export const URANUS = { pos: new THREE.Vector3(118, 10, -242), r: 13 };

/** Các điểm đến trên bản đồ sao (8 khoang StationHub). Thứ tự 0..7 trùng khớp hoàn toàn với StationHub.tsx. */
export const DESTS: { pos: THREE.Vector3; r: number; view: [number, number, number]; dist: number }[] = [
  { pos: STATION, r: 24, view: [1, 0.28, 0.3], dist: 3.3 }, // 0: Trạm ISS — Trạm AIUNI
  { pos: new THREE.Vector3(-112, -10, -86), r: 14, view: [0.75, 0.2, 0.75], dist: 3.1 }, // 1: Sao Hỏa — Đào tạo
  { pos: new THREE.Vector3(-94, 14, -210), r: 24, view: [0.45, 0.15, 1], dist: 3.0 }, // 2: Sao Mộc — Khóa học
  { pos: new THREE.Vector3(22, 22, -318), r: 12, view: [0.55, 0.85, 0.55], dist: 3.8 }, // 3: Sao Thổ — Hệ sinh thái AI
  { pos: new THREE.Vector3(-78, 16, -6), r: 12, view: [0.9, 0.15, 0.5], dist: 3.1 }, // 4: Sao Kim — Cố vấn
  { pos: new THREE.Vector3(124, -12, -122), r: 13, view: [-0.85, 0.2, 0.45], dist: 3.1 }, // 5: Sao Hải Vương — Đối tác
  { pos: new THREE.Vector3(54, -16, -164), r: 8.5, view: [0.8, 0.3, 0.6], dist: 3.3 }, // 6: Mặt Trăng — Tin tức
  { pos: EARTH_POS, r: 64, view: [0.8, 0.55, -0.25], dist: 1.9 }, // 7: Trái Đất — Liên hệ
];

/* ---------- Trạm ISS thật ---------- */

function solarTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7a5a1c';
  g.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const v = 30 + Math.random() * 14;
      g.fillStyle = `hsl(32, 62%, ${v}%)`;
      g.fillRect(x + 1, y + 1, 6, 6);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

useGLTF.preload(A('iss-v47.wasm'));

export function ISS() {
  const { scene } = useGLTF(A('iss-v47.wasm'));
  const ref = useRef<THREE.Group>(null);
  const solar = useMemo(solarTexture, []);
  const model = useMemo(() => {
    const root = scene.clone(true);
    const mats: Record<string, THREE.Material> = {
      solar: new THREE.MeshStandardMaterial({ color: '#f0c060', map: solar, metalness: 0.45, roughness: 0.3, side: THREE.DoubleSide, emissive: '#3a2406', emissiveIntensity: 0.25 }),
      solarRu: new THREE.MeshStandardMaterial({ color: '#2a3f8f', metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide, emissive: '#0b1a4a', emissiveIntensity: 0.3 }),
      radiator: new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.1, roughness: 0.55, side: THREE.DoubleSide }),
      truss: new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.85, roughness: 0.35 }),
      module: new THREE.MeshStandardMaterial({ color: '#eceae4', metalness: 0.25, roughness: 0.5 }),
      ruModule: new THREE.MeshStandardMaterial({ color: '#d8d2c2', metalness: 0.35, roughness: 0.45 }),
      dark: new THREE.MeshStandardMaterial({ color: '#4b5563', metalness: 0.8, roughness: 0.3 }),
      gold: new THREE.MeshStandardMaterial({ color: '#c9a227', metalness: 0.9, roughness: 0.25 }),
    };
    const pick = (n: string) => {
      if (n.startsWith('lambert7')) return mats.solar; // cánh pin mặt trời chính
      if (n.startsWith('lambert4')) return mats.solarRu; // pin phân đoạn Nga
      if (n.startsWith('soyuz_blinn4') || n.startsWith('lambert6')) return mats.radiator; // tấm tản nhiệt
      if (n.startsWith('lambert3')) return mats.truss; // giàn chính
      if (n.startsWith('blinn1') || n.startsWith('apollohorns')) return mats.module; // khoang điều áp
      if (n.startsWith('anisotropic')) return mats.ruModule;
      if (n.startsWith('blinn4') || n.startsWith('blinn7')) return mats.gold;
      return mats.dark;
    };
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = pick((m.material as THREE.Material).name || '');
      }
    });
    // đặt tâm và cỡ: giàn chính dài khoảng 60 đơn vị
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const s = 60 / Math.max(size.x, size.y, size.z);
    root.position.copy(center).multiplyScalar(-s);
    root.scale.setScalar(s);
    const g = new THREE.Group();
    g.add(root);
    return g;
  }, [scene, solar]);

  useEffect(() => () => solar.dispose(), [solar]);
  useFrame((st) => {
    if (ref.current) ref.current.rotation.y = Math.sin(st.clock.elapsedTime * 0.05) * 0.35;
  });

  return (
    <group ref={ref} position={STATION} rotation={[0.08, 0, 0.04]}>
      <primitive object={model} />
    </group>
  );
}

/* ---------- Hành tinh thật ---------- */

function Planet({ i, tex, tilt = 0.2, spin = 0.03, children }: { i: number; tex: string; tilt?: number; spin?: number; children?: React.ReactNode }) {
  const map = useTexture(A(tex));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const ref = useRef<THREE.Mesh>(null);
  const d = DESTS[i];
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * spin;
  });
  return (
    <group position={d.pos} rotation={[0, 0, tilt]}>
      <mesh ref={ref}>
        <sphereGeometry args={[d.r, 52, 38]} />
        <meshStandardMaterial map={map} roughness={0.95} metalness={0} />
      </mesh>
      {children}
    </group>
  );
}

function Atmosphere({ r, color, opacity = 0.18, scale = 1.06 }: { r: number; color: string; opacity?: number; scale?: number }) {
  return (
    <mesh scale={scale}>
      <sphereGeometry args={[r, 44, 32]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.BackSide} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}

function SaturnRings({ r }: { r: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 4;
    const g = c.getContext('2d')!;
    for (let x = 0; x < 512; x++) {
      const k = x / 512;
      const cassini = k > 0.58 && k < 0.64 ? 0.1 : 1;
      const a = (0.35 + 0.5 * Math.abs(Math.sin(k * 40) * Math.sin(k * 7.3))) * cassini * (k < 0.05 ? k * 20 : 1);
      const l = 62 + Math.sin(k * 23) * 10;
      g.fillStyle = `hsla(38, 35%, ${l}%, ${a})`;
      g.fillRect(x, 0, 1, 4);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const geo = useMemo(() => {
    const inner = r * 1.25;
    const outer = r * 2.3;
    const g = new THREE.RingGeometry(inner, outer, 140, 1);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    const v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      uv.setXY(k, (v.length() - inner) / (outer - inner), 0.5);
    }
    return g;
  }, [r]);
  useEffect(() => () => {
    tex.dispose();
    geo.dispose();
  }, [tex, geo]);
  return (
    <mesh geometry={geo} rotation={[Math.PI / 2 - 0.1, 0, 0]}>
      <meshStandardMaterial map={tex} transparent side={THREE.DoubleSide} depthWrite={false} roughness={1} />
    </mesh>
  );
}

function Earth() {
  const [day, night, clouds, normal, spec] = useTexture([A('earth-day.jpg'), A('earth-night.jpg'), A('earth-clouds.jpg'), A('earth-normal.jpg'), A('earth-spec.jpg')]);
  day.colorSpace = THREE.SRGBColorSpace;
  night.colorSpace = THREE.SRGBColorSpace;
  day.anisotropy = 4;
  const ref = useRef<THREE.Mesh>(null);
  const cl = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.006;
    if (cl.current) cl.current.rotation.y += dt * 0.009;
  });
  const r = DESTS[7].r;
  return (
    <group position={EARTH_POS} rotation={[0.25, 0, 0.41]}>
      <mesh ref={ref}>
        <sphereGeometry args={[r, 72, 54]} />
        <meshPhongMaterial
          map={day}
          normalMap={normal}
          normalScale={new THREE.Vector2(0.8, 0.8)}
          specularMap={spec}
          specular={new THREE.Color('#5577aa')}
          shininess={18}
          emissiveMap={night}
          emissive={new THREE.Color('#ffcf8a')}
          emissiveIntensity={0.55}
        />
      </mesh>
      <mesh ref={cl} scale={1.012}>
        <sphereGeometry args={[r, 64, 48]} />
        <meshStandardMaterial alphaMap={clouds} color="#ffffff" transparent opacity={0.9} depthWrite={false} roughness={1} />
      </mesh>
      <Atmosphere r={r} color="#60a5fa" opacity={0.22} scale={1.045} />
      <Atmosphere r={r} color="#93c5fd" opacity={0.08} scale={1.09} />
    </group>
  );
}

/** Vòng khóa mục tiêu Cyan/Gold (hiện khi đang ở khoang trạm HOẶC đang neo đậu trước ISS chờ nhấn Space) */
function Marker({ dest }: { dest: { current: { dest: number; arrived: boolean; docked: boolean } } }) {
  const ref = useRef<THREE.Group>(null);
  const cur = useRef(new THREE.Vector3().copy(STATION));
  const scl = useRef(16);
  useFrame((s, dt) => {
    const g = ref.current;
    if (!g) return;
    const st = dest.current;
    const i = st.arrived ? st.dest : 0;
    g.visible = (st.arrived && i >= 0 && i < 7) || (st.docked && !st.arrived);
    if (!g.visible) return;
    const d = DESTS[i];
    cur.current.lerp(d.pos, Math.min(1, dt * 2));
    scl.current += (d.r * 1.32 - scl.current) * Math.min(1, dt * 2);
    g.position.copy(cur.current);
    g.scale.setScalar(scl.current);
    g.rotation.y += dt * 0.25;
    g.rotation.x = 1.25 + Math.sin(s.clock.elapsedTime * 0.4) * 0.06;
  });
  return (
    <group ref={ref}>
      <mesh>
        <torusGeometry args={[1, 0.004, 8, 120]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <mesh scale={1.08}>
        <torusGeometry args={[1, 0.002, 8, 120, Math.PI * 1.2]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.7} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Sao Thủy: bề mặt đá xám nâu đầy hố va chạm (dùng ảnh Mặt Trăng nhuộm màu đá + quầng sáng nhẹ). */
function Mercury() {
  const map = useTexture(A('moon.jpg'));
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.025;
  });
  return (
    <group position={MERCURY.pos}>
      <mesh ref={ref}>
        <sphereGeometry args={[MERCURY.r, 44, 32]} />
        <meshStandardMaterial map={map} color="#c9b8a4" roughness={0.96} metalness={0.05} />
      </mesh>
      <Atmosphere r={MERCURY.r} color="#d6d3d1" opacity={0.1} scale={1.04} />
    </group>
  );
}

/** Sao Thiên Vương: xanh băng ngọc, trục nghiêng ~98 độ đặc trưng, vành đai băng nghiêng gần thẳng đứng. */
function Uranus() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#a5f3fc');
    grd.addColorStop(0.28, '#67e8f9');
    grd.addColorStop(0.52, '#38bdf8');
    grd.addColorStop(0.76, '#67e8f9');
    grd.addColorStop(1, '#bae6fd');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 3) {
      const a = 0.05 + 0.07 * Math.sin(y * 0.16);
      g.fillStyle = `rgba(224, 242, 254, ${a.toFixed(3)})`;
      g.fillRect(0, y, 512, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (meshRef.current) meshRef.current.rotation.y += dt * 0.045;
  });
  const r = URANUS.r;
  return (
    <group position={URANUS.pos} rotation={[0.15, 0, 1.52]}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[r, 48, 36]} />
        <meshStandardMaterial map={tex} roughness={0.85} metalness={0} />
      </mesh>
      <mesh rotation={[0.22, 0.35, Math.PI / 2 - 0.14]}>
        <ringGeometry args={[r * 1.38, r * 1.88, 96]} />
        <meshBasicMaterial color="#bae6fd" transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <Atmosphere r={r} color="#67e8f9" opacity={0.2} scale={1.06} />
    </group>
  );
}

/** Mặt Trời chuẩn NASA SDO: bề mặt plasma 3D fBM cuộn sôi, vết đen Mặt Trời, limb darkening vật lý và hào quang corona thể tích. */
function Sun() {
  const { photoMat, coronaMat, glow } = useMemo(() => {
    const pMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vPos;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vPos = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uTime;
        varying vec3 vPos;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float noise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = p * 2.04 + vec3(13.7, -9.2, 5.4);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float t = uTime * 0.14;
          vec3 p = vPos * 4.2;
          vec3 q = vec3(
            fbm(p + vec3(t, -t * 0.6, 0.0)),
            fbm(p + vec3(-t * 0.5, t * 0.8, 3.1)),
            fbm(p + vec3(0.4, -t * 0.4, t * 0.7))
          );
          float plasma = fbm(p * 1.45 + q * 2.15 - vec3(0.0, t * 0.9, 0.0));
          float fineGranules = fbm(vPos * 15.0 + q * 1.4 + vec3(t * 1.2));

          float spotField = fbm(vPos * 2.4 + vec3(0.0, t * 0.18, 0.0));
          float sunspot = smoothstep(0.28, 0.16, spotField);
          float faculae = smoothstep(0.28, 0.36, spotField) * (1.0 - smoothstep(0.36, 0.46, spotField));

          float heat = clamp(plasma * 0.78 + fineGranules * 0.34 + faculae * 0.25 - sunspot * 0.58, 0.0, 1.0);

          vec3 colUmbra  = vec3(0.22, 0.03, 0.005);
          vec3 colRed    = vec3(0.76, 0.14, 0.01);
          vec3 colOrange = vec3(1.00, 0.44, 0.05);
          vec3 colGold   = vec3(1.00, 0.80, 0.28);
          vec3 colWhite  = vec3(1.00, 0.98, 0.88);

          vec3 col = mix(colUmbra, colRed, smoothstep(0.0, 0.28, heat));
          col = mix(col, colOrange, smoothstep(0.24, 0.52, heat));
          col = mix(col, colGold,   smoothstep(0.48, 0.76, heat));
          col = mix(col, colWhite,  smoothstep(0.74, 0.96, heat));

          float ndv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
          float limbDark = mix(0.46, 1.12, pow(ndv, 0.52));
          float chromoRim = pow(1.0 - ndv, 3.2);
          col = col * limbDark + vec3(1.0, 0.36, 0.06) * chromoRim * (0.85 + plasma * 0.55);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      toneMapped: false,
      fog: false
    });

    const cMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vPos;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vPos = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uTime;
        varying vec3 vPos;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        void main() {
          float ndv = clamp(dot(normalize(-vNormalDir), normalize(vViewDir)), 0.0, 1.0);
          float rim = pow(ndv, 2.8);
          float t = uTime * 0.25;
          float rays = noise(vPos * 5.5 + vec3(t, -t * 0.7, t * 0.4)) * 0.6
                     + noise(vPos * 11.0 - vec3(t * 1.1, t * 0.5, 0.0)) * 0.4;
          float alpha = rim * (0.42 + rays * 0.48);
          vec3 col = mix(vec3(1.0, 0.34, 0.04), vec3(1.0, 0.82, 0.42), pow(ndv, 1.8));
          gl_FragColor = vec4(col, alpha * 0.78);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false
    });

    const gc = document.createElement('canvas');
    gc.width = gc.height = 128;
    const gg = gc.getContext('2d')!;
    const grd = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,250,235,0.95)');
    grd.addColorStop(0.22, 'rgba(255,220,145,0.62)');
    grd.addColorStop(0.55, 'rgba(255,140,35,0.18)');
    grd.addColorStop(1, 'rgba(255,90,10,0)');
    gg.fillStyle = grd;
    gg.fillRect(0, 0, 128, 128);
    const gt = new THREE.CanvasTexture(gc);
    gt.colorSpace = THREE.SRGBColorSpace;
    return { photoMat: pMat, coronaMat: cMat, glow: gt };
  }, []);

  useEffect(() => () => {
    photoMat.dispose();
    coronaMat.dispose();
    glow.dispose();
  }, [photoMat, coronaMat, glow]);

  const body = useRef<THREE.Mesh>(null);
  const corona = useRef<THREE.Sprite>(null);
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    if (body.current) body.current.rotation.y += dt * 0.032;
    photoMat.uniforms.uTime.value = t;
    coronaMat.uniforms.uTime.value = t;
    if (corona.current) corona.current.scale.setScalar(SUN.r * (8.4 + Math.sin(t * 1.1) * 0.3));
  });

  const r = SUN.r;
  return (
    <group position={SUN.pos}>
      <mesh ref={body} material={photoMat}>
        <sphereGeometry args={[r, 64, 48]} />
      </mesh>
      <mesh material={coronaMat}>
        <sphereGeometry args={[r * 1.46, 48, 36]} />
      </mesh>
      <sprite scale={[r * 3.8, r * 3.8, 1]}>
        <spriteMaterial map={glow} color="#ffdf9e" transparent opacity={0.72} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
      <sprite ref={corona} scale={[r * 8.4, r * 8.4, 1]}>
        <spriteMaterial map={glow} color="#ff8c2b" transparent opacity={0.52} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
    </group>
  );
}

export function RealPlanets({ dest }: { dest: { current: { dest: number; arrived: boolean; docked: boolean } } }) {
  return (
    <>
      <Earth />
      <Planet i={1} tex="mars.jpg" tilt={0.44} spin={0.04}>
        <Atmosphere r={DESTS[1].r} color="#fb923c" opacity={0.12} scale={1.04} />
      </Planet>
      <Planet i={2} tex="jupiter.jpg" tilt={0.05} spin={0.06} />
      <Planet i={3} tex="saturn.jpg" tilt={0.47} spin={0.05}>
        <SaturnRings r={DESTS[3].r} />
      </Planet>
      <Planet i={4} tex="venus.jpg" tilt={0.05} spin={0.01}>
        <Atmosphere r={DESTS[4].r} color="#fde68a" opacity={0.14} scale={1.05} />
      </Planet>
      <Planet i={5} tex="neptune.jpg" tilt={0.5} spin={0.05}>
        <Atmosphere r={DESTS[5].r} color="#60a5fa" opacity={0.18} scale={1.05} />
      </Planet>
      <Planet i={6} tex="moon.jpg" tilt={0.1} spin={0.015} />
      <Mercury />
      <Uranus />
      <Sun />
      <Marker dest={dest} />
    </>
  );
}
