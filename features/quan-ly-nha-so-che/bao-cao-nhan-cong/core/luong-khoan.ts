/**
 * Lương khoán theo kg thành phẩm (migration 134, chị Hương NSC 08/12/2026) — CHỈ ĐỂ XEM / SO SÁNH, không cộng lương.
 *
 *   Tiền khoán ngày  = Σ phẩm cấp (kg × đ/kg); kg của dòng = số thùng × kg/thùng (`phamCapTongKgRow`) ở Báo cáo sơ chế.
 *   Đơn giá          = theo nhà sơ chế × mốc «áp dụng từ ngày» (mốc tu_ngay lớn nhất ≤ ngày); tên khớp `normalizePhamCapKey`.
 *   Người được chia  = mọi người có tên ở 5 chuyền sản xuất, giờ công + giờ TC > 0 (không lọc nhóm / vị trí).
 *   Chia             = trọng số giờ × hệ số chuyền × hệ số nhóm (chưa chia nhóm → hệ số nhóm 1); Ki KHÔNG áp.
 *   Đ/giờ            = tiền khoán ÷ tổng giờ (công + TC).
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
  ho_ten: string;
  vi_tri: string | null;
  loai_chuyen: LoaiChuyen[];
  /** Giờ công + giờ TC. */
  gio: number;
  gioCong: number;
  gioTc: number;
  /** Σ giờ × hệ số chuyền × hệ số nhóm. */
  trongSo: number;
  /** Chưa làm tròn. */
  tien: number;
}

export interface KhoanNgay {
  ngay: string;
  /** Chỉ tiêu «Sơ chế» (buồng) của Báo cáo sơ chế; null = chưa có. */
  slSoChe: number | null;
  slNhanSu: number;
  tongGio: number;
  tienTheoPhamCap: TienKhoanNgay;
  /** Chưa làm tròn. */
  tongTien: number;
  /** round(tổng tiền ÷ tổng giờ công + TC); không có giờ → null. */
  donGiaGio: number | null;
  thieuGia: string[];
  /** Ngày có mốc đơn giá. */
  coDonGia: boolean;
  coBcsc: boolean;
  coPhieu: boolean;
  nguoi: NguoiKhoanNgay[];
}

const laChuyenSanXuat = (l: string): l is LoaiChuyen => (CHUYEN_PRODUCTION_CODES as readonly string[]).includes(l);

/** Tiền khoán của một ngày (phiếu nhân công + Báo cáo sơ chế cùng nhà, cùng ngày) và phần của từng người. */
export function khoanNgay(
  phieu: PhieuKhoan | undefined,
  bcsc: BcscKhoanNgay | undefined,
  donGia: Readonly<Record<string, number>> | null,
  caiDatThuong: CaiDatThuongVuot
): KhoanNgay {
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
      const trongSo = gio * hs.heSoChuyen * hs.heSoNhom;
      if (d) {
        d.gio += gio;
        d.gioCong += gioCong;
        d.gioTc += gioTc;
        d.trongSo += trongSo;
        if (!d.loai_chuyen.includes(ct.loai_chuyen)) d.loai_chuyen.push(ct.loai_chuyen);
      } else {
        theoNguoi.set(khoa, { khoa, ho_ten: ten, vi_tri: nv.vi_tri, loai_chuyen: [ct.loai_chuyen], gio, gioCong, gioTc, trongSo });
      }
    }
  }
  const tongTien = tienTheoPhamCap.tongTien;
  const ds = [...theoNguoi.values()];
  const tongTrongSo = ds.reduce((s, p) => s + p.trongSo, 0);
  const nguoi = ds.map((p) => ({ ...p, tien: tongTrongSo > 0 ? (tongTien * p.trongSo) / tongTrongSo : 0 }));
  const tongGio = nguoi.reduce((s, p) => s + p.gio, 0);
  return {
    ngay: (phieu?.ngay ?? bcsc?.ngay ?? '').slice(0, 10),
    slSoChe,
    slNhanSu: nguoi.length,
    tongGio,
    tienTheoPhamCap,
    tongTien,
    donGiaGio: tongGio > 0 ? Math.round(tongTien / tongGio) : null,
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
  ho_ten: string;
  /** Vị trí ở ngày gần nhất. */
  vi_tri: string | null;
  /** Các chuyền đã làm, theo thứ tự chuyền. */
  chuyen: LoaiChuyen[];
  soNgay: number;
  gio: number;
  /** Làm tròn giữ tổng cả bảng (Σ = tổng tiền khoán tháng đã chia). */
  tienKhoan: number;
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
  /** Khoá phẩm cấp → Σ tiền (chưa làm tròn). */
  tienTheoPhamCap: Record<string, number>;
  /** round(Σ tiền khoán ngày). */
  tongTien: number;
  /** Tổng tiền ngày có người ÷ Σ giờ của các ngày đó; không có giờ → null. */
  donGiaGio: number | null;
  tienKhoan: number;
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
  /** Chỉ tính một ngày trong tháng (yyyy-mm-dd). */
  chiNgay?: string;
}): KhoanThang {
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
  type Tam = Omit<NguoiKhoanThang, 'tienKhoan' | 'luongGio' | 'chenhLech' | 'soNgay' | 'chiTietNgay'> & {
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
    const k = khoanNgay(phieuTheoNgay.get(n), p.bcscTheoNgay.get(n), moc?.donGia ?? null, cd);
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
          ho_ten: ng.ho_ten,
          vi_tri: ng.vi_tri,
          chuyen: [],
          gio: 0,
          _ngay: new Set(),
          _ngayGanNhat: '',
          _tien: 0,
          _luong: 0,
          _chiTietNgay: new Map(),
        };
        theoNguoi.set(ng.khoa, d);
      }
      if (n >= d._ngayGanNhat) {
        d._ngayGanNhat = n;
        d.ho_ten = ng.ho_ten;
        d.vi_tri = ng.vi_tri;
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
    return {
      khoa: d.khoa,
      ho_ten: d.ho_ten,
      vi_tri: d.vi_tri,
      chuyen: d.chuyen,
      soNgay: d._ngay.size,
      gio: d.gio,
      tienKhoan: dsTien[i],
      luongGio,
      chenhLech: dsTien[i] - luongGio,
      chiTietNgay,
    };
  });

  const ngayCoNguoi = ngay.filter((k) => k.slNhanSu > 0);
  const nguoiNgay = ngayCoNguoi.reduce((s, k) => s + k.slNhanSu, 0);
  const tongGioCoNguoi = ngayCoNguoi.reduce((s, k) => s + k.tongGio, 0);
  const tienKhoan = nguoi.reduce((s, d) => s + d.tienKhoan, 0);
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
      tienTheoPhamCap,
      tongTien: Math.round(ngay.reduce((s, k) => s + k.tongTien, 0)),
      donGiaGio: tongGioCoNguoi > 0 ? Math.round(ngayCoNguoi.reduce((s, k) => s + k.tongTien, 0) / tongGioCoNguoi) : null,
      tienKhoan,
      luongGio,
      chenhLech: tienKhoan - luongGio,
    },
  };
}
