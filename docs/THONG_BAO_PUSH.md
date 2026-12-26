# Thông báo trong app + Web Push — vận hành

Tính năng gồm ba phần: **outbox trong Postgres**, **service `notify`** (Node), và **chuông + trang cài đặt**
trong SPA. Tài liệu này là runbook triển khai và nơi soi khi có sự cố.

## Kiến trúc

```
UPDATE fp_mh_phieu_kho SET trang_thai='Đã duyệt' …
        │  (cùng transaction)
        ▼
  trigger fn_ghi_su_kien_thong_bao()
        │  INSERT fp_var_su_kien_thong_bao   ← sự kiện thô, chưa biết ai nhận
        │  pg_notify('thong_bao_moi', <id>)
        ▼
  services/notify  (giữ LISTEN, kèm vòng quét 30 giây làm lưới an toàn)
        │  1. phanTichSuKien   — chuyện gì vừa xảy ra
        │  2. dinhTuyen        — ai nhận
        │  3. renderThongBao   — viết gì
        │  4. INSERT fp_var_thong_bao (n dòng)
        │  5. web-push tới từng thiết bị đã đăng ký
        ▼
  chuông trong app  +  thông báo màn hình khoá
```

Trigger cố tình mỏng: nó chỉ chụp dòng dữ liệu, không chứa logic nghiệp vụ. Toàn bộ phần "ai nhận / viết gì"
nằm trong TypeScript nên test được bằng vitest và sửa câu chữ không phải chạy migration.

## Đối tượng SQL

Mọi bảng, hàm, trigger và RLS dưới đây đã có trên Postgres của VPS và nằm trong
`docs/db-schema-baseline.sql` (tìm theo tên):

| Đối tượng | Vai trò |
|---|---|
| `fp_var_su_kien_thong_bao`, `fn_ghi_su_kien_thong_bao()` | Bảng outbox + hàm trigger ghi sự kiện |
| `fp_var_thong_bao` | Bảng thông báo, RLS, RPC đọc/xoá tất cả |
| `fp_var_thong_bao_cai_dat`, `fp_var_thong_bao_tuy_chon` | Cài đặt + tuỳ chọn (giờ yên lặng) |
| `fp_var_push_subscription` | Thiết bị đăng ký push |
| `rpc_tb_*` | Tra người duyệt / chi nhánh / tên nhân viên / tên loại phiếu hành chính |
| Trigger `tr_thong_bao_<bảng>` | Gắn outbox cho 7 bảng nghiệp vụ + sổ quỹ `fp_tc_quy_thu_chi` |

Role `notify_service` (chỉ chạm được 4 bảng thông báo) đã tạo sẵn trên VPS; baseline có GRANT
nhưng không có lệnh tạo role. Dựng DB mới thì tạo role trước, đặt mật khẩu, ghi vào
`NOTIFY_DATABASE_URL`.

Thêm trigger cho module mới: viết migration `docs/migrations/NNN-*.sql`, chép khuôn trigger của một
module sẵn có trong baseline.

Phụ thuộc có sẵn (cùng trong baseline): `public.nhan_vien_hien_tai_id()` và `auth.jwt()`.

Sau khi chạy xong, PostgREST cần nạp lại schema cache để thấy bảng và RPC mới.

## Biến môi trường

```bash
# Kết nối của worker — role notify_service chỉ chạm được 4 bảng thông báo
NOTIFY_DATABASE_URL=postgresql://notify_service:<mat-khau>@<host-noi-bo>:5432/fpfarm
NOTIFY_SERVICE_DB_PASSWORD=<mat-khau>          # dùng khi chạy dev ở máy

# Khoá VAPID — sinh MỘT LẦN rồi giữ nguyên
#   npx web-push generate-vapid-keys
VITE_VAPID_PUBLIC_KEY=<public key>             # nhúng vào bundle lúc build
VAPID_PRIVATE_KEY=<private key>                # chỉ service notify biết
VAPID_SUBJECT=mailto:admin@forpeasantz.vn

COMPANY_TZ=Asia/Ho_Chi_Minh                    # tính giờ yên lặng
```

