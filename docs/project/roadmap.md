# Roadmap

Cập nhật lần cuối: 26/12/2026

Ký hiệu: ✅ xong · 🔄 đang làm · ⏳ chưa làm

Chỉ ghi giai đoạn và trạng thái; chi tiết từng thay đổi xem `git log`. Yêu cầu của khách: [`yeu-cau.md`](yeu-cau.md).

## Giai đoạn 1 — Nền tảng ✅

React 19 + Vite + TypeScript (PWA) · PostgREST self-host + auth-service (JWT, mật khẩu + Google) trên VPS Dokploy · đã chuyển hẳn khỏi Supabase ([`VPS_CUTOVER.md`](../VPS_CUTOVER.md)).

## Giai đoạn 2 — Module nghiệp vụ ✅

| Nhóm | Trạng thái |
|---|---|
| Hệ thống (nhân viên, phòng ban, chức vụ, cấp bậc, chi nhánh, phân quyền, thông tin công ty, kết nối Google) | ✅ |
| Hành chính (lương, công việc, phiếu, tài sản các loại) | ✅ |
| Kho vận (hàng hoá, kho, đối tác, phiếu kho, đề xuất vật tư, kiểm kê, tồn kho, báo cáo NXT) | ✅ |
| Mua hàng (đơn đặt hàng, hợp đồng, thanh toán đối tác, báo cáo/thiết lập) | ✅ |
| Quản lý nhà sơ chế (thu hoạch, sơ chế, nhân công, giám sát chất lượng, đăng ký nhận hàng, đề xuất mua hàng, bộ kho Phân thuốc…) | ✅ |
| Tài chính (thu chi quỹ, thiết lập, thống kê) | ✅ |
| Nhóm Checklist & bảo trì, Đánh giá đầu vào, Đăng ký tham quan farm (thêm 10–11/2026) | 🔄 còn được bổ sung theo yêu cầu khách — đã có phiếu vệ sinh tuần (lưới T2–CN, migration 080); cân mẫu buồng theo chuyến ở ĐGĐV → khoá dòng 1–2 Dự báo SL đóng thùng từ 23/11/2026 (migration 091); ĐGĐV có nhóm nguyên nhân lỗi (Thu hoạch / Chăm sóc vườn / Chăm sóc buồng) + tab «Tỷ lệ lỗi» (migration 094); 05/12/2026: số buồng theo từng lý do đánh giá (tab Tỷ lệ lỗi, Detail tổng ngày, bản in), bấm nhóm lỗi → lô + lỗi gì, cột Kỹ thuật cân mẫu (migration 122) |
| Sơ chế: Nhật ký pha phèn, Nhật ký pha thuốc phun cùi (nhóm Phiếu, 11/2026) | ✅ xong (migration 078 đã chạy 14/11/2026) |
| Báo cáo nhân công: cột Nhóm (chia nhóm chạy năng suất), in «Danh sách theo nhóm», Excel có cột Nhóm | ✅ xong (migration 084 đã chạy 17/11/2026) |
| Báo cáo nhân công: số thùng theo nhóm, năng suất nhóm (thùng/giờ-người, mục tiêu 3) và thưởng nhóm chuyền Tỉa | ✅ xong (migration 085 đã chạy 17/11/2026) — thưởng nhóm cộng thêm vào thưởng «nhóm tỉa» của Báo cáo sơ chế (chốt 18/11/2026) |
| Báo cáo nhân công: thưởng vượt thùng cho công nhân (1.000đ × hệ số chuyền × hệ số nhóm, ngưỡng 90% mục tiêu, Ki tháng), tab «Thưởng vượt tháng», Cài đặt hệ số; Báo cáo sơ chế: ngưỡng KPI Năng suất 90% | ✅ xong (migration 087 đã chạy 20/11/2026) |
| Báo cáo nhân công: chốt thưởng vượt tháng (ảnh chụp số tiền, khoá phiếu + Ki tháng đã chốt, quản trị mở chốt) và in «Bảng thưởng vượt thùng tháng» có cột ký nhận + hàng ký | ✅ xong (migration 089 đã chạy 20/11/2026) |
| Báo cáo nhân công: đổi thưởng vượt (chốt 21/11/2026) — thùng vượt lấy từ KPI «Tỷ lệ thu hồi» của Báo cáo sơ chế, chỉ khi NS sơ chế ≥ 90%; chia theo giờ công + TC × hệ số, bỏ người xuống sớm; bỏ NS nhóm / số thùng nhóm. 03/12/2026: thực tế dòng «Tỷ lệ thu hồi» = số thùng thật (không quy đổi, migration 120 đã chạy); Dự báo SL đóng thùng dòng 12 (% thu hồi TT) + 14 (quy cách TT) mở cho người sửa được phiếu | 🔨 code xong, chờ soát trên phiếu thật |
| Báo cáo nhân công 07/12/2026 (chị Hương): bỏ luật «xuống sớm» (không tăng ca vẫn được thưởng); tab «Thưởng vượt tháng» thêm cột Lương, Tiền tăng ca, Tổng theo đơn giá giờ công / giờ TC chung của nhà sơ chế (Cài đặt) và chế độ xem «Ngày» (in / Excel bảng một ngày cho công nhân) | 🔨 code xong, migration 127 đã chạy 07/12/2026; chờ nhập đơn giá giờ ở Cài đặt |
| Báo cáo nhân công 07/12/2026 (chị Hương): bỏ cột «Thùng vượt quy đổi», dòng quỹ + làm tròn giữ tổng = quỹ; Cài đặt thưởng vượt theo mốc «áp dụng từ ngày» + cột «hệ số thật» | ✅ xong (migration 130 đã chạy, soát DB 26/12/2026; đã deploy) |
| Báo cáo nhân công 08/12/2026 (chị Hương): ngưỡng NS sơ chế 85% chung 6 nhà từ 01/12/2026, dòng quỹ ngày hiện % NS; sửa TS2589 làm CI đỏ | 🔨 code xong; SQL 131 (mốc 01/12, 85%) đã chạy 08/12/2026 |
| Báo cáo nhân công 08/12/2026 (chị Hương): thưởng vượt thêm cách tính «nhân thẳng» (thùng vượt chia theo giờ rồi nhân hệ số chuyền × nhóm của từng người, tổng chi > quỹ gốc), chọn theo mốc cài đặt, áp từ 01/12/2026 | ✅ xong (migration 132 đã chạy 08/12/2026); chờ soát số trên phiếu thật |
| Báo cáo nhân công 08/12/2026: lương quản lý / nhóm trưởng theo giờ, mức riêng (cài ở Cài đặt thưởng vượt, xác định qua «Nhóm lương» của danh mục Vị trí); bảng tháng có khối «Quản lý · Nhóm trưởng» | ✅ xong (migration 133 đã chạy 08/12/2026); chờ nhập mức lương giờ QL / NT |
| Báo cáo nhân công 08/12/2026: tab «Lương khoán» (khoán theo kg thành phẩm × đơn giá phẩm cấp theo nhà × mốc ngày, chia theo giờ × hệ số) — chỉ để xem / so sánh với lương giờ, không cộng vào lương / thưởng | ✅ xong (migration 134 đã chạy 08/12/2026); chờ nhập đơn giá khoán, farm tách dòng «CP lớn» / «CP nhỏ» |
| Báo cáo nhân công 21/12/2026 (khách chốt): tab «Lương khoán» thêm tuỳ chọn theo nhà sơ chế (bỏ Quản lý khỏi chia tiền khoán; bật/tắt thưởng xếp loại A/B, mặc định 20k/13k/ngày) + xếp loại A/B/C theo tháng (QL, nhóm trưởng, công nhân) lưu DB; thưởng = mức × số ngày công, công ty trả thêm; thêm cột Xếp loại / Thưởng xếp loại ở bảng Theo người + bản in | ✅ code xong, migration 147 đã chạy 21/12/2026; đã deploy; chờ khách nhập xếp loại |
| Báo cáo nhân công 09/12/2026 (chị Hương): hệ số thưởng theo vị trí (QL / NT 0, NT cắt tỉa 1…) theo mốc ngày; cách tính mới «siết nhân sự theo chuyền» — quỹ chia I.1 / I.2 / I.3 theo tỷ lệ % × (định biên ÷ công quy đổi thực tế, có trần), trong chuyền theo giờ × HS vị trí; người dòng QL/NT, tăng cường gán chuyền theo vị trí; Cài đặt đổi chữ «Nhóm» → «HS năng lực cá nhân»; Lương khoán: cột TB/người → Đ/giờ | 🔨 code xong, migration 136 đã chạy 09/12/2026; đã deploy; chờ khách gán chuyền cho vị trí + tạo mốc siết chuyền (cần định biên từng chuyền) |
| Module «Tăng ca» 14/12/2026 (chị Hương): (1) Báo cáo tuần theo nhà sơ chế — giờ TC NSC / QL / NS, số người TC, chuối treo theo ngày + nhật ký các tuần, xuất Excel (chỉ đọc BCNC + BCSC); (2) Phiếu đăng ký & xác nhận OT (chốt 15h, duyệt VP trước 16h, 2 ảnh, suất cơm ≥ 3h); (3) Tổng hợp các farm theo ngày ; (4) tab «Suất cơm tháng» cho kế toán (đơn giá theo mốc ngày, chốt tháng khoá phiếu); (5) in phiếu OT (A4, ảnh nghỉ 8h / vào OT, ô ký); chuối treo = buồng tồn cuối ngày của BCSC | 🔨 code xong, migration 138 đã chạy 14/12/2026; đã deploy; chờ cấp quyền module «Tăng ca» + khách nhập đơn giá suất cơm |
| Giờ chờ chuối 26/12/2026 (chị Hương): tab «Chờ chuối» trong Tăng ca (nhật ký có ảnh, duyệt, tổng hợp); giờ đã duyệt trừ vào Lương khoán (cột Giờ chờ, Giờ thanh toán) và năng suất Báo cáo sơ chế, Thống kê sản xuất | ✅ code xong, migration 162 đã chạy 26/12/2026; đã deploy 26/12/2026 |
| Nhà sơ chế — module mới **KPI nhân viên Audit** 14/12/2026 thay file Excel «Bang_Danh_Gia_KPI_Nhan_Vien_Audit»: tab Bảng KPI (8 KPI tự tính từ nhật ký, xếp loại A–D có điều kiện tụt hạng, nhập tháng, chốt tháng quyền Duyệt, in, xuất Excel) · Nhật ký audit (từng lượt + tái kiểm QA/QL) · Cài đặt (NV audit, tỷ trọng/chỉ tiêu theo tháng) · Checklist đánh giá farm theo danh mục tiêu chí quản lý tự nhập (chấm Đạt / Không đạt / N/A, Không đạt ghi mô tả + ảnh lỗi, điểm audit và số lỗi DB tự tính, phiếu in/PDF từng lượt; nạp sẵn 20 tiêu chí mẫu) | 🔨 code xong, migration 137, 141, 143 đã chạy 14/12/2026; đã deploy (cả media-service, thư mục ảnh `kpi-audit`); chờ tạo chức vụ / cấp quyền audit viên – QA + khách thử |
| Đánh giá đầu vào 22/12/2026 (chị Hương): mẫu từng buồng cân (nải/buồng, size nải đầu / cuối theo lô × màu dây) + ô QLL; hiện ở Detail phiếu, tổng ngày, bản in, sheet «Mẫu buồng» khi xuất Excel | ✅ code xong, migration 150 đã chạy 22/12/2026; đã deploy |
| Đánh giá đầu vào 26/12/2026: mẫu in mới theo hình khách gửi (dải chỉ số, 1. cân mẫu theo chuyến, 2. số lượng theo lô × dây, 3. đánh giá theo lô), dùng cho cả in ngày và in từng chuyến | ✅ code xong; đã deploy 26/12/2026; chờ khách xem |
| Báo cáo sơ chế 22/12/2026: 7 mức thưởng KPI/ngày + ngưỡng năng suất / lỗi đưa ra Cài đặt theo mốc ngày (lưu mốc thì tính lại phiếu trong khoảng) | ✅ code xong, migration 152 đã chạy 22/12/2026; đã deploy |
| Dự báo SL đóng thùng + Giám sát chất lượng 22/12/2026: chặn ghi ở tầng DB theo quyền module (Dự báo: phiếu mình tạo, chưa khoá; GSCL: ai có quyền sửa đều kiểm được phiếu chưa nộp) | ✅ xong (migration 157 đã chạy 22/12/2026, không cần deploy frontend) |
| Báo cáo sơ chế 22/12/2026: chặn ghi phiếu / KPI thưởng / phẩm cấp / số liệu buồng ở tầng DB — quản trị ghi mọi phiếu, quyền thường chỉ ghi phiếu mình tạo và chưa khoá (khớp quyền tầng app) | ✅ xong (migration 155, 156 đã chạy 22/12/2026, không cần deploy frontend) |
| Dự báo SL đóng thùng 22/12/2026: tỷ lệ thu hồi, quy cách, % quy đổi mặc định của phiếu mới đưa ra Cài đặt theo mốc ngày × nhà | ✅ code xong, migration 153 đã chạy 22/12/2026; đã deploy |
| Báo cáo nhân công 22/12/2026: giờ công cả ngày / sáng / chiều / nửa ngày đưa ra Cài đặt theo mốc ngày | ✅ code xong, migration 154 đã chạy 22/12/2026; đã deploy |
| Dự báo SL đóng thùng 22/12/2026: dòng 10.1 nhận diện buồng nhỏ theo danh mục lý do (đánh dấu «Quy đổi buồng nhỏ» + ngày áp dụng ở Cài đặt ĐGĐV; đổi tên lý do không mất số), thay chữ «4-5 nải» cứng trong hàm DB | ✅ code xong, migration 151 đã chạy 22/12/2026 (đối chiếu mọi ngày khớp); đã deploy |
| Dự báo SL đóng thùng 07/12/2026: dòng 10.1 «buồng 4-5 nải (TT)» tự lấy từ Đánh giá đầu vào cùng ngày, dòng 10.2 «buồng quy đổi chuẩn» = (10 − 10.1) + 10.1 × % quy đổi (mặc định 65%, sửa được); dòng 11 = BQ × 10.2; tính lại mọi phiếu cũ | ✅ migration 128 đã chạy 07/12/2026 (đã tính lại phiếu cũ + KPI thu hồi BCSC); chưa soát giao diện |
| Thu hoạch 07/12/2026: ô «Tháng» + «Dự thu tháng» trong form kế hoạch tuần (dùng chung cho mọi tuần của tháng/farm); thống kê «Theo tháng» KH = dự thu tháng, CL = KH − TT. 14/12/2026: thêm ô «Huỷ ngoài đồng tháng», CL tháng = DT − Huỷ − TT, dòng % lệch (tháng ÷ DT, thứ/tuần ÷ KH) trên màn / bản in / Excel | ✅ migration 129 đã chạy 07/12/2026, migration 142 đã chạy 14/12/2026; chưa soát giao diện |
| Thu hoạch 19/12/2026: tab «Kế hoạch nhân sự» — bảng nhu cầu nhân sự sơ chế theo ngày (tồn đầu ngày, dự thu, SL thu thực tế, chênh lệch, năng suất SC tự lấy/tính từ Thu hoạch + Báo cáo sơ chế; 6 cột nhân sự + ghi chú nhập tay lưu theo ngày × nhà sơ chế, tổng cộng, phạm vi chi nhánh); chọn farm hiển thị + CRUD farm kèm cờ «Có sơ chế» (migration 145) | 🔨 code xong, migration 144–145 đã chạy 19/12/2026; đã deploy; chờ khách thử |
| Kế hoạch nhân sự 22/12/2026: farm tự nhập theo chi nhánh, chốt / mở chốt từng farm, quyền riêng khỏi Thu hoạch; toolbar chuẩn hệ thống, thẻ trên điện thoại, nhãn «NS đảm bảo sơ chế» | 🔨 code xong; migration 158 đã chạy 22/12/2026; đã deploy; chờ khách thử |
| Kế hoạch nhân sự 23/12/2026: cột «NS thực tế đi làm» tự lấy Công QĐ của Báo cáo nhân công cùng ngày | ✅ xong, đã deploy |
| Kế hoạch nhân sự 23/12/2026: đổi nhãn «Tổng nhân sự» → «Nhân sự cơ hữu», thêm cột nhập tay «NS kỳ vọng SC» nền xanh nguyên cột | ✅ xong; migration 159 đã chạy 23/12/2026; đã deploy |
| Kế hoạch nhân sự 24/12/2026: bỏ cột «Tăng cường NSC» / «Tăng cường lô» khỏi màn hình, nhãn «NS đảm bảo SC», cột Năng suất SC nền cam; sửa lỗi sập trang khi bấm Tuỳ chọn cột ở mọi danh sách | 🔨 code xong, không có migration; đã deploy; chờ khách thử |
| Kế hoạch nhân sự 26/12/2026: cài công thức «NS kỳ vọng SC» theo từng nhà sơ chế (dự thu × kg/buồng ÷ kg/người/ngày, theo mốc ngày), chốt giữ nguyên số và màu ô | 🔨 code xong; migration 163 đã chạy 26/12/2026; chờ deploy + văn phòng nhập số từng nhà |
| Định biên vật tư 26/12/2026 (module mới, mở từ Nhà sơ chế › Kho và Mua hàng, chung dữ liệu + quyền): so vật tư thực dùng (tự lấy từ phiếu kho hai bên) với sản lượng × định mức, cảnh báo vượt; nhập số khoán, tồn đếm thật; cài đặt vật tư / định mức theo tháng / mã hàng; xuất Excel theo file mẫu | 🔨 code xong; migration 161 đã chạy 26/12/2026; đã deploy 26/12/2026; chờ khách thử |
| Báo cáo sơ chế: hệ số quy đổi cho từng phẩm cấp / loại thùng (Tổng quy đổi = số thùng × hệ số, hệ số gõ một lần rồi bấm chọn, phiếu mới tự điền theo phẩm cấp) | ✅ xong (migration 086 đã chạy 20/11/2026) |
| Báo cáo nhân công: dòng II đổi tên «QL, nhóm trưởng» (vẫn cộng vào IV), dòng V thành «Công định biên không sản xuất, chuyền kho» | ✅ xong 22/11/2026 (chỉ đổi nhãn) |
| Báo cáo nhân công dùng chung Danh sách nhân viên: tên / trạng thái lấy từ `fp_var_nhan_vien`, bảng `fp_var_nhan_vien_so_che` còn là thiết lập vị trí / nhóm / chuyền theo chi nhánh; nhân viên có thể không có email / SĐT (không tài khoản đăng nhập); nhập Excel chỉ nhận tên có trong danh sách | ✅ xong 23/11/2026 (migration 099 đã chạy: +172 nhân viên, 301 thiết lập đã gắn) |
| Báo cáo sơ chế: tồn cuối ngày (mục 10) tự tính = mục 7 − 8 − 9, khoá ô, âm tô đỏ; tính lại toàn bộ phiếu cũ | ✅ xong (migration 090 đã chạy 22/11/2026) |
| Báo cáo sơ chế: quản trị cài hệ số quy đổi theo farm × phẩm cấp (⚙ Cài đặt), form phiếu tự điền | ✅ xong (migration 092 đã chạy 22/11/2026) |
| Báo cáo sơ chế: tồn đầu ngày (mục 6) = tồn cuối phiếu liền trước cùng farm, khoá ô, tự nối chuỗi khi sửa phiếu cũ (mốc 02/11/2026); Dự báo SL đóng thùng dòng 10 đổi thành tồn đầu + thu − KSC − tồn cuối | ✅ xong (migration 100 đã chạy 24/11/2026) |
| Báo cáo sơ chế: super admin cài mục tiêu KPI (Năng suất, Tỷ lệ lỗi) theo farm × ngày hiệu lực trong ⚙ Cài đặt, áp tất cả farm một lần; form phiếu khoá mục tiêu, phiếu đã lưu tính lại thưởng | 🔨 code xong (migration 103 đã chạy 25/11/2026), chờ khách cài mục tiêu và soát phiếu thật |
| Báo cáo sơ chế: chọn phẩm cấp tính vào dòng KPI «Số lượng thùng xuất khẩu» (mặc định Nải + CP + CP lớn + CP nhỏ — đổi 08/12/2026; thêm CL, 18KG…) theo farm × ngày hiệu lực trong ⚙ Cài đặt › Mục tiêu KPI; phiếu đã lưu trong khoảng hiệu lực tính lại. KPI giám sát tính Nải + CP (+ CP lớn, CP nhỏ — migration 135) | 🔨 code xong (migration 121 đã chạy 04/12/2026), chờ khách tick phẩm cấp và soát phiếu thật |
| Đơn đặt hàng (PO): VAT % cho cả đơn (chọn 0/5/8/10 hoặc gõ, trống = không VAT) — phiếu in có dòng Thuế VAT + Tổng sau VAT, danh sách có cột VAT/Tổng sau VAT, xuất Chi tiết thêm dòng «VAT x% PDX-…» cho file kế toán, gợi ý thanh toán lấy tổng sau VAT | 🔨 code xong (migration 108 đã chạy 29/11/2026), chờ kế toán soát |
| Đề xuất mua hàng NSC → Đơn đặt hàng (PO): nút «Tạo đơn đặt hàng» trên đề xuất đã duyệt, đặt từng phần, ghép hàng NSC sang danh mục Mua hàng theo mã (không khớp thì chọn tay), kho nhận = nơi đề xuất, hàng giao vẫn nhập kho NSC; section «Đơn đặt hàng» trong chi tiết đề xuất | 🔨 code xong (migration 112 đã chạy 30/11/2026), chờ khách thử |
| Phiếu kho Sơ chế/Phân thuốc: mọi người có quyền sửa phiếu đều chỉnh được ngày phiếu (trước chỉ cấp bậc 1 / quản trị) | ✅ xong (migration 111 đã chạy 30/11/2026) |
| Nhà sơ chế — nhóm menu mới «Chất lượng» (chuyển Giám sát chất lượng + Đánh giá đầu vào sang) + module **Theo dõi phản ánh khách hàng** thay file Excel complaint theo cont: tab Vụ việc · Chi tiết lỗi · KPI farm · Thống kê, ⚙ danh mục nguyên nhân/loại lỗi + ngưỡng cảnh báo | 🔨 code xong (migration 114 + 115 gán quyền đã chạy 30/11/2026) — đã deploy cả media-service (thư mục ảnh `phan-anh-kh`); chờ khách thử |
| Nhà sơ chế — module mới **KPI giám sát** thay file Excel KPI giám sát 2 NSC: tab Bảng KPI (8 tiêu chí tự đổ số, xếp loại, chốt tháng chỉ super admin, xuất Excel, in 3 ô ký) · Phân công giám sát × farm theo tháng (xoay vòng) · Nhật ký lỗi · Cài đặt tỷ trọng/chỉ tiêu theo tháng | 🔨 code xong (migration 116–118 chạy 02/12/2026; 119 phản ánh theo tháng nhận + bắt buộc 2–3 farm chạy 03/12/2026) — đã deploy cả media-service (thư mục ảnh `kpi-giam-sat`); chờ khách thử |
| Danh mục kế toán (module mới ở Thiết lập và danh mục, 23 mục + Phân loại theo file kế toán): hàng hoá / danh mục hàng hoá gắn DM KT mặc định (chip lọc, gán hàng loạt, import Excel); dòng PO tự điền DM KT + Phân loại, lưu đơn hỏi ghi DM KT làm mặc định cho hàng; phiếu in / xuất PO có 4 cột DM kế toán · Danh mục · Nhóm chi tiết · Phân loại | 🔨 code xong (migration 106-danh-muc-ke-toan đã chạy 29/11/2026), chờ kế toán soát |
| Chi phí tài sản — tab **Lịch bảo dưỡng**: đặt chu kỳ theo ngày / km cho xe, máy; tới hạn nhắc chuông + điện thoại; «Ghi nhận bảo dưỡng» mở phiếu chi phí điền sẵn, lưu xong hạn tự sang kỳ sau. Sửa kèm lỗi đổi trạng thái phiếu từ màn chi tiết làm mất số lít / số km | 🔨 code xong (migration 160 đã chạy 26/12/2026), đã deploy frontend + notify-service 26/12/2026; chờ thử nhắc trên một lịch thật |
| Phiếu kho Sơ chế/Phân thuốc — tab Theo hạng mục: suy giá như NXT, luân chuyển farm đi → farm đến, theo farm, hàng chưa có giá | ✅ xong (migration 082 đã chạy 17/11/2026) |
| Phiếu kho Sơ chế/Phân thuốc — tab đổi thành «Theo phẩm cấp» (phẩm cấp cố định theo danh mục hàng hoá), lọc Phẩm cấp ở Chi tiết dòng | ✅ xong (migration 088 đã chạy 20/11/2026) |
| Giám sát chất lượng: tối thiểu 50 thùng kiểm/farm/ngày mới tính % lỗi QC (dưới mức = «Chưa đạt kiểm tra» ở Báo cáo sơ chế), cột/lọc/sắp xếp «Lỗi» ở danh sách phiếu | ✅ xong (migration 081 đã chạy 17/11/2026) |

