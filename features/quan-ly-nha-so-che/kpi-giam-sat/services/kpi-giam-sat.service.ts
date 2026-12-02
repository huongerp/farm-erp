/** KPI giám sát (migration 116): đọc/ghi qua PostgREST. Công thức tính ở `core/kpi-giam-sat.ts`. */
import { db, throwDbError } from '../../../../lib/db';
import { mapSoLieuFarm, type KpiGsCauHinh, type SoLieuFarm } from '../core/kpi-giam-sat';
import { thangDauThang, type PhanCongDong } from '../core/phan-cong';
import type { DuLieuChot, KpiGsChot, KpiGsLoi, KpiGsLoiInput, KpiGsNhapThang } from '../core/types';

const T_PC = 'fp_farm_kpi_gs_phan_cong';
const T_LOI = 'fp_farm_kpi_gs_loi';
const T_NT = 'fp_farm_kpi_gs_nhap_thang';
const T_CD = 'fp_var_kpi_gs_cai_dat';
const T_CHOT = 'fp_farm_kpi_gs_chot';

const so = (id: string) => {
  const n = Number(id);
  if (!Number.isFinite(n)) throw new Error(`id không hợp lệ: ${id}`);
  return n;
};
const soHoacNull = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number(v));

/** Ngày cuối tháng từ khoá 'YYYY-MM-01' (cho lọc nhật ký lỗi theo `ngay`). */
function khoangThang(thang: string): { tu: string; den: string } {
  const tu = thangDauThang(thang);
  const [y, m] = tu.split('-').map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return { tu, den: `${ny}-${String(nm).padStart(2, '0')}-01` };
}

// ---- Phân công ----
export async function getPhanCong(thang: string): Promise<PhanCongDong[]> {
  const { data, error } = await db.from(T_PC).select('id_chi_nhanh,id_nhan_vien').eq('thang', thangDauThang(thang));
  if (error) throwDbError(error, { resource: `${T_PC}.select` });
  return ((data ?? []) as { id_chi_nhanh: number | string; id_nhan_vien: number | string }[]).map((r) => ({
    idChiNhanh: String(r.id_chi_nhanh),
    idNhanVien: String(r.id_nhan_vien),
  }));
}

/** Ghi phân công của các farm trong `farmIds`: farm có giám sát → upsert, farm bỏ trống → xoá. */
export async function luuPhanCong(thang: string, rows: readonly PhanCongDong[], farmIds: readonly string[]): Promise<void> {
  const t = thangDauThang(thang);
  const coGs = new Set(rows.map((r) => r.idChiNhanh));
  const xoa = farmIds.filter((id) => !coGs.has(id)).map(so);
  if (xoa.length) {
    const { error } = await db.from(T_PC).delete().eq('thang', t).in('id_chi_nhanh', xoa);
    if (error) throwDbError(error, { resource: `${T_PC}.delete` });
  }
  if (rows.length) {
    const { error } = await db
      .from(T_PC)
      .upsert(
        rows.map((r) => ({ thang: t, id_chi_nhanh: so(r.idChiNhanh), id_nhan_vien: so(r.idNhanVien) })),
        { onConflict: 'thang,id_chi_nhanh' }
      );
    if (error) throwDbError(error, { resource: `${T_PC}.upsert` });
  }
}

// ---- Số liệu / cấu hình / chốt ----
export async function getSoLieuThang(thang: string, idChiNhanhs: readonly string[]): Promise<SoLieuFarm[]> {
  if (idChiNhanhs.length === 0) return [];
  const { data, error } = await db.rpc('rpc_kpi_gs_so_lieu_thang', {
    p_thang: thangDauThang(thang),
    p_chi_nhanh_ids: idChiNhanhs.map(so),
  });
  if (error) throwDbError(error, { resource: 'rpc_kpi_gs_so_lieu_thang' });
  const rows = ((data ?? []) as Record<string, unknown>[]).map(mapSoLieuFarm);
  // Giữ thứ tự farm yêu cầu; farm RPC không trả (không đủ quyền) bị bỏ.
  return idChiNhanhs.map((id) => rows.find((r) => r.idChiNhanh === id)).filter((r): r is SoLieuFarm => !!r);
}

