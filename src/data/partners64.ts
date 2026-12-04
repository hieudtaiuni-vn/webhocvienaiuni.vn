export type PartnerCategory = 'gov' | 'corp' | 'biz' | 'edu' | 'press';

export interface OfficialPartnerItem {
  id: string;
  name: string;
  category: PartnerCategory;
  logo: string;
  articleUrl?: string;
}

export const PARTNER_CATEGORIES: { id: 'all' | PartnerCategory; label: string }[] = [
  { id: 'all', label: 'Tất cả (64)' },
  { id: 'gov', label: 'Cơ quan Nhà nước & Y tế (8)' },
  { id: 'corp', label: 'Tập đoàn & Ngân hàng (10)' },
  { id: 'biz', label: 'Doanh nghiệp & Công nghệ (18)' },
  { id: 'edu', label: 'Đại học & Giáo dục (10)' },
  { id: 'press', label: 'Báo chí & Truyền thông (18)' },
];

export const OFFICIAL_AIUNI_PARTNERS: OfficialPartnerItem[] = [
  // === NHÓM 1: CƠ QUAN NHÀ NƯỚC, SỞ Y TẾ & T5G (8 ĐƠN VỊ) ===
  { id: 'p-46', name: 'Trung tâm Truyền thông GDSK TW — Bộ Y tế (T5G)', category: 'gov', logo: '/partners/46-t5g-bo-y-te.png' },
  { id: 'p-01', name: 'Sở Y tế TP. Hồ Chí Minh', category: 'gov', logo: '/partners/01-so-y-te-tphcm.png' },
  { id: 'p-02', name: 'Sở Y tế tỉnh Kon Tum', category: 'gov', logo: '/partners/02-so-y-te-kon-tum.png' },
  { id: 'p-03', name: 'Sở Y tế tỉnh Tiền Giang', category: 'gov', logo: '/partners/03-so-y-te-tien-giang.png' },
  { id: 'p-04', name: 'Tỉnh Bắc Ninh', category: 'gov', logo: '/partners/04-tinh-bac-ninh.png' },
  { id: 'p-05', name: 'Thành phố Hải Phòng', category: 'gov', logo: '/partners/05-tp-hai-phong.png' },
  { id: 'p-14', name: 'Hội Truyền thông số Việt Nam (VDCA)', category: 'gov', logo: '/partners/14-vdca.png' },
  { id: 'p-19', name: 'Bệnh viện Nhân dân Gia Định', category: 'gov', logo: '/partners/19-bv-nhan-dan-gia-dinh.png' },

  // === NHÓM 2: TẬP ĐOÀN KINH TẾ, VIỄN THÔNG & NGÂN HÀNG (10 ĐƠN VỊ) ===
  { id: 'p-06', name: 'VNPT', category: 'corp', logo: '/partners/06-vnpt.png' },
  { id: 'p-07', name: 'MobiFone', category: 'corp', logo: '/partners/07-mobifone.png' },
  { id: 'p-08', name: 'VIMC (Hàng hải Việt Nam)', category: 'corp', logo: '/partners/08-vimc.png' },
  { id: 'p-09', name: 'Tập đoàn Hòa Phát', category: 'corp', logo: '/partners/09-hoa-phat.png' },
  { id: 'p-10', name: 'Tập đoàn TH', category: 'corp', logo: '/partners/10-th-group.png' },
  { id: 'p-11', name: 'Tập đoàn Bảo Việt', category: 'corp', logo: '/partners/11-bao-viet.png' },
  { id: 'p-12', name: 'CMC Technology & Solution', category: 'corp', logo: '/partners/12-cmc-ts.png' },
  { id: 'p-13', name: 'Tổng Công ty UDIC', category: 'corp', logo: '/partners/13-udic.png' },
  { id: 'p-18', name: 'Agribank', category: 'corp', logo: '/partners/18-agribank.png' },
  { id: 'p-22', name: 'CNPC', category: 'corp', logo: '/partners/22-cnpc.png' },

  // === NHÓM 3: DOANH NGHIỆP, CÔNG NGHỆ, LOGISTICS & Y TẾ (18 ĐƠN VỊ) ===
  { id: 'p-15', name: 'Hanoimilk', category: 'biz', logo: '/partners/15-hanoimilk.png' },
  { id: 'p-17', name: 'FOX Ai', category: 'biz', logo: '/partners/17-fox-ai.png' },
  { id: 'p-20', name: 'CMB', category: 'biz', logo: '/partners/20-cmb.png' },
  { id: 'p-21', name: 'Jinyu Tires', category: 'biz', logo: '/partners/21-jinyu-tires.png' },
  { id: 'p-23', name: 'Cảng Sài Gòn', category: 'biz', logo: '/partners/23-cang-sai-gon.png' },
  { id: 'p-24', name: 'SULECO', category: 'biz', logo: '/partners/24-suleco.png' },
  { id: 'p-25', name: 'LEMONADE Cosmetics', category: 'biz', logo: '/partners/25-lemonade.png' },
  { id: 'p-26', name: 'Mã Nguồn Hạnh Phúc', category: 'biz', logo: '/partners/26-ma-nguon-hanh-phuc.png' },
  { id: 'p-27', name: 'TNP', category: 'biz', logo: '/partners/27-tnp.png' },
  { id: 'p-28', name: 'KRIK', category: 'biz', logo: '/partners/28-krik.png' },
  { id: 'p-29', name: 'Nhuan Phat., JSC', category: 'biz', logo: '/partners/29-nhuan-phat.png' },
  { id: 'p-30', name: 'Vivision', category: 'biz', logo: '/partners/30-vivision.png' },
  { id: 'p-31', name: 'Tân Cảng TCID', category: 'biz', logo: '/partners/31-tan-cang-tcid.png' },
  { id: 'p-32', name: 'NEWTATCO', category: 'biz', logo: '/partners/32-newtatco.png' },
  { id: 'p-33', name: 'Vinalink Logistics', category: 'biz', logo: '/partners/33-vinalink-logistics.png' },
  { id: 'p-34', name: 'Hệ thống Y tế MEDLATEC', category: 'biz', logo: '/partners/34-medlatec.png' },
  { id: 'p-35', name: 'Carboncor Vietnam', category: 'biz', logo: '/partners/35-carboncor.png' },
  { id: 'p-42', name: 'CESGLOBAL', category: 'biz', logo: '/partners/42-cesglobal.png' },

  // === NHÓM 4: ĐẠI HỌC, HỌC VIỆN & GIÁO DỤC (10 ĐƠN VỊ) ===
  { id: 'p-16', name: 'IBH Academy', category: 'edu', logo: '/partners/16-ibh-academy.png' },
  { id: 'p-36', name: 'Trường Quốc tế — ĐHQGHN (VNU-IS)', category: 'edu', logo: '/partners/36-vnu-is.png' },
  { id: 'p-37', name: 'Trường Đại học Thủy lợi (ĐHTL)', category: 'edu', logo: '/partners/37-dh-thuy-loi.png' },
  { id: 'p-38', name: 'Trường Đại học Thương mại (TMU)', category: 'edu', logo: '/partners/38-dh-thuong-mai.png' },
  { id: 'p-39', name: 'FPT School of Business & Technology (FSB)', category: 'edu', logo: '/partners/39-fpt-fsb.png' },
  { id: 'p-40', name: 'Trường Quản trị và Kinh doanh — ĐHQGHN (HSB)', category: 'edu', logo: '/partners/40-hsb-vnu.png' },
  { id: 'p-41', name: 'Viện Quốc tế Pháp ngữ — ĐHQGHN (IFI)', category: 'edu', logo: '/partners/41-ifi-vnu.png' },
  { id: 'p-43', name: 'Trường Tiểu học Võ Thị Sáu (VTS)', category: 'edu', logo: '/partners/43-tieu-hoc-vo-thi-sau.png' },
  { id: 'p-44', name: 'Trường Ngôi Sao Hà Nội — Hoàng Mai', category: 'edu', logo: '/partners/44-ngoi-sao-ha-noi-hoang-mai.png' },
  { id: 'p-45', name: 'VJIP', category: 'edu', logo: '/partners/45-vjip.png' },

  // === NHÓM 5: BÁO CHÍ & TRUYỀN THÔNG ĐƯA TIN VỀ AIUNI (18 CƠ QUAN) ===
  { id: 'p-47', name: 'Báo Nhân Dân', category: 'press', logo: '/partners/47-bao-nhan-dan.png', articleUrl: 'https://nhandan.vn/thuoc-do-nang-luc-cho-cac-nhan-su-cong-nghe-viet-post932956.html' },
  { id: 'p-48', name: 'Báo VietNamNet', category: 'press', logo: '/partners/48-vietnamnet.svg', articleUrl: 'https://vietnamnet.vn/1-000-giang-vien-genai-tham-gia-binh-dan-hoc-vu-so-quoc-gia-2428395.html' },
  { id: 'p-49', name: 'VOV World', category: 'press', logo: '/partners/49-vov-world.png', articleUrl: 'https://vovworld.vn/vi-VN/xa-hoi-doi-song/hoc-vien-aiuni-ra-mat-nen-tang-dao-tao-va-so-tay-thuc-hanh-ai-1424062.vov' },
  { id: 'p-50', name: 'Nhân đạo & Đời sống VTV', category: 'press', logo: '/partners/50-nhan-dao-vtv.png', articleUrl: 'https://nhandaovtv.vn/aiuni-cong-bo-lo-trinh-pho-cap-ai-toan-dan-tai-techfest-vietnam-2025.htm' },
  { id: 'p-51', name: 'Báo Giáo dục & Thời đại', category: 'press', logo: '/partners/51-giao-duc-thoi-dai.svg', articleUrl: 'https://giaoducthoidai.vn/dao-tao-1000-giang-vien-ai-pho-cap-tri-tue-nhan-tao-toan-dan-post742620.html' },
  { id: 'p-52', name: 'Báo Công Thương', category: 'press', logo: '/partners/52-bao-cong-thuong.svg', articleUrl: 'https://congthuong.vn/aluni-khoi-dong-dao-tao-1-000-giang-vien-genai-chuyen-nghiep-413448.html' },
  { id: 'p-53', name: 'Diễn đàn Doanh nghiệp', category: 'press', logo: '/partners/53-dien-dan-doanh-nghiep.png', articleUrl: 'https://thegioianh.diendandoanhnghiep.vn/aiuni-tao-diem-nhan-tai-techfest-viet-nam-2025-voi-loat-hoat-dong-ve-ai/' },
  { id: 'p-54', name: 'Tạp chí Người Hà Nội', category: 'press', logo: '/partners/54-nguoi-ha-noi.svg', articleUrl: 'https://nguoihanoi.vn/pho-cap-ai-cho-toan-dan-nen-tang-trong-ky-nguyen-so-96446.html' },
  { id: 'p-55', name: 'Tạp chí Điện tử Ứng dụng', category: 'press', logo: '/partners/55-dien-tu-ung-dung.svg', articleUrl: 'https://dientuungdung.vn/hoc-vien-aiuni-ra-mat-sach-nen-tang-va-cong-cu-ai-made-in-vietnam-11063.html' },
  { id: 'p-56', name: 'Tuổi trẻ & Xã hội', category: 'press', logo: '/partners/56-tuoi-tre-xa-hoi.svg', articleUrl: 'https://tuoitrexahoi.vn/aiuni-dong-hanh-cung-chinh-phu-dua-viet-nam-vao-ky-nguyen-ai-first-a218603.html' },
  { id: 'p-57', name: 'Sở hữu Trí tuệ & Sáng tạo', category: 'press', logo: '/partners/57-so-huu-tri-tue.svg', articleUrl: 'https://sohuutritue.net.vn/aiuni-gioi-thieu-nen-tang-ai-hoc-tap-dau-tien-tai-viet-nam-d321321.html' },
  { id: 'p-58', name: 'Tạp chí Thanh Niên Việt', category: 'press', logo: '/partners/58-thanh-nien-viet.png', articleUrl: 'https://thanhnienviet.vn/aiuni-gioi-thieu-nen-tang-ai-hoc-tap-dau-tien-tai-viet-nam-209250915070407829.htm' },
  { id: 'p-59', name: 'Tạp chí Nhà Quản Lý', category: 'press', logo: '/partners/59-nha-quan-ly.png', articleUrl: 'https://nhaquanly.vn/aiuni-dong-hanh-cung-chinh-phu-dua-viet-nam-vao-ky-nguyen-ai-first-a17206.html' },
  { id: 'p-60', name: 'Kinh doanh & Phát triển', category: 'press', logo: '/partners/60-kinh-doanh-phat-trien.png', articleUrl: 'https://kinhdoanhvaphattrien.vn/aiuni-gioi-thieu-nen-tang-ai-hoc-tap-dau-tien-tai-viet-nam-44215.html' },
  { id: 'p-61', name: 'Công nghệ & Đời sống', category: 'press', logo: '/partners/61-cong-nghe-doi-song.png', articleUrl: 'https://congnghevadoisong.vn/aiuni-gioi-thieu-nen-tang-ai-hoc-tap-dau-tien-tai-viet-nam-d78027.html' },
  { id: 'p-62', name: 'Đời sống Doanh nhân', category: 'press', logo: '/partners/62-doi-song-doanh-nhan.png', articleUrl: 'https://doisongdoanhnhan.vn/aiuni-khoi-dong-chuong-trinh-dao-tao-1000-giang-vien-genai-chuyen-nghiep.html' },
  { id: 'p-63', name: 'Sức khỏe Cộng đồng', category: 'press', logo: '/partners/63-suc-khoe-cong-dong.png', articleUrl: 'https://suckhoecongdongonline.vn/' },
  { id: 'p-64', name: 'Doanh nghiệp Plus', category: 'press', logo: '/partners/64-doanh-nghiep-plus.png', articleUrl: 'https://doanhnghiepplus.vn/' },
];

export const MARQUEE_HIGHLIGHT_LOGOS = OFFICIAL_AIUNI_PARTNERS.filter((p) =>
  ['p-46', 'p-06', 'p-07', 'p-08', 'p-09', 'p-10', 'p-11', 'p-12', 'p-18', 'p-36', 'p-39', 'p-40', 'p-47', 'p-48', 'p-49', 'p-50', 'p-51', 'p-52'].includes(p.id)
);
