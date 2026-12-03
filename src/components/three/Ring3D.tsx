import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Vòng xoay 3D ngang dạng "lăng trụ": các khung nội dung nối liền nhau thành một vòng.
 *
 * - Mỗi khung cao đúng một màn hình. Nội dung được thu nhỏ cho vừa khung, không phải cuộn dài.
 * - Khối nào quá cao thì tự tách thành nhiều khung (dựa vào các khối con của nó),
 *   bằng cách cho các lớp bọc "display: contents" — không phải sửa component trang.
 * - Xoay bằng nút hai bên, thanh điều khiển, phím ← →, vuốt ngang, cuộn ngang bàn rê.
 * - Khi có cửa sổ bật lên (modal) trong khung, vòng tạm "duỗi phẳng" để modal hiện đúng.
 */

const DURATION = 1200;
const HEADER_SPACE = 100; // chiều cao thanh menu cố định phía trên
const BAR_SPACE = 92; // chỗ cho thanh điều khiển phía dưới

function headingLabel(el: Element, i: number) {
  const h = el.querySelector('h1, h2, h3, h4');
  const t = (h?.textContent || '').replace(/\s+/g, ' ').trim();
  if (!t) return `Phần ${i + 1}`;
  return t.length > 38 ? t.slice(0, 36).trimEnd() + '…' : t;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isOverlay(el: Element) {
  const cs = getComputedStyle(el);
  return cs.position === 'fixed' || cs.position === 'absolute' || cs.display === 'none';
}

/** Đi xuống qua các lớp chỉ có 1 con, trả về chuỗi lớp bọc và phần tử có ≥2 khối con. */
function findSplit(
  el: HTMLElement,
  stackedVertically = false
): { chain: HTMLElement[]; container: HTMLElement } | null {
  const chain: HTMLElement[] = [el];
  let cur: HTMLElement = el;
  for (let depth = 0; depth < 6; depth++) {
    const kids = Array.from(cur.children).filter((c): c is HTMLElement => c instanceof HTMLElement && !isOverlay(c));
    if (kids.length >= 2) {
      if (!stackedVertically || kids.length > 6) return { chain, container: cur };
      // Chỉ tách khi các khối con xếp chồng theo chiều dọc (không tách cột/lưới nằm ngang)
      const rects = kids.map((k) => k.getBoundingClientRect()).filter((r) => r.height > 0);
      const vertical = rects.every((r, i) => i === 0 || r.top >= rects[i - 1].bottom - 4);
      return vertical && rects.length >= 2 ? { chain, container: cur } : null;
    }
    if (kids.length !== 1) return null;
    cur = kids[0];
    chain.push(cur);
  }
  return null;
}

export default function Ring3D({
  children,
  mode = 'direct',
  labels,
  pageLabel,
}: {
  children: ReactNode;
  mode?: 'direct' | 'inner';
  labels?: string[];
  pageLabel?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const directRootRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  const facesRef = useRef<HTMLElement[]>([]);
  const turnRef = useRef(0);
  const busyRef = useRef(false);

  const [count, setCount] = useState(0);
  const [active, setActive] = useState(0);
  const [names, setNames] = useState<string[]>([]);

  const setActiveFace = useCallback((idx: number) => {
    facesRef.current.forEach((f, i) => f.toggleAttribute('data-active', i === idx));
    setActive(idx);
  }, []);

  /** Dựng lại toàn bộ vòng: chọn khung, đo, thu nhỏ cho vừa, tính bán kính. */
  const build = useCallback(() => {
    const root = rootRef.current;
    if (!root || busyRef.current) return;
    busyRef.current = true;

    const prevFaces = facesRef.current;
    const prevN = prevFaces.length;
    const prevActive = prevN ? prevFaces[((turnRef.current % prevN) + prevN) % prevN] : null;
    const vw = window.innerWidth;
    const mobile = vw < 768;
    const H = Math.max(420, window.innerHeight - HEADER_SPACE - BAR_SPACE);
    const W = mobile ? vw - 24 : Math.min(1180, vw - (vw >= 1024 ? 190 : 48));
    const sMin = mobile ? 0.5 : 0.56;

    // Xoá đánh dấu cũ
    root.querySelectorAll('[data-ring-face]').forEach((f) => {
      f.removeAttribute('data-ring-face');
      f.removeAttribute('data-active');
      f.removeAttribute('data-short');
    });
    root.querySelectorAll('[data-ring-contents]').forEach((f) => f.removeAttribute('data-ring-contents'));

    if (labels) {
      Array.from(root.children).forEach((c, i) => {
        if (labels[i]) c.setAttribute('data-ring-label', labels[i]);
      });
    }
    root.setAttribute('data-measure', '');
    root.style.setProperty('--W', `${W}px`);
    root.style.setProperty('--H', `${H}px`);

    const measure = (el: HTMLElement, width: number) => {
      el.style.setProperty('--fw', `${width}px`);
      el.setAttribute('data-ring-face', '');
      return el.offsetHeight;
    };

    // Chọn khung: khối nào quá cao (> 1.35 màn hình) thì tách thành các khối con
    const faces: HTMLElement[] = [];
    const collect = (container: HTMLElement, depth: number) => {
      const kids = Array.from(container.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && !isOverlay(c)
      );
      for (const k of kids) {
        const h = measure(k, W);
        k.removeAttribute('data-ring-face');
        // Chỉ tách khi thu nhỏ tối đa vẫn không vừa một màn hình
        if (h * sMin > H && depth < 2 && !k.matches('#hero, [data-no-split]') && !k.querySelector(':scope > #hero')) {
          const split = findSplit(k, true);
          if (split) {
            split.chain.forEach((c) => c.setAttribute('data-ring-contents', ''));
            collect(split.container, depth + 1);
            continue;
          }
        }
        faces.push(k);
      }
    };
    collect(root, 0);

    // Thu nhỏ từng khung cho vừa một màn hình
    faces.forEach((f) => {
      f.setAttribute('data-ring-face', '');
      let s = 1;
      for (let k = 0; k < 4; k++) {
        const h = measure(f, W / s);
        const next = Math.min(1, Math.max(sMin, H / h));
        if (Math.abs(next - s) < 0.005) {
          s = next;
          break;
        }
        s = next;
      }
      const natural = measure(f, W / s);
      f.style.setProperty('--s', String(s));
      f.style.setProperty('--fw', `${W / s}px`);
      f.style.setProperty('--fh', `${H / s}px`);
      f.style.setProperty('--fl', `${(W - W / s) / 2}px`);
      f.toggleAttribute('data-short', natural * s < H * 0.6);
    });

    const n = faces.length;
    const step = n ? 360 / n : 0;
    const r = n >= 3 ? W / (2 * Math.tan(Math.PI / n)) : n === 2 ? 2 : 0;
    root.style.setProperty('--step', `${step}deg`);
    root.style.setProperty('--r', `${r}px`);
    faces.forEach((f, i) => f.style.setProperty('--i', String(i)));
    root.removeAttribute('data-measure');

    facesRef.current = faces;
    // Giữ nguyên khung đang xem nếu số khung thay đổi sau khi đo lại
    if (prevActive && n) {
      let idx = faces.indexOf(prevActive);
      if (idx < 0) idx = faces.findIndex((f) => prevActive.contains(f) || f.contains(prevActive));
      if (idx >= 0 && (prevN !== n || idx !== ((turnRef.current % n) + n) % n)) {
        turnRef.current = idx;
        root.setAttribute('data-instant', '');
        root.style.setProperty('--rot', `${-idx * step}deg`);
        void root.offsetHeight;
        root.removeAttribute('data-instant');
      }
    } else if (prevN !== n) {
      root.style.setProperty('--rot', `${-turnRef.current * step}deg`);
    }
    const cur = n ? ((turnRef.current % n) + n) % n : 0;
    faces.forEach((f, i) => f.toggleAttribute('data-active', i === cur));
    setCount(n);
    setActive(cur);
    setNames(
      faces.map((f, i) => {
        const own = f.getAttribute('data-ring-label');
        if (own) return own;
        const h = headingLabel(f, -1);
        if (h !== 'Phần 0') return h;
        const parent = f.parentElement?.closest('[data-ring-label]')?.getAttribute('data-ring-label');
        return parent || `Phần ${i + 1}`;
      })
    );
    busyRef.current = false;
  }, [labels]);

  const rotateTo = useCallback(
    (turn: number, instant = false) => {
      const root = rootRef.current;
      const n = facesRef.current.length;
      if (!root || n < 2) return;
      const stepDeg = 360 / n;
      turnRef.current = turn;
      if (instant || prefersReducedMotion()) root.setAttribute('data-instant', '');
      root.style.setProperty('--rot', `${-turn * stepDeg}deg`);
      if (instant || prefersReducedMotion()) {
        void root.offsetHeight;
        root.removeAttribute('data-instant');
      }
      setActiveFace(((turn % n) + n) % n);
      window.dispatchEvent(new CustomEvent('ring3d:rotated', { detail: turn }));

      const stage = wrapRef.current;
      if (stage) {
        const top = stage.getBoundingClientRect().top + window.scrollY;
        if (Math.abs(window.scrollY - top) > 30 && window.scrollY > top) {
          window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      }
    },
    [setActiveFace]
  );

  const go = useCallback((delta: number) => rotateTo(turnRef.current + delta), [rotateTo]);
  const goIndex = useCallback(
    (idx: number) => {
      const n = facesRef.current.length;
      if (!n) return;
      const cur = ((turnRef.current % n) + n) % n;
      let d = idx - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      if (d) rotateTo(turnRef.current + d);
    },
    [rotateTo]
  );

  // Gắn vòng vào trang và quay vào mỗi khi chuyển trang
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let root: HTMLElement | null = null;
    if (mode === 'direct') root = directRootRef.current;
    else {
      const candidates = Array.from(wrap.querySelectorAll<HTMLElement>('.max-w-7xl'));
      for (const c of candidates) {
        const split = findSplit(c);
        if (split) {
          split.chain.slice(1).forEach((el) => el.setAttribute('data-ring-contents', ''));
          root = split.container === c ? c : split.container;
          // phần bao ngoài khung (section) giữ lại để làm sân khấu
          break;
        }
      }
    }
    if (!root) return;
    rootRef.current = root;
    root.setAttribute('data-ring-root', '');
    // các lớp bọc giữa wrap và root: bỏ hộp để không chiếm chỗ
    let p = root.parentElement;
    const wrappers: HTMLElement[] = [];
    while (p && p !== wrap) {
      if (!Array.from(p.classList).some((c) => c.startsWith('ring3d-'))) {
        p.setAttribute('data-ring-shell', '');
        wrappers.push(p);
      }
      p = p.parentElement;
    }
    turnRef.current = 0;
    build();
    // Quay vào từ bên cạnh
    rotateTo(-1, true);
    requestAnimationFrame(() => requestAnimationFrame(() => rotateTo(0)));

    let t: number | undefined;
    const rebuild = () => {
      window.clearTimeout(t);
      t = window.setTimeout(build, 220);
    };
    window.addEventListener('resize', rebuild);
    // ảnh tải xong làm đổi chiều cao: đo lại
    const onLoad = (e: Event) => {
      if ((e.target as HTMLElement)?.tagName === 'IMG') rebuild();
    };
    root.addEventListener('load', onLoad, true);
    // Theo dõi modal (cửa sổ bật lên) trong khung, và nội dung thay đổi
    const mo = new MutationObserver((muts) => {
      const modal = !!root!.querySelector('.fixed.inset-0');
      root!.toggleAttribute('data-flat', modal);
      if (modal) return;
      // bỏ qua thay đổi chỉ là chữ (ví dụ hiệu ứng gõ chữ ở đầu trang)
      const structural = muts.some((m) =>
        [...Array.from(m.addedNodes), ...Array.from(m.removedNodes)].some((nd) => nd.nodeType === 1)
      );
      if (structural) rebuild();
    });
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      window.removeEventListener('resize', rebuild);
      root?.removeEventListener('load', onLoad, true);
      window.clearTimeout(t);
      root?.removeAttribute('data-ring-root');
      wrappers.forEach((w) => w.removeAttribute('data-ring-shell'));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Phím mũi tên
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (rootRef.current?.hasAttribute('data-flat')) return;
      if ((window as any).__aiuniRobot) return; // robot đang dùng phím mũi tên
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    // Robot đi ra mép màn hình thì đẩy vòng sang khung kế bên
    const onRobot = (e: Event) => {
      if (rootRef.current?.hasAttribute('data-flat')) return;
      go((e as CustomEvent<number>).detail > 0 ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('ring3d:go', onRobot);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('ring3d:go', onRobot);
    };
  }, [go]);

  // Vuốt ngang và cuộn ngang bàn rê
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let sx = 0, sy = 0, tracking = false;
    const ts = (e: TouchEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, iframe, .animate-marquee, [data-no-swipe]')) return;
      tracking = true;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };
    const te = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    };
    let acc = 0, lock = 0;
    const wh = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      const now = Date.now();
      if (now < lock) return;
      acc += e.deltaX;
      if (Math.abs(acc) > 80) {
        go(acc > 0 ? 1 : -1);
        acc = 0;
        lock = now + DURATION * 0.8;
      }
    };
    wrap.addEventListener('touchstart', ts, { passive: true });
    wrap.addEventListener('touchend', te, { passive: true });
    wrap.addEventListener('wheel', wh, { passive: true });
    return () => {
      wrap.removeEventListener('touchstart', ts);
      wrap.removeEventListener('touchend', te);
      wrap.removeEventListener('wheel', wh);
    };
  }, [go]);

  const n = count;
  const prev = n ? names[(active - 1 + n) % n] : '';
  const next = n ? names[(active + 1) % n] : '';

  return (
    <div ref={wrapRef} className="ring3d-wrap">
      <div className="ring3d-scene">
        {mode === 'direct' ? (
          <div className="ring3d-direct-stage">
            <div ref={directRootRef}>{children}</div>
          </div>
        ) : (
          children
        )}
      </div>

      {n >= 2 && (
        <>
          <button type="button" onClick={() => go(-1)} className="ring3d-side ring3d-side-left" aria-label={`Xoay về: ${prev}`}>
            <ChevronLeft className="h-5 w-5 shrink-0" />
            <span className="ring3d-side-label">{prev}</span>
          </button>
          <button type="button" onClick={() => go(1)} className="ring3d-side ring3d-side-right" aria-label={`Xoay tới: ${next}`}>
            <span className="ring3d-side-label">{next}</span>
            <ChevronRight className="h-5 w-5 shrink-0" />
          </button>

          <div className="ring3d-bar-holder">
            <nav className="ring3d-bar" aria-label={pageLabel ? `Các phần của trang ${pageLabel}` : 'Các phần của trang'}>
              <button type="button" onClick={() => go(-1)} className="ring3d-bar-btn" aria-label="Phần trước">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="ring3d-bar-mid">
                <div className="ring3d-bar-title">
                  <span className="ring3d-bar-count">
                    {active + 1}/{n}
                  </span>
                  <span className="truncate">{names[active]}</span>
                </div>
                <div className="ring3d-dots">
                  {names.map((name, i) => (
                    <button
                      key={i}
                      type="button"
                      title={name}
                      aria-label={name}
                      aria-current={i === active}
                      onClick={() => goIndex(i)}
                      className={`ring3d-dot ${i === active ? 'is-active' : ''}`}
                    />
                  ))}
                </div>
              </div>
              <button type="button" onClick={() => go(1)} className="ring3d-bar-btn" aria-label="Phần tiếp">
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          </div>
        </>
      )}
    </div>
  );
}
