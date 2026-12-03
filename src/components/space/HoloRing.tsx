import { useJourneyOn } from './useJourneyOn';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Dãy thẻ hologram xoay quanh bàn điều khiển giữa khoang.
 * Tự xoay chậm, dừng khi rê chuột; kéo hoặc bấm mũi tên để xoay; bấm thẻ phía trước để mở.
 */

export interface HoloItem {
  key: string;
  title: string;
  sub?: string;
  meta?: string;
  badge?: string;
  onClick?: () => void;
}

export default function HoloRing({ items, label }: { items: HoloItem[]; label: string }) {
  const n = Math.max(items.length, 1);
  const step = 360 / n;
  const [front, setFront] = useState(0);
  const angle = useRef(0);
  const target = useRef(0);
  const ringRef = useRef<HTMLDivElement>(null);
  const hover = useRef(false);
  const drag = useRef<{ x: number; a: number; moved: boolean } | null>(null);
  const radius = Math.round(Math.max(220, (190 * n) / (2 * Math.PI)) * 1.08);

  const journeyOn = useJourneyOn();
  useEffect(() => {
    if (journeyOn) return; // v4.8: website đang ẩn trong chặng bay thì không xoay vòng thẻ
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!hover.current && !drag.current) target.current -= dt * 6;
      angle.current += (target.current - angle.current) * Math.min(1, dt * 6);
      if (ringRef.current) ringRef.current.style.transform = `translateZ(${-radius}px) rotateY(${angle.current}deg)`;
      const f = ((Math.round(-angle.current / step) % n) + n) % n;
      setFront((p) => (p === f ? p : f));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, step, radius, journeyOn]);

  const spin = (d: number) => {
    target.current = Math.round(target.current / step) * step - d * step;
  };

  return (
    <div className="holo" aria-label={label} role="group">
      <div
        className="holo-stage"
        onPointerEnter={() => (hover.current = true)}
        onPointerLeave={() => (hover.current = false)}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, a: target.current, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 6) d.moved = true;
          target.current = d.a + dx * 0.25;
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (d?.moved) target.current = Math.round(target.current / step) * step;
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        <div ref={ringRef} className="holo-ring">
          {items.map((it, i) => (
            <button
              key={it.key}
              type="button"
              className={`holo-card ${i === front ? 'is-front' : ''}`}
              style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}
              tabIndex={i === front ? 0 : -1}
              onClick={(e) => {
                if (drag.current?.moved) return e.preventDefault();
                if (i !== front) {
                  const diff = ((i - front + n + n / 2) % n) - n / 2;
                  spin(diff);
                  return;
                }
                it.onClick?.();
              }}
            >
              {it.badge && <span className="holo-badge">{it.badge}</span>}
              <strong>{it.title}</strong>
              {it.sub && <small>{it.sub}</small>}
              {it.meta && <em>{it.meta}</em>}
            </button>
          ))}
        </div>
      </div>
      <div className="holo-console" aria-hidden="true">
        <span />
      </div>
      <div className="holo-ctrl">
        <button type="button" onClick={() => spin(-1)} aria-label="Thẻ trước">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span>
          {front + 1}/{items.length} · {items[front]?.title}
        </span>
        <button type="button" onClick={() => spin(1)} aria-label="Thẻ sau">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
