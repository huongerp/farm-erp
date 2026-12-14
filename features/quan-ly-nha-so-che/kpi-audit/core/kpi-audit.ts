/**
 * KPI nhân viên Audit (NSC & Kho thành phẩm) — 8 KPI / 4 nhóm cho 1 NV audit × 1 tháng.
 * Khuôn theo file Excel «Bang_Danh_Gia_KPI_Nhan_Vien_Audit» (chốt với Công 14/12/2026):
 * KPI 1–6 tự tính từ nhật ký từng lượt audit; KPI 7–8 + số lượt kế hoạch nhập theo tháng.
 * Xếp loại theo tổng điểm rồi áp «điều kiện bắt buộc» (tụt hạng) và cờ vi phạm nghiêm trọng (ép D).
 *
 * Bảng DB: migration 137-kpi-audit.sql.
 */

import { mapChecklist, type ChecklistItem } from './checklist';

export const MA_KPI = [
  'lich_audit',
  'du_20_muc',
  'chinh_xac_tai_kiem',
  'bang_chung',
  'capa',
  'loi_lap',
  'bao_cao_su_co',
  'de_xuat',
] as const;
export type MaKpi = (typeof MA_KPI)[number];

/** Cách quy đổi điểm từng KPI (công thức cột «Điểm quy đổi» của Excel). */
export type KieuKpi = 'ty_le' | 'loi_lap' | 'vi_pham' | 'dem';
export const KIEU_KPI: Record<MaKpi, KieuKpi> = {
  lich_audit: 'ty_le',
  du_20_muc: 'ty_le',
  chinh_xac_tai_kiem: 'ty_le',
  bang_chung: 'ty_le',
  capa: 'ty_le',
  loi_lap: 'loi_lap',
  bao_cao_su_co: 'vi_pham',
  de_xuat: 'dem',
};

export const NHOM_KPI: { ma: 1 | 2 | 3 | 4; kpi: MaKpi[] }[] = [
  { ma: 1, kpi: ['lich_audit', 'du_20_muc'] },
  { ma: 2, kpi: ['chinh_xac_tai_kiem', 'bang_chung'] },
  { ma: 3, kpi: ['capa', 'loi_lap'] },
  { ma: 4, kpi: ['bao_cao_su_co', 'de_xuat'] },
];

export type XepLoai = 'A' | 'B' | 'C' | 'D';

export interface KpiAuditCauHinh {
  /** Tỷ trọng 0..1; chỉ tiêu: KPI tỷ lệ dạng 0..1 (1 = 100%), KPI đếm là số lần. */
  kpi: Record<MaKpi, { tyTrong: number; chiTieu: number }>;
  /** KPI 3: lệch điểm audit viên − tái kiểm tối đa (điểm) để lượt được tính chính xác. */
  nguongLechDiem: number;
  /** KPI 6: mỗi lỗi lặp vượt chỉ tiêu trừ bao nhiêu phần tỷ trọng (0.25 = 25%). */
  heSoTruLoiLap: number;
  nguongXepLoai: { A: number; B: number; C: number };
  /** % quỹ thưởng KPI theo hạng (1.2 = 120%). */
  thuongTheoLoai: Record<XepLoai, number>;
  /** Điều kiện hạng B: tỷ lệ đóng CAPA đúng hạn tối thiểu. */
  capaToiThieuHangB: number;
}

export const KPI_AUDIT_CAU_HINH_MAC_DINH: KpiAuditCauHinh = {
  kpi: {
    lich_audit: { tyTrong: 0.15, chiTieu: 1 },
    du_20_muc: { tyTrong: 0.1, chiTieu: 1 },
    chinh_xac_tai_kiem: { tyTrong: 0.2, chiTieu: 1 },
    bang_chung: { tyTrong: 0.15, chiTieu: 1 },
    capa: { tyTrong: 0.15, chiTieu: 0.95 },
    loi_lap: { tyTrong: 0.1, chiTieu: 1 },
    bao_cao_su_co: { tyTrong: 0.1, chiTieu: 0 },
    de_xuat: { tyTrong: 0.05, chiTieu: 1 },
  },
  nguongLechDiem: 3,
  heSoTruLoiLap: 0.25,
  nguongXepLoai: { A: 0.95, B: 0.85, C: 0.7 },
  thuongTheoLoai: { A: 1.2, B: 1, C: 0.7, D: 0 },
  capaToiThieuHangB: 0.9,
};

