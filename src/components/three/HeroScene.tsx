import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sparkles, Line } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Cảnh 3D cho phần đầu trang: "lõi trí tuệ nhân tạo" gồm khối cầu biến dạng,
 * khung lưới đa diện, các vành quỹ đạo và mạng nơ-ron điểm sáng.
 * Cả cảnh nghiêng nhẹ theo con trỏ chuột để tạo chiều sâu.
 */

function NeuralNetwork({ count = 70, radius = 3.4 }) {
  const { points, links } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    // Phân bố điểm đều trên mặt cầu (Fibonacci sphere) rồi lệch nhẹ ngẫu nhiên
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = Math.PI * (3 - Math.sqrt(5)) * i;
      const jitter = radius * (0.85 + ((i * 7919) % 100) / 100 * 0.35);
      pts.push(new THREE.Vector3(Math.cos(theta) * r * jitter, y * jitter, Math.sin(theta) * r * jitter));
    }
    const ls: [THREE.Vector3, THREE.Vector3][] = [];
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        if (pts[i].distanceTo(pts[j]) < 1.35) ls.push([pts[i], pts[j]]);
      }
    }
    return { points: pts, links: ls };
  }, [count, radius]);

  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.06;
  });

  return (
    <group ref={group}>
      {points.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[i % 9 === 0 ? 0.045 : 0.022, 10, 10]} />
          <meshBasicMaterial color={i % 9 === 0 ? '#fbbf24' : '#93c5fd'} toneMapped={false} />
        </mesh>
      ))}
      {links.map(([a, b], i) => (
        <Line key={i} points={[a, b]} color="#60a5fa" lineWidth={0.6} transparent opacity={0.4} />
      ))}
    </group>
  );
}

function Core() {
  const wire = useRef<THREE.Mesh>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  useFrame((state, dt) => {
    if (wire.current) {
      wire.current.rotation.x += dt * 0.15;
      wire.current.rotation.y -= dt * 0.2;
    }
    const t = state.clock.elapsedTime;
    if (ringA.current) ringA.current.rotation.z = t * 0.35;
    if (ringB.current) ringB.current.rotation.z = -t * 0.25;
  });

  return (
    <Float speed={1.6} rotationIntensity={0.4} floatIntensity={0.9}>
      <mesh>
        <icosahedronGeometry args={[1.25, 32]} />
        <MeshDistortMaterial
          color="#2563eb"
          emissive="#1d4ed8"
          emissiveIntensity={0.35}
          roughness={0.2}
          metalness={0.8}
          distort={0.38}
          speed={2.2}
        />
      </mesh>
      <mesh ref={wire} scale={1.75}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#bfdbfe" wireframe transparent opacity={0.35} />
      </mesh>
      <mesh ref={ringA} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[2.35, 0.018, 16, 160]} />
        <meshBasicMaterial color="#fbbf24" toneMapped={false} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI / 1.7, Math.PI / 5, 0]}>
        <torusGeometry args={[2.7, 0.012, 16, 160]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} toneMapped={false} />
      </mesh>
    </Float>
  );
}

function PointerRig({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!g.current) return;
    const { x, y } = state.pointer;
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, x * 0.35, 0.05);
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -y * 0.25, 0.05);
  });
  return <group ref={g}>{children}</group>;
}

export default function HeroScene({ compact = false }: { compact?: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, compact ? 9.5 : 8], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      eventSource={typeof document !== 'undefined' ? (document.getElementById('hero') ?? undefined) : undefined}
      eventPrefix="client"
    >
      <ambientLight intensity={0.35} />
      <pointLight position={[5, 5, 5]} intensity={60} color="#93c5fd" />
      <pointLight position={[-5, -3, 2]} intensity={40} color="#f59e0b" />
      <directionalLight position={[0, 4, 6]} intensity={1.2} />
      <group position={compact ? [0, -1.2, 0] : [0.4, 0.5, 0]}>
      <PointerRig>
        <Core />
        <NeuralNetwork />
      </PointerRig>
      </group>
      <Sparkles count={140} scale={[14, 8, 6]} size={2.2} speed={0.35} color="#bfdbfe" opacity={0.7} />
    </Canvas>
  );
}
