/** Lịch bảo dưỡng tài sản — đọc view v_ts_lich_bao_duong, ghi bảng fp_ts_lich_bao_duong (migration 160). */
import { db, fetchAllRows, throwDbError } from '../../../../lib/db';
import type { LichBaoDuong, LichBaoDuongInput, MucHan } from '../core/lich-bao-duong';

const TABLE = 'fp_ts_lich_bao_duong';
const VIEW = 'v_ts_lich_bao_duong';
const VIEW_COLUMNS =
  'id,id_tai_san,ma_tai_san,ten_tai_san,id_chi_nhanh,ten_chi_nhanh,noi_dung,chu_ky_ngay,chu_ky_km,moc_ngay,moc_km,lan_gan_nhat,km_gan_nhat,han_ngay,han_km,km_hien_tai,con_ngay,con_km,nhac_truoc_ngay,nhac_truoc_km,id_nguoi_phu_trach,id_nguoi_giu,id_nguoi_nhac,ten_nguoi_nhac,ghi_chu,dang_dung,muc,id_phieu_dang_lam,ma_phieu_dang_lam';

type CotId = 'id' | 'id_tai_san' | 'id_chi_nhanh' | 'id_nguoi_phu_trach' | 'id_nguoi_giu' | 'id_nguoi_nhac' | 'id_phieu_dang_lam';
type DbLichRow = Omit<LichBaoDuong, CotId | 'muc'> & Record<Exclude<CotId, 'id' | 'id_tai_san'>, number | null> & {
  id: number;
  id_tai_san: number;
  muc: string;
};

const idStr = (v: number | null) => (v != null ? String(v) : null);

function rowToLich(r: DbLichRow): LichBaoDuong {
  return {
    ...r,
    id: String(r.id),
    id_tai_san: String(r.id_tai_san),
    id_chi_nhanh: idStr(r.id_chi_nhanh),
    id_nguoi_phu_trach: idStr(r.id_nguoi_phu_trach),
    id_nguoi_giu: idStr(r.id_nguoi_giu),
    id_nguoi_nhac: idStr(r.id_nguoi_nhac),
    id_phieu_dang_lam: idStr(r.id_phieu_dang_lam),
    muc: r.muc as MucHan,
  };
}

export async function getLichBaoDuongList(): Promise<LichBaoDuong[]> {
  const rows = await fetchAllRows<DbLichRow>((from, to) =>
    db.from(VIEW).select(VIEW_COLUMNS).order('id', { ascending: true }).range(from, to)
  );
  return rows.map(rowToLich);
}

function toPayload(d: LichBaoDuongInput) {
  return {
    ...d,
    id_tai_san: Number(d.id_tai_san),
    id_nguoi_phu_trach: d.id_nguoi_phu_trach ? Number(d.id_nguoi_phu_trach) : null,
  };
}

export async function createLichBaoDuong(d: LichBaoDuongInput): Promise<void> {
  const { error } = await db.from(TABLE).insert(toPayload(d));
  if (error) throwDbError(error);
}

export async function updateLichBaoDuong(id: string, d: LichBaoDuongInput): Promise<void> {
  const { error } = await db.from(TABLE).update(toPayload(d)).eq('id', Number(id));
  if (error) throwDbError(error);
}

export async function deleteLichBaoDuong(id: string): Promise<void> {
  const { error } = await db.from(TABLE).delete().eq('id', Number(id));
  if (error) throwDbError(error);
}