const EPS = 1e-9;

function soHuuHan(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function soKhongAm(v: unknown, macDinh: number): number {
  const n = soHuuHan(v);
  return n != null && n >= 0 ? n : macDinh;
}

const laObj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Ghép cấu hình lưu ở DB (jsonb, có thể thiếu/sai khoá) lên mặc định. */
export function chuanHoaCauHinh(raw: unknown): KpiAuditCauHinh {
  const md = KPI_AUDIT_CAU_HINH_MAC_DINH;
  const o = laObj(raw);
  const kRaw = laObj(o.kpi);
  const kpi = {} as KpiAuditCauHinh['kpi'];
  for (const ma of MA_KPI) {
    const r = laObj(kRaw[ma]);
    const chiTieu = soKhongAm(r.chiTieu, md.kpi[ma].chiTieu);
    // KPI tỷ lệ / đếm chia cho chỉ tiêu → phải > 0; lỗi lặp / vi phạm được phép 0.
    const canDuong = KIEU_KPI[ma] === 'ty_le' || KIEU_KPI[ma] === 'dem';
    kpi[ma] = {
      tyTrong: soKhongAm(r.tyTrong, md.kpi[ma].tyTrong),
      chiTieu: canDuong && chiTieu <= 0 ? md.kpi[ma].chiTieu : chiTieu,
    };
  }
  const xl = laObj(o.nguongXepLoai);
  const th = laObj(o.thuongTheoLoai);
  return {
    kpi,
    nguongLechDiem: soKhongAm(o.nguongLechDiem, md.nguongLechDiem),
    heSoTruLoiLap: soKhongAm(o.heSoTruLoiLap, md.heSoTruLoiLap),
    nguongXepLoai: {
      A: soKhongAm(xl.A, md.nguongXepLoai.A),
      B: soKhongAm(xl.B, md.nguongXepLoai.B),
      C: soKhongAm(xl.C, md.nguongXepLoai.C),
    },
    thuongTheoLoai: {
      A: soKhongAm(th.A, md.thuongTheoLoai.A),
      B: soKhongAm(th.B, md.thuongTheoLoai.B),
      C: soKhongAm(th.C, md.thuongTheoLoai.C),
      D: soKhongAm(th.D, md.thuongTheoLoai.D),
    },
    capaToiThieuHangB: soKhongAm(o.capaToiThieuHangB, md.capaToiThieuHangB),
  };
}

/** Tổng tỷ trọng (để cảnh báo khi cài đặt ≠ 100%). */
export function tongTyTrong(ch: KpiAuditCauHinh): number {
  return MA_KPI.reduce((s, ma) => s + ch.kpi[ma].tyTrong, 0);
}

// ---- Dữ liệu vào -----------------------------------------------------------------

export type HinhThucAudit = 'dinh_ky' | 'dot_xuat';

/** 1 lượt audit trong nhật ký (dòng fp_farm_kpi_audit_luot). */
export interface LuotAudit {
  id: string;
  ngay: string;
  idNhanVien: string;
  idChiNhanh: string;
  hinhThuc: HinhThucAudit;
  diemAudit: number;
  /** null = chưa tái kiểm. */
  diemTaiKiem: number | null;
  idNguoiTaiKiem: string | null;
  boSotLoiNghiemTrong: boolean;
  du20Muc: boolean;
  guiBcDungHan: boolean;
  soLoi: number;
  soLoiCoBangChung: number;
  soLoiDongDungHan: number;
  soLoiLapLai: number;
  ghiChu: string;
  /** Ảnh chụp checklist tiêu chí lúc chấm; rỗng = lượt cũ nhập tay. */
  checklist?: ChecklistItem[];
}

/** Ô nhập theo tháng × NV audit (dòng fp_farm_kpi_audit_thang). */
export interface NhapThangAudit {
  soLuotKeHoach: number | null;
  soViPhamQuyTrinh: number;
  soDeXuatCaiTien: number;
  viPhamNghiemTrong: boolean;
  ghiChu: string;
}

export const NHAP_THANG_TRONG: NhapThangAudit = {
  soLuotKeHoach: null,
  soViPhamQuyTrinh: 0,
  soDeXuatCaiTien: 0,
  viPhamNghiemTrong: false,
  ghiChu: '',
};

const so = (v: unknown): number => soHuuHan(v) ?? 0;
const chuoiId = (v: unknown): string | null => (v === null || v === undefined || v === '' ? null : String(v));

/** Map dòng PostgREST → LuotAudit (numeric về number, id về string). */
export function mapLuotAudit(r: Record<string, unknown>): LuotAudit {
  return {
    id: String(r.id),
    ngay: String(r.ngay ?? ''),
    idNhanVien: String(r.id_nhan_vien ?? ''),
    idChiNhanh: String(r.id_chi_nhanh ?? ''),
    hinhThuc: r.hinh_thuc === 'dot_xuat' ? 'dot_xuat' : 'dinh_ky',
    diemAudit: so(r.diem_audit),
    diemTaiKiem: soHuuHan(r.diem_tai_kiem),
    idNguoiTaiKiem: chuoiId(r.id_nguoi_tai_kiem),
    boSotLoiNghiemTrong: r.bo_sot_loi_nghiem_trong === true,
    du20Muc: r.du_20_muc !== false,
    guiBcDungHan: r.gui_bc_dung_han !== false,
    soLoi: so(r.so_loi),
    soLoiCoBangChung: so(r.so_loi_co_bang_chung),
    soLoiDongDungHan: so(r.so_loi_dong_dung_han),
    soLoiLapLai: so(r.so_loi_lap_lai),
    ghiChu: String(r.ghi_chu ?? ''),
    checklist: mapChecklist(r.checklist),
  };
}

export function mapNhapThangAudit(r: Record<string, unknown> | null | undefined): NhapThangAudit {
  if (!r) return { ...NHAP_THANG_TRONG };
  return {
    soLuotKeHoach: soHuuHan(r.so_luot_ke_hoach),
    soViPhamQuyTrinh: so(r.so_vi_pham_quy_trinh),
    soDeXuatCaiTien: so(r.so_de_xuat_cai_tien),
    viPhamNghiemTrong: r.vi_pham_nghiem_trong === true,
    ghiChu: String(r.ghi_chu ?? ''),
  };
}

// ---- Tổng hợp nhật ký (dòng «Tổng hợp / trung bình tháng» của sheet 2) -------------

export const doLechDiem = (l: Pick<LuotAudit, 'diemAudit' | 'diemTaiKiem'>): number | null =>
  l.diemTaiKiem == null ? null : Math.abs(l.diemAudit - l.diemTaiKiem);

/** Lượt tái kiểm được tính «chính xác»: lệch ≤ ngưỡng và không bỏ sót lỗi nghiêm trọng. */
export const luotChinhXac = (l: LuotAudit, nguongLech: number): boolean => {
  const lech = doLechDiem(l);
  return lech != null && lech <= nguongLech + EPS && !l.boSotLoiNghiemTrong;
};

export interface TongHopNhatKy {
  soLuot: number;
  soLuotDuChuan: number;
  soLuotTaiKiem: number;
  soLuotTaiKiemDat: number;
  coBoSotNghiemTrong: boolean;
  tongLoi: number;
  tongLoiBangChung: number;
  tongLoiDongDungHan: number;
  tongLoiLapLai: number;
  tbDiemAudit: number | null;
  tbDiemTaiKiem: number | null;
  tbDoLech: number | null;
}

const tb = (xs: number[]): number | null => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

export function tongHopNhatKy(luot: readonly LuotAudit[], nguongLech: number): TongHopNhatKy {
  const taiKiem = luot.filter((l) => l.diemTaiKiem != null);
  const tong = (k: 'soLoi' | 'soLoiCoBangChung' | 'soLoiDongDungHan' | 'soLoiLapLai') =>
    luot.reduce((s, l) => s + l[k], 0);
  return {
    soLuot: luot.length,
    soLuotDuChuan: luot.filter((l) => l.du20Muc && l.guiBcDungHan).length,
    soLuotTaiKiem: taiKiem.length,
    soLuotTaiKiemDat: taiKiem.filter((l) => luotChinhXac(l, nguongLech)).length,
    coBoSotNghiemTrong: luot.some((l) => l.boSotLoiNghiemTrong),
    tongLoi: tong('soLoi'),
    tongLoiBangChung: tong('soLoiCoBangChung'),
    tongLoiDongDungHan: tong('soLoiDongDungHan'),
    tongLoiLapLai: tong('soLoiLapLai'),
    tbDiemAudit: tb(luot.map((l) => l.diemAudit)),
    tbDiemTaiKiem: tb(taiKiem.map((l) => l.diemTaiKiem as number)),
    tbDoLech: tb(taiKiem.map((l) => doLechDiem(l) as number)),
  };
}

// ---- Tính điểm ---------------------------------------------------------------------

/** Ghi chú cho dòng KPI không có mẫu số (coi đạt) hoặc thiếu số. */
export type GhiChuKpi = 'chua_ke_hoach' | 'khong_co_luot' | 'chua_tai_kiem' | 'khong_co_loi';

export interface DongKpiAudit {
  ma: MaKpi;
  tyTrong: number;
  chiTieu: number;
  /** Tỷ lệ 0..1 hoặc số lần; null = chưa có số (KPI 1 thiếu kế hoạch). */
  thucDat: number | null;
  /** Tử / mẫu đã dùng (KPI tỷ lệ) — hiện chi tiết cho người xem. */
  tu: number | null;
  mau: number | null;
  diem: number;
  ghiChu: GhiChuKpi | null;
}

/** Điểm quy đổi 1 KPI từ «Thực đạt» — đúng công thức cột I của Excel. */
export function diemKpi(ma: MaKpi, thucDat: number | null, ch: KpiAuditCauHinh): number {
  const { tyTrong: w, chiTieu: f } = ch.kpi[ma];
  if (thucDat == null) return 0;
  switch (KIEU_KPI[ma]) {
    case 'ty_le':
    case 'dem':
      // MIN(H, (G/F)*H)
      return f > EPS ? Math.max(0, Math.min(w, (thucDat / f) * w)) : 0;
    case 'loi_lap':
      // IF(G<=F, H, MAX(0, H*(1-(G-F)*0.25)))
      return thucDat <= f + EPS ? w : Math.max(0, w * (1 - (thucDat - f) * ch.heSoTruLoiLap));
    case 'vi_pham':
      // IF(G=0, H, 0) — tổng quát: không vượt chỉ tiêu (mặc định 0 lần).
      return thucDat <= f + EPS ? w : 0;
  }
}

export function xepLoaiTheoDiem(diem: number, ch: KpiAuditCauHinh): XepLoai {
  const d = diem + EPS;
  if (d >= ch.nguongXepLoai.A) return 'A';
  if (d >= ch.nguongXepLoai.B) return 'B';
  if (d >= ch.nguongXepLoai.C) return 'C';
  return 'D';
}

/** Lý do tụt hạng so với hạng theo điểm (cột «Điều kiện bắt buộc & chế tài»). */
export type LyDoTutHang = 'chua_hoan_thanh_lich' | 'bo_sot_loi_nghiem_trong' | 'capa_duoi_nguong' | 'vi_pham_nghiem_trong';

export interface KetQuaKpiAudit {
  tongHop: TongHopNhatKy;
  dong: DongKpiAudit[];
  diemNhom: Record<1 | 2 | 3 | 4, number>;
  tongDiem: number;
  xepLoaiTheoDiem: XepLoai;
  xepLoai: XepLoai;
  lyDoTutHang: LyDoTutHang[];
  pctThuong: number;
  /** Rỗng = đủ điều kiện chốt. */
  thieuDeChot: 'chua_ke_hoach'[];
}

export function tinhKpiAudit(luot: readonly LuotAudit[], nhap: NhapThangAudit, ch: KpiAuditCauHinh): KetQuaKpiAudit {
  const th = tongHopNhatKy(luot, ch.nguongLechDiem);
  const keHoach = nhap.soLuotKeHoach != null && nhap.soLuotKeHoach > 0 ? nhap.soLuotKeHoach : null;

  /** KPI tỷ lệ: mẫu 0 → coi đạt 100% (không có gì để sai), trừ KPI 1 cần kế hoạch. */
  const tyLe = (tu: number, mau: number | null, ghiChuKhiTrong: GhiChuKpi) =>
    mau != null && mau > 0
      ? { thucDat: tu / mau, tu, mau, ghiChu: null }
      : { thucDat: mau == null ? null : 1, tu, mau, ghiChu: ghiChuKhiTrong };

  const dem = (thucDat: number) => ({ thucDat, tu: null, mau: null, ghiChu: null });

  const giaTri: Record<MaKpi, Omit<DongKpiAudit, 'ma' | 'tyTrong' | 'chiTieu' | 'diem'>> = {
    lich_audit: tyLe(th.soLuot, keHoach, 'chua_ke_hoach'),
    du_20_muc: tyLe(th.soLuotDuChuan, th.soLuot, 'khong_co_luot'),
    chinh_xac_tai_kiem: tyLe(th.soLuotTaiKiemDat, th.soLuotTaiKiem, 'chua_tai_kiem'),
    bang_chung: tyLe(th.tongLoiBangChung, th.tongLoi, 'khong_co_loi'),
    capa: tyLe(th.tongLoiDongDungHan, th.tongLoi, 'khong_co_loi'),
    loi_lap: dem(th.tongLoiLapLai),
    bao_cao_su_co: dem(nhap.soViPhamQuyTrinh),
    de_xuat: dem(nhap.soDeXuatCaiTien),
  };

  const dong: DongKpiAudit[] = MA_KPI.map((ma) => {
    const g = giaTri[ma];
    return { ma, ...ch.kpi[ma], ...g, diem: diemKpi(ma, g.thucDat, ch) };
  });

  const diemNhom = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const nhom of NHOM_KPI) {
    diemNhom[nhom.ma] = dong.filter((d) => nhom.kpi.includes(d.ma)).reduce((s, d) => s + d.diem, 0);
  }
  const tongDiem = diemNhom[1] + diemNhom[2] + diemNhom[3] + diemNhom[4];
  const theoDiem = xepLoaiTheoDiem(tongDiem, ch);

  // Điều kiện bắt buộc: A cần hoàn thành 100% lịch & không lọt lỗi nghiêm trọng; B cần hoàn thành lịch & CAPA ≥ ngưỡng.
  const lich = giaTri.lich_audit.thucDat;
  const hoanThanhLich = lich != null && lich >= 1 - EPS;
  const capa = giaTri.capa.thucDat ?? 1;
  const lyDo: LyDoTutHang[] = [];
  let xepLoai = theoDiem;
  if (nhap.viPhamNghiemTrong) {
    xepLoai = 'D';
    lyDo.push('vi_pham_nghiem_trong');
  } else {
    if (xepLoai === 'A' && (!hoanThanhLich || th.coBoSotNghiemTrong)) {
      if (!hoanThanhLich) lyDo.push('chua_hoan_thanh_lich');
      if (th.coBoSotNghiemTrong) lyDo.push('bo_sot_loi_nghiem_trong');
      xepLoai = 'B';
    }
    if (xepLoai === 'B' && (!hoanThanhLich || capa < ch.capaToiThieuHangB - EPS)) {
      if (!hoanThanhLich && !lyDo.includes('chua_hoan_thanh_lich')) lyDo.push('chua_hoan_thanh_lich');
      if (capa < ch.capaToiThieuHangB - EPS) lyDo.push('capa_duoi_nguong');
      xepLoai = 'C';
    }
  }

  return {
    tongHop: th,
    dong,
    diemNhom,
    tongDiem,
    xepLoaiTheoDiem: theoDiem,
    xepLoai,
    lyDoTutHang: lyDo,
    pctThuong: ch.thuongTheoLoai[xepLoai],
    thieuDeChot: keHoach == null ? ['chua_ke_hoach'] : [],
  };
}
