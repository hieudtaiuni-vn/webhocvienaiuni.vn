# Bản 3D của aiuni.edu.vn (02/12/2026)

Dựng từ mã nguồn repo tuanthanh1305/webhocvienaiuni (commit 638e824). Bản cũ giữ nguyên, không sửa.

## Thay đổi
- `src/components/three/HeroScene.tsx` (mới): cảnh 3D three.js ở đầu trang: lõi AI biến dạng, khung lưới đa diện, 2 vành quỹ đạo, mạng nơ-ron điểm sáng, bụi sáng; cả cảnh nghiêng theo chuột. Tải trễ, máy không có WebGL thì tự bỏ qua.
- `src/components/three/Tilt3D.tsx` (mới): thẻ nghiêng 3D theo chuột + vệt sáng. Dùng cho thẻ terminal ở đầu trang, 4 thẻ "Giá trị khác biệt", thẻ khóa học.
- `src/components/three/Reveal3D.tsx` (mới): các khối trang chủ lật từ chiều sâu lên khi cuộn tới.
- `Hero.tsx`: nền không gian tối, sàn lưới phối cảnh chuyển động, chữ tiêu đề có bóng sâu.
- `index.css`: thêm lớp CSS phong cách 3D; sửa lỗi trang bị tràn ngang trên điện thoại (dải logo chạy).
- `vite.config.ts`: tách thư viện 3D thành file tải trễ, trang đầu không nặng thêm.
- Thư viện thêm: three 0.170, @react-three/fiber 9, @react-three/drei 10.

Nội dung tiếng Việt, dữ liệu (data.ts, Firebase) giữ nguyên.

## Chạy
npm ci
npm run dev      # http://localhost:3000
npm run build    # ra thư mục dist/ để upload hosting

---
# Cập nhật 03/12/2026: Vòng xoay 3D ngang cho mọi trang

- `src/components/three/Ring3D.tsx` (mới): mỗi trang là một vòng xoay 3D ngang; mỗi khối nội dung là một mặt.
  Xoay bằng nút hai bên, thanh điều khiển dưới đáy (chấm + tên phần), phím ← →, vuốt ngang trên điện thoại, cuộn ngang bàn rê.
- Khi chuyển sang trang khác, vòng xoay của trang đó quay vào từ bên cạnh.
- Trang chủ 10 mặt: Giới thiệu, Tin nổi bật, Phim giới thiệu, Giá trị khác biệt, Về AIUNI, Cố vấn, Đối tác, Truyền thông, Cảm nhận học viên, Đăng ký học.
- Trang phụ: Đào tạo 3, Hồ sơ năng lực 3, Liên hệ 2, Hệ sinh thái 3, Cố vấn 2, Đối tác 3, Truyền thông 3, Tin tức 2 mặt.
- Khi đứng yên, mặt đang xem nằm phẳng nên cửa sổ bật lên, video, biểu mẫu vẫn chạy bình thường.
- `vite.config.ts`: thêm `base: './'` để chạy được trong thư mục con.

---
# Cập nhật 03/12/2026 (lần 2): Khung 3D nối liền

- Vòng xoay thành lăng trụ: các khung nối cạnh nhau, luôn hiện 3D, nhìn thấy khung hai bên nghiêng vào; xoay 1,2 giây, không còn thu nhỏ.
- Mỗi khung cao đúng một màn hình; nội dung tự thu nhỏ cho vừa (nhỏ nhất 56% trên máy tính, 50% trên điện thoại).
- Khối quá dài (kể cả thu nhỏ vẫn không vừa) tự tách thành nhiều khung theo các khối con xếp dọc; phần còn dư cuộn bên trong khung.
- Khi mở cửa sổ bật lên trong khung, vòng tạm duỗi phẳng để cửa sổ hiện đúng.

---
# Cập nhật 03/12/2026 (lần 3): Robot 3D hướng dẫn viên