**Đổi khoá VAPID làm mọi thiết bị đã đăng ký ngừng nhận push** và người dùng phải bật lại từng máy.
Bỏ trống cả hai khoá thì hệ thống vẫn chạy: chuông trong app hoạt động bình thường, chỉ tắt phần đẩy ra
màn hình khoá.

## Bắn cái gì, khi nào, cho ai

Mức **cao** = rung push ngay; **thường** = vào chuông, push theo cài đặt.

### Các module phiếu có luồng duyệt
`kho-van/phieu-kho` · `mua-hang/phieu-de-xuat-vat-tu` · `quan-ly-nha-so-che/de-xuat-mua-hang` · `quan-ly-nha-so-che/phieu-kho-phan-thuoc`
· `phan-thuoc/de-xuat-mua-hang` · `phan-thuoc/phieu-kho-phan-thuoc` (bảng `fp_pt_*`, migration 029)

| Sự kiện | Khi | Ai nhận | Mức |
|---|---|---|---|
| `phieu.cho_duyet` | INSERT hoặc → `Chờ duyệt` | Người có quyền duyệt cùng chi nhánh + cấp bậc 1 | thường |
| `phieu.doi_duyet` | → `Đợi duyệt` | Người tạo + nhóm duyệt | thường |
| `phieu.da_duyet` | → `Đã duyệt` | Người tạo | thường |
| `phieu.khong_duyet` | → `Không duyệt` | Người tạo (kèm lý do) | **cao** |
| `phieu.sua_sau_duyet` | Sửa nội dung khi đang `Đã duyệt` | Người tạo + người duyệt | **cao** |

Riêng `phieu.sua_sau_duyet`, nội dung thông báo kể rõ cột nào đổi (`Ngày cần: 17/09/2026 →
19/09/2026; đổi người duyệt.`) — diff nằm ở `services/notify/src/core/thay-doi-phieu.ts`, so
`payload_cu` với `payload`, bỏ cột kỹ thuật (`tg_cap_nhat`, `trang_thai`…) và không in giá trị
của cột khoá ngoại vì id không nói lên điều gì. **Giới hạn:** chỉ thấy cột của bảng phiếu. Bảng
`*_chi_tiet` chưa gắn trigger outbox, mà app lưu phiếu bằng cách ghi lại bảng cha rồi xoá/chèn
lại toàn bộ dòng chi tiết — nên khi người dùng chỉ sửa mặt hàng, bảng cha không có cột nghiệp vụ
nào khác biệt và câu thông báo nói thẳng "thay đổi nằm ở danh sách mặt hàng". Muốn nêu đích danh
mặt hàng nào đổi thì phải gắn trigger cho bảng chi tiết (kể cả DELETE) và gom sự kiện ở worker.

**Xin sửa phiếu kho đã duyệt** — chỉ hai module phiếu kho (Sơ chế + Phân thuốc, migration 035).
Phiếu `Đã duyệt` bị khoá ở DB (trigger `tr_a_khoa_phieu_da_duyet`); người không phải cấp bậc 1 /
quản trị phải xin sửa qua RPC `rpc_*_phieu_kho_xin_sua`. Không có trigger riêng: `tr_thong_bao_*`
sẵn có bắt mọi UPDATE, worker so cột `trang_thai_sua` giữa `payload_cu` và `payload`.

| Sự kiện | Khi | Ai nhận | Mức |
|---|---|---|---|
| `phieu.xin_sua` | `trang_thai_sua`: NULL → `cho_cap` | Cấp bậc 1 + admin/all trên module (`rpc_tb_quan_tri_module`, không gồm người chỉ có approve, không lọc chi nhánh) | **cao** |
| `phieu.duyet_xin_sua` | `cho_cap → da_cap` | Người xin (`id_nguoi_xin_sua`) | **cao** |
| `phieu.tu_choi_xin_sua` | `cho_cap → NULL` | Người xin | **cao** |

