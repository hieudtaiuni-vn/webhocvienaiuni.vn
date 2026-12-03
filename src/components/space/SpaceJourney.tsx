import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Rocket, Play, Pause, SkipForward, ChevronsDown, Volume2, VolumeX } from 'lucide-react';
import type { JourneyState } from './SpaceScene';
import { spaceAudio } from './spaceAudio';

const SpaceScene = lazy(() => import('./SpaceScene'));

/**
 * Trải nghiệm bay tàu con thoi mở đầu cho AIUNI — viết lại theo phong cách trunghieuai.io.vn (Ver 4):
 * - 13 chặng hành trình từ Dải Thiên Hà → Mặt Trời → 8 Hành tinh → Mặt Trăng → Trái Đất → Trạm ISS AIUNI
 * - Toàn bộ nội dung sử dụng dữ liệu thật của Học viện Công nghệ AIUNI (src/data.ts & StationHub.tsx)
 * - Đổi chiều bay (cuộn ngược / phím ↓) kích hoạt cú đảo vòng quay đầu vật lý 180° nghiêng cánh
 * - Cập bến neo đậu trước Trạm ISS, chờ nhấn phím SPACE (hoặc bấm nút) để mở khoang quan sát AIUNI
 */

const CHAPTERS = [
  {
    at: 0,
    kicker: 'HỌC VIỆN AIUNI · DẢI THIÊN HÀ (MILKY WAY)',
    title: 'Hành trình vào Kỷ nguyên Trí tuệ Nhân tạo',
    text: 'Cuộn chuột hoặc bấm ↑ để lái tàu con thoi NASA bay xuyên Dải Thiên Hà, qua Mặt Trời, 8 hành tinh, Mặt Trăng, Trái Đất rồi cập bến Trạm AIUNI.',
  },
  {
    at: 0.06,
    kicker: 'DẢI THIÊN HÀ (MILKY WAY) · CHẶNG 01/11',
    title: 'Khởi hành từ Dải Thiên Hà Tri thức AIUNI',
    text: 'Học viện đào tạo, nghiên cứu và ứng dụng Trí tuệ nhân tạo tại Việt Nam — kết nối 10K+ học viên và 100+ doanh nghiệp hợp tác.',
  },
  {
    at: 0.12,
    kicker: 'MẶT TRỜI (THE SUN) · CHẶNG 02/11',
    title: 'Sứ mệnh Phổ cập AI Toàn dân & AI-First',
    text: 'Tiên phong chương trình đào tạo 1.000 giảng viên GenAI chuyên nghiệp, đồng hành cùng phong trào Bình dân học vụ số quốc gia.',
  },
  {
    at: 0.2,
    kicker: 'SAO THỦY (MERCURY) · CHẶNG 03/11',
    title: 'Nhập môn AI & Kỹ nghệ Prompt Thực chiến',
    text: 'Từ khóa AI Basics miễn phí cho mọi người đến Prompt Engineering chuyên sâu — làm chủ ChatGPT, Claude, Midjourney và AI Agents.',
  },
  {
    at: 0.28,
    kicker: 'SAO KIM (VENUS) · CHẶNG 04/11',
    title: 'Hội đồng Cố vấn & Giảng viên Hàng đầu',
    text: 'Quy tụ chuyên gia từ Stanford, MIT CSAIL, Vector Institute, Max Planck, AI Singapore cùng các nhà khoa học đầu ngành Việt Nam.',
  },
  {
    at: 0.36,
    kicker: 'SAO HỎA (MARS) · CHẶNG 05/11',
    title: 'Ba Quỹ đạo Đào tạo Trọng tâm',
    text: 'Khối Hành chính công · Khối Giáo dục & STEM · Khối Doanh nghiệp — lộ trình chuẩn hóa từ tư duy số đến tự động hóa quy trình.',
  },
  {
    at: 0.45,
    kicker: 'SAO MỘC (JUPITER) · CHẶNG 06/11',
    title: 'Hệ thống Khóa học Chuyên sâu & Thực hành',
    text: 'Từ Machine Learning 101, Deep Learning PyTorch/LoRA đến AI for Business — 95% học viên tốt nghiệp bàn giao sản phẩm chạy thật.',
  },
  {
    at: 0.54,
    kicker: 'SAO THỔ (SATURN) · CHẶNG 07/11',
    title: 'Hệ sinh thái Sản phẩm AIUNI Labs',
    text: 'AI Gate, EduAI, EduAI Kids, LMS tích hợp AI, Kính AI thông minh, Loa phiên dịch đa ngôn ngữ và Chatbot chuyên sâu theo ngành.',
  },
  {
    at: 0.63,
    kicker: 'SAO THIÊN VƯƠNG (URANUS) · CHẶNG 08/11',
    title: 'Học tập Thực hành — Truy cập Trọn đời',
    text: 'Lấy thực hành làm gốc trên hạ tầng GPU AIUNI; giáo án và video bài giảng cập nhật miễn phí trọn đời với đánh giá 4.9★ hài lòng.',
  },
  {
    at: 0.72,
    kicker: 'SAO HẢI VƯƠNG (NEPTUNE) · CHẶNG 09/11',
    title: 'Mạng lưới Đối tác & Hợp tác Quốc tế',
    text: 'Đồng hành cùng VNPT, Agribank, Vietnam Airlines, CMC, ĐHQGHN, FPT, Phenikaa và hợp tác quốc tế AIUNI × ISODS, Keiser University, CCC.',
  },
  {
    at: 0.81,
    kicker: 'MẶT TRĂNG (THE MOON) · CHẶNG 10/11',
    title: 'Truyền thông, Sách trắng & Tri thức AI',
    text: 'Dấu ấn trên VTV1, VTV2, HTV1, Bộ KH&CN, Báo Nhân Dân cùng hệ thống Báo cáo chuyển đổi số AI và Tin tức chuyên sâu AIUNI.',
  },
  {
    at: 0.9,
    kicker: 'TRÁI ĐẤT (EARTH) · CHẶNG 11/11',
    title: 'Đưa Trí tuệ Nhân tạo vào Thực tiễn Việt Nam',
    text: 'Trở về hành tinh xanh — kết nối Viện Đổi mới Sáng tạo Quốc Gia, 25 Lê Thánh Tông, Hà Nội và cộng đồng AI trên khắp cả nước.',
  },
  {
    at: 0.985,
    kicker: 'ĐÃ CẬP BẾN · TRẠM KHÔNG GIAN AIUNI (ISS)',
    title: 'Sẵn sàng vào Trạm Không gian AIUNI',
    text: 'Tàu con thoi đã hoàn tất trọn hành trình Dải Thiên Hà & Hệ Mặt Trời, neo đậu trước cửa trạm ISS. Nhấn phím SPACE để vào trạm!',
  },
];