- `src/components/robot/RobotModel.tsx`: robot 3D (three.js) gồm thân, đầu có kính mặt và mắt sáng chớp, ăng-ten nhấp nháy, tay chân vung khi đi, nhảy, vẫy tay, phun lửa khi được nhấc lên.
- `src/components/robot/RobotGuide.tsx`: điều khiển robot
  - Kéo thả bằng chuột hoặc ngón tay.
  - W A S D hoặc phím mũi tên để đi; Space / E / Enter để nhảy và bấm vào phần đang đứng trước.
  - Điện thoại: bảng nút 4 hướng + nút "Bấm".
  - Đến gần nút/liên kết/thẻ: phần đó viền vàng, robot nói tên phần đó.
  - Đi ra mép trái/phải và giữ phím: robot đẩy vòng khung sang khung kế bên. Đi ra mép trên/dưới: cuộn nội dung trong khung.
  - Nút "Ẩn robot" để tắt; khi tắt, phím mũi tên lại dùng để xoay vòng khung.

## v3 – Phong cách hành trình vũ trụ (2026-12-03)
- Mở đầu bằng hành trình vũ trụ: cuộn chuột / vuốt / phím ↓ để lái tàu vũ trụ bay xuyên dải Ngân Hà, tinh vân, hành tinh, tới trạm không gian AIUNI.
- 7 chặng chữ giới thiệu hiện dần (tiếng Việt), thanh tiến độ, nút "Tự bay", "Bỏ qua, vào trạm", "Bay lại hành trình".
- Sau khi cập bến, website (khung 3D nối liền + robot) hiện trên nền vũ trụ; xoay khung thì camera bay quanh trạm.
- Học phong cách "cuộn để bay" của atmos.leeroy.ca, không sao chép mã hay tài nguyên của trang đó.
- Mã chính: src/components/space/SpaceScene.tsx, SpaceJourney.tsx; CSS mục "PHONG CÁCH HÀNH TRÌNH VŨ TRỤ" trong src/index.css.

## v4 – Khoang quan sát trạm vũ trụ (2026-12-03)
- Sau hành trình bay, người xem ở trong khoang quan sát: khung cửa kính nhìn ra vũ trụ, mỗi phần nội dung là một khoang (8 khoang: Trạm AIUNI, Đào tạo, Khóa học, Hệ sinh thái AI, Cố vấn, Đối tác, Tin tức, Liên hệ).
- Chuyển khoang: cửa hành lang đóng mở, tàu và camera bay tới trạm/hành tinh của khoang đó ngoài cửa kính.
- Mỗi khoang một màn hình HUD: tiêu đề, 3–4 dòng, 1 nút. Số liệu dạng hologram; danh sách dài (khóa học, sản phẩm, cố vấn, đối tác, tin tức) là dãy thẻ hologram xoay quanh bàn điều khiển, bấm thẻ phía trước để mở.
- Đi bằng menu đường bay, cuộn chuột, phím mũi tên, hoặc robot đi ra mép màn hình. Điện thoại: không có robot, vuốt dọc qua từng khoang.
- Trang phụ (chi tiết) và cửa sổ bật lên đổi sang nền tối cho hợp phong cách.
- Dữ liệu thật: mô hình ISS của NASA 3D Resources (International Space Station (ISS) (B), đã giải nén Draco); ảnh bề mặt Sao Hỏa, Sao Mộc, Sao Thổ, Sao Kim, Sao Hải Vương của NASA 3D Resources; Trái Đất (ngày, đêm, mây, địa hình) và Mặt Trăng từ bộ ảnh mẫu three.js (gốc NASA Blue Marble). File nằm ở public/space/.
- Google Earth (Photorealistic 3D Tiles) cần khóa API Google Maps Platform có tính phí và điều khoản ghi nguồn riêng; không chạy trong link xem thử, nên dùng nguồn NASA thay thế.
- Mô hình ISS đặt tên iss-model.wasm (nội dung là .glb) để máy chủ xem thử phục vụ được; trên hosting thật có thể đổi lại thành .glb.
- Mã chính: src/components/space/StationHub.tsx, HoloRing.tsx, RealBodies.tsx; CSS mục "V4" trong src/index.css.

## v4.1 – Robot mới dáng phi hành gia (2026-12-03)
- Thiết kế lại robot: mũ phi hành gia có kính phản chiếu (mắt sáng hiện trên kính), vỏ trắng bóng phủ lớp clearcoat, khớp vai/khuỷu/hông/gối có vòng sáng xanh, găng tay, ủng đế xanh, ba lô sinh tồn có hai vòi phản lực (phun lửa khi nhảy hoặc khi bị nhấc lên), ăng-ten liên lạc có đèn nhấp nháy, bảng ngực logo "AIUNI · SPACE ACADEMY" phát sáng.
- Chuyển động: đi có co gối, cẳng tay vung theo bước, nhảy co chân, vẫy tay bằng cả khuỷu.
- Phản chiếu dựng tại chỗ (Lightformer), không tải ảnh ngoài. Cách điều khiển và tương tác giữ nguyên như v4.
- Mã: src/components/robot/RobotModel.tsx.