`da_cap → NULL` (cấp cao khoá lại) không báo. Người được cấp lưu bản sửa thì phiếu về `Chờ duyệt`
→ ra `phieu.cho_duyet` như thường; duyệt lại thì trigger tự xoá quyền đã cấp.

### Công việc — `hanh-chinh/cong-viec`

| Sự kiện | Khi | Ai nhận | Mức |
|---|---|---|---|
| `cong_viec.duoc_giao` | INSERT, hoặc `trach_nhiem` đổi | Người chịu trách nhiệm | **cao** |
| `cong_viec.them_ho_tro` | `nguoi_ho_tro[]` thêm người | Chỉ người vừa được thêm | thường |
| `cong_viec.trao_doi_moi` | `trao_doi` dài thêm | Người giao + trách nhiệm + hỗ trợ | thường |
| `cong_viec.cho_bao_cao` | → `cho_bao_cao` | Người giao việc | **cao** |
| `cong_viec.hoan_thanh` | → `hoan_thanh` | Người giao việc | thường |
| `cong_viec.huy` | → `huy` | Trách nhiệm + hỗ trợ | thường |

### Phiếu hành chính — `hanh-chinh/phieu-hanh-chinh`

Bảng chỉ có **một cấp duyệt**. Hằng `ADMIN_FORM_STATUSES` phía app còn giá trị `manager_approved` nhưng đó là
di sản: `admin-form-service.ts` chỉ ghi `Chờ duyệt / Đã duyệt / Từ chối / Đã hủy`, và bảng không có cột
`quan_ly_id` hay `hcns_id`.

Đây là module **duy nhất không dùng `rpc_tb_nguoi_duyet`**. Hàm chung chỉ chọn cấp bậc 1 và chức vụ có
`approve`/`admin`/`all`, mà quản lý phòng thường chỉ được tick `{view, create, update}` nên bị bỏ sót —
đã từng có 16 phiếu chờ duyệt của Phòng Sản xuất mà cả ba quản lý phòng đó không nhận được gì. Nhóm nhận
vì vậy tra bằng `rpc_tb_nguoi_duyet_phong_ban(module_id, nguoi_tao_id)`, gồm ba nhóm hợp lại:

- **quản lý phòng ban của người tạo** — cùng `phong_ban_id`, cấp bậc 2 (Trưởng bộ phận) hoặc 3 (Quản lý);
- **quản trị module** — chức vụ có `admin`/`all` (khớp cổng `usePhieuHanhChinhViewScope`, cố ý không gộp `approve`);
- **cấp bậc 1**.

Worker chọn hàm nào là theo cờ `nhomDuyetTheoPhongBanNguoiTao` trong `MO_TA_BANG`. Phòng chưa có ai cấp
bậc 2/3 thì nhánh đầu rỗng, phiếu vẫn tới quản trị và cấp bậc 1 — không bao giờ rơi về số không.

Tiêu đề ghép từ **loại phiếu + ngày + ca** (`Xin nghỉ phép 19/09 (Cả ngày) chờ duyệt`) vì bảng không có số
phiếu; tên loại tra trước bằng `rpc_tb_ten_loai_phieu_hanh_chinh` rồi truyền vào `render.ts`, cùng mẫu với
tên người thao tác. Link thông báo trỏ thẳng vào phiếu qua `?phieu=<id>` (`thamSoPhieu` trong `MO_TA_BANG`).

| Sự kiện | Khi | Ai nhận | Mức |
|---|---|---|---|
| `hanh_chinh.cho_duyet` | INSERT `Chờ duyệt` | Quản lý phòng của người tạo + quản trị + cấp bậc 1 | **cao** |
| `hanh_chinh.da_duyet` | → `Đã duyệt` | Người tạo | **cao** |
| `hanh_chinh.tu_choi` | → `Từ chối` | Người tạo | **cao** |
| `hanh_chinh.da_huy` | → `Đã hủy` | Nhóm duyệt | thường |
| `hanh_chinh.sua_sau_duyet` | Sửa `ngay`/`ca`/`loai_phieu_id`/`ly_do` khi đang `Đã duyệt` | Người tạo + nhóm duyệt | **cao** |

