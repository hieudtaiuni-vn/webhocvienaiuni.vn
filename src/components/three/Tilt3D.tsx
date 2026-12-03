import { useRef, type ReactNode, type PointerEvent } from 'react';

/**
 * Bọc một khối nội dung để nó nghiêng 3D theo con trỏ chuột, kèm vệt sáng phản chiếu.
 * Trên màn hình cảm ứng hoặc khi người dùng tắt hiệu ứng chuyển động, khối giữ nguyên.
 */
export default function Tilt3D({
  children,
  className = '',
  max = 10,
  glare = true,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  glare?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty('--rx', `${(0.5 - py) * max * 2}deg`);
    el.style.setProperty('--ry', `${(px - 0.5) * max * 2}deg`);
    el.style.setProperty('--gx', `${px * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
    el.style.setProperty('--go', '1');
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--go', '0');
  };

  return (
    <div className={`tilt3d-wrap ${className}`}>
      <div ref={ref} className="tilt3d" onPointerMove={onMove} onPointerLeave={onLeave}>
        {children}
        {glare && <span className="tilt3d-glare" aria-hidden="true" />}
      </div>
    </div>
  );
}
