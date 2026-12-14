/**
 * Báo cáo tăng ca theo tuần của một nhà sơ chế — thuần, ngày dạng 'YYYY-MM-DD'.
 *
 * Nguồn: Báo cáo nhân công (giờ TC theo chuyền) + Báo cáo sơ chế (`sl_buong_ton_cuoi_ngay` = «chuối treo» — buồng tồn cuối ngày).
 * Nhóm giờ (chốt với Công 14/12/2026):
 *   - NSC = 4 chuyền sản xuất: xắn nải, tỉa, cân-tem-đóng thùng, tăng cường;
 *   - QL  = dòng «QL, nhóm trưởng» (`KHO_HUT_CHAN_KHONG`);
 *   - NS  = dòng V «Công định biên không sản xuất, chuyền kho»;
 *   - Ngoại lệ – ngoài lô: bỏ qua.
 * Giờ = người × giờ (Σ sl × giờ của dòng TC); «Số NSC tăng ca» = số người TC ở nhóm NSC.
 * Tuần theo quy ước tuần farm (T2 → CN) của `danh-gia-dau-vao/core/tuan.ts`.
 */
import { tongGioTangCaTichMotDong } from '../../bao-cao-nhan-cong/core/types';
import type { TuanFarm } from '../../danh-gia-dau-vao/core/types';
import { cacNgayCuaTuanFarm } from '../../danh-gia-dau-vao/core/tuan';

export type NhomTangCa = 'nsc' | 'ql' | 'ns';

export const NHOM_TANG_CA_THEO_LOAI: Readonly<Record<string, NhomTangCa>> = {
  XAN_NAI: 'nsc',
  TIA_DANH_GIA: 'nsc',
  CAN_TEM_DONG_THUNG: 'nsc',
  CONG_TANG_CUONG: 'nsc',
  KHO_HUT_CHAN_KHONG: 'ql',
  CONG_DINH_BIEN_KHONG_SAN_XUAT: 'ns',
};

/** Một dòng chuyền của phiếu nhân công — số có thể là chuỗi / null từ PostgREST. */
export interface ChuyenTangCaInput {
  loai_chuyen: string;
  sl_tang_ca: unknown;
  so_gio_tc: unknown;
  /** Dòng con loại TANG_CA (sl × giờ); rỗng → dùng sl_tang_ca × so_gio_tc. */
  sub_tang_ca: { sl_cong: unknown; so_gio: unknown }[];
}

export interface PhieuNhanCongTangCa {
  ngay: string;
  chi_tiet: ChuyenTangCaInput[];
}

export interface SoBuongSoCheNgay {
  ngay: string;
  so_buong: unknown;
}

export interface SoLieuTangCa {
  soNguoiNsc: number;
  gioNsc: number;
  gioQl: number;
  gioNs: number;
  tongGio: number;
  chuoiTreo: number;
}

export interface DongNgayTangCa extends SoLieuTangCa {
  ngay: string;
  /** 0 = Thứ 2 … 6 = Chủ nhật */
  thuIndex: number;
  coBaoCaoNhanCong: boolean;
  coBaoCaoSoChe: boolean;
}

export interface KetQuaTuanTangCa {
  dong: DongNgayTangCa[];
  tong: SoLieuTangCa;
}

export interface DongTuanTangCa extends SoLieuTangCa {
  tuan: TuanFarm;
  tuNgay: string;
  denNgay: string;
}

const num = (v: unknown): number => {
  if (v == null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const soLieuRong = (): SoLieuTangCa => ({ soNguoiNsc: 0, gioNsc: 0, gioQl: 0, gioNs: 0, tongGio: 0, chuoiTreo: 0 });

/** Giờ TC (người × giờ) của một dòng chuyền — cùng công thức cột «Tổng giờ TC» của Báo cáo nhân công. */
export function gioTangCaMotChuyen(ct: ChuyenTangCaInput): number {
  return tongGioTangCaTichMotDong({
    sl_tang_ca: num(ct.sl_tang_ca),
    so_gio_tc: num(ct.so_gio_tc),
    sub: { TANG_CA: ct.sub_tang_ca.map((s) => ({ sl_cong: num(s.sl_cong), so_gio: num(s.so_gio), ghi_chu: null })) },
  });
}

function congDon(acc: SoLieuTangCa, them: SoLieuTangCa): void {
  acc.soNguoiNsc += them.soNguoiNsc;
  acc.gioNsc += them.gioNsc;
  acc.gioQl += them.gioQl;
  acc.gioNs += them.gioNs;
  acc.tongGio += them.tongGio;
  acc.chuoiTreo += them.chuoiTreo;
}

/** Số liệu tăng ca của các phiếu nhân công (nhiều phiếu cùng ngày thì cộng dồn). */
export function soLieuTuPhieu(phieuList: PhieuNhanCongTangCa[]): SoLieuTangCa {
  const s = soLieuRong();
  for (const phieu of phieuList) {
    for (const ct of phieu.chi_tiet) {
      const nhom = NHOM_TANG_CA_THEO_LOAI[ct.loai_chuyen];
      if (!nhom) continue;
      const gio = gioTangCaMotChuyen(ct);
      if (nhom === 'nsc') {
        s.gioNsc += gio;
        s.soNguoiNsc += num(ct.sl_tang_ca);
      } else if (nhom === 'ql') s.gioQl += gio;
      else s.gioNs += gio;
    }
  }
  s.tongGio = s.gioNsc + s.gioQl + s.gioNs;
  return s;
}

function nhomTheoNgay<T extends { ngay: string }>(rows: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) {
    const k = r.ngay.slice(0, 10);
    const list = m.get(k);
    if (list) list.push(r);
    else m.set(k, [r]);
  }
  return m;
}

/** Bảng 7 ngày (T2 → CN) + dòng tổng tuần. Ngày không có phiếu → toàn 0. */
export function tongHopTangCaTuan(
  tuan: TuanFarm,
  phieuList: PhieuNhanCongTangCa[],
  buongList: SoBuongSoCheNgay[]
): KetQuaTuanTangCa {
  const phieuTheoNgay = nhomTheoNgay(phieuList);
  const buongTheoNgay = nhomTheoNgay(buongList);
  const tong = soLieuRong();
  const dong = cacNgayCuaTuanFarm(tuan.nam, tuan.tuan).map((ngay, thuIndex): DongNgayTangCa => {
    const phieu = phieuTheoNgay.get(ngay) ?? [];
    const buong = buongTheoNgay.get(ngay) ?? [];
    const soLieu = soLieuTuPhieu(phieu);
    soLieu.chuoiTreo = buong.reduce((s, b) => s + num(b.so_buong), 0);
    congDon(tong, soLieu);
    return { ngay, thuIndex, ...soLieu, coBaoCaoNhanCong: phieu.length > 0, coBaoCaoSoChe: buong.length > 0 };
  });
  return { dong, tong };
}

/** Nhật ký nhiều tuần: mỗi tuần một dòng tổng (giữ thứ tự `tuans`). */
export function tongHopNhieuTuan(
  tuans: TuanFarm[],
  phieuList: PhieuNhanCongTangCa[],
  buongList: SoBuongSoCheNgay[]
): DongTuanTangCa[] {
  return tuans.map((tuan) => {
    const { dong, tong } = tongHopTangCaTuan(tuan, phieuList, buongList);
    return { tuan, tuNgay: dong[0].ngay, denNgay: dong[6].ngay, ...tong };
  });
}
