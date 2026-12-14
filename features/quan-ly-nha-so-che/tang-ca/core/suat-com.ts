/**
 * Suất cơm tăng ca — thuần. Đối soát theo giờ THỰC TẾ của Báo cáo nhân công:
 *   - mỗi dòng con TANG_CA (sl người × giờ) có giờ ≥ ngưỡng → sl suất; chuyền chưa tách dòng con thì
 *     dùng sl_tang_ca × so_gio_tc của chuyền; bỏ «Ngoại lệ – ngoài lô»;
 *   - chỉ ngày có phiếu OT ĐÃ DUYỆT mới tính tiền; đủ giờ mà phiếu chưa duyệt / chưa có → `suatChuaDuyet`
 *     (hiện để nhắc, không tính tiền);
 *   - đơn giá + ngưỡng theo mốc «áp dụng từ ngày» của Cài đặt.
 */
import { NHOM_TANG_CA_THEO_LOAI, type ChuyenTangCaInput } from './tong-hop-tuan';
import { CAI_DAT_MAC_DINH, type NgaySuatCom, type TangCaCaiDat, type TrangThaiOt } from './types';

const num = (v: unknown): number => {
  if (v == null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const EPS = 1e-9;

/** Các nhóm người × giờ TC của một chuyền (dòng con, hoặc cả chuyền khi chưa tách). */
function nhomGio(ct: ChuyenTangCaInput): { sl: number; gio: number }[] {
  if (ct.sub_tang_ca.length > 0) return ct.sub_tang_ca.map((s) => ({ sl: num(s.sl_cong), gio: num(s.so_gio) }));
  return [{ sl: num(ct.sl_tang_ca), gio: num(ct.so_gio_tc) }];
}

export interface ThucTeOt {
  /** Số người tăng ca (mọi chuyền trừ ngoại lệ). */
  quanSo: number;
  /** Giờ OT thực tế = giờ lớn nhất trong các chuyền sản xuất (NSC); không có thì lớn nhất mọi chuyền. */
  gioOt: number;
  /** Số người có giờ TC ≥ ngưỡng. */
  suat: number;
}

export function thucTeOtTuChuyen(chiTiet: ChuyenTangCaInput[], nguongGio: number): ThucTeOt {
  let quanSo = 0;
  let suat = 0;
  let gioNsc = 0;
  let gioKhac = 0;
  for (const ct of chiTiet) {
    const nhom = NHOM_TANG_CA_THEO_LOAI[ct.loai_chuyen];
    if (!nhom) continue;
    quanSo += num(ct.sl_tang_ca);
    for (const g of nhomGio(ct)) {
      if (g.sl <= 0 || g.gio <= 0) continue;
      if (nhom === 'nsc') gioNsc = Math.max(gioNsc, g.gio);
      else gioKhac = Math.max(gioKhac, g.gio);
      if (g.gio + EPS >= nguongGio) suat += g.sl;
    }
  }
  return { quanSo, gioOt: gioNsc > 0 ? gioNsc : gioKhac, suat: Math.round(suat) };
}

/** Cài đặt áp cho ngày D = mốc `tu_ngay` lớn nhất ≤ D; chưa có mốc → mặc định. */
export function caiDatTheoNgay(
  moc: Pick<TangCaCaiDat, 'tu_ngay' | 'nguong_gio_com' | 'don_gia_suat_com' | 'ns_chuan'>[],
  ngay: string
): Omit<TangCaCaiDat, 'id' | 'tu_ngay'> {
  let chon: (typeof moc)[number] | null = null;
  for (const m of moc) {
    if (m.tu_ngay <= ngay && (!chon || m.tu_ngay > chon.tu_ngay)) chon = m;
  }
  if (!chon) return { ...CAI_DAT_MAC_DINH };
  return {
    nguong_gio_com: num(chon.nguong_gio_com),
    don_gia_suat_com: num(chon.don_gia_suat_com),
    ns_chuan: num(chon.ns_chuan),
  };
}

/** Mọi ngày 'YYYY-MM-DD' của tháng 'YYYY-MM'. */
export function cacNgayCuaThang(thang: string): string[] {
  const [y, m] = thang.split('-').map(Number);
  const soNgay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: soNgay }, (_, i) => `${thang}-${String(i + 1).padStart(2, '0')}`);
}

export interface NguonSuatComFarm {
  /** Báo cáo nhân công của nhà này trong tháng (nhiều phiếu cùng ngày thì gộp chuyền). */
  bcnc: { ngay: string; chi_tiet: ChuyenTangCaInput[] }[];
  /** Phiếu OT của nhà này trong tháng. */
  phieuOt: { ngay: string; trang_thai: TrangThaiOt }[];
}

export interface BangSuatComFarm {
  ngay: NgaySuatCom[];
  tongSuat: number;
  tongSuatChuaDuyet: number;
  tongTien: number;
}

/** Bảng suất cơm cả tháng của một nhà sơ chế. */
export function bangSuatComThang(
  thang: string,
  nguon: NguonSuatComFarm,
  moc: Pick<TangCaCaiDat, 'tu_ngay' | 'nguong_gio_com' | 'don_gia_suat_com' | 'ns_chuan'>[]
): BangSuatComFarm {
  const chuyenTheoNgay = new Map<string, ChuyenTangCaInput[]>();
  for (const p of nguon.bcnc) {
    const k = p.ngay.slice(0, 10);
    chuyenTheoNgay.set(k, [...(chuyenTheoNgay.get(k) ?? []), ...p.chi_tiet]);
  }
  const daDuyet = new Set(nguon.phieuOt.filter((p) => p.trang_thai === 'da_duyet').map((p) => p.ngay.slice(0, 10)));

  let tongSuat = 0;
  let tongSuatChuaDuyet = 0;
  let tongTien = 0;
  const ngay = cacNgayCuaThang(thang).map((d): NgaySuatCom => {
    const cd = caiDatTheoNgay(moc, d);
    const tt = thucTeOtTuChuyen(chuyenTheoNgay.get(d) ?? [], cd.nguong_gio_com);
    const duyet = daDuyet.has(d);
    const suat = duyet ? tt.suat : 0;
    const suatChuaDuyet = duyet ? 0 : tt.suat;
    const tien = suat * cd.don_gia_suat_com;
    tongSuat += suat;
    tongSuatChuaDuyet += suatChuaDuyet;
    tongTien += tien;
    return { ngay: d, suat, suatChuaDuyet, gioOt: tt.gioOt, donGia: cd.don_gia_suat_com, tien };
  });
  return { ngay, tongSuat, tongSuatChuaDuyet, tongTien };
}
