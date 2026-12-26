import type { FarmBaoCaoNhanCong } from '../../bao-cao-nhan-cong/core/types';
import type { FarmDuBaoSlDongThung } from '../../du-bao-sl-dong-thung/core/types';
import type { FarmBaoCaoKpiThuongRow } from '../../shared/kpi-thuong/types';
import { computeKpiPhanTram } from '../../shared/kpi-thuong/types';
import { computeDuBaoSlDongThungKpiFromFarm } from '../../du-bao-sl-dong-thung/core/kpi';
import { BCSC_THU_HOI, BCSC_XUAT_KHAU, computeBcscThuongTheoCongThuc, type BcscMucThuong } from './kpi-thuong-cong-thuc';
import { boSungDongThuHoi } from './kpi-thuong-presets';
import type { PhamCapRowFormValues } from './pham-cap';
import { enrichPhamCapRowsWithDerived } from './pham-cap-derived';
import { sumTongGioQuyDoiRowIVFromRows } from '../../bao-cao-nhan-cong/core/ct-sub';
import {
  normalizeChiTietForDisplay,
  sumChiTietNumericPart,
  sumTongCongQuyDoiTuChiTiet,
  sumTongCongQuyDoiPhieu,
  sumTongGioTangCaTichTuChiTiet,
  chuyenTtLabelByThuTu,
} from '../../bao-cao-nhan-cong/core/types';

const EPS = 1e-9;

/** Phiếu nhân công cùng chi nhánh + ngày (đầu tiên nếu có trùng — DB unique nên tối đa một). */
export function findBaoCaoNhanCongByBranchAndDate(
  list: FarmBaoCaoNhanCong[],
  ngay: string,
  idChiNhanh: string | null | undefined
): FarmBaoCaoNhanCong | null {
  if (!ngay || !idChiNhanh || String(idChiNhanh).trim() === '') return null;
  const idStr = String(idChiNhanh);
  const row = list.find(
    (r) => r.ngay === ngay && r.id_chi_nhanh != null && String(r.id_chi_nhanh) === idStr
  );
  return row ?? null;
}

/** Phiếu dự báo SL đóng thùng cùng chi nhánh + ngày. */
export function findDuBaoSlDongThungByBranchAndDate(
  list: FarmDuBaoSlDongThung[],
  ngay: string,
  idChiNhanh: string | null | undefined
): FarmDuBaoSlDongThung | null {
  if (!ngay || !idChiNhanh || String(idChiNhanh).trim() === '') return null;
  const idStr = String(idChiNhanh);
  const row = list.find(
    (r) => r.ngay === ngay && r.id_chi_nhanh != null && String(r.id_chi_nhanh) === idStr
  );
  return row ?? null;
}

/** Mục tiêu KPI dòng 4 (Tỷ lệ thu hồi) = dòng 15 ĐBĐT: Tổng số thùng dự kiến (TT). */
export function extractSoThungDuBaoFromDbdt(
  dbdt: FarmDuBaoSlDongThung | null
): number | null {
  if (!dbdt) return null;
  const thung = computeDuBaoSlDongThungKpiFromFarm(dbdt).tong_so_thung_thuc_te;
  return Number.isFinite(thung) ? thung : null;
}

/** % chênh lệch thực tế so với mục tiêu: (tt − mt) / mt × 100; âm = thiếu so với dự báo. */
export function computeKpiPhanTramChenhLech(thucTe: number, mucTieu: number): number | null {
  if (!Number.isFinite(thucTe) || !Number.isFinite(mucTieu) || mucTieu <= EPS) return null;
  return ((thucTe - mucTieu) / mucTieu) * 100;
}

/**
 * Phẩm cấp mặc định tính vào «Số lượng thùng xuất khẩu» khi farm chưa cài danh sách riêng
 * (`fp_var_bcsc_kpi_muc_tieu.pham_cap_xuat_khau`, migration 121).
 */
export const BCSC_PHAM_CAP_XUAT_KHAU_MAC_DINH: readonly string[] = ['Nải', 'CP', 'CP lớn', 'CP nhỏ', 'CP 18kg'];