## v4.2 – Robot Unitree G1 và tàu con thoi NASA (2026-12-03)
- Robot dùng mô hình thật Unitree G1 (bản 29 khớp, g1_29dof_rev_1_0) lấy từ gói mã nguồn mở unitree_ros/robots/g1_description của Unitree Robotics, giấy phép BSD 3-Clause. Đã chuyển URDF + STL sang glTF, giữ nguyên cây khớp; đi bộ, nhảy, vẫy tay, bị nhấc lên đều xoay đúng khớp hông, gối, cổ chân, vai, khuỷu, eo của G1.
- Tàu vũ trụ thay bằng mô hình Space Shuttle (D) của NASA 3D Resources, có lửa 3 động cơ chính phía đuôi; khi bay tới hành tinh lớn, tàu được phóng to để vẫn nhìn rõ.
- File mô hình: public/space/unitree-g1.wasm, public/space/nasa-shuttle.wasm (nội dung là .glb, đặt đuôi .wasm để máy chủ xem thử phục vụ được; trên hosting thật có thể đổi lại .glb và sửa đường dẫn trong mã).
- Ghi nguồn đã thêm ở dòng chân khoang quan sát. Cách điều khiển và tương tác giữ nguyên như v4.1.
- Mã: src/components/robot/RobotModel.tsx, src/components/space/SpaceScene.tsx.

## v4.3 – Đầu robot nổi bật, phím bay thuận chiều (2026-12-03)
- Đầu robot Unitree G1 đổi sang màu trắng cùng phần thân, thêm tấm kính mờ nhẹ ôm phía trước mặt (hơi trong, ánh xanh nhạt) và vầng sáng xanh mờ quanh đầu để robot không chìm vào nền vũ trụ tối. Vầng sáng vẽ tại chỗ, không tải ảnh ngoài.
- Ngực robot là logo UNITREE nguyên bản của mô hình G1 (chữ AIUNI trên ngực chỉ có ở robot v4.1).
- Phím bay đổi cho thuận: mũi tên LÊN = bay tiến / sang khoang kế tiếp, mũi tên XUỐNG = quay lại. Trái/phải, PageUp/PageDown, Space, cuộn chuột, vuốt và bảng điều khiển robot giữ nguyên.
- Mã: src/components/robot/RobotModel.tsx, src/components/space/SpaceJourney.tsx, src/components/space/StationHub.tsx.

## v4.4 – Chữ AIUNI phát sáng trên ngực robot (2026-12-03)
- Ngực robot Unitree G1 đổi từ logo UNITREE gốc sang chữ AIUNI màu xanh phát sáng (vẽ tại chỗ, nét rõ); chữ gốc của mô hình được ẩn, không sửa file mô hình.
- Giữ nguyên các phần của v4.3: đầu trắng, kính mờ ở mặt, vầng sáng quanh đầu, phím mũi tên LÊN = bay tiến, XUỐNG = quay lại.
- Mã: src/components/robot/RobotModel.tsx (hàm chestTexture và phần "logo").

