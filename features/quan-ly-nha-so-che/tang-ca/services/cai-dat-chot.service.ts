/** Cài đặt suất cơm theo mốc ngày + chốt / mở chốt suất cơm tháng (migration 138). */
import { db, throwDbError } from '../../../../lib/db';
import type { NgaySuatCom, TangCaCaiDat, TangCaChotThang } from '../core/types';
import type { CaiDatFormValues } from '../core/schema';

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export async function getCaiDatTangCa(): Promise<TangCaCaiDat[]> {
  const { data, error } = await db
    .from('fp_var_tang_ca_cai_dat')
    .select('id,tu_ngay,nguong_gio_com,don_gia_suat_com,ns_chuan')
    .order('tu_ngay', { ascending: false });
  if (error) throwDbError(error);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    tu_ngay: String(r.tu_ngay).slice(0, 10),
    nguong_gio_com: n(r.nguong_gio_com),
    don_gia_suat_com: n(r.don_gia_suat_com),
    ns_chuan: n(r.ns_chuan),
  }));
}

/** Ghi mốc (trùng ngày thì sửa mốc đó). */
export async function luuCaiDatTangCa(v: CaiDatFormValues): Promise<void> {
  const { error } = await db.from('fp_var_tang_ca_cai_dat').upsert(v, { onConflict: 'tu_ngay' });
  if (error) throwDbError(error);
}

export async function xoaCaiDatTangCa(id: string): Promise<void> {
  const { error } = await db.from('fp_var_tang_ca_cai_dat').delete().eq('id', Number(id));
  if (error) throwDbError(error);
}

/** Các nhà đã chốt của một tháng ('YYYY-MM'). */
export async function getChotThangTangCa(thang: string): Promise<TangCaChotThang[]> {
  const { data, error } = await db
    .from('fp_farm_tang_ca_chot_thang')
    .select('id,id_chi_nhanh,thang,so_suat,tong_tien,chi_tiet_ngay,nguoi_chot,tg_chot')
    .eq('thang', `${thang}-01`);
  if (error) throwDbError(error);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    id_chi_nhanh: String(r.id_chi_nhanh),
    thang: String(r.thang).slice(0, 7),
    so_suat: n(r.so_suat),
    tong_tien: n(r.tong_tien),
    chi_tiet_ngay: Array.isArray(r.chi_tiet_ngay) ? (r.chi_tiet_ngay as NgaySuatCom[]) : [],
    nguoi_chot: r.nguoi_chot == null ? null : String(r.nguoi_chot),
    tg_chot: String(r.tg_chot ?? ''),
  }));
}

export async function chotThangTangCa(idChiNhanh: string, thang: string, chiTiet: NgaySuatCom[]): Promise<void> {
  const { error } = await db.rpc('rpc_tang_ca_chot_thang', {
    p_id_chi_nhanh: Number(idChiNhanh),
    p_thang: `${thang}-01`,
    p_chi_tiet: chiTiet,
  });
  if (error) throwDbError(error);
}

export async function moChotThangTangCa(idChiNhanh: string, thang: string): Promise<void> {
  const { error } = await db.rpc('rpc_tang_ca_mo_chot_thang', {
    p_id_chi_nhanh: Number(idChiNhanh),
    p_thang: `${thang}-01`,
  });
  if (error) throwDbError(error);
}