/**
 * Chuẩn hoá tên phẩm cấp để so khớp: NFC, bỏ khoảng trắng hai đầu, chữ thường («18KG» = «18kg»).
 * Dòng mặc định cũ «18KG» đã đổi tên thành «CP 18kg» → coi là một (cài đặt farm đang lưu «18KG»).
 */
export function chuanHoaTenPhamCap(ten: string | null | undefined): string {
  const key = String(ten ?? '').normalize('NFC').trim().toLowerCase();
  return key === '18kg' ? 'cp 18kg' : key;
}

/** Danh sách cài đặt → tập tên đã chuẩn hoá; null / rỗng → mặc định Nải + CP + CP lớn + CP nhỏ + CP 18kg. */
function tapPhamCapXuatKhau(danhSach: readonly string[] | null | undefined): Set<string> {
  const ten = (danhSach ?? []).map(chuanHoaTenPhamCap).filter(Boolean);
  return new Set(ten.length > 0 ? ten : BCSC_PHAM_CAP_XUAT_KHAU_MAC_DINH.map(chuanHoaTenPhamCap));
}

type PhamCapRowNguon = Pick<PhamCapRowFormValues, 'ten_pham_cap' | 'so_thung' | 'so_tham_chieu'> &
  Partial<Pick<PhamCapRowFormValues, 'so_thung_quy_doi' | 'he_so_quy_doi' | 'ghi_chu'>>;

/**
 * Thực tế KPI hàng 3 «Số lượng thùng xuất khẩu» = tổng cột «Tỷ lệ %» (theo kg) của các phẩm cấp trong
 * `phamCapXuatKhau` (cài đặt farm × ngày; null = mặc định Nải + CP + CP lớn + CP nhỏ + CP 18kg). Chưa có kg nào → null.
 */
export function computeTyLeXuatKhauPct(
  rows: readonly PhamCapRowNguon[] | null | undefined,
  phamCapXuatKhau?: readonly string[] | null
): number | null {
  const tap = tapPhamCapXuatKhau(phamCapXuatKhau);
  const formRows: PhamCapRowFormValues[] = (rows ?? []).map((r) => ({
    ten_pham_cap: r.ten_pham_cap ?? '',
    so_tham_chieu: Number(r.so_tham_chieu) || 0,
    so_thung: Number(r.so_thung) || 0,
    so_thung_quy_doi: Number(r.so_thung_quy_doi) || 0,
    he_so_quy_doi: r.he_so_quy_doi ?? null,
    ghi_chu: typeof r.ghi_chu === 'string' ? r.ghi_chu : '',
  }));
  const enriched = enrichPhamCapRowsWithDerived(formRows);
  if (!enriched.some((r) => r.tong_kg > EPS)) return null;
  return enriched
    .filter((r) => tap.has(chuanHoaTenPhamCap(r.ten_pham_cap)))
    .reduce((sum, r) => sum + r.ty_le_pct, 0);
}

/**
 * Ghi chú 4 dòng đầu bảng chỉ số BCNC trên báo cáo sơ chế — từ ghi chú phiếu + ghi chú từng chuyền (I.1…III).
 * Dòng 1–2: cùng nội dung (phiếu + các chuyền có ghi chú). Dòng 3–4: '—' (dòng IV là tổng tính toán, không có ghi chú riêng). Dòng 5 (tổng ngày) cũng '—'.
 */
export function extractBcncTableGhiChuRows(bcnc: FarmBaoCaoNhanCong | null): [string, string, string, string] {
  if (!bcnc) return ['—', '—', '—', '—'];
  const { production } = normalizeChiTietForDisplay(bcnc.chi_tiet ?? []);
  const slip = bcnc.ghi_chu?.trim() ?? '';
  const lineParts = production
    .map((r) => {
      const g = r.ghi_chu?.trim();
      if (!g) return '';
      const tt = chuyenTtLabelByThuTu(r.thu_tu);
      return `${tt}: ${g}`;
    })
    .filter(Boolean);
  const merged = [slip, ...lineParts].filter(Boolean).join(' · ') || '—';
  return [merged, merged, '—', '—'];
}

