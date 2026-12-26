/**
 * Lịch bảo dưỡng định kỳ của tài sản (migration 160) — DB: fp_ts_lich_bao_duong,
 * đọc qua view v_ts_lich_bao_duong. Hạn và mức hạn (`muc`) do DB tính, notify-service
 * nhắc theo đúng mức đó; ở đây chỉ còn cách hiển thị, sắp xếp và luật của form phiếu.
 */
import type { StatusBadgeSemantic } from '../../../../lib/status-badge';

export const MUC_HAN = ['qua_han', 'den_han', 'sap_toi', 'con_han'] as const;
export type MucHan = (typeof MUC_HAN)[number];

export interface LichBaoDuong {
  id: string;
  id_tai_san: string;
  ma_tai_san: string | null;
  ten_tai_san: string | null;
  id_chi_nhanh: string | null;
  ten_chi_nhanh: string | null;
  noi_dung: string;
  chu_ky_ngay: number | null;
  chu_ky_km: number | null;
  /** Lần bảo dưỡng gần nhất người dùng nhập tay */
  moc_ngay: string;
  moc_km: number | null;
  /** Lần gần nhất thật: mốc nhập tay hoặc phiếu đã ghi ngày xong, cái nào mới hơn */
  lan_gan_nhat: string;
  km_gan_nhat: number | null;
  han_ngay: string | null;
  han_km: number | null;
  /** Số km mới nhất đọc được từ phiếu của tài sản */
  km_hien_tai: number | null;
  /** Âm = đã quá */
  con_ngay: number | null;
  con_km: number | null;
  nhac_truoc_ngay: number;
  nhac_truoc_km: number;
  /** null = theo người đang giữ tài sản */
  id_nguoi_phu_trach: string | null;
  id_nguoi_giu: string | null;
  /** Người thực sự nhận nhắc (đã suy ra) */
  id_nguoi_nhac: string | null;
  ten_nguoi_nhac: string | null;
  ghi_chu: string | null;
  dang_dung: boolean;
  muc: MucHan;
  /** Phiếu đã gắn lịch nhưng chưa ghi ngày làm xong */
  id_phieu_dang_lam: string | null;
  ma_phieu_dang_lam: string | null;
}

export interface LichBaoDuongInput {
  id_tai_san: string;
  noi_dung: string;
  chu_ky_ngay: number | null;
  chu_ky_km: number | null;
  moc_ngay: string;
  moc_km: number | null;
  nhac_truoc_ngay: number;
  nhac_truoc_km: number;
  id_nguoi_phu_trach: string | null;
  ghi_chu: string | null;
  dang_dung: boolean;
}

export const MUC_HAN_SEMANTIC: Record<MucHan, StatusBadgeSemantic> = {
  qua_han: 'rejected',
  den_han: 'pending',
  sap_toi: 'pending',
  con_han: 'success',
};

/** Nhãn tình trạng: khoá i18n (dưới `baoTriSuaChua.lich.tinhTrang.`) + số; nêu đúng mốc gây ra mức đó. */
export function nhanTinhTrang(l: Pick<LichBaoDuong, 'dang_dung' | 'muc' | 'con_ngay' | 'con_km' | 'nhac_truoc_ngay'>): {
  khoa: 'ngungDung' | 'quaNgay' | 'quaKm' | 'denHan' | 'conNgay' | 'conKm' | 'conHan';
  n?: number;
} {
  if (!l.dang_dung) return { khoa: 'ngungDung' };
  switch (l.muc) {
    case 'qua_han':
      return l.con_ngay != null && l.con_ngay < 0
        ? { khoa: 'quaNgay', n: -l.con_ngay }
        : { khoa: 'quaKm', n: -(l.con_km ?? 0) };
    case 'den_han':
      return { khoa: 'denHan' };
    case 'sap_toi':
      return l.con_ngay != null && l.con_ngay <= l.nhac_truoc_ngay
        ? { khoa: 'conNgay', n: l.con_ngay }
        : { khoa: 'conKm', n: l.con_km ?? 0 };
    default:
      return { khoa: 'conHan' };
  }
}

/** Gấp trước: ngừng dùng xuống cuối, rồi theo mức hạn, rồi theo số ngày còn lại. */
export function soSanhLich(a: LichBaoDuong, b: LichBaoDuong): number {
  if (a.dang_dung !== b.dang_dung) return a.dang_dung ? -1 : 1;
  const muc = MUC_HAN.indexOf(a.muc) - MUC_HAN.indexOf(b.muc);
  if (muc !== 0) return muc;
  const ngay = (a.con_ngay ?? Number.MAX_SAFE_INTEGER) - (b.con_ngay ?? Number.MAX_SAFE_INTEGER);
  return ngay !== 0 ? ngay : (a.con_km ?? Number.MAX_SAFE_INTEGER) - (b.con_km ?? Number.MAX_SAFE_INTEGER);
}

/** Không quản trị thì chỉ thấy lịch mình được nhắc hoặc của tài sản mình đang giữ — như phạm vi phiếu. */
export function trongPhamViLich(
  l: Pick<LichBaoDuong, 'id_nguoi_nhac' | 'id_nguoi_giu'>,
  viewAll: boolean,
  userId: string | null
): boolean {
  if (viewAll) return true;
  return !!userId && (l.id_nguoi_nhac === userId || l.id_nguoi_giu === userId);
}

/**
 * Phiếu có phải nhập số km không: phiếu nhiên liệu của xe đang theo dõi km (nguồn km hiện tại),
 * hoặc ghi làm xong một lịch theo km (DB cũng chặn ca này).
 */
export function batBuocSoKm(p: {
  laNhienLieu: boolean;
  /** Lịch đang dùng của tài sản trên phiếu */
  lichCuaTaiSan: Pick<LichBaoDuong, 'chu_ky_km'>[];
  lichChon: Pick<LichBaoDuong, 'chu_ky_km'> | null;
  ngayXong: string | null | undefined;
}): boolean {
  if (p.lichChon?.chu_ky_km != null && !!p.ngayXong) return true;
  return p.laNhienLieu && p.lichCuaTaiSan.some((l) => l.chu_ky_km != null);
}
