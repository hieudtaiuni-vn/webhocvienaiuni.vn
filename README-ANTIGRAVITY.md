# AIUNI – website 3D "Trạm không gian" (bản v4.8)

Mã nguồn website aiuni.edu.vn bản 3D. Gói này đã được làm sạch: không có `.env`, `node_modules`, `dist` và không có khóa API.

## 1. Cài và chạy
Cần Node.js 20 trở lên (đã thử với Node 22).

```bash
npm install
npm run dev       # chạy thử: http://localhost:3000
npm run build     # đóng gói bản chạy thật vào thư mục dist/
npm run preview   # xem thử bản đã đóng gói
npm run lint      # kiểm tra kiểu TypeScript
```

`vite.config.ts` đặt `base: './'`, nên thư mục `dist/` chép lên bất kỳ thư mục con nào trên hosting cũng chạy được.

## 2. Công nghệ
- React 19, Vite 6, TypeScript, Tailwind CSS 4
- three.js 0.170, @react-three/fiber 9, @react-three/drei 10 (cảnh 3D)
- Firebase (Firestore) cho dữ liệu quản trị. Hiện Firestore từ chối quyền truy cập, nên trang dùng dữ liệu mặc định trong `src/data.ts`.

## 3. Khóa và cấu hình (cần điền lại nếu dùng)
- `firebase-applet-config.json`: trường `apiKey` đã được thay bằng `DIEN_FIREBASE_WEB_API_KEY_O_DAY`. Muốn bật lại Firebase thì điền khóa web của dự án Firebase. Không điền thì trang vẫn chạy bằng dữ liệu mặc định.
- Không có khóa Gemini. Nếu cần, tạo `.env.local` với `GEMINI_API_KEY=...` và tuyệt đối không đưa file này lên mạng.

## 4. Cấu trúc thư mục
```
index.html                    trang gốc, thẻ SEO
src/main.tsx                  điểm khởi động React
src/App.tsx                   khung trang, điều hướng giữa các trang con
src/data.ts                   DỮ LIỆU CHỮ: khóa học, giảng viên, cố vấn, bài viết, số liệu, thông tin liên hệ
src/index.css                 toàn bộ CSS (các mục "V4", "V4.5", "V4.7" là giao diện vũ trụ)
src/firebase.ts               kết nối Firebase
src/components/               các khối giao diện (Header, Footer, trang con, cửa sổ bật lên…)
src/components/space/
  SpaceJourney.tsx            chặng bay mở đầu: chữ từng chặng (mảng CHAPTERS), phím, cuộn, vuốt, nút "Vào trạm" (Space)
  SpaceScene.tsx              cảnh 3D: đường bay (PATH), camera góc nhìn thứ 3, tàu con thoi, thiên hà, tinh vân, khởi tạo trước
  RealBodies.tsx              trạm ISS, các hành tinh, Mặt Trời, Mặt Trăng (vị trí trong DESTS, MERCURY, SUN, URANUS)
  StationHub.tsx              8 khoang nội dung sau khi vào trạm (mảng M: tiêu đề, dòng chữ, nút); dòng ghi nguồn
  HoloRing.tsx                vòng thẻ hologram xoay (khóa học, cố vấn, tin tức…)
  useJourneyOn.ts             báo đang bay hay đã vào trạm (để dừng robot khi đang bay)
src/components/robot/
  RobotGuide.tsx              điều khiển robot (WASD/mũi tên, kéo thả, nút cảm ứng, lời nói)
  RobotModel.tsx              mô hình robot Unitree G1 3D, đầu kính mờ, chữ AIUNI trên ngực
public/space/                 ẢNH VÀ MÔ HÌNH 3D
  *.jpg                       ảnh bề mặt Trái Đất, Mặt Trăng, các hành tinh
  iss-v47.wasm                trạm ISS (NASA 3D Resources)
  shuttle-v47.wasm            tàu con thoi (NASA 3D Resources)
  g1-v47.wasm                 robot Unitree G1 (Unitree Robotics, BSD-3)
DOC-BAN-3D.md                 nhật ký thay đổi từng phiên bản (v2 đến v4.8), có số đo hiệu năng
```

Lưu ý về file `.wasm`: các file này thực chất là mô hình 3D dạng glTF nhị phân (.glb), nén hình học bằng meshopt. Chúng được đổi đuôi thành `.wasm` vì máy chủ xem thử cũ không phục vụ đuôi .glb. Trên hosting thật có thể đổi lại thành `.glb`, nhưng phải sửa đường dẫn trong `RealBodies.tsx`, `SpaceScene.tsx` và `RobotModel.tsx`. Nạp bằng `useGLTF` của drei, đã có sẵn bộ giải nén meshopt.

## 5. Sửa nhanh ở đâu
| Muốn sửa | File |
|---|---|
| Chữ các chặng bay mở đầu | `src/components/space/SpaceJourney.tsx` → `CHAPTERS` |
| Chữ và nút trong 8 khoang | `src/components/space/StationHub.tsx` → mảng `M` |
| Khóa học, giảng viên, tin tức, liên hệ | `src/data.ts` |
| Đường bay, tốc độ camera | `src/components/space/SpaceScene.tsx` → `PATH`, `CHASE_BACK`, `CHASE_UP` |
| Tốc độ "Tự bay" | `SpaceJourney.tsx` → `dt * 0.009` |
| Vị trí, kích thước hành tinh | `src/components/space/RealBodies.tsx` → `DESTS`, `MERCURY`, `SUN`, `URANUS` |
| Màu, cỡ chữ, khung nội dung | `src/index.css` (mục V4 trở xuống) |
| Robot | `src/components/robot/RobotModel.tsx` (chữ ngực: hàm `chestTexture`) |

## 6. Quy tắc dự án
- Giao diện và chữ đều bằng tiếng Việt.
- Không đưa khóa bí mật (ví dụ Supabase `service_role`, Gemini) vào mã hay file cấu hình công khai.
- Ghi nguồn: NASA 3D Resources (ISS, tàu con thoi, ảnh hành tinh); NASA Blue Marble qua three.js (Trái Đất, Mặt Trăng); Unitree G1 © Unitree Robotics (BSD-3). Mặt Trời, Sao Thủy, Sao Thiên Vương và dải Ngân Hà là dựng mô phỏng.
- Hiệu năng: không dùng `backdrop-filter` (kính mờ) đè lên khung 3D, vì nó gây giật (xem DOC-BAN-3D.md, mục v4.7 và v4.8).