Cột nội dung là một danh sách **trắng**, không phải danh sách đen như 4 module phiếu kho: luồng duyệt kèm
ghi chú ở `admin-form-detail.tsx` bắn hai UPDATE — đổi trạng thái, rồi ghi `ghi_chu` riêng mà không đổi
trạng thái. Tính `ghi_chu` là nội dung thì mỗi lần duyệt kèm ghi chú lại đẻ thêm một thông báo "phiếu đã
duyệt bị sửa" gửi cho cả nhóm duyệt.

### Đơn đặt hàng — `mua-hang/don-dat-hang`

Máy trạng thái 7 bước, chỉ báo 5 mốc có người phải hành động. Bỏ `Đã gửi` và `Đã đóng`.
Không còn `Nháp` (migration 049): đơn tạo mới vào thẳng `Chờ duyệt`, nên INSERT báo luôn nhóm duyệt.

| Sự kiện | Khi | Ai nhận | Mức |
|---|---|---|---|
| `don_hang.cho_duyet` | INSERT hoặc → `Chờ duyệt` | Người có quyền duyệt + cấp bậc 1 | thường |
| `don_hang.da_xac_nhan` | → `Đã xác nhận` | Người đặt | thường |
| `don_hang.dang_giao` | → `Đang giao` | Người đặt | thường |
| `don_hang.da_nhan_du` | → `Đã nhận đủ` | Người đặt | thường |
| `don_hang.huy` | → `Hủy` | Người đặt + người duyệt | **cao** |

### Thu chi quỹ — `tai-chinh/thu-chi-quy`

Luồng duyệt phiếu (migration 036, thay luồng khoá / xin mở cũ): `cho_duyet → da_duyet | khong_duyet`, chỉ
cấp bậc 1 / quản trị module chuyển trạng thái. Trigger ở đây khác 7 module trên: chỉ
`AFTER UPDATE OF trang_thai ... WHEN (OLD.trang_thai IS DISTINCT FROM NEW.trang_thai)`, vì module có luồng
import Excel hàng trăm dòng — bắt cả INSERT sẽ đổ rác vào outbox.

| Sự kiện | Khi | Ai nhận | Mức |
|---|---|---|---|
| `quy.da_duyet` | `→ da_duyet` | Người tạo phiếu | thường |
| `quy.khong_duyet` | `→ khong_duyet` (kèm `ly_do_khong_duyet`) | Người tạo phiếu | **cao** |

`→ cho_duyet` (cấp cao đưa phiếu về) **không** báo. Ba loại cũ `quy.xin_mo_khoa` / `quy.duyet_mo_khoa` /
`quy.tu_choi_mo_khoa` không còn sinh, chỉ giữ nhãn + màu ở `features/thong-bao/core/loai-su-kien.ts` cho
thông báo đã gửi trước đây.

### Lịch bảo dưỡng tài sản — `hanh-chinh/chi-phi-tai-san`

Nguồn duy nhất chạy **theo giờ**, không theo dữ liệu đổi. `services/notify/src/nhac-bao-duong.ts` mỗi giờ (chỉ
từ 7h đến trước 21h giờ Việt Nam) gọi `rpc_tb_quet_lich_bao_duong()` (migration 160); RPC tìm lịch tới ngưỡng rồi
ghi vào outbox như mọi sự kiện khác.

| Sự kiện | Khi | Ai nhận | Mức |
|---|---|---|---|
| `bao_duong.sap_toi` | Còn trong khoảng «nhắc trước» (mặc định 7 ngày / 500 km) | Người phụ trách + quản trị module | thường |
| `bao_duong.den_han` | Đúng ngày hạn / đủ số km | như trên | thường |
| `bao_duong.qua_han` | Đã quá hạn, nhắc lại mỗi 7 ngày | như trên | thường |

