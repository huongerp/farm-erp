/**
 * Nhận diện sự kiện nghiệp vụ từ một dòng outbox.
 *
 * Đây là nơi trả lời "chuyện gì vừa xảy ra" — bắn cái gì và khi nào. Một dòng
 * outbox có thể sinh nhiều sự kiện: sửa công việc vừa đổi người chịu trách nhiệm
 * vừa thêm trao đổi thì cả hai đều đáng báo.
 *
 * Hàm thuần, không chạm database → test bằng vitest.
 */

import type { DongOutbox, SuKienDaPhanTich } from './types.ts';
import { soSanhCotPhieu } from './thay-doi-phieu.ts';

// --- Trạng thái, lấy đúng chuỗi mà app đang ghi xuống DB ---------------------

/** Bốn module phiếu duyệt. Bản farm không có "Đợi duyệt" nhưng để chung vô hại. */
export const TT_CHO_DUYET = 'Chờ duyệt';
export const TT_DOI_DUYET = 'Đợi duyệt';
export const TT_DA_DUYET = 'Đã duyệt';
export const TT_KHONG_DUYET = 'Không duyệt';

/** Phiếu hành chính — một cấp duyệt, giá trị tiếng Việt riêng. */
export const TT_HC_CHO_DUYET = 'Chờ duyệt';
export const TT_HC_DA_DUYET = 'Đã duyệt';
export const TT_HC_TU_CHOI = 'Từ chối';
export const TT_HC_DA_HUY = 'Đã hủy';

/** Đơn đặt hàng. */
export const TT_DH_CHO_DUYET = 'Chờ duyệt';
export const TT_DH_DA_XAC_NHAN = 'Đã xác nhận';
export const TT_DH_DANG_GIAO = 'Đang giao';
export const TT_DH_DA_NHAN_DU = 'Đã nhận đủ';
export const TT_DH_HUY = 'Hủy';

/** Sổ quỹ — mã không dấu, khớp CHECK của fp_tc_quy_thu_chi. */
export const TT_QUY_CHO_DUYET = 'cho_duyet';
export const TT_QUY_DA_DUYET = 'da_duyet';
export const TT_QUY_KHONG_DUYET = 'khong_duyet';

/** Xin sửa phiếu kho đã duyệt (cột trang_thai_sua, mig 035). NULL = không có yêu cầu. */
export const TT_SUA_CHO_CAP = 'cho_cap';
export const TT_SUA_DA_CAP = 'da_cap';

/** Công việc — mã không dấu. */
export const TT_CV_CHO_BAO_CAO = 'cho_bao_cao';
export const TT_CV_HOAN_THANH = 'hoan_thanh';
export const TT_CV_HUY = 'huy';

const BANG_PHIEU_DUYET = new Set([
  'fp_mh_phieu_kho',
  'fp_mh_phieu_de_xuat_vat_tu',
  'fp_farm_de_xuat_mua_hang',
  'fp_farm_phieu_kho_phan_thuoc',
  'fp_pt_de_xuat_mua_hang',
  'fp_pt_phieu_kho',
]);

// --- Tiện ích đọc payload ----------------------------------------------------

