import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Hand, Bot, EyeOff } from 'lucide-react';
import type { RobotMotion } from './RobotModel';
import { useJourneyOn } from '../space/useJourneyOn';

const RobotModel = lazy(() => import('./RobotModel'));

/**
 * Robot 3D hướng dẫn viên: đi lại trên màn hình, kéo thả bằng chuột/ngón tay,
 * điều khiển bằng W A S D hoặc phím mũi tên, nút cảm ứng trên điện thoại.
 * - Đến gần nút, liên kết, thẻ nội dung: phần đó sáng lên, robot nói tên phần đó.
 * - Space / E / Enter (hoặc nút "Bấm"): robot nhảy lên và bấm vào phần đó.
 * - Đi hết mép trái/phải và đi tiếp: robot đẩy vòng khung 3D sang khung kế bên.
 * - Đi hết mép trên/dưới: cuộn nội dung trong khung.
 */

const INTERACTIVE =
  'a[href], button, [role="button"], input, select, textarea, summary, [onclick], .cursor-pointer, [id^="course-card-"]';
const SPEED = 300; // px mỗi giây
const HEADER = 96;

const GREETINGS = [
  'Xin chào! Mình là AIUNI Bot 🤖',
  'Mình đưa bạn đi tham quan học viện nhé!',
  'Bấm Space để mình nhảy và mở nội dung.',
  'Đi ra mép màn hình, mình sẽ xoay sang khung mới!',
];

