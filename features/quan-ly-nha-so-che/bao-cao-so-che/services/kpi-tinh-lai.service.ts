/**
 * Phần đọc / ghi dùng chung khi tính lại dòng KPI của phiếu sơ chế ĐÃ LƯU sau khi đổi cài đặt
 * (mục tiêu KPI theo farm, mức thưởng theo mốc ngày).
 */
import { db, throwDbError } from '../../../../lib/db';
import type { FarmBaoCaoKpiThuongRow } from '../../shared/kpi-thuong/types';
import { MUC_THUONG_COT, type MucThuongCaiDatRow } from '../core/muc-thuong-cai-dat';

export const TABLE_PHIEU = 'fp_farm_bao_cao_so_che';
export const TABLE_MUC = 'fp_var_bcsc_muc_thuong';
const TABLE_KPI = 'fp_farm_bao_cao_so_che_kpi';
const TRANG = 1000;
/** Số phiếu mỗi lô (giới hạn độ dài URL của `in.(…)`). */
export const LO_ID = 200;
const LO_GHI = 500;

/** Các mốc mức thưởng (migration 152). */
export async function fetchMucThuongCaiDat(): Promise<MucThuongCaiDatRow[]> {
  const { data, error } = await db
    .from(TABLE_MUC)
    .select(['id', 'tu_ngay', ...MUC_THUONG_COT].join(','))
    .order('tu_ngay', { ascending: true });
  if (error) throwDbError(error, { resource: `${TABLE_MUC}.list` });
  return (data ?? []) as unknown as MucThuongCaiDatRow[];
}

/** Khoảng ngày phiếu `[tu, denTruoc)`; không có `idChiNhanh` = mọi nhà sơ chế. */
export interface KhoangPhieu {
  idChiNhanh?: number;
  tu: string;
  denTruoc: string | null;
}

export interface PhieuTinhLai {
  id: number;
  ngay: string;
  id_chi_nhanh: number | null;
}

export async function phieuTrongKhoang(k: KhoangPhieu): Promise<PhieuTinhLai[]> {
  const ra: PhieuTinhLai[] = [];
  for (let from = 0; ; from += TRANG) {
    let q = db.from(TABLE_PHIEU).select('id,ngay,id_chi_nhanh').gte('ngay', k.tu);
    if (k.idChiNhanh != null) q = q.eq('id_chi_nhanh', k.idChiNhanh);
    if (k.denTruoc) q = q.lt('ngay', k.denTruoc);
    const { data, error } = await q.order('id', { ascending: true }).range(from, from + TRANG - 1);
    if (error) throwDbError(error, { resource: `${TABLE_PHIEU}.list` });
    const lo = (data ?? []) as PhieuTinhLai[];
    ra.push(...lo);
    if (lo.length < TRANG) return ra;
  }
}

export type DongKpiDb = Pick<
  FarmBaoCaoKpiThuongRow,
  | 'id' | 'id_bao_cao' | 'thu_tu' | 'ten_hang_muc' | 'thuc_te' | 'muc_tieu' | 'danh_gia'
  | 'thuong_ql' | 'thuong_nhom_tia' | 'thuong_nhom_cp'
>;

/** Dòng KPI của các phiếu kèm vị trí trong phiếu (theo thu_tu) — giống cách form / chi tiết gán preset theo index. */
export async function docDongKpiTheoPhieu(ids: number[]): Promise<{ dong: DongKpiDb; index: number }[]> {
  const { data, error } = await db
    .from(TABLE_KPI)
    .select('id,id_bao_cao,thu_tu,ten_hang_muc,thuc_te,muc_tieu,danh_gia,thuong_ql,thuong_nhom_tia,thuong_nhom_cp')
    .in('id_bao_cao', ids)
    .order('id_bao_cao', { ascending: true })
    .order('thu_tu', { ascending: true })
    .order('id', { ascending: true });
  if (error) throwDbError(error, { resource: `${TABLE_KPI}.list` });
  const viTri = new Map<string, number>();
  return ((data ?? []) as DongKpiDb[]).map((dong) => {
    const key = String(dong.id_bao_cao);
    const index = viTri.get(key) ?? 0;
    viTri.set(key, index + 1);
    return { dong, index };
  });
}

/** Ghi đè các cột có trong `capNhat` (mỗi dòng phải kèm id + các cột NOT NULL không có mặc định). */
export async function ghiDongKpi(capNhat: Record<string, unknown>[]): Promise<void> {
  for (let j = 0; j < capNhat.length; j += LO_GHI) {
    const { error } = await db.from(TABLE_KPI).upsert(capNhat.slice(j, j + LO_GHI), { onConflict: 'id' });
    if (error) throwDbError(error, { resource: `${TABLE_KPI}.tinhLai` });
  }
}