function soNguyen(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function mangSo(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return v.map(soNguyen).filter((n): n is number => n !== null);
}

function doDaiMang(v: unknown): number {
  return Array.isArray(v) ? v.length : 0;
}

/** Đổi trạng thái thật sự, không tính ca INSERT hay ca giá trị không đổi. */
function daDoiTrangThai(dong: DongOutbox): boolean {
  return dong.trang_thai_moi !== null && dong.trang_thai_moi !== dong.trang_thai_cu;
}

// --- Bốn module phiếu có luồng duyệt ----------------------------------------

function phanTichPhieuDuyet(dong: DongOutbox): SuKienDaPhanTich[] {
  const tt = dong.trang_thai_moi;

  if (dong.thao_tac === 'INSERT') {
    return tt === TT_CHO_DUYET
      ? [{ loai: 'phieu.cho_duyet', muc: 'thuong', vai: ['nhom_duyet'], duLieu: {} }]
      : [];
  }

  if (daDoiTrangThai(dong)) {
    switch (tt) {
      case TT_CHO_DUYET:
        return [{ loai: 'phieu.cho_duyet', muc: 'thuong', vai: ['nhom_duyet'], duLieu: {} }];
      case TT_DOI_DUYET:
        return [{ loai: 'phieu.doi_duyet', muc: 'thuong', vai: ['nguoi_tao', 'nhom_duyet'], duLieu: {} }];
      case TT_DA_DUYET:
        return [{ loai: 'phieu.da_duyet', muc: 'thuong', vai: ['nguoi_tao'], duLieu: {} }];
      case TT_KHONG_DUYET:
        return [
          {
            loai: 'phieu.khong_duyet',
            muc: 'cao',
            vai: ['nguoi_tao'],
            duLieu: { lyDo: dong.payload['ghi_chu'] ?? dong.payload['mo_ta'] ?? null },
          },
        ];
      default:
        return [];
    }
  }

  // Đổi trạng thái xin sửa (chỉ phiếu kho có cột này; bảng khác luôn undefined
  // ở cả hai phía nên không lọt vào đây).
  const xinSua = phanTichXinSua(dong);
  if (xinSua) return xinSua;

  // Không đổi trạng thái mà phiếu đang ở "Đã duyệt" nghĩa là nội dung phiếu đã
  // duyệt bị sửa — người duyệt cần biết vì họ đã ký vào bản cũ. Kèm luôn danh
  // sách cột đã đổi để thông báo nói rõ sửa gì, khỏi phải mở phiếu ra dò.
  if (tt === TT_DA_DUYET) {
    return [
      {
        loai: 'phieu.sua_sau_duyet',
        muc: 'cao',
        vai: ['nguoi_tao', 'nguoi_duyet'],
        duLieu: { thayDoi: soSanhCotPhieu(dong) },
      },
    ];
  }

  return [];
}

/**
 * Luồng xin sửa phiếu kho đã duyệt. Trả null khi trang_thai_sua không đổi.
 * `da_cap → NULL` (cấp cao khoá lại) không báo — thao tác dọn dẹp của chính cấp cao.
 */
function phanTichXinSua(dong: DongOutbox): SuKienDaPhanTich[] | null {
  if (!dong.payload_cu) return null;
  const moi = dong.payload['trang_thai_sua'] ?? null;
  const cu = dong.payload_cu['trang_thai_sua'] ?? null;
  if (moi === cu) return null;

  const lyDo = dong.payload['ly_do_xin_sua'] ?? null;
  if (moi === TT_SUA_CHO_CAP) {
    return [{ loai: 'phieu.xin_sua', muc: 'cao', vai: ['quan_tri_module'], duLieu: { lyDo } }];
  }
  if (moi === TT_SUA_DA_CAP && cu === TT_SUA_CHO_CAP) {
    return [{ loai: 'phieu.duyet_xin_sua', muc: 'cao', vai: ['nguoi_xin_sua'], duLieu: {} }];
  }
  if (moi === null && cu === TT_SUA_CHO_CAP) {
    return [{ loai: 'phieu.tu_choi_xin_sua', muc: 'cao', vai: ['nguoi_xin_sua'], duLieu: { lyDo } }];
  }
  return [];
}

// --- Công việc ---------------------------------------------------------------

function phanTichCongViec(dong: DongOutbox): SuKienDaPhanTich[] {
  const ket: SuKienDaPhanTich[] = [];
  const cu = dong.payload_cu ?? {};
  const moi = dong.payload;

  if (dong.thao_tac === 'INSERT') {
    if (soNguyen(moi['trach_nhiem']) !== null) {
      ket.push({ loai: 'cong_viec.duoc_giao', muc: 'cao', vai: ['trach_nhiem'], duLieu: {} });
    }
    const hoTro = mangSo(moi['nguoi_ho_tro']);
    if (hoTro.length > 0) {
      ket.push({
        loai: 'cong_viec.them_ho_tro',
        muc: 'thuong',
        vai: ['ho_tro_moi'],
        duLieu: { hoTroMoi: hoTro },
      });
    }
    return ket;
  }

  // Đổi người chịu trách nhiệm → người mới cần biết ngay.
  const tnCu = soNguyen(cu['trach_nhiem']);
  const tnMoi = soNguyen(moi['trach_nhiem']);
  if (tnMoi !== null && tnMoi !== tnCu) {
    ket.push({ loai: 'cong_viec.duoc_giao', muc: 'cao', vai: ['trach_nhiem'], duLieu: {} });
  }

  // Chỉ báo cho người VỪA được thêm, không báo lại cả nhóm hỗ trợ cũ.
  const hoTroCu = new Set(mangSo(cu['nguoi_ho_tro']));
  const hoTroMoi = mangSo(moi['nguoi_ho_tro']).filter((id) => !hoTroCu.has(id));
  if (hoTroMoi.length > 0) {
    ket.push({
      loai: 'cong_viec.them_ho_tro',
      muc: 'thuong',
      vai: ['ho_tro_moi'],
      duLieu: { hoTroMoi },
    });
  }

  // trao_doi là mảng jsonb chỉ nối thêm — dài ra nghĩa là có bình luận mới.
  const soTraoDoiCu = doDaiMang(cu['trao_doi']);
  const soTraoDoiMoi = doDaiMang(moi['trao_doi']);
  if (soTraoDoiMoi > soTraoDoiCu) {
    const traoDoi = Array.isArray(moi['trao_doi']) ? moi['trao_doi'] : [];
    const cuoi = traoDoi[traoDoi.length - 1] as Record<string, unknown> | undefined;
    ket.push({
      loai: 'cong_viec.trao_doi_moi',
      muc: 'thuong',
      vai: ['nguoi_giao', 'trach_nhiem', 'ho_tro'],
      duLieu: { noiDungTraoDoi: cuoi?.['noi_dung'] ?? null },
    });
  }

  if (daDoiTrangThai(dong)) {
    switch (dong.trang_thai_moi) {
      case TT_CV_CHO_BAO_CAO:
        ket.push({ loai: 'cong_viec.cho_bao_cao', muc: 'cao', vai: ['nguoi_giao'], duLieu: {} });
        break;
      case TT_CV_HOAN_THANH:
        ket.push({ loai: 'cong_viec.hoan_thanh', muc: 'thuong', vai: ['nguoi_giao'], duLieu: {} });
        break;
      case TT_CV_HUY:
        ket.push({ loai: 'cong_viec.huy', muc: 'thuong', vai: ['trach_nhiem', 'ho_tro'], duLieu: {} });
        break;
      default:
        break;
    }
  }

  return ket;
}

// --- Phiếu hành chính --------------------------------------------------------

/**
 * Cột được coi là "nội dung phiếu" của phiếu hành chính — danh sách TRẮNG, cố ý.
 *
 * Dùng danh sách đen như 4 module phiếu kho sẽ báo nhầm ngay ngày đầu: luồng
 * duyệt kèm ghi chú ở admin-form-detail.tsx bắn HAI update — đổi trạng thái,
 * rồi ghi `ghi_chu` riêng mà không đổi trạng thái. Update thứ hai trông y hệt
 * "phiếu đã duyệt bị sửa". `ghi_chu` ở bảng này còn là nơi ghi lý do từ chối,
 * tức là ô làm việc của người duyệt chứ không phải nội dung người tạo khai.
 */
const COT_NOI_DUNG_PHIEU_HC = new Set(['ngay', 'den_ngay', 'tu_buoi', 'den_buoi', 'ca', 'loai_phieu_id', 'ly_do']);

/**
 * Một cấp duyệt. Hằng ADMIN_FORM_STATUSES phía app còn giá trị 'manager_approved'
 * nhưng đó là di sản: admin-form-service.ts chỉ ghi Chờ duyệt / Đã duyệt /
 * Từ chối / Đã hủy, và bảng không có cột quan_ly_id hay hcns_id.
 */
function phanTichPhieuHanhChinh(dong: DongOutbox): SuKienDaPhanTich[] {
  const tt = dong.trang_thai_moi;

  if (dong.thao_tac === 'INSERT') {
    return tt === TT_HC_CHO_DUYET
      ? [{ loai: 'hanh_chinh.cho_duyet', muc: 'cao', vai: ['nhom_duyet'], duLieu: {} }]
      : [];
  }

  // Không đổi trạng thái mà phiếu đang ở "Đã duyệt" = nội dung phiếu đã duyệt
  // bị sửa. Người duyệt cần biết vì họ đã ký vào bản cũ; người tạo cần biết vì
  // phiếu của mình có thể bị người khác sửa.
  if (!daDoiTrangThai(dong)) {
    if (dong.thao_tac !== 'UPDATE' || tt !== TT_HC_DA_DUYET) return [];
    const thayDoi = soSanhCotPhieu(dong).filter((td) => COT_NOI_DUNG_PHIEU_HC.has(td.cot));
    if (thayDoi.length === 0) return [];
    return [
      {
        loai: 'hanh_chinh.sua_sau_duyet',
        muc: 'cao',
        // Bảng không có cột người duyệt, nên người đã ký chỉ tìm lại được qua
        // nhóm duyệt (quản lý phòng của người tạo + quản trị + cấp bậc 1).
        vai: ['nguoi_tao', 'nhom_duyet'],
        duLieu: { thayDoi },
      },
    ];
  }

  switch (tt) {
    case TT_HC_CHO_DUYET:
      return [{ loai: 'hanh_chinh.cho_duyet', muc: 'cao', vai: ['nhom_duyet'], duLieu: {} }];
    case TT_HC_DA_DUYET:
      return [{ loai: 'hanh_chinh.da_duyet', muc: 'cao', vai: ['nguoi_tao'], duLieu: {} }];
    case TT_HC_TU_CHOI:
      return [
        {
          loai: 'hanh_chinh.tu_choi',
          muc: 'cao',
          vai: ['nguoi_tao'],
          duLieu: { lyDo: dong.payload['ghi_chu'] ?? null },
        },
      ];
    case TT_HC_DA_HUY:
      return [{ loai: 'hanh_chinh.da_huy', muc: 'thuong', vai: ['nhom_duyet'], duLieu: {} }];
    default:
      return [];
  }
}

// --- Đơn đặt hàng ------------------------------------------------------------

/**
 * Máy trạng thái 7 bước nhưng chỉ 5 mốc đáng báo. Bỏ Đã gửi và Đã đóng: không ai phải hành
 * động vì chúng. Đơn mới tạo vào thẳng Chờ duyệt (migration 049 bỏ Nháp) nên INSERT cũng báo nhóm duyệt.
 */
function phanTichDonDatHang(dong: DongOutbox): SuKienDaPhanTich[] {
  if (!daDoiTrangThai(dong)) return [];

  switch (dong.trang_thai_moi) {
    case TT_DH_CHO_DUYET:
      return [{ loai: 'don_hang.cho_duyet', muc: 'thuong', vai: ['nhom_duyet'], duLieu: {} }];
    case TT_DH_DA_XAC_NHAN:
      return [{ loai: 'don_hang.da_xac_nhan', muc: 'thuong', vai: ['nguoi_tao'], duLieu: {} }];
    case TT_DH_DANG_GIAO:
      return [{ loai: 'don_hang.dang_giao', muc: 'thuong', vai: ['nguoi_tao'], duLieu: {} }];
    case TT_DH_DA_NHAN_DU:
      return [{ loai: 'don_hang.da_nhan_du', muc: 'thuong', vai: ['nguoi_tao'], duLieu: {} }];
    case TT_DH_HUY:
      return [{ loai: 'don_hang.huy', muc: 'cao', vai: ['nguoi_tao', 'nguoi_duyet'], duLieu: {} }];
    default:
      return [];
  }
}

// --- Sổ quỹ: duyệt / không duyệt ------------------------------------------

/**
 * Chỉ báo cho người lập phiếu khi phiếu được xét. Phiếu mới (INSERT) không báo —
 * trigger chỉ bắt UPDATE OF trang_thai — và `→ cho_duyet` (cấp cao đưa về) cũng im:
 * người lập sửa lại được, không có việc gì phải làm ngay.
 */
function phanTichQuyThuChi(dong: DongOutbox): SuKienDaPhanTich[] {
  if (!daDoiTrangThai(dong)) return [];

  switch (dong.trang_thai_moi) {
    case TT_QUY_DA_DUYET:
      return [{ loai: 'quy.da_duyet', muc: 'thuong', vai: ['nguoi_tao'], duLieu: {} }];
    case TT_QUY_KHONG_DUYET:
      // Mức cao: tiền đã chi nhưng không được quyết toán, người lập phải xử lý.
      return [
        {
          loai: 'quy.khong_duyet',
          muc: 'cao',
          vai: ['nguoi_tao'],
          duLieu: { lyDo: dong.payload['ly_do_khong_duyet'] ?? null },
        },
      ];
    default:
      return [];
  }
}

// --- Checklist công đoạn (mig 073) -------------------------------------------

/**
 * - → cho_kiem_tra (Chuyển, hoặc cấp cao mở lại phiếu đã nhận): báo khâu kiểm tra lại.
 * - → tra_lai: báo người tạo phiếu, mức cao, kèm lý do.
 * - cho_kiem_tra → hoan_thanh (khâu sau Nhận): báo người tạo phiếu.
 * Huỷ, mở lại phiếu huỷ, Chuyển của mẫu không có khâu sau: không báo.
 */
function phanTichChecklist(dong: DongOutbox): SuKienDaPhanTich[] {
  if (!daDoiTrangThai(dong)) return [];
  switch (dong.trang_thai_moi) {
    case 'cho_kiem_tra':
      return [{
        loai: 'checklist.cho_kiem_tra',
        muc: 'thuong',
        vai: ['khau_kiem_tra'],
        duLieu: { lanTraLai: Number(dong.payload['so_lan_tra_lai'] ?? 0) },
      }];
    case 'tra_lai':
      return [{
        loai: 'checklist.tra_lai',
        muc: 'cao',
        vai: ['nguoi_tao'],
        duLieu: { lyDo: dong.payload['ly_do_tra_lai'] ?? null },
      }];
    case 'hoan_thanh':
      if (dong.trang_thai_cu !== 'cho_kiem_tra') return [];
      return [{ loai: 'checklist.da_nhan', muc: 'thuong', vai: ['nguoi_tao'], duLieu: {} }];
    default:
      return [];
  }
}

// --- Cổng vào ----------------------------------------------------------------

// --- Lịch bảo dưỡng tài sản -----------------------------------------------------

const MUC_HAN_BAO_DUONG = new Set(['sap_toi', 'den_han', 'qua_han']);

/**
 * `trang_thai_moi` là mức hạn do rpc_tb_quet_lich_bao_duong tính (mig 160). Luôn mức
 * thường, kể cả quá hạn: cấp bậc 1 xem trong chuông là đủ, không rung mỗi tuần.
 */
function phanTichLichBaoDuong(dong: DongOutbox): SuKienDaPhanTich[] {
  const muc = dong.trang_thai_moi;
  if (muc === null || !MUC_HAN_BAO_DUONG.has(muc)) return [];
  return [{ loai: `bao_duong.${muc}`, muc: 'thuong', vai: ['nguoi_phu_trach', 'quan_tri_module'], duLieu: {} }];
}

export function phanTichSuKien(dong: DongOutbox): SuKienDaPhanTich[] {
  if (BANG_PHIEU_DUYET.has(dong.bang)) return phanTichPhieuDuyet(dong);
  if (dong.bang === 'fp_hc_cong_viec') return phanTichCongViec(dong);
  if (dong.bang === 'fp_hr_phieu_hanh_chinh') return phanTichPhieuHanhChinh(dong);
  if (dong.bang === 'fp_mh_don_dat_hang') return phanTichDonDatHang(dong);
  if (dong.bang === 'fp_tc_quy_thu_chi') return phanTichQuyThuChi(dong);
  if (dong.bang === 'fp_farm_cl_phieu') return phanTichChecklist(dong);
  if (dong.bang === 'fp_ts_lich_bao_duong') return phanTichLichBaoDuong(dong);
  return [];
}