function textOf(el: Element) {
  const t =
    el.getAttribute('aria-label') ||
    el.getAttribute('title') ||
    (el as HTMLInputElement).placeholder ||
    el.textContent ||
    '';
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length > 42 ? s.slice(0, 40).trimEnd() + '…' : s;
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

export default function RobotGuide() {
  const [visible, setVisible] = useState(true);
  const [bubble, setBubble] = useState<string>(
    'Xin chào! Kéo thả mình, hoặc dùng phím W A S D / mũi tên để dẫn mình đi.'
  );
  const [isTouch, setIsTouch] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 0, y: 0 });
  const size = useRef({ w: 130, h: 150 });
  const keys = useRef(new Set<string>());
  const pad = useRef({ x: 0, y: 0 });
  const motion = useRef<RobotMotion>({ speed: 0, facing: 0, jumpAt: -1e9, waveAt: -1e9, dragging: false });
  const target = useRef<HTMLElement | null>(null);
  const edge = useRef({ side: 0, since: 0, lock: 0 });
  const bubbleUntil = useRef(performance.now() + 7000);
  const drag = useRef<{ id: number; dx: number; dy: number; moved: boolean } | null>(null);

  const say = useCallback((text: string, ms = 2600) => {
    setBubble(text);
    bubbleUntil.current = performance.now() + ms;
  }, []);

  const place = useCallback(() => {
    const el = boxRef.current;
    if (!el) return;
    const { w, h } = size.current;
    el.style.transform = `translate3d(${pos.current.x - w / 2}px, ${pos.current.y - h}px, 0)`;
  }, []);

  const clamp = useCallback(() => {
    const { w, h } = size.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    pos.current.x = Math.min(vw - w / 2 - 4, Math.max(w / 2 + 4, pos.current.x));
    pos.current.y = Math.min(vh - 6, Math.max(HEADER + h * 0.85, pos.current.y));
  }, []);

  const setTarget = useCallback(
    (el: HTMLElement | null) => {
      if (target.current === el) return;
      target.current?.classList.remove('robot-target');
      target.current = el;
      if (el) {
        el.classList.add('robot-target');
        const label = textOf(el);
        say(label ? `Bấm Space để mở: “${label}”` : 'Bấm Space để mở phần này', 4000);
      }
    },
    [say]
  );

  /** Tìm phần tử tương tác ngay trước mặt robot. */
  const probe = useCallback(() => {
    const { w, h } = size.current;
    const f = motion.current.facing;
    const dirX = Math.sin(f);
    const pts: [number, number][] = [
      [pos.current.x + dirX * w * 0.55, pos.current.y - h * 0.5],
      [pos.current.x, pos.current.y - h * 0.5],
      [pos.current.x + dirX * w * 0.55, pos.current.y - h * 0.15],
      [pos.current.x, pos.current.y + 8],
    ];
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue;
      for (const el of document.elementsFromPoint(x, y)) {
        if (boxRef.current?.contains(el) || el.closest('.robot-ui')) continue;
        const hit = el.closest(INTERACTIVE) as HTMLElement | null;
        if (hit && !hit.closest('.robot-ui')) return hit;
        break;
      }
    }
    return null;
  }, []);

  const act = useCallback(() => {
    const now = performance.now();
    motion.current.jumpAt = now;
    const el = target.current || probe();
    if (el) {
      motion.current.waveAt = now + 150;
      const label = textOf(el);
      say(label ? `Mở “${label}”!` : 'Mở nào!', 1800);
      window.setTimeout(() => {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) (el as HTMLInputElement).focus();
        else el.click();
      }, 320);
    } else {
      motion.current.waveAt = now;
      say(GREETINGS[Math.floor(Math.random() * GREETINGS.length)], 2400);
    }
  }, [probe, say]);

  // Khởi tạo kích thước và vị trí
  useEffect(() => {
    const setup = () => {
      const touch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024;
      setIsTouch(touch);
      size.current = window.innerWidth < 768 ? { w: 104, h: 122 } : { w: 150, h: 172 };
      if (!pos.current.x) {
        pos.current = { x: window.innerWidth * (touch ? 0.78 : 0.86), y: window.innerHeight - (touch ? 190 : 130) };
      }
      clamp();
      place();
    };
    setup();
    window.addEventListener('resize', setup);
    return () => window.removeEventListener('resize', setup);
  }, [clamp, place, visible]);

  // Báo cho vòng khung biết robot đang giữ phím mũi tên
  useEffect(() => {
    (window as any).__aiuniRobot = visible;
    if (!visible) setTarget(null);
    return () => {
      (window as any).__aiuniRobot = false;
    };
  }, [visible, setTarget]);

  // Bàn phím
  useEffect(() => {
    if (!visible) return;
    const map: Record<string, string> = {
      ArrowLeft: 'L', a: 'L', A: 'L',
      ArrowRight: 'R', d: 'R', D: 'R',
      ArrowUp: 'U', w: 'U', W: 'U',
      ArrowDown: 'D', s: 'D', S: 'D',
    };
    const down = (e: KeyboardEvent) => {
      if (isTyping(e) || document.querySelector('.fixed.inset-0')) return;
      if (document.body.dataset.journey === 'on') return; // đang bay hành trình mở đầu
      const k = map[e.key];
      if (k) {
        keys.current.add(k);
        e.preventDefault();
      } else if (e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
        if (e.key === 'Enter' && (e.target as HTMLElement)?.tagName === 'BUTTON') return;
        e.preventDefault();
        if (!e.repeat) act();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = map[e.key];
      if (k) keys.current.delete(k);
    };
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [visible, act]);

  // Vòng lặp chuyển động (v4.8: dừng hẳn trong chặng bay, lúc đó website đang ẩn)
  const journeyOn = useJourneyOn();
  useEffect(() => {
    if (!visible || journeyOn) return;
    let raf = 0;
    let last = performance.now();
    let lastProbe = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const m = motion.current;
      let ix = pad.current.x;
      let iy = pad.current.y;
      if (keys.current.has('L')) ix -= 1;
      if (keys.current.has('R')) ix += 1;
      if (keys.current.has('U')) iy -= 1;
      if (keys.current.has('D')) iy += 1;
      ix = Math.max(-1, Math.min(1, ix));
      iy = Math.max(-1, Math.min(1, iy));
      const mag = Math.hypot(ix, iy);

      if (!m.dragging) {
        if (mag > 0) {
          const nx = ix / mag;
          const ny = iy / mag;
          const before = { ...pos.current };
          pos.current.x += nx * SPEED * dt;
          pos.current.y += ny * SPEED * dt;
          clamp();
          m.facing = Math.atan2(nx, ny);

          // Mép trái/phải: đẩy vòng khung sang khung kế bên
          const side = ix > 0.3 && pos.current.x === before.x ? 1 : ix < -0.3 && pos.current.x === before.x ? -1 : 0;
          if (side && now > edge.current.lock) {
            if (edge.current.side !== side) edge.current = { side, since: now, lock: edge.current.lock };
            else if (now - edge.current.since > 280) {
              window.dispatchEvent(new CustomEvent('ring3d:go', { detail: side }));
              m.jumpAt = now;
              say(side > 0 ? 'Đẩy sang khung tiếp theo! ➡️' : '⬅️ Quay lại khung trước!', 1600);
              pos.current.x = side > 0 ? size.current.w : window.innerWidth - size.current.w;
              edge.current = { side: 0, since: 0, lock: now + 1300 };
            }
          } else if (!side) edge.current.side = 0;

          // Mép trên/dưới: cuộn nội dung trong khung (hoặc cả trang)
          if (iy !== 0 && pos.current.y === before.y) {
            const face = document.querySelector<HTMLElement>('[data-ring-face][data-active]');
            const dy = iy * SPEED * 1.6 * dt;
            if (face && face.scrollHeight > face.clientHeight + 2) face.scrollTop += dy;
            else window.scrollBy(0, dy);
          }
        }
        m.speed += ((mag > 0 ? 1 : 0) - m.speed) * Math.min(1, dt * 10);
        if (mag === 0 && m.speed < 0.05) {
          // đứng yên thì quay mặt ra người xem
          m.facing = m.facing * (1 - Math.min(1, dt * 1.5));
        }
      }
      place();

      if (now - lastProbe > 120) {
        lastProbe = now;
        if (!m.dragging) setTarget(probe());
        if (now > bubbleUntil.current && !target.current) setBubble('');
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, journeyOn, clamp, place, probe, say, setTarget]);

  // Kéo thả
  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, dx: e.clientX - pos.current.x, dy: e.clientY - pos.current.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const nx = e.clientX - d.dx;
    const ny = e.clientY - d.dy;
    if (!d.moved && Math.hypot(nx - pos.current.x, ny - pos.current.y) < 6) return;
    if (!d.moved) {
      d.moved = true;
      motion.current.dragging = true;
      setTarget(null);
      say('Wiii! Thả mình xuống chỗ bạn muốn xem nhé!', 2000);
    }
    motion.current.facing = Math.max(-0.6, Math.min(0.6, (nx - pos.current.x) * 0.08));
    pos.current = { x: nx, y: ny };
    clamp();
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) {
      motion.current.dragging = false;
      motion.current.jumpAt = performance.now() - 300; // tiếp đất nảy nhẹ
      const el = probe();
      setTarget(el);
      if (!el) say('Đã đến nơi! Dùng phím hoặc nút để đi tiếp.', 2200);
    } else {
      act();
    }
  };

  // Nút cảm ứng giữ để đi
  const hold = (x: number, y: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      pad.current = { x, y };
    },
    onPointerUp: () => (pad.current = { x: 0, y: 0 }),
    onPointerCancel: () => (pad.current = { x: 0, y: 0 }),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  if (!visible) {
    return (
      <button type="button" className="robot-ui robot-toggle" onClick={() => setVisible(true)} aria-label="Hiện robot">
        <Bot className="h-4 w-4" />
        <span>Hiện robot</span>
      </button>
    );
  }

  return (
    <>
      <div
        ref={boxRef}
        className="robot-box"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="button"
        aria-label="Robot AIUNI: kéo thả để di chuyển, bấm để tương tác"
        title="Kéo thả mình đi! (W A S D / mũi tên để đi, Space để bấm)"
      >
        {bubble && <div className="robot-bubble">{bubble}</div>}
        <Suspense fallback={<div className="robot-fallback">🤖</div>}>
          <RobotModel motion={motion} />
        </Suspense>
      </div>

      {/* Bảng điều khiển */}
      <div className={`robot-ui robot-pad ${isTouch ? 'is-touch' : ''}`}>
        {isTouch ? (
          <>
            <div className="robot-dpad">
              <button type="button" aria-label="Đi lên" className="up" {...hold(0, -1)}><ChevronUp /></button>
              <button type="button" aria-label="Sang trái" className="left" {...hold(-1, 0)}><ChevronLeft /></button>
              <button type="button" aria-label="Sang phải" className="right" {...hold(1, 0)}><ChevronRight /></button>
              <button type="button" aria-label="Đi xuống" className="down" {...hold(0, 1)}><ChevronDown /></button>
            </div>
            <button type="button" className="robot-act" onClick={act} aria-label="Robot bấm vào nội dung">
              <Hand className="h-5 w-5" />
              <span>Bấm</span>
            </button>
          </>
        ) : (
          <div className="robot-help">
            <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>←↑→↓</kbd> đi · <kbd>Space</kbd> bấm · kéo thả robot
          </div>
        )}
        <button type="button" className="robot-hide" onClick={() => setVisible(false)} aria-label="Ẩn robot" title="Ẩn robot">
          <EyeOff className="h-4 w-4" />
        </button>
      </div>
    </>
  );
}
