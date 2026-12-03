/**
 * KPI giám sát — tính 8 tiêu chí cho 1 giám sát phụ trách tối đa 2 nhà sơ chế trong tháng.
 * Khuôn theo file Excel «KPI_Thuc_Te_Giam_Sat_2_NSC_Kho_TP», KPI 1 đổi sang tỷ lệ thu hồi thùng
 * (thùng quy đổi thực tế / thùng dự kiến của Dự báo đóng thùng).
 *
 * Số gốc lấy từ RPC `rpc_kpi_gs_so_lieu_thang` (migration 116).
 */

export const MA_TIEU_CHI = [
  'thu_hoi_thung',
  'nang_suat_buong',
  'cont_dat_chuan',
  'kho_thanh_pham',
  'hau_kiem_qc',
  've_sinh_5s',
  'vat_tu',
  'so_lieu_dieu_phoi',
] as const;
export type MaTieuChi = (typeof MA_TIEU_CHI)[number];

/** Nhóm KPI trong nhật ký lỗi (STT tiêu chí 4..8). */
export const NHOM_LOI = [4, 5, 6, 7, 8] as const;
export type NhomLoi = (typeof NHOM_LOI)[number];

export const NHOM_TIEU_CHI: { ma: 'I' | 'II' | 'III'; tieuChi: MaTieuChi[] }[] = [
  { ma: 'I', tieuChi: ['thu_hoi_thung', 'nang_suat_buong'] },
  { ma: 'II', tieuChi: ['cont_dat_chuan', 'kho_thanh_pham', 'hau_kiem_qc', 've_sinh_5s'] },
  { ma: 'III', tieuChi: ['vat_tu', 'so_lieu_dieu_phoi'] },
];

export type XepLoai = 'A' | 'B' | 'C' | 'D';

export interface KpiGsCauHinh {
  tieuChi: Record<MaTieuChi, { tyTrong: number; chiTieu: number }>;
  /** Trần % hoàn thành KPI 1, 2 (1.2 = 120%). */
  tranHoanThanh: number;
  /** KPI 2: 2 xưởng lệch nhau quá ngưỡng (kg/buồng) → trần 100% và trừ `truLechNangSuat`. */
  nguongLechNangSuat: number;
  truLechNangSuat: number;
  /** KPI 5: mỗi phiếu Giám sát chất lượng «Không đạt» trừ bao nhiêu. */
  mucTruGscl: number;
  /** Ngưỡng tổng điểm (0..) cho loại A, B, C; dưới C = D. */
  nguongXepLoai: { A: number; B: number; C: number };
  /** % thưởng theo loại (1 = 100%). */
  thuongTheoLoai: Record<XepLoai, number>;
}

export const KPI_GS_CAU_HINH_MAC_DINH: KpiGsCauHinh = {
  tieuChi: {
    thu_hoi_thung: { tyTrong: 0.1, chiTieu: 0.9 },
    nang_suat_buong: { tyTrong: 0.15, chiTieu: 16 },
    cont_dat_chuan: { tyTrong: 0.2, chiTieu: 1 },
    kho_thanh_pham: { tyTrong: 0.15, chiTieu: 1 },
    hau_kiem_qc: { tyTrong: 0.1, chiTieu: 1 },
    ve_sinh_5s: { tyTrong: 0.05, chiTieu: 1 },
    vat_tu: { tyTrong: 0.15, chiTieu: 1 },
    so_lieu_dieu_phoi: { tyTrong: 0.1, chiTieu: 1 },
  },
  tranHoanThanh: 1.2,
  nguongLechNangSuat: 1,
  truLechNangSuat: 0.05,
  mucTruGscl: 0.05,
  nguongXepLoai: { A: 1, B: 0.9, C: 0.8 },
  thuongTheoLoai: { A: 1, B: 1, C: 0.75, D: 0 },
};

