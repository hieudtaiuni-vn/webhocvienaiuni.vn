import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight, ChevronLeft, ChevronRight, Rocket, Sparkles, GraduationCap, Landmark, School, Building2,
  Cpu, Users, Handshake, Newspaper, Phone, Mail, MapPin, Clock, Star, BookOpen, Orbit,
} from 'lucide-react';
import type { BlogPost, Course } from '../../types';
import HoloRing, { type HoloItem } from './HoloRing';
import { COMPANY_INFO, defaultAdvisors, defaultElitePartners, defaultInternationalCollabs, statistics } from '../../data';

/**
 * Trang chủ kiểu "bản đồ sao": mỗi phần nội dung là một điểm đến trong vũ trụ
 * (trạm ISS, hành tinh). Chọn điểm đến thì tàu bay tới, bảng HUD hiện nội dung gọn.
 */

interface Props {
  courses: Course[];
  blogs: BlogPost[];
  onNavigate: (id: string) => void;
  onOpenCourse: (c: Course) => void;
  onOpenBlog: (b: BlogPost) => void;
  onEnroll: () => void;
  onAdvisor: () => void;
}

const STOPS = [
  { code: 'ISS', body: 'Trạm không gian', label: 'Trạm AIUNI', icon: Orbit },
  { code: 'MARS', body: 'Sao Hỏa', label: 'Đào tạo', icon: GraduationCap },
  { code: 'JUPITER', body: 'Sao Mộc', label: 'Khóa học', icon: BookOpen },
  { code: 'SATURN', body: 'Sao Thổ', label: 'Hệ sinh thái AI', icon: Cpu },
  { code: 'VENUS', body: 'Sao Kim', label: 'Cố vấn', icon: Users },
  { code: 'NEPTUNE', body: 'Sao Hải Vương', label: 'Đối tác', icon: Handshake },
  { code: 'MOON', body: 'Mặt Trăng', label: 'Tin tức', icon: Newspaper },
  { code: 'EARTH', body: 'Trái Đất', label: 'Liên hệ', icon: Phone },
];

const TRACKS = [
  { icon: Landmark, name: 'Khối Hành chính công', topics: ['Tăng hiệu suất công vụ', 'AI trong hành chính', 'Chiến lược chuyển đổi số', 'An toàn dữ liệu'] },
  { icon: School, name: 'Khối Giáo dục', topics: ['GenAI trong giảng dạy', 'Slide & học liệu số', 'Tư duy số', 'AI cho nghiên cứu'] },
  { icon: Building2, name: 'Khối Doanh nghiệp', topics: ['AI Automation đa kênh', 'Marketing AI', 'Phân tích dữ liệu', 'Trợ lý AI nội bộ'] },
];

const PRODUCTS = [
  { name: 'AI Gate', desc: 'Quản trị & tự động hoá doanh nghiệp' },
  { name: 'EduAI', desc: 'Giải pháp giáo dục số tích hợp' },
  { name: 'EduAI Kids', desc: 'Phát triển tư duy cho trẻ em' },
  { name: 'LMS tích hợp AI', desc: 'Quản lý học trực tuyến thông minh' },
  { name: 'Kính AI thông minh', desc: 'Nhận diện, dịch văn bản tức thì' },
  { name: 'Loa phiên dịch AI', desc: 'Chuyển ngữ hai chiều độ trễ thấp' },
  { name: 'Phiên dịch đa ngôn ngữ', desc: 'Thông dịch song song 15 thứ tiếng' },
  { name: 'Chatbot chuyên sâu', desc: 'Dịch thuật & trợ lý theo ngành' },
];

const EVENTS = [
  'Tập huấn AI cho địa phương & cán bộ UBND',
  'Đào tạo 1000 giảng viên GenAI nòng cốt',
  'Cuộc thi AI Challenge cho sinh viên miền Bắc',
];

const PILLARS = ['Giáo dục', 'Công nghệ', 'Doanh nghiệp', 'Chuyển đổi số', 'Đổi mới sáng tạo'];

function splitTitle(t: string) {
  const m = t.match(/^(.*?)\s*\((.*)\)\s*$/);
  return m ? { vi: m[2], en: m[1] } : { vi: t, en: '' };
}

function initials(name: string) {
  const parts = name.replace(/^(TS\.|PGS\.|MSc\.|MBA\.|Dr\.|Prof\.|h\.c\.)\s*/g, '').split(/\s+/).filter((p) => !/\.$/.test(p));
  return (parts[0]?.[0] || '') + (parts[parts.length - 1]?.[0] || '');
}