- Người phụ trách để trống thì lấy người đang giữ tài sản. Tài sản thanh lý / mất, hỏng và lịch đã ngừng theo dõi thì bỏ qua.
- Mỗi mức báo một lần (`nhac_muc`, `nhac_ngay` trên `fp_ts_lich_bao_duong`); hạn đổi thì hai cột này tự xoá. Gọi RPC lặp
  lại hay khởi động lại service không gửi trùng.
- Mức hạn chỉ tính ở view `v_ts_lich_bao_duong` — màn hình và thông báo cùng đọc một chỗ.

### Ba luật chống ồn

1. **Không gửi ngược cho người gây ra sự kiện.** Người tự duyệt phiếu mình tạo chỉ nhận một thông báo.
2. **Gộp trùng trong 60 giây.** Cùng bản ghi + cùng loại thì tăng `so_lan` thay vì tạo dòng mới.
3. **Cấp bậc 1 nhận ở mức im lặng.** Vào chuông đầy đủ, chỉ rung push với sự kiện mức cao — nếu không,
   điện thoại lãnh đạo rung hàng chục lần mỗi ngày rồi họ tắt hẳn thông báo.

## Badge trên icon app

Con số đỏ trên icon ngoài màn hình chính đi theo hai đường, phải giữ cả hai khớp nhau:

- **App đang mở** — `useAppBadge` (`features/thong-bao/hooks/use-app-badge.ts`) gắn trong
  `NotificationBell`, đặt badge đúng bằng số đang hiện trên chuông. Người dùng đọc xong thì badge tụt theo.
- **App đã đóng** — worker gửi kèm `soChuaDoc` trong payload push, service worker (`sw/sw.ts`) gọi
  `setAppBadge` ngay khi nhận. Số phải tính ở server vì lúc đó không có token để hỏi PostgREST.

Điều kiện để badge hiện: trên iOS phải là PWA đã **thêm vào màn hình chính** và đã cấp quyền thông báo
(Safari trong tab không có badge). Máy không hỗ trợ thì mọi lời gọi bị nuốt im lặng — chuông trong app
vẫn chạy bình thường.

Icon PWA nằm ở `public/icons/` (`icon-192`, `icon-512`, `icon-maskable-512`, `apple-touch-icon` 180px,
`badge-96` cho thanh trạng thái Android). iOS **không** đọc icon trong manifest và không nhận SVG, nên
thẻ `apple-touch-icon` trong `index.html` bắt buộc trỏ tới file PNG.

### Giới hạn chi nhánh — ai được miễn

`rpc_tb_nguoi_duyet` giới hạn người nhận theo chi nhánh của phiếu, trừ hai nhóm:

- **cấp bậc 1** — luôn nhận mọi chi nhánh;
- **quyền quản trị module** (`admin` | `all`) — nhận mọi chi nhánh, để khớp với cổng `viewAll` của
  `useEmployeeBranchModuleScope` phía app.

Quyền `approve` **không** được miễn: đó là quyền xử lý phiếu trong phạm vi chi nhánh của mình, và app
cũng không mở `viewAll` cho nó.

Trước bản vá #9, chỉ cấp bậc 1 được miễn, nên một quản trị viên chỉ được gán chi nhánh Văn Phòng mở app
thì thấy đủ phiếu kho của các nhà sơ chế nhưng chưa từng nhận một thông báo phiếu kho nào — xem được mà
không được báo.

## Đấu thêm module

1. Thêm một mục vào `MO_TA_BANG` (`services/notify/src/core/mo-ta-bang.ts`) — khai `moduleId` (mã **phân quyền**,
   không phải URL), đường dẫn, tên chứng từ, cột số phiếu và cột người tạo. Module không có trang preview
   mà mở bản ghi bằng drawer thì khai `thamSoPhieu` (tên query param) thay cho `coTrangPreview`.
2. Thêm nhánh nhận diện sự kiện trong `services/notify/src/core/su-kien.ts` (hoặc dùng lại nhánh phiếu duyệt
   nếu module dùng chung bộ trạng thái).