/** Bốn chỉ số đọc từ báo cáo nhân công (theo plan). */
export interface BcscLaborFromBcncSnapshot {
  /** CN ngày + CN nửa (dòng IV, chỉ 5 chuyền sản xuất) — map nhãn "Tổng số công nhân làm việc" */
  tongCongQuyDoiPhieu: number;
  /** Tổng giờ QĐ dòng IV = Σ(sl×giờ) CN ngày + CN nửa từ sub (5 chuyền sản xuất) */
  tongGioCnNgay: number;
  /** Công QĐ dòng IV — tổng công quy đổi 5 chuyền sản xuất */
  congQdRowIV: number;
  /** Tổng giờ TC dòng IV — tổng giờ tăng ca tích 5 chuyền sản xuất */
  tongGioTcRowIV: number;
  /** Công QĐ dòng TỔNG NGÀY = dòng IV + dòng V (khớp ô Công QĐ "TỔNG NGÀY" của BCNC) */
  congQdTongNgay: number;
}

export function extractLaborSnapshotFromBcnc(bcnc: FarmBaoCaoNhanCong): BcscLaborFromBcncSnapshot {
  const { production } = normalizeChiTietForDisplay(bcnc.chi_tiet ?? []);
  const prodTotals = sumChiTietNumericPart(production);
  // Row 1: CN ngày + CN nửa (dòng IV) — đếm đầu người, không quy đổi
  const tongCongQuyDoiPhieu = prodTotals.sl_cong_ngay + prodTotals.sl_cong_nua;
  const tongGioCnNgay = sumTongGioQuyDoiRowIVFromRows(production);
  return {
    tongCongQuyDoiPhieu,
    tongGioCnNgay,
    congQdRowIV: sumTongCongQuyDoiTuChiTiet(production),
    tongGioTcRowIV: sumTongGioTangCaTichTuChiTiet(production),
    congQdTongNgay: sumTongCongQuyDoiPhieu(bcnc),
  };
}

export interface BcscKpiComputed {
  /** Tổng số thùng quy đổi từ bảng phẩm cấp */
  thungThanhPham: number | null;
  nsThungCongNgay: number | null;
  nsThungGioCong: number | null;
  /** Tổng kg / giờ tính năng suất */
  nsBinhQuanNguoiGio: number | null;
  tongLuong: number | null;
  chiPhiNhanCongPerKg: number | null;
}

/**
 * Mẫu số chung của 3 chỉ số năng suất = giờ QĐ (IV) + giờ TC (IV) − giờ chờ chuối đã duyệt (migration 162), không âm.
 * `gioChoChuoi` null = chưa đọc được giờ chờ → null (không hiện năng suất chưa trừ như số thật).
 */
export function gioTinhNangSuat(
  snap: Pick<BcscLaborFromBcncSnapshot, 'tongGioCnNgay' | 'tongGioTcRowIV'>,
  gioChoChuoi: number | null
): number | null {
  if (gioChoChuoi == null) return null;
  return Math.max(0, snap.tongGioCnNgay + snap.tongGioTcRowIV - gioChoChuoi);
}

