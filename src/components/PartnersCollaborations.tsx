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
  MARQUEE_HIGHLIGHT_LOGOS,
  PartnerCategory
} from '../data/partners64';

// Helper to dynamic resolve Lucide icons
function resolveIcon(iconName: string) {
  const IconComp = (Lucide as any)[iconName];
  if (IconComp) return IconComp;
  
  // Good default fallbacks based on keyword matches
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
  const PAGE_SIZE = 25; // 5x5 logos fitting cleanly in 1 single screen
  const [selectedCategory, setSelectedCategory] = useState<'all' | PartnerCategory>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);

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
    <div className="py-16 bg-white shrink-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        
        {/* Section 1: 64 Official Partners, T5G & Press Logos */}
        <div id="elite-partners-section" className="space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full inline-block">
              Chuỗi Giá Trị Đồng Hành · 64+ Đơn Vị
            </span>
            <h2 className="font-display text-3xl font-extrabold text-gray-900 tracking-tight">
              Đối Tác - Khách Hàng & Báo Chí Đồng Hành
            </h2>
            <p className="font-sans text-gray-500 text-sm leading-relaxed">
              AIUNI đã và đang đồng hành cùng nhiều cơ quan nhà nước, sở ngành, tập đoàn kinh tế, doanh nghiệp, cơ sở giáo dục và cơ quan báo chí trên toàn quốc trong hành trình nâng cao năng lực số và ứng dụng Trí tuệ Nhân tạo.
            </p>
          </div>

          {/* 6-Tab Category Filter */}
          <div className="flex flex-wrap justify-center gap-2">
            {PARTNER_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                  selectedCategory === cat.id
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-md'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* 5x5 Compact Single-Screen Official Logo Board (25 logos / page) */}
          <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-sm space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {pagedPartners.map((partner) => {
                const tileClasses =
                  'group relative bg-white rounded-md border border-sky-300/80 h-[72px] sm:h-[82px] px-3 py-2 flex items-center justify-center hover:border-[#1E3A8A] hover:shadow-md transition-all duration-200';
                const imgEl = (
                  <img
                    src={partner.logo}
                    alt={partner.name}
                    loading="lazy"
                    className="max-h-[54px] sm:max-h-[62px] max-w-[90%] w-auto h-auto object-contain transition-transform duration-200 group-hover:scale-105"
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
                    <Lucide.ExternalLink className="h-3 w-3 text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity absolute top-1.5 right-1.5" />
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

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <p className="font-sans text-xs text-slate-500">
                  Trang <strong className="text-[#1E3A8A]">{safePage}/{totalPages}</strong> · Hiển thị{' '}
                  <strong>{startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filteredPartners.length)}</strong> / {filteredPartners.length} đơn vị
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-[#1E3A8A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    ← Trang trước
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                    <button
                      key={pg}
                      type="button"
                      onClick={() => setCurrentPage(pg)}
                      className={`w-8 h-8 rounded-lg text-xs font-extrabold transition-all cursor-pointer border ${
                        pg === safePage
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-[#1E3A8A]'
                      }`}
                    >
                      {pg}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-[#1E3A8A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    Trang sau →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Regional Government & Healthcare Training Callout (from ĐỐI TÁC.pdf) */}
          <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-5 sm:p-6 text-left space-y-2">
            <p className="font-sans text-xs sm:text-sm font-bold text-[#1E3A8A]">
              Ngoài ra, AIUNI cũng đã trực tiếp đào tạo và tư vấn ứng dụng AI cho nhiều cơ quan hành chính sự nghiệp và cán bộ địa phương trên toàn quốc:
            </p>
            <ul className="list-disc pl-5 space-y-1 font-sans text-xs sm:text-sm text-slate-600">
              <li><strong>Ngành Y tế:</strong> Trung tâm Truyền thông – GDSK Trung ương (T5G – Bộ Y tế), Sở Y tế TP. Hồ Chí Minh, Tiền Giang, Kon Tum, Bình Định, Bệnh viện Nhân dân Gia Định...</li>
              <li><strong>Chính quyền địa phương & Đảng vụ:</strong> Cán bộ các tỉnh, thành phố Hà Giang, Hải Phòng (Cát Hải, Kiến An), Bắc Ninh (Tam Đa), Hà Nội (Ô Diên, Phú Lương), Hà Tĩnh, Ninh Bình, Kon Tum, Quảng Bình...</li>
            </ul>
          </div>

          {/* Continuous Running Horizontal Official Logo Marquee */}
          <div className="space-y-3 pt-4">
            <h3 className="text-center font-display text-[10px] font-black text-gray-400 uppercase tracking-widest">
              Đối tác chiến lược & Báo chí tiêu biểu
            </h3>
            <div className="w-full overflow-hidden py-5 bg-[#F8FAFC]/80 border-t border-b border-gray-150/80 relative rounded-2xl">
              <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none"></div>
              <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-white to-transparent z-10 pointer-events-none"></div>
              
              <div className="animate-marquee space-x-6 flex items-center pr-6">
                {[...MARQUEE_HIGHLIGHT_LOGOS, ...MARQUEE_HIGHLIGHT_LOGOS].map((logo, index) => (
                  <div
                    key={`${logo.id}-${index}`}
                    className="flex items-center justify-center shrink-0 h-14 px-5 bg-white rounded-xl shadow-xs border border-slate-200/80 hover:border-blue-300 transition-all duration-300"
                    title={logo.name}
                  >
                    <img
                      src={logo.logo}
                      alt={logo.name}
                      className="max-h-9 max-w-[115px] w-auto h-auto object-contain"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Hợp Tác Quốc Tế */}
        <div id="international-collaborations-section" className="pt-10 border-t border-gray-150 space-y-10">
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

        {/* Section 3: Định Hướng Phát Triển */}
        <div id="development-vectors-section" className="pt-10 border-t border-gray-150 space-y-10">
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
