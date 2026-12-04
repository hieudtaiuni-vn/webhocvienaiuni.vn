import { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { InternationalCollab, DevelopmentVector } from '../types';
import {
  defaultInternationalCollabs,
  defaultDevelopmentVectors
} from '../data';
import {
  OFFICIAL_AIUNI_PARTNERS,
  PARTNER_CATEGORIES,
  PartnerCategory
} from '../data/partners64';

// Helper to dynamic resolve Lucide icons
function resolveIcon(iconName: string) {
  const IconComp = (Lucide as any)[iconName];
  if (IconComp) return IconComp;
  if (iconName.toLowerCase().includes('network')) return Lucide.Network;
  if (iconName.toLowerCase().includes('landmark')) return Lucide.Landmark;
  if (iconName.toLowerCase().includes('globe')) return Lucide.Globe;
  if (iconName.toLowerCase().includes('building')) return Lucide.Building;
  if (iconName.toLowerCase().includes('award')) return Lucide.Award;
  if (iconName.toLowerCase().includes('compass')) return Lucide.Compass;
  if (iconName.toLowerCase().includes('target')) return Lucide.Target;
  if (iconName.toLowerCase().includes('sparkle')) return Lucide.Sparkles;
  return Lucide.Building;
}

export default function PartnersCollaborations() {
  const PAGE_SIZE = 25; // 5x5 logos fitting cleanly inside 1 Ring3D frame
  const [selectedCategory, setSelectedCategory] = useState<'all' | PartnerCategory>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [isHovered, setIsHovered] = useState<boolean>(false);

  const [internationalCollabs, setInternationalCollabs] = useState<InternationalCollab[]>(() => {
    const local = localStorage.getItem('local_international_collabs');
    return local ? JSON.parse(local) : defaultInternationalCollabs;
  });

  const [developmentVectors, setDevelopmentVectors] = useState<DevelopmentVector[]>(() => {
    const local = localStorage.getItem('local_development_vectors');
    return local ? JSON.parse(local) : defaultDevelopmentVectors;
  });

  const filteredPartners = selectedCategory === 'all'
    ? OFFICIAL_AIUNI_PARTNERS
    : OFFICIAL_AIUNI_PARTNERS.filter((p) => p.category === selectedCategory);

  const totalPages = Math.max(1, Math.ceil(filteredPartners.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedPartners = filteredPartners.slice(startIdx, startIdx + PAGE_SIZE);

  const handleSelectCategory = (cat: 'all' | PartnerCategory) => {
    setSelectedCategory(cat);
    setCurrentPage(1);
  };

  // Auto-rotate smoothly through the 5x5 logo slides every 4.5s (pauses on hover)
  useEffect(() => {
    if (!autoRotate || isHovered || totalPages <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentPage((prev) => (prev >= totalPages ? 1 : prev + 1));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoRotate, isHovered, totalPages]);

  useEffect(() => {
    const unsubIC = onSnapshot(collection(db, 'international_collabs'), (snap) => {
      const items: InternationalCollab[] = [];
      snap.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as InternationalCollab);
      });
      if (items.length > 0) {
        setInternationalCollabs(items);
        localStorage.setItem('local_international_collabs', JSON.stringify(items));
      } else {
        setInternationalCollabs(defaultInternationalCollabs);
      }
    }, () => { /* keep defaults */ });

    const unsubDV = onSnapshot(collection(db, 'development_vectors'), (snap) => {
      const items: DevelopmentVector[] = [];
      snap.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as DevelopmentVector);
      });
      if (items.length > 0) {
        setDevelopmentVectors(items);
        localStorage.setItem('local_development_vectors', JSON.stringify(items));
      } else {
        setDevelopmentVectors(defaultDevelopmentVectors);
      }
    }, () => { /* keep defaults */ });

    return () => {
      unsubIC();
      unsubDV();
    };
  }, []);

  return (
    <div className="py-10 bg-white shrink-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">

        {/* RING FACE 1: 64 Official Partners, T5G & Press — Auto-Rotating 5x5 Frame */}
        <div
          id="elite-partners-section"
          data-no-split=""
          className="space-y-4"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Compact Unified Header + Filter Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div className="space-y-1 text-left">
              <span className="text-[11px] font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full inline-block">
                Chuỗi Giá Trị Đồng Hành · 64+ Đơn Vị
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                Đối Tác - Khách Hàng & Báo Chí Đồng Hành
              </h2>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {PARTNER_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                    selectedCategory === cat.id
                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Auto-Rotating 5x5 Compact Board (fits 100% cleanly inside 1 Ring3D face) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-sm space-y-3.5">
            <div
              key={`${selectedCategory}-${safePage}`}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 transition-opacity duration-500"
            >
              {pagedPartners.map((partner) => {
                const tileClasses =
                  'group relative bg-white rounded-md border border-sky-300/80 h-[62px] sm:h-[70px] px-2.5 py-1.5 flex items-center justify-center hover:border-[#1E3A8A] hover:shadow-md transition-all duration-200';
                const imgEl = (
                  <img
                    src={partner.logo}
                    alt={partner.name}
                    loading="lazy"
                    className="max-h-[46px] sm:max-h-[54px] max-w-[90%] w-auto h-auto object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                );

                return partner.articleUrl ? (
                  <a
                    key={partner.id}
                    href={partner.articleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`${partner.name} — Bấm để đọc bài viết về AIUNI`}
                    className={tileClasses}
                  >
                    {imgEl}
                    <Lucide.ExternalLink className="h-3 w-3 text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity absolute top-1 right-1" />
                  </a>
                ) : (
                  <div
                    key={partner.id}
                    title={partner.name}
                    className={tileClasses}
                  >
                    {imgEl}
                  </div>
                );
              })}
            </div>

            {/* Unified Carousel Control Bar (Auto-Rotate + Dots + Prev/Next) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
              <div className="flex items-center gap-2.5 text-xs text-slate-500 font-sans">
                {totalPages > 1 && (
                  <button
                    type="button"
                    onClick={() => setAutoRotate((a) => !a)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-[#1E3A8A] cursor-pointer transition-colors"
                    title={autoRotate ? 'Tạm dừng tự xoay' : 'Bật tự xoay'}
                  >
                    {autoRotate ? <Lucide.Pause className="h-3 w-3" /> : <Lucide.Play className="h-3 w-3" />}
                    <span>{autoRotate ? (isHovered ? 'Đang xem' : 'Đang tự xoay') : 'Đã tạm dừng'}</span>
                  </button>
                )}
                <span>
                  Trang <strong className="text-[#1E3A8A]">{safePage}/{totalPages}</strong> ·{' '}
                  <strong>{startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filteredPartners.length)}</strong> / {filteredPartners.length} đơn vị
                </span>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => (p <= 1 ? totalPages : p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-[#1E3A8A] cursor-pointer transition-colors"
                    aria-label="Trang trước"
                  >
                    <Lucide.ChevronLeft className="h-4 w-4" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                    <button
                      key={pg}
                      type="button"
                      onClick={() => setCurrentPage(pg)}
                      className={`h-7 min-w-[28px] px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer border ${
                        pg === safePage
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-[#1E3A8A]'
                      }`}
                    >
                      {pg}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => (p >= totalPages ? 1 : p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-[#1E3A8A] cursor-pointer transition-colors"
                    aria-label="Trang sau"
                  >
                    <Lucide.ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Concise 1-Line Regional Note */}
          <p className="font-sans text-[11px] sm:text-xs text-slate-500 text-center">
            Ngoài ra, AIUNI trực tiếp đào tạo & tư vấn AI cho <strong>T5G (Bộ Y tế)</strong>, Sở Y tế <strong>TP.HCM, Tiền Giang, Kon Tum, Bình Định</strong> và cán bộ các tỉnh <strong>Hà Giang, Hải Phòng, Bắc Ninh, Hà Nội, Hà Tĩnh, Ninh Bình, Quảng Bình...</strong>
          </p>
        </div>

        {/* RING FACE 2: Hợp Tác Quốc Tế */}
        <div id="international-collaborations-section" data-no-split="" className="pt-6 space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-bold text-purple-600 uppercase tracking-widest bg-purple-50 px-3 py-1 rounded-full inline-block">
              Học Thuật Mở Rộng
            </span>
            <h2 className="font-display text-3xl font-extrabold text-gray-900 tracking-tight">
              Liên Minh Hợp Tác Quốc Tế
            </h2>
            <p className="font-sans text-gray-500 text-sm leading-relaxed">
              Các ký kết hợp tác quốc tế nòng cốt thiết lập vị trí dẫn đầu của AIUNI trong việc chuyển giao công nghệ giáo dục số.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {internationalCollabs.map((col) => (
              <div
                key={col.id}
                className={`bg-gradient-to-br ${col.lightBg || 'from-blue-50/50 to-indigo-50/10'} border border-gray-150 rounded-3xl p-6 flex flex-col justify-between hover:shadow-xl transition-all duration-300`}
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <span className={`text-[9px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${col.badgeColor || 'bg-blue-100 text-blue-800'}`}>
                      {col.partner}
                    </span>
                    <h3 className="font-display font-extrabold text-base text-gray-900 leading-snug pt-2">
                      {col.title}
                    </h3>
                    <p className="font-sans text-[11px] text-gray-550 leading-relaxed font-semibold">
                      {col.desc}
                    </p>
                  </div>

                  {/* Bullet listings */}
                  <div className="space-y-2 pt-2 border-t border-gray-100">
                    {(col.bulletins || []).map((bullet, i) => (
                      <div key={i} className="flex items-start space-x-2">
                        <Lucide.CheckCircle className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span className="font-sans text-[11px] text-gray-650 leading-snug">
                          {bullet}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 mt-6 border-t border-gray-100 text-[10px] uppercase font-black text-gray-400 font-sans tracking-wide">
                  Chương trình chuẩn toàn cầu
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RING FACE 3: Định Hướng Phát Triển */}
        <div id="development-vectors-section" data-no-split="" className="pt-6 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-2.5 py-1 rounded-full">
                Tầm Nhìn 2026 - 2030
              </span>
              <h2 className="font-display text-2xl font-extrabold text-gray-900">
                Định Hướng Phát Triển Chiến Lược
              </h2>
            </div>
            <p className="font-sans text-gray-500 text-xs sm:text-sm max-w-sm leading-relaxed">
              Lộ trình nhất quán đưa học viện thành biểu tượng chuyển giao công nghệ số hàng đầu trong khu vực Đông Nam Á.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {developmentVectors.map((vec) => {
              const IconComp = resolveIcon(vec.iconName);
              return (
                <div
                  key={vec.id}
                  className="bg-gray-50 p-6 rounded-2xl border border-gray-150 flex items-start space-x-4 hover:bg-white hover:border-blue-100 hover:shadow-lg transition-all duration-300"
                >
                  <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl shrink-0 border border-blue-105">
                    <IconComp className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h3 className="font-display font-extrabold text-xs text-gray-950">
                      {vec.title}
                    </h3>
                    <p className="font-sans text-[11px] text-gray-500 leading-relaxed">
                      {vec.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