/** `gioChoChuoi`: Σ giờ trừ của phiếu chờ chuối ĐÃ DUYỆT cùng ngày × nhà (`useGioTruChoNgay`); null = chưa tải được. */
export function computeBaoCaoSoCheKpis(
  tongThungQD: number,
  bcnc: FarmBaoCaoNhanCong | null,
  tongKg: number,
  tongLuong: number,
  gioChoChuoi: number | null
): BcscKpiComputed {
  const thung =
    Number.isFinite(tongThungQD) && tongThungQD >= 0 ? tongThungQD : null;
  const salary = Number.isFinite(tongLuong) && tongLuong >= 0 ? tongLuong : null;
  const kg = Number.isFinite(tongKg) && tongKg > EPS ? tongKg : null;
  const chiPhiNhanCongPerKg = salary != null && kg != null ? salary / kg : null;

  if (!bcnc) {
    return {
      thungThanhPham: thung,
      nsThungCongNgay: null,
      nsThungGioCong: null,
      nsBinhQuanNguoiGio: null,
      tongLuong: salary,
      chiPhiNhanCongPerKg,
    };
  }

  const snap = extractLaborSnapshotFromBcnc(bcnc);
  const tongGioLam = gioTinhNangSuat(snap, gioChoChuoi) ?? 0;

  // 11: NS thùng/công ngày = thung × 8 / tongGioLam  (1 công = 8 giờ)
  const nsThungCongNgay =
    thung != null && tongGioLam > EPS ? (thung * 8) / tongGioLam : null;
  // 12: NS thùng/giờ công = thung / tongGioLam
  const nsThungGioCong = thung != null && tongGioLam > EPS ? thung / tongGioLam : null;
  // 13: NS bình quân người /giờ = Tổng kg / giờ tính năng suất
  const nsBinhQuanNguoiGio = kg != null && tongGioLam > EPS ? kg / tongGioLam : null;

  return {
    thungThanhPham: thung,
    nsThungCongNgay,
    nsThungGioCong,
    nsBinhQuanNguoiGio,
    tongLuong: salary,
    chiPhiNhanCongPerKg,
  };
}

export interface BcscKpiThuongPresetSource {
  thucTeValue: number | null;
  isHigherBetter: boolean;
  /**
   * Mục tiêu tự lấy (không nhập tay) — có trường này thì cột % là chênh lệch so mục tiêu
   * và Đạt khi thực tế ≥ mục tiêu (Tỷ lệ thu hồi: mục tiêu = số thùng dự báo ĐBĐT).
   */
  mucTieuValue?: number | null;
  /** ĐVT ghi đè lên dòng đã lưu. */
  donViTinh?: string;
  /** Tên hạng mục ghi đè lên dòng đã lưu (phiếu cũ cũng hiện tên mới). */
  tenHangMuc?: string;
  /**
   * Mục tiêu theo cài đặt farm × ngày hiệu lực (super admin cài, `fp_var_bcsc_kpi_muc_tieu`) hoặc mục tiêu
   * cố định theo quy chế. Có số → thay mục tiêu nhập tay của dòng, ô mục tiêu chỉ đọc.
   */
  mucTieuCaiDat?: number | null;
  /**
   * Ngưỡng thực tế để đánh giá «Đạt» khác mục tiêu (vd. thùng xuất khẩu: mục tiêu 85%, Đạt từ 80%).
   * Không có → so với mục tiêu. Dòng thùng xuất khẩu dùng luôn làm ngưỡng có thưởng.
   */
  nguongDat?: number;
  /** Mức thưởng + ngưỡng có thưởng theo ngày phiếu (`mucThuongTheoNgay`, migration 152). */
  mucThuong: BcscMucThuong;
}

export function resolveBcscPresetKpiDerivedFields(
  source: Omit<BcscKpiThuongPresetSource, 'mucThuong'>,
  mucTieu: string | null | undefined
): {
  thucTeStr: string | null;
  /** Chỉ có khi source tự lấy mục tiêu (`mucTieuValue`) hoặc có mục tiêu cài đặt / cố định (`mucTieuCaiDat`). */
  mucTieuStr: string | null;
  phanTram: number | null;
  danhGia: string | null;
  /** Tỷ lệ đạt dùng cho công thức thưởng (= `phanTram`; dòng tự lấy mục tiêu: thực tế ÷ mục tiêu × 100). */
  tyLeDat: number | null;
} {
  const thucTeStr = numericKpiString(source.thucTeValue);
  if ('mucTieuValue' in source) {
    const mucTieuStr = numericKpiString(source.mucTieuValue);
    const tt = source.thucTeValue as number;
    const mt = source.mucTieuValue as number;
    // Chưa có dự báo (hoặc dự báo 0 thùng) → không so được
    if (thucTeStr == null || mucTieuStr == null || mt <= EPS) {
      return { thucTeStr, mucTieuStr, phanTram: null, danhGia: null, tyLeDat: null };
    }
    return {
      thucTeStr,
      mucTieuStr,
      phanTram: computeKpiPhanTramChenhLech(tt, mt),
      danhGia: tt >= mt ? 'Đạt' : 'Không đạt',
      tyLeDat: (tt / mt) * 100,
    };
  }
  const mucTieuCaiDatStr = numericKpiString(source.mucTieuCaiDat);
  const mt = mucTieuCaiDatStr ?? mucTieu;
  if (thucTeStr == null) {
    return { thucTeStr: null, mucTieuStr: mucTieuCaiDatStr, phanTram: null, danhGia: null, tyLeDat: null };
  }
  const phanTram = source.isHigherBetter
    ? computeKpiPhanTram(mt, thucTeStr)
    : computeKpiPhanTramNguoc(mt, thucTeStr);
  const danhGia = computePresetDanhGia(
    thucTeStr,
    source.nguongDat != null ? String(source.nguongDat) : mt,
    source.isHigherBetter
  );
  return { thucTeStr, mucTieuStr: mucTieuCaiDatStr, phanTram, danhGia, tyLeDat: phanTram };
}