## v4.5 – Bay vòng hệ Mặt Trời, vào trạm bằng Space, khung vừa nội dung (2026-12-03)
- Chặng bay mở đầu dài hơn khoảng 4 lần: tàu con thoi lướt qua đủ 8 hành tinh theo thứ tự Sao Thủy, Sao Kim, Trái Đất, Sao Hỏa, Sao Mộc, Sao Thổ, Sao Thiên Vương, Sao Hải Vương rồi mới về trạm ISS. Khi lướt qua, camera ngoái nhìn hành tinh đó. "Tự bay" mất khoảng 90 giây cho cả vòng.
- Mỗi hành tinh một chặng chữ giới thiệu (10 chặng, chấm tiến độ dàn theo hành trình mới).
- Thêm Sao Thủy (dùng ảnh bề mặt Mặt Trăng nhuộm màu đá xám nâu) và Sao Thiên Vương (vẽ tại chỗ: xanh ngọc nhạt, trục nghiêng ~98°, vành đai mảnh).
- Về tới trạm: tàu đỗ cạnh trạm ISS, hiện lời nhắc "Nhấn Space để vào trạm"; chỉ vào khoang quan sát khi bấm Space (hoặc Enter). Điện thoại: nút "Vào trạm". Nút "Bỏ qua, vào trạm" vẫn vào thẳng.
- Màn hình nội dung (HUD) trong các khoang: bỏ thanh trượt dọc/ngang, khung tự co vừa khít nội dung, viền 4 phía cân đối. Đã đo cả 8 khoang trên 1280×800, 1366×768, 1920×1080, 390×844, 360×740: không khung nào tràn hay đè lên menu đường bay.
- Mã: src/components/space/SpaceScene.tsx (PATH, TOUR_BODIES, DOCK_*), SpaceJourney.tsx (CHAPTERS, atDock), RealBodies.tsx (MERCURY, URANUS), CSS mục "V4.5" và ".space-dock" trong src/index.css.

## v4.6 – Góc nhìn thứ 3, thêm Mặt Trăng, Mặt Trời, dải Ngân Hà (2026-12-03)
- Chặng bay chuyển sang góc nhìn thứ 3: camera bám phía sau, chếch trên tàu con thoi, tàu luôn nằm trong khung hình (có chốt an toàn: tàu sắp ra mép khung thì camera tự quay về phía tàu). Tàu nghiêng cánh theo khúc cua; khi lướt qua thiên thể, camera hơi ngoái về phía đó.
- Hành trình mới (vòng khép kín, khoảng 110 giây khi "Tự bay"): rời trạm ISS trên quỹ đạo Trái Đất → Mặt Trăng → Mặt Trời → Sao Thủy → Sao Kim → Sao Hỏa → Sao Mộc → Sao Thổ → Sao Thiên Vương → Sao Hải Vương → lướt trên lõi dải Ngân Hà → về trạm ISS, bấm Space để vào. 12 chặng chữ tiếng Việt.
- Mặt Trời dựng mới: bề mặt hạt lửa, hào quang 2 lớp nhấp nháy, 6 tai lửa ở rìa, phát sáng lên các hành tinh lân cận.
- Nguồn: Mặt Trăng dùng ảnh gốc NASA (bộ ảnh mẫu three.js); Mặt Trời, Sao Thủy, Sao Thiên Vương, dải Ngân Hà là dựng mô phỏng (máy chủ không tải được ảnh bề mặt của các thiên thể này) và đã ghi rõ ở dòng nguồn.
- Giữ nguyên các phần của v4.5: nhấn Space để vào trạm, phím ↑ tiến, khung nội dung vừa khít không thanh trượt.
- Mã: src/components/space/SpaceScene.tsx (PATH, Rig: góc nhìn thứ 3), RealBodies.tsx (Sun, SUN), SpaceJourney.tsx (CHAPTERS).

## v4.7 – Sửa giật lag, rà soát UI/UX (2026-12-03)
Đo bằng Chromium dựng hình bằng CPU (SwiftShader) ở cùng độ phân giải, nên số FPS thấp hơn máy thật nhưng so sánh trước/sau là công bằng:
| Cảnh | v4.6 | v4.7 |
|---|---|---|
| Máy tính 1280×800, đang bay | 9,4 FPS | 24,6 FPS |
| Máy tính 1280×800, khoang quan sát | 2,4 FPS | 9,6 FPS |
| Điện thoại 390×844, đang bay | 24,5 FPS | 59,8 FPS |
| Điện thoại 390×844, khoang quan sát | 9,1 FPS | 24,8 FPS |
| Tam giác mỗi khung (đang bay / khoang) | 161k / 335k | 77k / 144k |
| Dung lượng tải lần đầu | 8,8 MB | 3,1 MB |