3. Thêm câu chữ trong `services/notify/src/core/render.ts` và key i18n `notification.event.*`.
4. Thêm module vào `LOAI_SU_KIEN_THEO_MODULE` (`features/thong-bao/core/loai-su-kien.ts`) để nó hiện trong
   ma trận cài đặt và chip lọc.
5. Thêm một `CREATE TRIGGER` vào file SQL trigger.
6. Nếu module gắn với kho, thêm nhánh vào `rpc_tb_chi_nhanh_phieu` để giới hạn người nhận theo chi nhánh.
7. Nếu người duyệt xác định theo **phòng ban** chứ không theo chi nhánh, bật cờ `nhomDuyetTheoPhongBanNguoiTao`
   và dùng `rpc_tb_nguoi_duyet_phong_ban`. **Tuyệt đối không** thêm tham số vào `rpc_tb_nguoi_duyet`: Postgres
   phân biệt hàm theo số tham số, nên `CREATE OR REPLACE` với arity khác sẽ sinh hàm thứ hai chứ không thay
   hàm cũ, và lời gọi hai tham số của các module kia lập tức thành ambiguous ("function is not unique").

## Soi lỗi

**Không thấy thông báo nào.** Kiểm tra hàng đợi còn ứ không:

```sql
SELECT id, bang, thao_tac, trang_thai_cu, trang_thai_moi, actor_id, tg_xu_ly, so_lan_thu, loi_cuoi
  FROM fp_var_su_kien_thong_bao
 ORDER BY id DESC LIMIT 20;
```

- Bảng rỗng → trigger chưa gắn, chạy lại file SQL #6.
- Có dòng nhưng `tg_xu_ly` luôn NULL → worker không chạy hoặc không LISTEN được. Xem log service `notify`,
  tìm dòng `đang nghe kênh thong_bao_moi`.
- `so_lan_thu` tăng dần và `loi_cuoi` có nội dung → lỗi thật, đọc thông điệp ở đó. Quá 5 lần thì sự kiện bị
  bỏ qua để không kẹt hàng đợi.

**Có chuông nhưng không rung điện thoại.** Theo thứ tự: khoá VAPID đã cấu hình chưa (`GET /notify/khoe` trả
`push: true`), người dùng đã bật trong trang cài đặt chưa, có đang trong giờ yên lặng không, và người nhận có
phải cấp bậc 1 nhận ở mức im lặng không.

**`actor_id` là NULL.** Sự kiện sinh từ SQL chạy tay hoặc từ tiến trình không mang JWT. Thông báo vẫn gửi,
chỉ là câu chữ lui về "Có người…" thay vì tên người thao tác.

## Điểm cần nhớ khi bảo trì

- **`SW_UNREGISTER_BUSTER`** trong `components/shared/PwaRegister.tsx` gỡ toàn bộ service worker và xoá cache
  khi chuỗi đó đổi — thao tác đó **xoá luôn push subscription**. `BannerBatThongBao` gọi `dongBoLaiDangKy()`
  lúc khởi động để dựng lại im lặng, nhưng hãy cân nhắc trước khi bump chuỗi ấy.
- Service worker nay ở `sw/sw.ts` (chế độ `injectManifest`). Sửa quy tắc cache phải sửa trong file đó, không
  còn khai trong `vite.config.ts` như thời `generateSW`.
- `fp_var_thong_bao` xoá **mềm** (`da_xoa`). Dọn thật bằng `rpc_don_thong_bao_cu(90)`; outbox dọn bằng
  `rpc_don_su_kien_thong_bao_cu(30)`.
- Thông báo **theo lịch** mới có lịch bảo dưỡng tài sản. Việc khác (tồn dưới định mức, phiếu quá hạn duyệt…) thì
  chép khuôn đó: một RPC quét ghi vào outbox + một lịch gọi trong notify-service. Điểm bám có sẵn: `ngay_het_han` +
  `getDueStatus()` ở Công việc, `ton_toi_thieu` trong `fp_mh_dinh_muc_ton_kho`, `ngay_giao_dk` ở đơn đặt hàng,
  `ngay_xu_ly` ở thanh toán đối tác, `ngay_het_han_hd` ở nhân viên.