/**
 * Chỉ tiêu càng thấp càng tốt (tỷ lệ lỗi): % đạt = mục tiêu ÷ thực tế × 100, TRẦN 100%
 * (lỗi ≤ mục tiêu = đạt đủ; tránh số vô lý kiểu 5 ÷ 0,54 = 925%). Thực tế 0 = 100%.
 */
function computeKpiPhanTramNguoc(mucTieu: string | null | undefined, thucTe: string | null): number | null {
  const tt = parseFloat(String(thucTe ?? '').replace(',', '.'));
  const mt = parseFloat(String(mucTieu ?? '').replace(',', '.'));
  if (!Number.isFinite(tt) || !Number.isFinite(mt) || mt <= EPS) return null;
  return tt <= 0 ? 100 : Math.min((mt / tt) * 100, 100);
}

function numericKpiString(value: number | null | undefined): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  return String(Math.round(value * 10000) / 10000);
}

function computePresetDanhGia(
  thucTe: string | null,
  mucTieu: string | null | undefined,
  isHigherBetter: boolean
): string | null {
  if (thucTe == null) return null;
  const tt = parseFloat(thucTe.replace(',', '.'));
  const mt = parseFloat(String(mucTieu ?? '').replace(',', '.'));
  if (!Number.isFinite(tt) || !Number.isFinite(mt)) return null;
  return (isHigherBetter ? tt >= mt : tt <= mt) ? 'Đạt' : 'Không đạt';
}