/** Cấu hình có `hieu_luc_tu` lớn nhất ≤ tháng (jsonb thô; chưa có → null = dùng mặc định). */
export async function getCauHinhHieuLuc(thang: string): Promise<{ hieuLucTu: string; raw: unknown } | null> {
  const { data, error } = await db
    .from(T_CD)
    .select('hieu_luc_tu,cau_hinh')
    .lte('hieu_luc_tu', thangDauThang(thang))
    .order('hieu_luc_tu', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throwDbError(error, { resource: `${T_CD}.select` });
  if (!data) return null;
  const r = data as { hieu_luc_tu: string; cau_hinh: unknown };
  return { hieuLucTu: String(r.hieu_luc_tu).slice(0, 10), raw: r.cau_hinh };
}

export async function luuCauHinh(hieuLucTu: string, cauHinh: KpiGsCauHinh): Promise<void> {
  const { error } = await db
    .from(T_CD)
    .upsert({ hieu_luc_tu: thangDauThang(hieuLucTu), cau_hinh: cauHinh }, { onConflict: 'hieu_luc_tu' });
  if (error) throwDbError(error, { resource: `${T_CD}.upsert` });
}

export async function getChot(thang: string, idNhanVien: string): Promise<KpiGsChot | null> {
  const { data, error } = await db
    .from(T_CHOT)
    .select('id,thang,id_nhan_vien,tong_diem,xep_loai,tg_chot,du_lieu,nguoi:fp_var_nhan_vien!nguoi_chot(ho_va_ten)')
    .eq('thang', thangDauThang(thang))
    .eq('id_nhan_vien', so(idNhanVien))
    .maybeSingle();
  if (error) throwDbError(error, { resource: `${T_CHOT}.select` });
  if (!data) return null;
  const r = data as unknown as {
    id: number;
    thang: string;
    id_nhan_vien: number;
    tong_diem: number | string;
    xep_loai: string;
    tg_chot: string;
    du_lieu: DuLieuChot;
    nguoi: { ho_va_ten: string | null } | null;
  };
  return {
    id: String(r.id),
    thang: String(r.thang).slice(0, 10),
    idNhanVien: String(r.id_nhan_vien),
    tongDiem: Number(r.tong_diem),
    xepLoai: r.xep_loai,
    tgChot: r.tg_chot,
    nguoiChot: r.nguoi?.ho_va_ten ?? null,
    duLieu: r.du_lieu,
  };
}

export async function chotThang(p: { thang: string; idNhanVien: string; tongDiem: number; xepLoai: string; duLieu: DuLieuChot }): Promise<void> {
  const { error } = await db.rpc('rpc_kpi_gs_chot_thang', {
    p_thang: thangDauThang(p.thang),
    p_id_nhan_vien: so(p.idNhanVien),
    p_tong_diem: Math.round(p.tongDiem * 10000) / 10000,
    p_xep_loai: p.xepLoai,
    p_du_lieu: p.duLieu,
  });
  if (error) throwDbError(error, { resource: 'rpc_kpi_gs_chot_thang' });
}

export async function moChotThang(thang: string, idNhanVien: string): Promise<void> {
  const { error } = await db.rpc('rpc_kpi_gs_mo_chot_thang', { p_thang: thangDauThang(thang), p_id_nhan_vien: so(idNhanVien) });
  if (error) throwDbError(error, { resource: 'rpc_kpi_gs_mo_chot_thang' });
}

// ---- Nhật ký lỗi ----
const COT_LOI = 'id,ngay,id_chi_nhanh,nhom_kpi,ma_doi_tuong,mo_ta,muc_tru,hinh_anh_urls,id_nguoi_xac_nhan';

export async function getLoiThang(thang: string, idChiNhanh: string | null): Promise<KpiGsLoi[]> {
  const { tu, den } = khoangThang(thang);
  let q = db.from(T_LOI).select(COT_LOI).gte('ngay', tu).lt('ngay', den).order('ngay', { ascending: false }).order('id', { ascending: false });
  if (idChiNhanh) q = q.eq('id_chi_nhanh', so(idChiNhanh));
  const { data, error } = await q;
  if (error) throwDbError(error, { resource: `${T_LOI}.select` });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    ngay: String(r.ngay).slice(0, 10),
    idChiNhanh: String(r.id_chi_nhanh),
    nhomKpi: Number(r.nhom_kpi),
    maDoiTuong: (r.ma_doi_tuong as string | null) ?? '',
    moTa: String(r.mo_ta ?? ''),
    mucTru: Number(r.muc_tru) || 0,
    hinhAnhUrls: (r.hinh_anh_urls as string[] | null) ?? [],
    idNguoiXacNhan: r.id_nguoi_xac_nhan == null ? null : String(r.id_nguoi_xac_nhan),
  }));
}

export async function luuLoi(p: KpiGsLoiInput): Promise<void> {
  const row = {
    ngay: p.ngay,
    id_chi_nhanh: so(p.idChiNhanh),
    nhom_kpi: p.nhomKpi,
    ma_doi_tuong: p.maDoiTuong.trim() || null,
    mo_ta: p.moTa.trim(),
    muc_tru: p.mucTru,
    hinh_anh_urls: p.hinhAnhUrls,
    id_nguoi_xac_nhan: p.idNguoiXacNhan ? so(p.idNguoiXacNhan) : null,
  };
  const { error } = p.id
    ? await db.from(T_LOI).update(row).eq('id', so(p.id))
    : await db.from(T_LOI).insert(row);
  if (error) throwDbError(error, { resource: `${T_LOI}.save` });
}

export async function xoaLoi(id: string): Promise<void> {
  const { error } = await db.from(T_LOI).delete().eq('id', so(id));
  if (error) throwDbError(error, { resource: `${T_LOI}.delete` });
}

// ---- Số nhập tháng ----
export async function getNhapThang(thang: string, idChiNhanhs: readonly string[]): Promise<KpiGsNhapThang[]> {
  if (idChiNhanhs.length === 0) return [];
  const { data, error } = await db
    .from(T_NT)
    .select('id_chi_nhanh,pct_thung_hu_kho,pct_vuot_vat_tu')
    .eq('thang', thangDauThang(thang))
    .in('id_chi_nhanh', idChiNhanhs.map(so));
  if (error) throwDbError(error, { resource: `${T_NT}.select` });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    idChiNhanh: String(r.id_chi_nhanh),
    pctThungHuKho: soHoacNull(r.pct_thung_hu_kho),
    pctVuotVatTu: soHoacNull(r.pct_vuot_vat_tu),
  }));
}

export async function luuNhapThang(thang: string, p: KpiGsNhapThang): Promise<void> {
  const { error } = await db
    .from(T_NT)
    .upsert(
      { thang: thangDauThang(thang), id_chi_nhanh: so(p.idChiNhanh), pct_thung_hu_kho: p.pctThungHuKho, pct_vuot_vat_tu: p.pctVuotVatTu },
      { onConflict: 'thang,id_chi_nhanh' }
    );
  if (error) throwDbError(error, { resource: `${T_NT}.upsert` });
}
