/**
 * Lương khoán theo kg thành phẩm (migration 134, chị Hương NSC 08/12/2026) — CHỈ ĐỂ XEM / SO SÁNH, không cộng lương.
 *
 *   Tiền khoán ngày  = Σ phẩm cấp (kg × đ/kg); kg của dòng = số thùng × kg/thùng (`phamCapTongKgRow`) ở Báo cáo sơ chế.
 *   Đơn giá          = theo nhà sơ chế × mốc «áp dụng từ ngày» (mốc tu_ngay lớn nhất ≤ ngày); tên khớp `normalizePhamCapKey`.
 *   Người được chia  = mọi người có tên ở 5 chuyền sản xuất, giờ công + giờ TC > 0 (không lọc nhóm / vị trí),
 *                     trừ Quản lý (vị trí Nhóm lương = quan_ly) khi bật tuỳ chọn «Bỏ QL» (migration 147).
 *   Chia             = trọng số giờ × hệ số chuyền × hệ số nhóm (chưa chia nhóm → hệ số nhóm 1); Ki KHÔNG áp.
 *   Giờ thanh toán   = tổng giờ người được chia (công + TC) − giờ chờ chuối đã duyệt (migration 162), không âm.
 *   Đ/giờ            = tiền khoán ÷ giờ thanh toán. Giờ chờ ghi theo khâu, không theo tên → tiền từng người KHÔNG đổi.
 *   Thưởng xếp loại  = xếp loại A/B/C theo tháng (migration 147) × số ngày công trong tháng × mức A/B (20k/13k);
 *                     công ty trả thêm, không trừ quỹ khoán; QL/nhóm trưởng/công nhân đều được xếp loại.
 */
import { gonTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import { phamCapTongKgRow } from '../../bao-cao-so-che/core/pham-cap-derived';
import { normalizePhamCapKey } from '../../bao-cao-so-che/core/pham-cap';
import {
  donGiaGioTheoNhom,
  heSoHieuLuc,
  HE_SO_MAC_DINH,
  khoaNguoi,
  lamTronGiuTong,
  type CaiDatThuongVuot,
  type HeSoNhom,
  type NhomLuong,
} from './thuong-vuot-thung';
import { CHUYEN_PRODUCTION_CODES, type LoaiChuyen } from './types';

/** Chỉ tiêu «Sơ chế» (buồng) của Báo cáo sơ chế. */
export const MA_CHI_TIEU_SO_CHE = 'tong_buong_so_che';

/** Tên phẩm cấp gợi ý sẵn ở Cài đặt đơn giá khoán. */
export const PHAM_CAP_GOI_Y = ['Nải', 'CP', 'CP lớn', 'CP nhỏ', 'CL', 'Nội địa', 'Nội địa 8kg', 'Nội địa 6kg', 'CP 18kg'] as const;

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// ---------------------------------------------------------------------------
// Đơn giá theo mốc
// ---------------------------------------------------------------------------

export interface MocDonGiaKhoan {
  /** yyyy-mm-dd */
  tuNgay: string;
  /** Khoá `normalizePhamCapKey` → đ/kg. */
  donGia: Record<string, number>;
  /** Khoá → tên như đã gõ khi lưu. */
  tenGoc: Record<string, string>;
}

export type LichDonGiaKhoan = readonly MocDonGiaKhoan[];

// ---------------------------------------------------------------------------
// Tuỳ chọn lương khoán + thưởng xếp loại A/B theo tháng
// ---------------------------------------------------------------------------

export type XepLoaiKhoan = 'A' | 'B' | 'C';
export const XEP_LOAI_KHOAN: readonly XepLoaiKhoan[] = ['A', 'B', 'C'];

/** Tuỳ chọn tab Lương khoán của một nhà sơ chế (fp_var_bcnc_khoan_cai_dat). */
export interface TuyChonKhoan {
  /** Bỏ người có vị trí Nhóm lương = Quản lý khỏi phần chia tiền khoán theo kg. */
  boQl: boolean;
  /** Bật thưởng xếp loại A/B theo tháng (công ty trả thêm, không trừ quỹ khoán). */
  thuongXepLoai: boolean;
  /** Thưởng loại A mỗi ngày công (đ/ngày). */
  mucA: number;
  /** Thưởng loại B mỗi ngày công (đ/ngày). */
  mucB: number;
}

export const TUY_CHON_KHOAN_MAC_DINH: TuyChonKhoan = {
  boQl: true,
  thuongXepLoai: true,
  mucA: 20_000,
  mucB: 13_000,
};

export function laXepLoaiKhoan(v: unknown): v is XepLoaiKhoan {
  return v === 'A' || v === 'B' || v === 'C';
}

/** Dòng `fp_var_bcnc_khoan_cai_dat` → tuỳ chọn; thiếu dòng / giá trị sai → mặc định. */
export function khoanCaiDatTuDb(
  row: { bo_ql?: unknown; thuong_xep_loai?: unknown; muc_a?: unknown; muc_b?: unknown } | null | undefined
): TuyChonKhoan {
  if (!row) return { ...TUY_CHON_KHOAN_MAC_DINH };
  const mucA = giaHopLe(row.muc_a);
  const mucB = giaHopLe(row.muc_b);
  return {
    boQl: typeof row.bo_ql === 'boolean' ? row.bo_ql : TUY_CHON_KHOAN_MAC_DINH.boQl,
    thuongXepLoai:
      typeof row.thuong_xep_loai === 'boolean' ? row.thuong_xep_loai : TUY_CHON_KHOAN_MAC_DINH.thuongXepLoai,
    mucA: mucA != null ? Math.round(mucA) : TUY_CHON_KHOAN_MAC_DINH.mucA,
    mucB: mucB != null ? Math.round(mucB) : TUY_CHON_KHOAN_MAC_DINH.mucB,
  };
}

/** Thưởng xếp loại tháng = mức A/B × số ngày công; C / chưa xếp / tắt thưởng → 0. */
export function tinhThuongXepLoai(
  xepLoai: XepLoaiKhoan | null | undefined,
  soNgay: number,
  tuyChon: Pick<TuyChonKhoan, 'thuongXepLoai' | 'mucA' | 'mucB'>
): number {
  if (!tuyChon.thuongXepLoai || !(soNgay > 0)) return 0;
  if (xepLoai === 'A') return Math.round(tuyChon.mucA * soNgay);
  if (xepLoai === 'B') return Math.round(tuyChon.mucB * soNgay);
  return 0;
}

/** Đơn giá đọc từ jsonb / ô nhập: số ≥ 0 (chuỗi «1.000» không nhận — DB lưu số); trống / sai → null. */
const giaHopLe = (v: unknown): number | null => {
  if (v == null || (typeof v === 'string' && v.trim() === '')) return null; // Number('') = 0 → ô trống KHÔNG phải 0đ
  const n = typeof v === 'string' ? Number(v.trim()) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Dòng `fp_var_bcnc_don_gia_khoan` → lịch mốc tăng dần (bỏ khoá rỗng / giá sai; trùng khoá giữ lần đầu). */
export function donGiaKhoanTuDb(rows: readonly { tu_ngay: string | null; don_gia: unknown }[]): MocDonGiaKhoan[] {
  const out: MocDonGiaKhoan[] = [];
  for (const r of rows) {
    if (!r.tu_ngay) continue;
    const moc: MocDonGiaKhoan = { tuNgay: String(r.tu_ngay).slice(0, 10), donGia: {}, tenGoc: {} };
    const raw = r.don_gia;
    if (raw != null && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [ten, v] of Object.entries(raw as Record<string, unknown>)) {
        const khoa = normalizePhamCapKey(ten);
        const gia = giaHopLe(v);
        if (khoa === '' || gia == null || khoa in moc.donGia) continue;
        moc.donGia[khoa] = gia;
        moc.tenGoc[khoa] = gonTen(ten) ?? ten;
      }
    }
    out.push(moc);
  }
  return out.sort((a, b) => a.tuNgay.localeCompare(b.tuNgay));
}

/** Mốc đang áp cho ngày (tuNgay lớn nhất ≤ ngày); chưa tới mốc nào → null. */
export function donGiaKhoanTaiNgay(lich: LichDonGiaKhoan, ngay: string): MocDonGiaKhoan | null {
  let kq: MocDonGiaKhoan | null = null;
  for (const m of lich) if (m.tuNgay <= ngay && (!kq || m.tuNgay > kq.tuNgay)) kq = m;
  return kq;
}

/** Ô nhập đ/kg: «1.000» / «1000» → 1000; «0,5» → 0,5; trống → 'trong' (không lưu khoá); sai / âm → 'loi'. */
export function docDonGiaNhap(raw: string | null | undefined): number | 'trong' | 'loi' {
  const s = (raw ?? '').trim();
  if (s === '') return 'trong';
  const gon = s.replace(/\s/g, '');
  // «1.000» / «12.500» = dấu chấm ngăn nghìn; «0.5» (một dấu chấm, không đủ 3 số sau) = thập phân.
  const n = Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(gon) ? gon.replace(/\./g, '').replace(',', '.') : gon.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 'loi';
}

/**
 * Bảng nhập (khoá → chuỗi gõ) → jsonb lưu DB `{tên gốc: đ/kg}`; ô trống bỏ qua; có ô sai → null (không cho lưu).
 */
export function donGiaNhapSangDb(
  tenTheoKhoa: Readonly<Record<string, string>>,
  nhap: Readonly<Record<string, string>>
): Record<string, number> | null {
  const out: Record<string, number> = {};
  for (const [khoa, raw] of Object.entries(nhap)) {
    const v = docDonGiaNhap(raw);
    if (v === 'loi') return null;
    if (v === 'trong') continue;
    const ten = gonTen(tenTheoKhoa[khoa]) ?? khoa;
    out[ten] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tiền khoán một ngày
// ---------------------------------------------------------------------------

export interface DongPhamCapKhoanDb {
  ten_pham_cap: string | null;
  so_thung: unknown;
  so_tham_chieu: unknown;
  thu_tu?: number | null;
}

/** Báo cáo sơ chế của một ngày (phần cần cho lương khoán). */
export interface BcscKhoanNgay {
  ngay: string;
  phamCap: readonly DongPhamCapKhoanDb[];
  ct: readonly { ma_chi_tieu: string; gia_tri: unknown }[];
}

export interface DongTienPhamCap {
  khoa: string;
  ten: string;
  kg: number;
  /** null = mốc không có giá cho phẩm cấp này. */
  donGia: number | null;
  /** kg × đ/kg; thiếu giá → 0 (chưa làm tròn). */
  tien: number;
}

export interface TienKhoanNgay {
  dong: DongTienPhamCap[];
  tongKg: number;
  tongTien: number;
  /** Tên phẩm cấp có kg nhưng chưa có giá. */
  thieuGia: string[];
}

/** Σ (kg × đ/kg) theo phẩm cấp — gộp dòng trùng tên (không phân biệt hoa thường), bỏ dòng kg 0. */
export function tienKhoanNgay(rows: readonly DongPhamCapKhoanDb[], donGia: Readonly<Record<string, number>> | null): TienKhoanNgay {
  const theoKhoa = new Map<string, { ten: string; kg: number }>();
  const sapXep = [...rows].sort((a, b) => num(a.thu_tu) - num(b.thu_tu));
  for (const r of sapXep) {
    const khoa = normalizePhamCapKey(r.ten_pham_cap);
    if (khoa === '') continue;
    const kg = phamCapTongKgRow({ so_thung: num(r.so_thung), so_tham_chieu: num(r.so_tham_chieu) });
    const d = theoKhoa.get(khoa);
    if (d) d.kg += kg;
    else theoKhoa.set(khoa, { ten: gonTen(r.ten_pham_cap) ?? khoa, kg });
  }
  const dong: DongTienPhamCap[] = [];
  const thieuGia: string[] = [];
  for (const [khoa, { ten, kg }] of theoKhoa) {
    if (!(kg > 0)) continue;
    const gia = donGia?.[khoa] ?? null;
    if (gia == null) thieuGia.push(ten);
    dong.push({ khoa, ten, kg, donGia: gia, tien: gia == null ? 0 : kg * gia });
  }
  return {
    dong,
    tongKg: dong.reduce((s, d) => s + d.kg, 0),
    tongTien: dong.reduce((s, d) => s + d.tien, 0),
    thieuGia,
  };
}

type NvKhoan = {
  id_nhan_vien?: string | number | null;
  ho_ten: string;
  vi_tri: string | null;
  so_nhom: number | null;
  so_gio_cong: number;
  so_gio_tc: number;
};

/** Phiếu nhân công tối thiểu cho lương khoán (`FarmBaoCaoNhanCong` gán được). */
export interface PhieuKhoan {
  ngay: string;
  chi_tiet?: readonly { loai_chuyen: LoaiChuyen; he_so_nhom?: HeSoNhom | null; nhan_vien?: readonly NvKhoan[] | null }[] | null;
}

export interface NguoiKhoanNgay {
  khoa: string;
  /** id dòng thiết lập nhân viên sơ chế (fp_var_nhan_vien_so_che) — để lưu xếp loại. */
  id_nhan_vien: string | null;
  ho_ten: string;
  vi_tri: string | null;
  loai_chuyen: LoaiChuyen[];
  /** Giờ công + giờ TC. */
  gio: number;
  gioCong: number;
  gioTc: number;
  /** Σ giờ × hệ số chuyền × hệ số nhóm (0 khi bị bỏ khỏi chia khoán). */
  trongSo: number;
  /** false = Quản lý bị bỏ khỏi tiền khoán (tuỳ chọn «Bỏ QL») — vẫn hiện dòng nhưng tiền khoán 0. */
  duocChiaKhoan: boolean;
  /** Chưa làm tròn. */
  tien: number;
}

export interface KhoanNgay {
  ngay: string;
  /** Chỉ tiêu «Sơ chế» (buồng) của Báo cáo sơ chế; null = chưa có. */
  slSoChe: number | null;
  slNhanSu: number;
  tongGio: number;
  /** Tổng giờ của người được chia khoán (bỏ QL nếu bật tuỳ chọn). */
  tongGioTinhKhoan: number;
  /** Giờ chờ chuối đã duyệt của ngày. */
  gioCho: number;
  /** max(0, tongGioTinhKhoan − gioCho) — mẫu số tính Đ/giờ. */
  gioThanhToan: number;
  tienTheoPhamCap: TienKhoanNgay;
  /** Chưa làm tròn. */
  tongTien: number;
  /** round(tổng tiền ÷ giờ thanh toán); không có giờ → null. */
  donGiaGio: number | null;
  thieuGia: string[];
  /** Ngày có mốc đơn giá. */
  coDonGia: boolean;
  coBcsc: boolean;
  coPhieu: boolean;
  nguoi: NguoiKhoanNgay[];
}

const laChuyenSanXuat = (l: string): l is LoaiChuyen => (CHUYEN_PRODUCTION_CODES as readonly string[]).includes(l);

/** Tuỳ chọn tính khoán một ngày / cả tháng (bỏ QL khỏi chia khoán, nhận biết nhóm lương theo vị trí). */
export interface TuyChonTinhKhoan {
  tuyChon?: TuyChonKhoan;
  nhomLuong?: (viTri: string | null | undefined) => NhomLuong | null;
  /** Giờ chờ chuối đã duyệt của ngày; thiếu = 0. */
  gioCho?: number;
}

/** Tiền khoán của một ngày (phiếu nhân công + Báo cáo sơ chế cùng nhà, cùng ngày) và phần của từng người. */
export function khoanNgay(
  phieu: PhieuKhoan | undefined,
  bcsc: BcscKhoanNgay | undefined,
  donGia: Readonly<Record<string, number>> | null,
  caiDatThuong: CaiDatThuongVuot,
  opts?: TuyChonTinhKhoan
): KhoanNgay {
  const boQl = opts?.tuyChon?.boQl ?? TUY_CHON_KHOAN_MAC_DINH.boQl;
  const tienTheoPhamCap = bcsc ? tienKhoanNgay(bcsc.phamCap, donGia) : { dong: [], tongKg: 0, tongTien: 0, thieuGia: [] };
  const ctSoChe = bcsc?.ct.find((c) => c.ma_chi_tieu === MA_CHI_TIEU_SO_CHE);
  const slSoChe = ctSoChe != null && ctSoChe.gia_tri != null && String(ctSoChe.gia_tri).trim() !== '' && Number.isFinite(Number(ctSoChe.gia_tri)) ? Number(ctSoChe.gia_tri) : null;

  const theoNguoi = new Map<string, Omit<NguoiKhoanNgay, 'tien'>>();
  for (const ct of phieu?.chi_tiet ?? []) {
    if (!laChuyenSanXuat(ct.loai_chuyen)) continue;
    for (const nv of ct.nhan_vien ?? []) {
      const ten = gonTen(nv.ho_ten);
      const gioCong = num(nv.so_gio_cong);
      const gioTc = num(nv.so_gio_tc);
      const gio = gioCong + gioTc;
      if (ten == null || !(gio > 0)) continue;
      const hs =
        nv.so_nhom == null
          ? { heSoChuyen: caiDatThuong.heSoChuyen[ct.loai_chuyen] ?? HE_SO_MAC_DINH, heSoNhom: HE_SO_MAC_DINH }
          : heSoHieuLuc(caiDatThuong, ct.loai_chuyen, nv.so_nhom, ct.he_so_nhom);
      const khoa = khoaNguoi(nv);
      const d = theoNguoi.get(khoa);
      // Bỏ QL khỏi tiền khoán: QL không được chia (trọng số 0, không vào mẫu số) nhưng vẫn có dòng để xem / xếp loại A-B.
      const laQlBo = boQl && opts?.nhomLuong?.(nv.vi_tri) === 'quan_ly';
      const trongSo = laQlBo ? 0 : gio * hs.heSoChuyen * hs.heSoNhom;
      if (d) {
        d.gio += gio;
        d.gioCong += gioCong;
        d.gioTc += gioTc;
        d.trongSo += trongSo;
        if (!d.loai_chuyen.includes(ct.loai_chuyen)) d.loai_chuyen.push(ct.loai_chuyen);
      } else {
        theoNguoi.set(khoa, {
          khoa,
          id_nhan_vien: nv.id_nhan_vien != null && String(nv.id_nhan_vien) !== '' ? String(nv.id_nhan_vien) : null,
          ho_ten: ten,
          vi_tri: nv.vi_tri,
          loai_chuyen: [ct.loai_chuyen],
          gio,
          gioCong,
          gioTc,
          trongSo,
          duocChiaKhoan: !laQlBo,
        });
      }
    }
  }
  const tongTien = tienTheoPhamCap.tongTien;
  const ds = [...theoNguoi.values()];
  const tongTrongSo = ds.reduce((s, p) => s + p.trongSo, 0);
  const nguoi = ds.map((p) => ({ ...p, tien: tongTrongSo > 0 ? (tongTien * p.trongSo) / tongTrongSo : 0 }));
  const tongGio = nguoi.reduce((s, p) => s + p.gio, 0);
  const tongGioTinhKhoan = nguoi.reduce((s, p) => s + (p.duocChiaKhoan ? p.gio : 0), 0);
  const gioCho = opts?.gioCho ?? 0;
  const gioThanhToan = Math.max(0, tongGioTinhKhoan - gioCho);
  return {
    ngay: (phieu?.ngay ?? bcsc?.ngay ?? '').slice(0, 10),
    slSoChe,
    slNhanSu: nguoi.length,
    tongGio,
    tongGioTinhKhoan,
    gioCho,
    gioThanhToan,
    tienTheoPhamCap,
    tongTien,
    donGiaGio: gioThanhToan > 0 ? Math.round(tongTien / gioThanhToan) : null,
    thieuGia: tienTheoPhamCap.thieuGia,
    coDonGia: donGia != null,
    coBcsc: bcsc != null,
    coPhieu: phieu != null,
    nguoi,
  };
}

// ---------------------------------------------------------------------------
// Tháng
// ---------------------------------------------------------------------------

export interface NguoiKhoanThang {
  khoa: string;
  id_nhan_vien: string | null;
  ho_ten: string;
  /** Vị trí ở ngày gần nhất. */
  vi_tri: string | null;
  /** Các chuyền đã làm, theo thứ tự chuyền. */
  chuyen: LoaiChuyen[];
  soNgay: number;
  gio: number;
  /** Làm tròn giữ tổng cả bảng (Σ = tổng tiền khoán tháng đã chia). */
  tienKhoan: number;
  /** false = Quản lý bị bỏ khỏi tiền khoán (tuỳ chọn «Bỏ QL») — tiền khoán 0, vẫn có thể nhận thưởng xếp loại. */
  duocChiaKhoan: boolean;
  /** Xếp loại tháng trong bảng fp_var_bcnc_khoan_xep_loai; null = chưa xếp loại. */
  xepLoai: XepLoaiKhoan | null;
  /** Thưởng xếp loại A/B = mức × số ngày công (công ty trả thêm, không trừ quỹ khoán); 0 khi tắt / C. */
  thuongXepLoai: number;
  /** Lương + TC theo giờ (mức giờ của nhóm lương, mốc cài đặt thưởng vượt từng ngày), làm tròn đồng. */
  luongGio: number;
  /** tienKhoan − luongGio. */
  chenhLech: number;
  /** Chi tiết từng ngày, tăng dần theo ngày; các số tiền đã làm tròn để tổng khớp dòng tháng. */
  chiTietNgay: {
    ngay: string;
    chuyen: LoaiChuyen[];
    gio: number;
    tienKhoan: number;
    luongGio: number;
    chenhLech: number;
  }[];
}

export interface CotPhamCapKhoan {
  khoa: string;
  ten: string;
  /** Đơn giá dùng cho mọi ngày có kg; đổi trong tháng / có ngày thiếu giá → null. */
  donGia: number | null;
}

export interface TongKhoanThang {
  /** Σ SL sơ chế các ngày có số. */
  slSoChe: number;
  /** Số người khác nhau. */
  slNhanSu: number;
  /** Σ SL nhân sự các ngày (người-ngày). */
  nguoiNgay: number;
  tongGio: number;
  /** Tổng giờ người được chia khoán. */
  tongGioTinhKhoan: number;
  /** Σ giờ chờ chuối đã duyệt. */
  gioCho: number;
  /** Σ giờ thanh toán từng ngày (mẫu số Đ/giờ). */
  gioThanhToan: number;
  /** Khoá phẩm cấp → Σ tiền (chưa làm tròn). */
  tienTheoPhamCap: Record<string, number>;
  /** round(Σ tiền khoán ngày). */
  tongTien: number;
  /** Tổng tiền ngày có người ÷ Σ giờ thanh toán của các ngày đó; không có giờ → null. */
  donGiaGio: number | null;
  tienKhoan: number;
  thuongXepLoai: number;
  luongGio: number;
  chenhLech: number;
}

export interface KhoanThang {
  ngay: KhoanNgay[];
  nguoi: NguoiKhoanThang[];
  tong: TongKhoanThang;
  cotPhamCap: CotPhamCapKhoan[];
}

/**
 * Bảng lương khoán tháng của một nhà sơ chế: một dòng mỗi ngày có phiếu hoặc Báo cáo sơ chế, và mỗi người
 * một dòng (tiền khoán gộp các ngày, so với lương + TC theo giờ).
 */
export function khoanThang(p: {
  phieus: readonly PhieuKhoan[];
  bcscTheoNgay: ReadonlyMap<string, BcscKhoanNgay>;
  lichDonGia: LichDonGiaKhoan;
  caiDatNgay: (ngay: string) => CaiDatThuongVuot;
  nhomLuong?: (viTri: string | null | undefined) => NhomLuong | null;
  /** Tuỳ chọn của nhà sơ chế (bỏ QL khỏi tiền khoán, bật thưởng xếp loại, mức A/B); thiếu = mặc định. */
  tuyChon?: TuyChonKhoan;
  /** Xếp loại tháng theo khoá người (`khoaNguoi`); thiếu = chưa xếp loại. */
  xepLoaiTheoKhoa?: ReadonlyMap<string, XepLoaiKhoan>;
  /** Giờ chờ chuối đã duyệt theo ngày (yyyy-mm-dd) của nhà này; thiếu = 0. */
  gioChoTheoNgay?: ReadonlyMap<string, number>;
  /** Chỉ tính một ngày trong tháng (yyyy-mm-dd). */
  chiNgay?: string;
}): KhoanThang {
  const tuyChon = p.tuyChon ?? TUY_CHON_KHOAN_MAC_DINH;
  // Phiếu cùng ngày (hiếm) → gộp chi tiết.
  const phieuTheoNgay = new Map<string, PhieuKhoan>();
  for (const ph of p.phieus) {
    const ngay = String(ph.ngay).slice(0, 10);
    const cu = phieuTheoNgay.get(ngay);
    phieuTheoNgay.set(ngay, cu ? { ngay, chi_tiet: [...(cu.chi_tiet ?? []), ...(ph.chi_tiet ?? [])] } : { ...ph, ngay });
  }
  const cacNgay = [...new Set([...phieuTheoNgay.keys(), ...p.bcscTheoNgay.keys()])].sort().filter((n) => p.chiNgay == null || n === p.chiNgay);

  type ChiTietNgayTam = {
    ngay: string;
    chuyen: LoaiChuyen[];
    gio: number;
    tien: number;
    luong: number;
  };
  type Tam = Omit<
    NguoiKhoanThang,
    'tienKhoan' | 'luongGio' | 'chenhLech' | 'soNgay' | 'chiTietNgay' | 'xepLoai' | 'thuongXepLoai'
  > & {
    _ngay: Set<string>;
    _ngayGanNhat: string;
    _tien: number;
    _luong: number;
    _chiTietNgay: Map<string, ChiTietNgayTam>;
  };
  const theoNguoi = new Map<string, Tam>();
  const giaTheoKhoa = new Map<string, Set<number | null>>();
  const cotPhamCap: CotPhamCapKhoan[] = [];
  const tienTheoPhamCap: Record<string, number> = {};

  const ngay = cacNgay.map((n) => {
    const moc = donGiaKhoanTaiNgay(p.lichDonGia, n);
    const cd = p.caiDatNgay(n);
    const k = khoanNgay(phieuTheoNgay.get(n), p.bcscTheoNgay.get(n), moc?.donGia ?? null, cd, {
      tuyChon,
      nhomLuong: p.nhomLuong,
      gioCho: p.gioChoTheoNgay?.get(n),
    });
    for (const d of k.tienTheoPhamCap.dong) {
      if (!giaTheoKhoa.has(d.khoa)) {
        giaTheoKhoa.set(d.khoa, new Set());
        cotPhamCap.push({ khoa: d.khoa, ten: d.ten, donGia: null });
      }
      giaTheoKhoa.get(d.khoa)!.add(d.donGia);
      tienTheoPhamCap[d.khoa] = (tienTheoPhamCap[d.khoa] ?? 0) + d.tien;
    }
    for (const ng of k.nguoi) {
      let d = theoNguoi.get(ng.khoa);
      if (!d) {
        d = {
          khoa: ng.khoa,
          id_nhan_vien: ng.id_nhan_vien,
          ho_ten: ng.ho_ten,
          vi_tri: ng.vi_tri,
          chuyen: [],
          gio: 0,
          duocChiaKhoan: ng.duocChiaKhoan,
          _ngay: new Set(),
          _ngayGanNhat: '',
          _tien: 0,
          _luong: 0,
          _chiTietNgay: new Map(),
        };
        theoNguoi.set(ng.khoa, d);
      }
      if (ng.duocChiaKhoan) d.duocChiaKhoan = true;
      if (n >= d._ngayGanNhat) {
        d._ngayGanNhat = n;
        d.ho_ten = ng.ho_ten;
        d.vi_tri = ng.vi_tri;
        if (ng.id_nhan_vien != null) d.id_nhan_vien = ng.id_nhan_vien;
      }
      d._ngay.add(n);
      for (const l of ng.loai_chuyen) if (!d.chuyen.includes(l)) d.chuyen.push(l);
      d.gio += ng.gio;
      d._tien += ng.tien;
      const muc = donGiaGioTheoNhom(cd, p.nhomLuong?.(ng.vi_tri) ?? null);
      const luong = ng.gioCong * muc.cong + ng.gioTc * muc.tc;
      d._luong += luong;
      const chiTiet = d._chiTietNgay.get(n);
      if (chiTiet) {
        chiTiet.gio += ng.gio;
        chiTiet.tien += ng.tien;
        chiTiet.luong += luong;
        for (const l of ng.loai_chuyen) if (!chiTiet.chuyen.includes(l)) chiTiet.chuyen.push(l);
      } else {
        d._chiTietNgay.set(n, { ngay: n, chuyen: [...ng.loai_chuyen], gio: ng.gio, tien: ng.tien, luong });
      }
    }
    return k;
  });

  for (const c of cotPhamCap) {
    const gia = [...(giaTheoKhoa.get(c.khoa) ?? [])];
    c.donGia = gia.length === 1 ? gia[0] : null;
  }

  const thuTu = (l: LoaiChuyen) => (CHUYEN_PRODUCTION_CODES as readonly string[]).indexOf(l);
  const ds = [...theoNguoi.values()]
    .map((d) => ({ ...d, chuyen: [...d.chuyen].sort((a, b) => thuTu(a) - thuTu(b)) }))
    .sort((a, b) => thuTu(a.chuyen[0]) - thuTu(b.chuyen[0]) || a.ho_ten.localeCompare(b.ho_ten, 'vi'));
  const dsTien = lamTronGiuTong(ds.map((d) => d._tien));
  const nguoi: NguoiKhoanThang[] = ds.map((d, i) => {
    const chiTietRaw = [...d._chiTietNgay.values()].sort((a, b) => a.ngay.localeCompare(b.ngay));
    const luongNgay = lamTronGiuTong(chiTietRaw.map((x) => x.luong));
    const tienNgay = lamTronGiuTong(chiTietRaw.map((x) => x.tien));
    const luongGio = Math.round(d._luong);
    const lechLuong = luongGio - luongNgay.reduce((s, x) => s + x, 0);
    if (lechLuong !== 0 && luongNgay.length > 0) {
      let iLuongLonNhat = 0;
      for (let j = 1; j < chiTietRaw.length; j++) if (chiTietRaw[j].luong > chiTietRaw[iLuongLonNhat].luong) iLuongLonNhat = j;
      luongNgay[iLuongLonNhat] += lechLuong;
    }
    const lechTien = dsTien[i] - tienNgay.reduce((s, x) => s + x, 0);
    if (lechTien !== 0 && tienNgay.length > 0) {
      let iTienLonNhat = 0;
      for (let j = 1; j < chiTietRaw.length; j++) if (chiTietRaw[j].tien > chiTietRaw[iTienLonNhat].tien) iTienLonNhat = j;
      tienNgay[iTienLonNhat] += lechTien;
    }
    const chiTietNgay = chiTietRaw.map((x, j) => ({
      ngay: x.ngay,
      chuyen: [...x.chuyen].sort((a, b) => thuTu(a) - thuTu(b)),
      gio: x.gio,
      tienKhoan: tienNgay[j],
      luongGio: luongNgay[j],
      chenhLech: tienNgay[j] - luongNgay[j],
    }));
    const xepLoai = p.xepLoaiTheoKhoa?.get(d.khoa) ?? null;
    const thuongXepLoai = tinhThuongXepLoai(xepLoai, d._ngay.size, tuyChon);
    return {
      khoa: d.khoa,
      id_nhan_vien: d.id_nhan_vien,
      ho_ten: d.ho_ten,
      vi_tri: d.vi_tri,
      chuyen: d.chuyen,
      soNgay: d._ngay.size,
      gio: d.gio,
      tienKhoan: dsTien[i],
      duocChiaKhoan: d.duocChiaKhoan,
      xepLoai,
      thuongXepLoai,
      luongGio,
      chenhLech: dsTien[i] - luongGio,
      chiTietNgay,
    };
  });

  const ngayCoNguoi = ngay.filter((k) => k.slNhanSu > 0);
  const nguoiNgay = ngayCoNguoi.reduce((s, k) => s + k.slNhanSu, 0);
  const tongGioTinhKhoan = ngayCoNguoi.reduce((s, k) => s + k.tongGioTinhKhoan, 0);
  const gioThanhToan = ngayCoNguoi.reduce((s, k) => s + k.gioThanhToan, 0);
  const tienKhoan = nguoi.reduce((s, d) => s + d.tienKhoan, 0);
  const thuongXepLoai = nguoi.reduce((s, d) => s + d.thuongXepLoai, 0);
  const luongGio = nguoi.reduce((s, d) => s + d.luongGio, 0);
  return {
    ngay,
    nguoi,
    cotPhamCap,
    tong: {
      slSoChe: ngay.reduce((s, k) => s + (k.slSoChe ?? 0), 0),
      slNhanSu: nguoi.length,
      nguoiNgay,
      tongGio: ngay.reduce((s, k) => s + k.tongGio, 0),
      tongGioTinhKhoan,
      gioCho: ngay.reduce((s, k) => s + k.gioCho, 0),
      gioThanhToan,
      tienTheoPhamCap,
      tongTien: Math.round(ngay.reduce((s, k) => s + k.tongTien, 0)),
      donGiaGio:
        gioThanhToan > 0
          ? Math.round(ngayCoNguoi.reduce((s, k) => s + k.tongTien, 0) / gioThanhToan)
          : null,
      tienKhoan,
      thuongXepLoai,
      luongGio,
      chenhLech: tienKhoan - luongGio,
    },
  };
}