Đã làm:
- Bỏ toàn bộ hiệu ứng kính mờ (backdrop-filter) đặt trên khung 3D — đây là nguyên nhân giật chính; thay bằng nền đặc hơn để chữ vẫn rõ. Hoạt ảnh vào/ra chỉ dùng transform/opacity.
- Mô hình: ISS 172k → 60k tam giác, Unitree G1 116k → 65k, nén hình học meshopt; ảnh dán tàu con thoi thu về 512px WebP. ISS 2,6 MB → 0,4 MB; tàu 2,9 MB → 0,6 MB; robot 1,2 MB → 0,3 MB (file mới: iss-v47.wasm, shuttle-v47.wasm, g1-v47.wasm).
- Ảnh Sao Hỏa, Sao Kim, Mặt Trăng, Trái Đất nén lại; hình cầu hành tinh ít đa giác hơn (mắt thường không thấy khác).
- Bỏ 4 đèn điểm (Mặt Trời, ISS, đuôi tàu) — mỗi đèn làm mọi bề mặt tính thêm ánh sáng; số hạt sao/thiên hà/tinh vân giảm khoảng một nửa (hạt to hơn chút để vẫn dày).
- Robot: bỏ "transmission" ở kính mặt (tốn thêm một lượt vẽ mỗi khung), giới hạn pixel ratio 1,5, tự dừng vẽ khi robot bị ẩn hoặc khuất.
- Khung 3D: pixel ratio tối đa 1,25 (máy yếu/điện thoại: 1), tự hạ độ phân giải khi FPS dưới 45 và nâng lại khi mượt (PerformanceMonitor). Dùng lại vật nháp mỗi khung hình thay vì tạo mới (bớt khựng do dọn rác bộ nhớ).
- Màn hình chờ có thanh tiến độ khi tải lần đầu (tối đa 20 giây thì vẫn cho vào).
- Chữ dòng nguồn 10 → 11px, nút chuyển khoang 36 → 40px, nút menu trên điện thoại cao tối thiểu 40px.
- Đo lại: thêm ?perf=fixed vào địa chỉ để giữ nguyên độ phân giải khi đo.

## v4.8 – Hết giật lúc bắt đầu bay (2026-12-03)
Nguyên nhân tìm được ở 10 giây đầu chặng bay:
1. Robot Unitree vẫn được vẽ ngầm trong suốt chặng bay (website bị ẩn bằng visibility nên robot tưởng vẫn đang hiện) → hai khung 3D cùng chạy. Vòng thẻ hologram và vòng lặp robot cũng chạy ngầm.
2. Shader của một số vật thể (chưa lọt vào khung hình lúc tải) chỉ được biên dịch khi bay tới → khựng giữa chặng.
3. Bộ tự hạ độ phân giải cũ đổi cỡ khung 3–4 lần ngay lúc khởi động (mỗi lần đổi là một lần khựng).
4. Hạt thiên hà sát camera phình to thành mảng sáng lớn, tinh vân phủ kín màn hình nhiều lớp khi bay xuyên qua (rất tốn GPU).

Đã sửa:
- Robot, vòng lặp robot và vòng thẻ hologram dừng hẳn khi đang bay (useJourneyOn), chạy lại khi vào trạm.
- Khởi tạo trước trong màn hình chờ: tắt tạm loại bỏ ngoài khung để biên dịch shader MỌI vật thể (2 lượt, lượt 2 bắt phần gắn muộn), đẩy từng ảnh lên GPU mỗi khung một ảnh; màn hình chờ chỉ tắt khi đã khởi tạo xong.
- Tự hạ độ phân giải chỉ bắt đầu sau 5 giây, tối đa 2 bậc, không tăng lại.
- Giới hạn cỡ hạt trên màn hình (thiên hà 18px, bụi sao 6px); tinh vân mờ dần và ẩn khi camera bay sát.

Đo 10 giây đầu sau khi bấm "Bắt đầu hành trình" (Chromium dựng hình bằng CPU, nhiều lượt):
| | v4.7 | v4.8 |
|---|---|---|
| Máy tính: FPS trung bình | 24,9–28,5 | 28,3–33,1 |
| Máy tính: số khung > 50 ms | 15–41 | 10–33 |
| Máy tính: số lần đổi cỡ khung 3D | 3 | 2 (sau 5 giây) |
| Điện thoại: FPS trung bình | 42,9–55,4 | 46,2–56,5 |
| Shader biên dịch giữa chặng bay | có (khựng ~100 ms) | không |
| Robot vẽ ngầm khi đang bay | có | không (0 khung) |
Lưu ý: máy đo không có card đồ họa nên không thể hiện hết chi phí biên dịch shader và vẽ hạt lớn trên GPU thật; trên máy thật mức cải thiện ở hai điểm này thường rõ hơn.