function soHuuHan(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function soKhongAm(v: unknown, macDinh: number): number {
  const n = soHuuHan(v);
  return n != null && n >= 0 ? n : macDinh;
}

/** Ghép cấu hình lưu ở DB (jsonb, có thể thiếu/sai khoá) lên mặc định. */
export function chuanHoaCauHinh(raw: unknown): KpiGsCauHinh {
  const md = KPI_GS_CAU_HINH_MAC_DINH;
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const tcRaw = o.tieuChi && typeof o.tieuChi === 'object' ? (o.tieuChi as Record<string, unknown>) : {};
  const tieuChi = {} as KpiGsCauHinh['tieuChi'];
  for (const ma of MA_TIEU_CHI) {
    const r = tcRaw[ma] && typeof tcRaw[ma] === 'object' ? (tcRaw[ma] as Record<string, unknown>) : {};
    const chiTieu = soKhongAm(r.chiTieu, md.tieuChi[ma].chiTieu);
    tieuChi[ma] = {
      tyTrong: soKhongAm(r.tyTrong, md.tieuChi[ma].tyTrong),
      chiTieu: chiTieu > 0 ? chiTieu : md.tieuChi[ma].chiTieu,
    };
  }
  const xl = o.nguongXepLoai && typeof o.nguongXepLoai === 'object' ? (o.nguongXepLoai as Record<string, unknown>) : {};
  const th = o.thuongTheoLoai && typeof o.thuongTheoLoai === 'object' ? (o.thuongTheoLoai as Record<string, unknown>) : {};
  return {
    tieuChi,
    tranHoanThanh: soKhongAm(o.tranHoanThanh, md.tranHoanThanh),
    nguongLechNangSuat: soKhongAm(o.nguongLechNangSuat, md.nguongLechNangSuat),
    truLechNangSuat: soKhongAm(o.truLechNangSuat, md.truLechNangSuat),
    mucTruGscl: soKhongAm(o.mucTruGscl, md.mucTruGscl),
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
  };
}

/** Tổng tỷ trọng (để cảnh báo khi cài đặt ≠ 100%). */
export function tongTyTrong(ch: KpiGsCauHinh): number {
  return MA_TIEU_CHI.reduce((s, ma) => s + ch.tieuChi[ma].tyTrong, 0);
}

/** Số gốc 1 nhà sơ chế trong tháng (dòng RPC đã chuẩn hoá). */
export interface SoLieuFarm {
  idChiNhanh: string;
  soNgayBaoCao: number;
  thungThucTe: number;
  thungDuKien: number;
  soNgayThuHoi: number;
  kgXuatKhau: number;
  buongSoChe: number;
  contXuat: number;
  contPhanAnh: number;
  gsclKhongDat: number;
  loiSoLan: Record<NhomLoi, number>;
  loiTongTru: Record<NhomLoi, number>;
  pctThungHuKho: number | null;
  pctVuotVatTu: number | null;
}

function docTheoNhom(raw: unknown): Record<NhomLoi, number> {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out = {} as Record<NhomLoi, number>;
  for (const n of NHOM_LOI) out[n] = soKhongAm(o[String(n)], 0);
  return out;
}

/** Dòng trả về từ `rpc_kpi_gs_so_lieu_thang` → `SoLieuFarm` (numeric PostgREST có thể là chuỗi). */
export function mapSoLieuFarm(row: Record<string, unknown>): SoLieuFarm {
  return {
    idChiNhanh: String(row.id_chi_nhanh),
    soNgayBaoCao: soKhongAm(row.so_ngay_bao_cao, 0),
    thungThucTe: soKhongAm(row.thung_thuc_te, 0),
    thungDuKien: soKhongAm(row.thung_du_kien, 0),
    soNgayThuHoi: soKhongAm(row.so_ngay_thu_hoi, 0),
    kgXuatKhau: soKhongAm(row.kg_xuat_khau, 0),
    buongSoChe: soKhongAm(row.buong_so_che, 0),
    contXuat: soKhongAm(row.cont_xuat, 0),
    contPhanAnh: soKhongAm(row.cont_phan_anh, 0),
    gsclKhongDat: soKhongAm(row.gscl_khong_dat, 0),
    loiSoLan: docTheoNhom(row.loi_so_lan),
    loiTongTru: docTheoNhom(row.loi_tong_tru),
    pctThungHuKho: soHuuHan(row.pct_thung_hu_kho),
    pctVuotVatTu: soHuuHan(row.pct_vuot_vat_tu),
  };
}

const EPS = 1e-9;
const kep01 = (n: number) => Math.max(0, n);

function chia(a: number, b: number): number | null {
  return b > EPS ? a / b : null;
}

/** Giá trị thực tế của từng tiêu chí cho 1 farm (null = chưa có số liệu). */
export function thucTeFarm(s: SoLieuFarm, ch: KpiGsCauHinh): Record<MaTieuChi, number | null> {
  const t = s.loiTongTru;
  return {
    thu_hoi_thung: chia(s.thungThucTe, s.thungDuKien),
    nang_suat_buong: chia(s.kgXuatKhau, s.buongSoChe),
    // Excel: MAX(0, 1 − IFERROR(lỗi/cont, 0)) → tháng không xuất cont = 100%.
    cont_dat_chuan: kep01(1 - (chia(s.contPhanAnh, s.contXuat) ?? 0)),
    kho_thanh_pham: kep01(1 - t[4] - (s.pctThungHuKho ?? 0)),
    hau_kiem_qc: kep01(1 - s.gsclKhongDat * ch.mucTruGscl - t[5]),
    ve_sinh_5s: kep01(1 - t[6]),
    vat_tu: kep01(1 - (s.pctVuotVatTu ?? 0) - t[7]),
    so_lieu_dieu_phoi: kep01(1 - t[8]),
  };
}

export interface DongKpi {
  ma: MaTieuChi;
  tyTrong: number;
  chiTieu: number;
  /** Thực tế từng farm, cùng thứ tự `idChiNhanhs`. */
  thucTe: (number | null)[];
  chung: number | null;
  hoanThanh: number;
  diem: number;
  /** KPI 2: đã trừ vì 2 xưởng lệch quá ngưỡng. */
  biTruLech: boolean;
}

export interface KetQuaKpiGs {
  idChiNhanhs: string[];
  dong: DongKpi[];
  diemNhom: Record<'I' | 'II' | 'III', number>;
  tongDiem: number;
  xepLoai: XepLoai;
  pctThuong: number;
}

export function xepLoaiTheoDiem(diem: number, ch: KpiGsCauHinh): XepLoai {
  const d = diem + EPS;
  if (d >= ch.nguongXepLoai.A) return 'A';
  if (d >= ch.nguongXepLoai.B) return 'B';
  if (d >= ch.nguongXepLoai.C) return 'C';
  return 'D';
}

/**
 * Tính bảng KPI. KPI 1, 2: bình quân gia quyền (cộng tử/mẫu các farm); KPI 3–8: lấy MIN các farm.
 * Thiếu số liệu KPI 1/2 (mẫu số 0) → 0 điểm.
 */
export function tinhKpiGiamSat(farms: readonly SoLieuFarm[], ch: KpiGsCauHinh): KetQuaKpiGs {
  const tt = farms.map((f) => thucTeFarm(f, ch));
  const sum = (k: keyof SoLieuFarm) => farms.reduce((s, f) => s + (f[k] as number), 0);

  const dong: DongKpi[] = MA_TIEU_CHI.map((ma) => {
    const { tyTrong, chiTieu } = ch.tieuChi[ma];
    const thucTe = tt.map((r) => r[ma]);
    let chung: number | null;
    if (ma === 'thu_hoi_thung') chung = chia(sum('thungThucTe'), sum('thungDuKien'));
    else if (ma === 'nang_suat_buong') chung = chia(sum('kgXuatKhau'), sum('buongSoChe'));
    else {
      const co = thucTe.filter((v): v is number => v != null);
      chung = co.length ? Math.min(...co) : null;
    }

    let hoanThanh = 0;
    let biTruLech = false;
    if (chung != null) {
      const tyLe = chung / chiTieu;
      if (ma === 'thu_hoi_thung') hoanThanh = Math.min(ch.tranHoanThanh, tyLe);
      else if (ma === 'nang_suat_buong') {
        // 2–3 farm: lệch = farm cao nhất − farm thấp nhất.
        const co = thucTe.filter((v): v is number => v != null);
        biTruLech = co.length >= 2 && Math.max(...co) - Math.min(...co) > ch.nguongLechNangSuat + EPS;
        hoanThanh = biTruLech ? Math.min(1, tyLe) * (1 - ch.truLechNangSuat) : Math.min(ch.tranHoanThanh, tyLe);
      } else hoanThanh = tyLe;
    }
    return { ma, tyTrong, chiTieu, thucTe, chung, hoanThanh, diem: hoanThanh * tyTrong, biTruLech };
  });

  const diemNhom = { I: 0, II: 0, III: 0 };
  for (const nhom of NHOM_TIEU_CHI) {
    diemNhom[nhom.ma] = dong.filter((d) => nhom.tieuChi.includes(d.ma)).reduce((s, d) => s + d.diem, 0);
  }
  const tongDiem = diemNhom.I + diemNhom.II + diemNhom.III;
  const xepLoai = xepLoaiTheoDiem(tongDiem, ch);
  return {
    idChiNhanhs: farms.map((f) => f.idChiNhanh),
    dong,
    diemNhom,
    tongDiem,
    xepLoai,
    pctThuong: ch.thuongTheoLoai[xepLoai],
  };
}