## Giai đoạn 3 — Năng lực dùng chung ✅

Thông báo trong app + Web Push ([`THONG_BAO_PUSH.md`](../THONG_BAO_PUSH.md)) · xuất Excel/CSV/PDF/Google Sheet và đồng bộ tự động ([`GOOGLE_SHEETS.md`](../GOOGLE_SHEETS.md)) · phiếu in khung chung (khổ giấy, liên, dấu chìm, QR, PDF/DOC, in hàng loạt) · lưu ảnh trên VPS (media-service, bỏ Cloudinary, 10/2026) · nhật ký thay đổi DB · thao tác hàng loạt · giao diện thẻ trên điện thoại.

## Giai đoạn 4 — Bàn giao và vận hành 🔄

| Việc | Trạng thái |
|---|---|
| Bản 1.0.0, runbook, hạn chế đã biết, ma trận phân quyền (04/10/2026) | ✅ |
| Siết bảo mật đăng nhập, vá phân quyền DB, CI | ✅ |
| Siết RLS dần theo module — đợt 1 xong 06/12/2026 (kho Sơ chế + Phân thuốc, sổ quỹ, BCNC, thiết lập công lương: migration 124); đợt 2 xong 06/12/2026 (24 bảng Mua hàng / Kho vận `fp_mh_*`: migration 125); còn fp_ts_*, phiếu hành chính, báo cáo sơ chế, thu hoạch, GSCL, danh mục hệ thống (75 policy / 27 bảng)… — [`HAN_CHE_DA_BIET.md`](../HAN_CHE_DA_BIET.md) #1 | ⏳ |
| Sao lưu tự động theo lịch, giám sát uptime — #7, #8 | ⏳ |
| Dọn dữ liệu phình: thông báo đã đọc + outbox đã xử lý > 90 ngày tự xoá hằng ngày (notify-service, migration 126); nhật ký thay đổi giữ 12 tháng qua `scripts/nhat-ky-luu-tru.sh` (dòng cũ nhất 10/2026 → chạy lần đầu từ 10/2027) | ✅ xong (migration 126 đã chạy, notify-service đã deploy và đang tự dọn hằng ngày) |
| Môi trường thử (staging) — #6 | ⏳ |
| Điền bảng bàn giao tài khoản dịch vụ ([`BAN_GIAO_TAI_KHOAN.md`](../BAN_GIAO_TAI_KHOAN.md)) | ⏳ cột đứng tên/trả phí còn trống |
| Dọn code không dùng (tính lương từ chấm công cũ, dashboard mẫu) — #13 | ⏳ |
| Cập nhật docs bàn giao + hạn chế #5 sau khi bỏ Cloudinary | ✅ |