export function buildBaoCaoSoCheKpiThuongPresetSources(
  kpis: BcscKpiComputed,
  danhGiaLoiQcPct: number | null,
  /** % theo kg các phẩm cấp xuất khẩu của farm (`computeTyLeXuatKhauPct`, mặc định Nải + CP). */
  tyLeXuatKhauPct: number | null,
  /** Phiếu dự báo SL đóng thùng cùng ngày + nhà sơ chế — mục tiêu dòng Tỷ lệ thu hồi. */
  dbdt: FarmDuBaoSlDongThung | null,
  /**
   * Thực tế dòng Tỷ lệ thu hồi = Σ cột «Số thùng» bảng phẩm cấp (thùng thật, KHÔNG quy đổi hệ số —
   * chốt 03/12/2026; `sumPhamCapDisplayTotals(...).so_thung`). Khớp fn_bcsc_dong_bo_thu_hoi (migration 120).
   */
  tongSoThung: number | null,
  /**
   * Mục tiêu cài đặt theo farm × ngày phiếu (`mucTieuKpiTheoNgay`); null = farm chưa cài → dòng 0–1 nhập tay,
   * dòng thùng xuất khẩu dùng mặc định 85% / ngưỡng 80%.
   */
  mucTieuCaiDat:
    | {
        nangSuat: number | null;
        loi: number | null;
        xuatKhau?: number | null;
        nguongXuatKhau?: number | null;
      }
    | null
    | undefined,
  /** Mức thưởng theo ngày phiếu (`mucThuongTheoNgay`). */
  mucThuong: BcscMucThuong
): BcscKpiThuongPresetSource[] {
  const nguon: Omit<BcscKpiThuongPresetSource, 'mucThuong'>[] = [
    { thucTeValue: kpis.nsThungGioCong, isHigherBetter: true, mucTieuCaiDat: mucTieuCaiDat?.nangSuat ?? null },
    // null = chưa đạt kiểm tra (thiếu thùng) → không có thực tế, không tính thưởng lỗi.
    {
      thucTeValue: danhGiaLoiQcPct != null && Number.isFinite(danhGiaLoiQcPct) ? danhGiaLoiQcPct : null,
      isHigherBetter: false,
      mucTieuCaiDat: mucTieuCaiDat?.loi ?? null,
    },
    {
      // Số lượng thùng xuất khẩu: % phẩm cấp XK của farm (mặc định Nải + CP) so với mục tiêu (mặc định 85%), Đạt (có thưởng) từ ngưỡng (mặc định 80%).
      thucTeValue: tyLeXuatKhauPct != null && Number.isFinite(tyLeXuatKhauPct) ? tyLeXuatKhauPct : null,
      isHigherBetter: true,
      mucTieuCaiDat: mucTieuCaiDat?.xuatKhau ?? BCSC_XUAT_KHAU.mucTieuPct,
      nguongDat: mucTieuCaiDat?.nguongXuatKhau ?? BCSC_XUAT_KHAU.nguongThucTePct,
      donViTinh: '%',
      tenHangMuc: BCSC_XUAT_KHAU.tenHangMuc,
    },
    {
      // Tỷ lệ thu hồi (cho thưởng vượt công nhân): số thùng thật (phẩm cấp, không quy đổi) so với số thùng dự báo ĐBĐT.
      thucTeValue: tongSoThung != null && Number.isFinite(tongSoThung) ? tongSoThung : null,
      mucTieuValue: extractSoThungDuBaoFromDbdt(dbdt),
      isHigherBetter: true,
      donViTinh: BCSC_THU_HOI.donViTinh,
      tenHangMuc: BCSC_THU_HOI.tenHangMuc,
    },
  ];
  return nguon.map((s) => ({ ...s, mucThuong }));
}

export function enrichBaoCaoSoCheKpiThuongRows(
  rows: FarmBaoCaoKpiThuongRow[],
  presetSources: readonly BcscKpiThuongPresetSource[]
): FarmBaoCaoKpiThuongRow[] {
  if (rows.length === 0) return rows;
  // Phiếu lưu trước 02/12/2026 chỉ có 3 dòng → hiện thêm dòng Tỷ lệ thu hồi tính sống.
  const day = boSungDongThuHoi(rows, (r) => ({
    ...r,
    id: 'bo-sung-thu-hoi',
    id_bao_cao: rows[0].id_bao_cao,
    thu_tu: rows.length + 1,
  }));
  return day.map((row, index) => {
    if (index >= presetSources.length) return row;
    const source = presetSources[index];
    const { thucTeStr, mucTieuStr, phanTram, danhGia, tyLeDat } = resolveBcscPresetKpiDerivedFields(
      source,
      row.muc_tieu
    );
    const base = {
      ...row,
      ...(source.tenHangMuc ? { ten_hang_muc: source.tenHangMuc } : {}),
      ...(source.donViTinh ? { don_vi_tinh: source.donViTinh } : {}),
      ...('mucTieuValue' in source || mucTieuStr != null ? { muc_tieu: mucTieuStr } : {}),
      // Thưởng QL / nhóm tỉa / nhóm CP theo quy chế (cột không có trong kết quả giữ số nhập tay)
      ...computeBcscThuongTheoCongThuc(index, tyLeDat, source.mucThuong, source.thucTeValue, source.nguongDat),
    };
    if (thucTeStr == null) {
      // Dòng xuất khẩu không còn so ĐBĐT — phiếu chưa có kg thì xoá số cũ (thùng) để khỏi lẫn đơn vị.
      return source.tenHangMuc ? { ...base, thuc_te: null, phan_tram: null, danh_gia: null } : base;
    }
    return {
      ...base,
      thuc_te: thucTeStr,
      phan_tram: phanTram,
      danh_gia: 'mucTieuValue' in source ? danhGia : (danhGia ?? row.danh_gia),
    };
  });
}