const SESSION_KEY = 'aiuni-journey-done';

function readDone() {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export default function SpaceJourney() {
  const [done, setDone] = useState<boolean>(() => readDone());
  const [chapter, setChapter] = useState(0);
  const [auto, setAuto] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => spaceAudio.isMuted());
  const [lite] = useState(() => window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4);

  // v4.7/v4.8: màn hình chờ tải mô hình & khởi tạo trước shader (space:warm)
  const [load, setLoad] = useState({ progress: 0, done: false });
  const [loaderGone, setLoaderGone] = useState(false);
  useEffect(() => {
    let warm = false;
    let last = { progress: 0, done: false };
    const apply = () => setLoad({ progress: last.done && !warm ? 99 : last.progress, done: last.done && warm });
    const on = (e: Event) => {
      last = (e as CustomEvent<{ progress: number; done: boolean }>).detail;
      apply();
    };
    const onWarm = () => {
      warm = true;
      apply();
    };
    window.addEventListener('space:progress', on);
    window.addEventListener('space:warm', onWarm);
    const t = window.setTimeout(() => setLoad((l) => ({ ...l, done: true })), 20000);
    return () => {
      window.removeEventListener('space:progress', on);
      window.removeEventListener('space:warm', onWarm);
      window.clearTimeout(t);
    };
  }, []);
  useEffect(() => {
    if (!load.done) return;
    const t = window.setTimeout(() => setLoaderGone(true), 700);
    return () => window.clearTimeout(t);
  }, [load.done]);

  const [atDock, setAtDock] = useState(false);
  const dockRef = useRef(false);
  const dockedAtRef = useRef(0);
  const state = useRef<JourneyState>({
    p: done ? 1 : 0,
    arrived: done,
    docked: false,
    dir: 1,
    turning: false,
    resetAt: 0,
    orbit: 0,
    dest: -1,
  });
  const target = useRef(done ? 1 : 0);
  const barRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);
  const autoRef = useRef(false);
  const doneRef = useRef(done);

  const setAutoFly = useCallback((on: boolean) => {
    if (on && dockRef.current && state.current.dir > 0) return;
    autoRef.current = on;
    setAuto(on);
  }, []);

  const setDocked = useCallback(
    (on: boolean) => {
      if (dockRef.current === on) return;
      dockRef.current = on;
      state.current.docked = on;
      if (on) {
        dockedAtRef.current = performance.now();
        setAutoFly(false);
        spaceAudio.playDockLock();
      }
      setAtDock(on);
      if (hintRef.current) {
        hintRef.current.textContent = on
          ? 'Đã cập bến ISS · Nhấn SPACE để vào trạm AIUNI'
          : 'Cuộn hoặc nhấn ↑ để bay tiếp · ↓ đảo vòng quay lại';
      }
    },
    [setAutoFly]
  );

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    dockRef.current = false;
    setAutoFly(false);
    setAtDock(false);
    spaceAudio.playAirlockEnter();
    state.current.arrived = true;
    state.current.docked = false;
    state.current.turning = false;
    state.current.dir = 1;
    state.current.p = 1;
    setDone(true);
    window.scrollTo({ top: 0 });
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      /* bỏ qua */
    }
  }, [setAutoFly]);

  const restart = useCallback(() => {
    doneRef.current = false;
    dockRef.current = false;
    target.current = 0;
    setAutoFly(false);
    setAtDock(false);
    setChapter(0);
    state.current.arrived = false;
    state.current.docked = false;
    state.current.turning = false;
    state.current.dir = 1;
    state.current.p = 0;
    state.current.resetAt = performance.now();
    spaceAudio.unlock();
    spaceAudio.fadeInFlight();
    setDone(false);
    window.scrollTo({ top: 0 });
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* bỏ qua */
    }
  }, [setAutoFly]);

  // Ẩn/hiện website theo trạng thái hành trình (useJourneyOn theo dõi thuộc tính này để dừng robot khi đang bay)
  useEffect(() => {
    document.body.dataset.journey = done ? 'off' : 'on';
    return () => {
      delete document.body.dataset.journey;
    };
  }, [done]);

  // Xoay khung / chọn khoang trên website thì camera bay tới hành tinh tương ứng
  useEffect(() => {
    const onRot = (e: Event) => {
      state.current.orbit = (e as CustomEvent<number>).detail * 0.45;
    };
    const onDest = (e: Event) => {
      state.current.dest = (e as CustomEvent<number>).detail;
    };
    window.addEventListener('ring3d:rotated', onRot);
    window.addEventListener('space:dest', onDest);
    return () => {
      window.removeEventListener('ring3d:rotated', onRot);
      window.removeEventListener('space:dest', onDest);
    };
  }, []);

  // Điều khiển bay (cuộn chuột / vuốt / phím) — tự đảo vòng quay đầu vật lý 180° khi đổi chiều
  useEffect(() => {
    if (done) return;

    const stepP = (delta: number) => {
      spaceAudio.unlock();
      spaceAudio.fadeInFlight();
      const st = state.current;
      if (delta < 0 && st.p <= 0.015 && target.current <= 0.015) return;
      if (delta > 0.0005 && st.dir !== 1) {
        st.dir = 1;
        target.current = Math.max(target.current, st.p);
      } else if (delta < -0.0005 && st.dir !== -1) {
        st.dir = -1;
        target.current = Math.min(target.current, st.p);
      }
      target.current = Math.min(1, Math.max(0, target.current + delta));
      if (target.current < 0.985 && dockRef.current) setDocked(false);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setAutoFly(false);
      stepP((e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY) * 0.00018);
    };

    let ty = 0;
    const onTs = (e: TouchEvent) => {
      ty = e.touches[0].clientY;
    };
    const onTm = (e: TouchEvent) => {
      const y = e.touches[0].clientY;
      stepP((ty - y) * 0.00075);
      ty = y;
      setAutoFly(false);
      if (e.cancelable) e.preventDefault();
    };

    const onKey = (e: KeyboardEvent) => {
      const st = state.current;
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        spaceAudio.unlock();
        spaceAudio.fadeInFlight();
        if (dockRef.current) {
          if (performance.now() - dockedAtRef.current > 220) finish();
        } else {
          setAutoFly(!autoRef.current);
        }
      } else if (e.key === 'Enter' && dockRef.current) {
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - dockedAtRef.current > 220) finish();
      } else if (['ArrowUp', 'PageDown', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        const wasReversed = st.dir === -1;
        st.dir = 1;
        if (wasReversed) {
          // Neo targetP theo vị trí hiện tại để tàu bay tiến mượt ngay sau cú đảo vòng 180°
          target.current = Math.min(1, st.p + (autoRef.current ? 0.01 : 0.038));
        } else if (autoRef.current) {
          target.current = Math.min(1, target.current + 0.024);
        } else {
          stepP(0.028);
        }
      } else if (['ArrowDown', 'PageUp', 'ArrowLeft'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (st.p <= 0.012 && !autoRef.current) return;
        const wasForward = st.dir === 1;
        st.dir = -1;
        if (dockRef.current) setDocked(false);
        if (wasForward) {
          // Neo targetP theo vị trí hiện tại để tàu bay ngược hướng mũi ngay sau cú đảo vòng 180°
          target.current = Math.max(0, st.p - (autoRef.current ? 0.01 : 0.038));
        } else if (autoRef.current) {
          target.current = Math.max(0, target.current - 0.024);
        } else {
          stepP(-0.028);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTs, { passive: true });
    window.addEventListener('touchmove', onTm, { passive: false });
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTs);
      window.removeEventListener('touchmove', onTm);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [done, finish, setAutoFly, setDocked]);

  // Vòng lặp làm mượt tiến độ, cập nhật chặng & trạng thái neo đậu trước Trạm ISS
  useEffect(() => {
    if (done) return;
    let raf = 0;
    let last = performance.now();
    let lastCh = -1;
    let prevP = state.current.p;
    let wasTurning = false;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = state.current;

      if (st.turning && !wasTurning) {
        spaceAudio.playUTurnWhoosh();
      }
      wasTurning = st.turning;

      // Tạm dừng tiến độ quỹ đạo trong 1.25 giây tàu đang lượn vòng quay đầu 180°
      if (!st.turning) {
        // ~62 giây cho trọn hành trình Dải Thiên Hà → Mặt Trời → 8 Hành tinh → Mặt Trăng → Trái Đất → ISS
        if (autoRef.current && !dockRef.current) {
          target.current = Math.min(1, Math.max(0, target.current + dt * 0.016 * st.dir));
          if (st.dir < 0 && target.current <= 0.001) {
            target.current = 0;
            setAutoFly(false);
          }
        }
        const pSmooth = 1 - Math.exp(-4.2 * dt);
        st.p += (target.current - st.p) * pSmooth;
      }

      const clampedP = Math.min(1, Math.max(0, st.p));
      const speed = Math.abs(clampedP - prevP) / Math.max(dt, 0.001);
      prevP = clampedP;
      spaceAudio.setFlightState(speed, st.turning, dockRef.current);
      if (barRef.current) barRef.current.style.transform = `scaleX(${clampedP})`;
      if (pctRef.current) pctRef.current.textContent = `${Math.round(clampedP * 100)}%`;

      let ch = 0;
      CHAPTERS.forEach((c, i) => {
        if (clampedP >= c.at) ch = i;
      });
      if (ch !== lastCh) {
        if (lastCh >= 0 && ch > 0) spaceAudio.playChapterChime(ch);
        lastCh = ch;
        setChapter(ch);
      }

      if (hintRef.current && !dockRef.current) {
        hintRef.current.textContent = st.turning
          ? 'Tàu con thoi đang đảo vòng quay đầu...'
          : st.dir < 0
            ? 'Đang bay ngược về điểm xuất phát · Nhấn ↑ để quay đầu bay tiến'
            : 'Cuộn hoặc nhấn ↑ để bay tiếp · ↓ đảo vòng quay lại';
      }

      // Cập bến trước Trạm ISS — dừng neo đậu, không tự vào, chờ người dùng nhấn SPACE
      if (st.dir > 0 && clampedP >= 0.992 && target.current >= 0.995) {
        st.p = 1;
        if (barRef.current) barRef.current.style.transform = 'scaleX(1)';
        if (pctRef.current) pctRef.current.textContent = '100%';
        setDocked(true);
        if (lastCh !== CHAPTERS.length - 1) {
          lastCh = CHAPTERS.length - 1;
          setChapter(CHAPTERS.length - 1);
        }
      } else if (clampedP < 0.975 && dockRef.current) {
        setDocked(false);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [done, setAutoFly, setDocked]);

  const c = CHAPTERS[chapter];

  return createPortal(
    <>
      <div className="space-canvas" aria-hidden="true">
        <Suspense fallback={null}>
          <SpaceScene state={state} lite={lite} />
        </Suspense>
      </div>

      {!loaderGone && (
        <div
          className={`space-loader ${load.done ? 'is-done' : ''}`}
          role="progressbar"
          aria-valuenow={Math.round(load.progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Đang tải cảnh vũ trụ AIUNI"
        >
          <div className="space-loader-box">
            <div className="space-loader-brand">AIUNI</div>
            <div className="space-loader-sub">Đang chuẩn bị tàu con thoi</div>
            <div className="space-loader-track">
              <div className="space-loader-bar" style={{ transform: `scaleX(${Math.max(0.04, load.progress / 100)})` }} />
            </div>
            <div className="space-loader-pct">{Math.round(load.progress)}%</div>
          </div>
        </div>
      )}

      {!done && (
        <div className="space-overlay" role="region" aria-label="Hành trình vào hệ sinh thái Học viện AIUNI">
          <div className="space-top">
            <div className="space-brand">
              <span className="space-brand-mark">AIUNI</span>
              <span className="space-brand-sub">AI · Technology · Space Academy</span>
            </div>
            <div className="space-top-actions">
              <button
                type="button"
                className="space-skip"
                onClick={() => {
                  const nextMuted = spaceAudio.toggleMute();
                  setMuted(nextMuted);
                  if (!nextMuted) spaceAudio.fadeInFlight();
                }}
                aria-label={muted ? 'Bật âm thanh vũ trụ' : 'Tắt âm thanh vũ trụ'}
                title={muted ? 'Bật âm thanh vũ trụ' : 'Tắt âm thanh vũ trụ'}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{muted ? 'Tắt tiếng' : 'Âm thanh'}</span>
              </button>
              <button type="button" className="space-skip" onClick={finish}>
                <span>Bỏ qua, vào trạm</span>
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div key={chapter} className={`space-chapter ${chapter === 0 ? 'is-intro' : ''}`}>
            <span className="space-kicker">{c.kicker}</span>
            <h2 className="space-title">{c.title}</h2>
            <p className="space-text">{c.text}</p>
            {chapter === 0 && !atDock && (
              <button
                type="button"
                className="space-start"
                onClick={() => {
                  spaceAudio.unlock();
                  spaceAudio.fadeInFlight();
                  state.current.dir = 1;
                  setAutoFly(true);
                }}
              >
                <Rocket className="h-5 w-5" />
                <span>Bắt đầu hành trình</span>
              </button>
            )}
            {atDock && (
              <button type="button" className="space-enter-btn" onClick={finish}>
                <Rocket className="h-4 w-4" />
                <span>Nhấn</span>
                <kbd>SPACE</kbd>
                <span>để vào Trạm AIUNI →</span>
              </button>
            )}
          </div>

          <div className="space-bottom">
            <div className="space-hint">
              <ChevronsDown className="h-4 w-4 space-bounce" />
              <span ref={hintRef}>Cuộn hoặc nhấn ↑ để bay tiếp · ↓ đảo vòng quay lại</span>
            </div>
            <div className="space-progress">
              <div className="space-progress-track">
                <div ref={barRef} className="space-progress-bar" />
                {CHAPTERS.map((ch, i) => (
                  <span key={i} className={`space-progress-dot ${i <= chapter ? 'is-on' : ''}`} style={{ left: `${ch.at * 100}%` }} />
                ))}
              </div>
              <span ref={pctRef} className="space-pct">
                0%
              </span>
            </div>
            <button
              type="button"
              className="space-auto"
              onClick={() => {
                if (dockRef.current) {
                  finish();
                  return;
                }
                setAutoFly(!auto);
              }}
              aria-label={auto ? 'Tạm dừng tự bay' : 'Tự bay'}
            >
              {auto ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{auto ? 'Tạm dừng' : 'Tự bay'}</span>
            </button>
          </div>
        </div>
      )}

      {done && (
        <button type="button" className="space-replay" onClick={restart} title="Bay lại hành trình vũ trụ">
          <Rocket className="h-4 w-4" />
          <span>Bay lại hành trình</span>
        </button>
      )}
    </>,
    document.body
  );
}