const fmtPrice = (n: number) => (n === 0 ? 'Miễn phí' : `${n.toLocaleString('vi-VN')}đ`);

const KEY = 'aiuni-v4-stop';

export default function StationHub({ courses, blogs, onNavigate, onOpenCourse, onOpenBlog, onEnroll, onAdvisor }: Props) {
  const [idx, setIdx] = useState(() => {
    try {
      const v = Number(sessionStorage.getItem(KEY));
      return v >= 0 && v < STOPS.length ? v : 0;
    } catch {
      return 0;
    }
  });
  const lock = useRef(0);
  const first = useRef(idx);
  const movedRef = useRef(false);
  if (idx !== first.current) movedRef.current = true;
  const moved = movedRef.current;
  const acc = useRef(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const go = useCallback((d: number) => {
    setIdx((i) => (i + d + STOPS.length) % STOPS.length);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('space:dest', { detail: idx }));
    try {
      sessionStorage.setItem(KEY, String(idx));
    } catch {
      /* bỏ qua */
    }
    panelRef.current?.scrollTo({ top: 0 });
  }, [idx]);
  useEffect(() => () => void window.dispatchEvent(new CustomEvent('space:dest', { detail: -1 })), []);

  // Đo chiều cao thanh menu để bảng HUD nằm ngay dưới
  useEffect(() => {
    const set = () => {
      const h = document.getElementById('main-header')?.getBoundingClientRect().height || 80;
      document.documentElement.style.setProperty('--hub-top', `${Math.round(h)}px`);
    };
    set();
    window.addEventListener('resize', set);
    const t = window.setTimeout(set, 800);
    return () => {
      window.removeEventListener('resize', set);
      window.clearTimeout(t);
    };
  }, []);

  // Vừa cập bến sau hành trình: về khoang trạm, chặn cuộn quán tính một lúc
  useEffect(() => {
    const mo = new MutationObserver(() => {
      if (document.body.dataset.journey === 'off') {
        lock.current = performance.now() + 1800;
        setIdx(0);
      }
    });
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-journey'] });
    return () => mo.disconnect();
  }, []);

  // Cuộn / phím / vuốt / robot để bay giữa các điểm đến
  useEffect(() => {
    const blocked = () =>
      document.body.dataset.journey === 'on' || !!document.querySelector('.fixed.inset-0');
    const step = (d: number) => {
      const now = performance.now();
      if (now < lock.current) return;
      lock.current = now + 900;
      go(d);
    };
    const onWheel = (e: WheelEvent) => {
      if (blocked()) return;
      const panel = panelRef.current;
      const t = e.target as Node;
      if (panel && panel.contains(t)) {
        const canDown = panel.scrollTop + panel.clientHeight < panel.scrollHeight - 2;
        const canUp = panel.scrollTop > 2;
        if ((e.deltaY > 0 && canDown) || (e.deltaY < 0 && canUp)) return;
      }
      e.preventDefault();
      acc.current += e.deltaY;
      if (Math.abs(acc.current) > 50) {
        step(acc.current > 0 ? 1 : -1);
        acc.current = 0;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (blocked() || (window as unknown as { __aiuniRobot?: boolean }).__aiuniRobot) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      // v4.3: mũi tên LÊN = bay tới khoang kế tiếp, XUỐNG = quay lại khoang trước
      if (['ArrowRight', 'ArrowUp', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        step(1);
      } else if (['ArrowLeft', 'ArrowDown', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        step(-1);
      }
    };
    let sx = 0;
    let sy = 0;
    const onTs = (e: TouchEvent) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };
    const onTe = (e: TouchEvent) => {
      if (blocked()) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if ((e.target as HTMLElement)?.closest?.('.holo-stage')) return;
      if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.2) step(dy < 0 ? 1 : -1);
      else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx < 0 ? 1 : -1);
    };
    const onRobot = (e: Event) => step((e as CustomEvent<number>).detail > 0 ? 1 : -1);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('touchstart', onTs, { passive: true });
    window.addEventListener('touchend', onTe, { passive: true });
    window.addEventListener('ring3d:go', onRobot);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTs);
      window.removeEventListener('touchend', onTe);
      window.removeEventListener('ring3d:go', onRobot);
    };
  }, [go]);

  const stop = STOPS[idx];
  const next = STOPS[(idx + 1) % STOPS.length];
  const prev = STOPS[(idx - 1 + STOPS.length) % STOPS.length];

  const holoCourses: HoloItem[] = courses.slice(0, 8).map((c) => {
    const t = splitTitle(c.title);
    return { key: c.id, title: t.vi, sub: `${c.duration} · ${c.lessonsCount} bài`, meta: fmtPrice(c.discountPrice ?? c.price), badge: `★ ${c.rating}`, onClick: () => onOpenCourse(c) };
  });

  const M: { title: string; lines: React.ReactNode[]; action: { label: string; run: () => void }; holo?: React.ReactNode }[] = [
    {
      title: 'Trạm không gian AIUNI',
      lines: [
        'Học viện đào tạo, nghiên cứu và ứng dụng Trí tuệ nhân tạo tại Việt Nam.',
        'Xây dựng hệ sinh thái AI cho giáo dục, doanh nghiệp và cộng đồng.',
        'Lấy thực hành làm gốc: mỗi buổi học đi kèm một dự án thật.',
      ],
      action: { label: 'Đăng ký học', run: onEnroll },
      holo: (
        <div className="holo-stats">
          {statistics.map((st) => (
            <div key={st.label} className="holo-stat">
              <span>{st.value}</span>
              <small>{st.label}</small>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Ba quỹ đạo đào tạo',
      lines: TRACKS.map((t) => (
        <span key={t.name}>
          <b>{t.name}:</b> {t.topics.slice(0, 3).join(', ')}.
        </span>
      )),
      action: { label: 'Mở khoang Đào tạo', run: () => onNavigate('training') },
      holo: (
        <div className="holo-stats is-3">
          {TRACKS.map((t) => (
            <div key={t.name} className="holo-stat">
              <t.icon className="h-7 w-7" />
              <small>{t.name}</small>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Khóa học nổi bật',
      lines: ['Từ nhập môn cho mọi người đến huấn luyện mô hình chuyên sâu.', 'Có khóa miễn phí cho người mới bắt đầu.', 'Bấm thẻ đang xoay phía trước để xem giáo trình từng tuần.'],
      action: { label: 'Xem tất cả khóa học', run: () => onNavigate('training') },
      holo: <HoloRing label="Khóa học" items={holoCourses} />,
    },
    {
      title: 'Hệ sinh thái AI',
      lines: ['Phần mềm và thiết bị do AIUNI Lab nghiên cứu.', 'Phục vụ doanh nghiệp, nhà trường và đời sống.', 'Từ nền tảng quản trị đến kính và loa phiên dịch AI.'],
      action: { label: 'Khám phá hệ sinh thái', run: () => onNavigate('ecosystem') },
      holo: <HoloRing label="Sản phẩm" items={PRODUCTS.map((p) => ({ key: p.name, title: p.name, sub: p.desc, onClick: () => onNavigate('ecosystem') }))} />,
    },
    {
      title: 'Cố vấn & đội ngũ',
      lines: ['Chuyên gia trong nước và quốc tế.', 'Giàu kinh nghiệm thực chiến về AI, dữ liệu và chuyển đổi số.', 'Đồng hành cùng học viên trên suốt hành trình.'],
      action: { label: 'Xem hồ sơ cố vấn', run: () => onNavigate('advisors') },
      holo: <HoloRing label="Cố vấn" items={defaultAdvisors.map((a) => ({ key: a.id, title: a.name, sub: a.role, badge: initials(a.name), onClick: () => onNavigate('advisors') }))} />,
    },
    {
      title: 'Đối tác & hợp tác',
      lines: ['Doanh nghiệp lớn, trường đại học và tổ chức quốc tế.', `Cùng ${defaultInternationalCollabs.length} đối tác hợp tác quốc tế.`, 'Cùng nhau đưa AI vào thực tiễn Việt Nam.'],
      action: { label: 'Xem đối tác', run: () => onNavigate('partners') },
      holo: <HoloRing label="Đối tác" items={defaultElitePartners.map((p) => ({ key: p.id, title: p.name, sub: p.desc, onClick: () => onNavigate('partners') }))} />,
    },
    {
      title: 'Tin tức & sự kiện',
      lines: ['Bài viết mới về Generative AI, trợ lý AI và Prompt.', ...EVENTS.slice(0, 2).map((e) => `Sự kiện: ${e}.`)],
      action: { label: 'Mở khoang Tin tức', run: () => onNavigate('news') },
      holo: (
        <HoloRing
          label="Tin tức"
          items={[
            ...blogs.slice(0, 3).map((b) => ({ key: b.id, title: b.title, sub: `${b.date} · ${b.author}`, badge: 'Bài viết', onClick: () => onOpenBlog(b) })),
            ...EVENTS.map((e) => ({ key: e, title: e, badge: 'Sự kiện', onClick: () => onNavigate('news') })),
          ]}
        />
      ),
    },
    {
      title: 'Liên lạc mặt đất',
      lines: [
        <span key="a"><MapPin className="h-4 w-4 hub-ic inline" /> {COMPANY_INFO.address}</span>,
        <a key="p" href={`tel:${COMPANY_INFO.phone.replace(/\s/g, '')}`}><Phone className="h-4 w-4 hub-ic inline" /> {COMPANY_INFO.phone}</a>,
        <a key="m" href={`mailto:${COMPANY_INFO.email}`}><Mail className="h-4 w-4 hub-ic inline" /> {COMPANY_INFO.email}</a>,
        <span key="c"><Clock className="h-4 w-4 hub-ic inline" /> Thứ 2 – Chủ nhật, 08:00 – 22:00</span>,
      ],
      action: { label: 'Gửi yêu cầu tư vấn', run: () => onNavigate('contact') },
    },
  ];
  const mod = M[idx];

  return (
    <div className={`hub ${moved ? 'has-moved' : ''}`} role="region" aria-label="Bản đồ sao AIUNI">
      {/* Khoang quan sát: khung cửa kính + cửa hành lang khi chuyển khoang */}
      <div className="cabin" aria-hidden="true">
        <div className="cabin-window" />
        <span className="cabin-strut l" />
        <span className="cabin-strut r" />
        <div key={`door-${idx}`} className="cabin-doors">
          <span className="door l" />
          <span className="door r" />
          <span className="door-label">Hành lang → Khoang {String(idx + 1).padStart(2, '0')} · {stop.label}</span>
        </div>
      </div>

      <div className="cabin-plate" key={`plate-${idx}`}>
        Khoang {String(idx + 1).padStart(2, '0')} · {stop.label}
      </div>

      <div ref={panelRef} key={idx} className="hub-panel">
        <span className="hub-corner tl" />
        <span className="hub-corner tr" />
        <span className="hub-corner bl" />
        <span className="hub-corner br" />
        <div className="hub-meta">
          <span>Màn hình {String(idx + 1).padStart(2, '0')}/{String(STOPS.length).padStart(2, '0')}</span>
          <span className="hub-meta-dot" />
          <span>Ngoài cửa kính: {stop.body}</span>
        </div>
        <h2 className="hub-title">{mod.title}</h2>
        <ul className="hub-lines">
          {mod.lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
        <div className="hub-actions">
          <button type="button" className="hub-btn is-primary" onClick={mod.action.run}>
            {mod.action.label}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {mod.holo && (
        <div key={`holo-${idx}`} className="hub-holo">
          {mod.holo}
        </div>
      )}

      <div className="hub-target" aria-hidden="true">
        <span className="hub-target-code">{stop.code}</span>
        <span className="hub-target-name">{stop.body}</span>
        <span className="hub-target-lock">Đã khóa mục tiêu · {stop.label}</span>
      </div>

      <nav className="hub-route" aria-label="Các điểm đến">
        <button type="button" className="hub-nav" onClick={() => go(-1)} aria-label={`Về: ${prev.label}`}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="hub-stops">
          {STOPS.map((s, i) => (
            <button
              key={s.code}
              type="button"
              className={`hub-stop ${i === idx ? 'is-on' : ''} ${i < idx ? 'is-past' : ''}`}
              onClick={() => setIdx(i)}
              aria-current={i === idx ? 'step' : undefined}
              title={`${s.label} · ${s.body}`}
            >
              <s.icon className="h-4 w-4" />
              <span>{s.label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="hub-nav" onClick={() => go(1)} aria-label={`Tiếp: ${next.label}`}>
          <ChevronRight className="h-5 w-5" />
        </button>
      </nav>
      <div className="hub-credit">Trạm ISS, tàu con thoi & ảnh hành tinh: NASA 3D Resources · Trái Đất, Mặt Trăng: NASA Blue Marble (qua three.js) · Robot: Unitree G1 © Unitree Robotics (BSD-3) · Mặt Trời, Sao Thủy, Sao Thiên Vương, dải Ngân Hà: dựng mô phỏng</div>
    </div>
  );
}
