/** Cài đặt số mặc định của phiếu dự báo theo mốc ngày × nhà (migration 153). DB lưu tỷ lệ 0–1, app dùng %. */
import { db, throwDbError } from '../../../../lib/db';
import type { DuBaoCaiDat } from '../core/cai-dat';
import type { DuBaoCaiDatFormValues } from '../core/schema';

const TABLE = 'fp_var_du_bao_cai_dat';
const pct = (v: unknown) => Math.round(Number(v) * 10000) / 100;
const tyLe = (p: number) => Math.round(p * 100) / 10000;

export async function getDuBaoCaiDat(): Promise<DuBaoCaiDat[]> {
  const { data, error } = await db
    .from(TABLE)
    .select('id,tu_ngay,id_chi_nhanh,ty_le_thu_hoi,quy_cach_dong_thung,ty_le_quy_doi_4_5_nai')
    .order('tu_ngay', { ascending: false })
    .order('id_chi_nhanh', { ascending: true, nullsFirst: true });
  if (error) throwDbError(error, { resource: `${TABLE}.list` });
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    tu_ngay: String(r.tu_ngay).slice(0, 10),
    id_chi_nhanh: r.id_chi_nhanh == null ? null : String(r.id_chi_nhanh),
    ty_le_thu_hoi_pct: pct(r.ty_le_thu_hoi),
    quy_cach_dong_thung: Number(r.quy_cach_dong_thung),
    ty_le_quy_doi_4_5_nai_pct: pct(r.ty_le_quy_doi_4_5_nai),
  }));
}

/** `id` null = thêm mốc; có `id` = sửa mốc đó. Trùng nhà + ngày → DB báo lỗi, không đè mốc sẵn có. */
export async function luuDuBaoCaiDat(id: string | null, v: DuBaoCaiDatFormValues): Promise<void> {
  const body = {
    tu_ngay: v.tu_ngay,
    id_chi_nhanh: v.id_chi_nhanh == null ? null : Number(v.id_chi_nhanh),
    ty_le_thu_hoi: tyLe(v.ty_le_thu_hoi_pct),
    quy_cach_dong_thung: v.quy_cach_dong_thung,
    ty_le_quy_doi_4_5_nai: tyLe(v.ty_le_quy_doi_4_5_nai_pct),
  };
  const { error } =
    id == null ? await db.from(TABLE).insert(body) : await db.from(TABLE).update(body).eq('id', Number(id));
  if (error) throwDbError(error, { resource: `${TABLE}.save` });
}

export async function xoaDuBaoCaiDat(id: string): Promise<void> {
  const { error } = await db.from(TABLE).delete().eq('id', Number(id));
  if (error) throwDbError(error, { resource: `${TABLE}.delete` });
}
