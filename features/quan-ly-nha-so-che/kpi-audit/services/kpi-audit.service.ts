/** KPI nhân viên Audit (migration 137): đọc/ghi qua PostgREST. Công thức tính ở `core/kpi-audit.ts`. */
import { db, throwDbError } from '../../../../lib/db';
import { thangDauThang } from '../../kpi-giam-sat/core/phan-cong';
import { checklistSangJson, type TieuChiAudit } from '../core/checklist';
import { mapLuotAudit, mapNhapThangAudit, type KpiAuditCauHinh, type LuotAudit, type NhapThangAudit } from '../core/kpi-audit';
import type { DuLieuChotAudit, KpiAuditChot, LuotAuditInput, NhanVienAudit, NhanVienAuditInput, TieuChiAuditInput } from '../core/types';

const T_NV = 'fp_var_kpi_audit_nhan_vien';
const T_LUOT = 'fp_farm_kpi_audit_luot';
const T_THANG = 'fp_farm_kpi_audit_thang';
const T_CD = 'fp_var_kpi_audit_cai_dat';
const T_CHOT = 'fp_farm_kpi_audit_chot';
const T_TC = 'fp_var_kpi_audit_tieu_chi';

const so = (id: string) => {
  const n = Number(id);
  if (!Number.isFinite(n)) throw new Error(`id không hợp lệ: ${id}`);
  return n;
};

/** [ngày đầu tháng, ngày đầu tháng sau) từ khoá 'YYYY-MM-01'. */
function khoangThang(thang: string): { tu: string; den: string } {
  const tu = thangDauThang(thang);
  const [y, m] = tu.split('-').map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return { tu, den: `${ny}-${String(nm).padStart(2, '0')}-01` };
}

// ---- Danh sách NV audit ----
export async function getNhanVienAudit(): Promise<NhanVienAudit[]> {
  const { data, error } = await db
    .from(T_NV)
    .select('id,id_nhan_vien,ma_audit,id_chi_nhanh_ids,id_quan_ly,dang_dung')
    .order('ma_audit', { ascending: true, nullsFirst: false })
    .order('id', { ascending: true });
  if (error) throwDbError(error, { resource: `${T_NV}.select` });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    idNhanVien: String(r.id_nhan_vien),
    maAudit: String(r.ma_audit ?? ''),
    idChiNhanhIds: ((r.id_chi_nhanh_ids as (number | string)[] | null) ?? []).map(String),
    idQuanLy: r.id_quan_ly == null ? null : String(r.id_quan_ly),
    dangDung: r.dang_dung !== false,
  }));
}

export async function luuNhanVienAudit(p: NhanVienAuditInput): Promise<void> {
  const row = {
    id_nhan_vien: so(p.idNhanVien),
    ma_audit: p.maAudit.trim() || null,
    id_chi_nhanh_ids: p.idChiNhanhIds.map(so),
    id_quan_ly: p.idQuanLy ? so(p.idQuanLy) : null,
    dang_dung: p.dangDung,
  };
  const { error } = p.id
    ? await db.from(T_NV).update(row).eq('id', so(p.id))
    : await db.from(T_NV).insert(row);
  if (error) throwDbError(error, { resource: `${T_NV}.save` });
}

export async function xoaNhanVienAudit(id: string): Promise<void> {
  const { error } = await db.from(T_NV).delete().eq('id', so(id));
  if (error) throwDbError(error, { resource: `${T_NV}.delete` });
}

// ---- Nhật ký lượt audit ----
const COT_LUOT =
  'id,ngay,id_nhan_vien,id_chi_nhanh,hinh_thuc,diem_audit,diem_tai_kiem,id_nguoi_tai_kiem,bo_sot_loi_nghiem_trong,' +
  'du_20_muc,gui_bc_dung_han,so_loi,so_loi_co_bang_chung,so_loi_dong_dung_han,so_loi_lap_lai,ghi_chu,checklist';

/** Lượt trong tháng; `idNhanVien` rỗng = mọi NV (RLS tự lọc còn của mình nếu không phải cấp cao). */
export async function getLuotThang(thang: string, idNhanVien: string | null): Promise<LuotAudit[]> {
  const { tu, den } = khoangThang(thang);
  let q = db.from(T_LUOT).select(COT_LUOT).gte('ngay', tu).lt('ngay', den).order('ngay').order('id');
  if (idNhanVien) q = q.eq('id_nhan_vien', so(idNhanVien));
  const { data, error } = await q;
  if (error) throwDbError(error, { resource: `${T_LUOT}.select` });
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(mapLuotAudit);
}

export async function luuLuot(p: LuotAuditInput): Promise<void> {
  const row: Record<string, unknown> = {
    ngay: p.ngay,
    id_nhan_vien: so(p.idNhanVien),
    id_chi_nhanh: so(p.idChiNhanh),
    hinh_thuc: p.hinhThuc,
    diem_audit: p.diemAudit,
    du_20_muc: p.du20Muc,
    gui_bc_dung_han: p.guiBcDungHan,
    so_loi: p.soLoi,
    so_loi_co_bang_chung: p.soLoiCoBangChung,
    so_loi_dong_dung_han: p.soLoiDongDungHan,
    so_loi_lap_lai: p.soLoiLapLai,
    ghi_chu: p.ghiChu.trim() || null,
    checklist: checklistSangJson(p.checklist ?? []),
  };
  // Người tái kiểm do trigger DB tự gán theo người ghi.
  if (p.taiKiem) {
    row.diem_tai_kiem = p.taiKiem.diemTaiKiem;
    row.bo_sot_loi_nghiem_trong = p.taiKiem.boSotLoiNghiemTrong;
  }
  const { error } = p.id
    ? await db.from(T_LUOT).update(row).eq('id', so(p.id))
    : await db.from(T_LUOT).insert(row);
  if (error) throwDbError(error, { resource: `${T_LUOT}.save` });
}

export async function xoaLuot(id: string): Promise<void> {
  const { error } = await db.from(T_LUOT).delete().eq('id', so(id));
  if (error) throwDbError(error, { resource: `${T_LUOT}.delete` });
}

/** 1 lượt theo id — dùng cho trang in phiếu đánh giá. */
export async function getLuotTheoId(id: string): Promise<LuotAudit | null> {
  const { data, error } = await db.from(T_LUOT).select(COT_LUOT).eq('id', so(id)).maybeSingle();
  if (error) throwDbError(error, { resource: `${T_LUOT}.select` });
  return data ? mapLuotAudit(data as unknown as Record<string, unknown>) : null;
}

// ---- Danh mục tiêu chí đánh giá farm ----
function mapTieuChi(r: Record<string, unknown>): TieuChiAudit {
  return {
    id: String(r.id),
    nhom: String(r.nhom ?? ''),
    ten: String(r.ten ?? ''),
    cachKiem: typeof r.cach_kiem === 'string' && r.cach_kiem !== '' ? r.cach_kiem : null,
    trongYeu: r.trong_yeu === true,
    thuTu: Number(r.thu_tu ?? 0),
    dangDung: r.dang_dung !== false,
  };
}

export async function getTieuChi(): Promise<TieuChiAudit[]> {
  const { data, error } = await db
    .from(T_TC)
    .select('id,nhom,ten,cach_kiem,trong_yeu,thu_tu,dang_dung')
    .order('thu_tu', { ascending: true })
    .order('id', { ascending: true });
  if (error) throwDbError(error, { resource: `${T_TC}.select` });
  return ((data ?? []) as Record<string, unknown>[]).map(mapTieuChi);
}

export async function luuTieuChi(p: TieuChiAuditInput): Promise<void> {
  const row = {
    nhom: p.nhom.trim() || null,
    ten: p.ten.trim(),
    cach_kiem: p.cachKiem?.trim() || null,
    trong_yeu: p.trongYeu,
    thu_tu: p.thuTu,
    dang_dung: p.dangDung,
  };
  const { error } = p.id ? await db.from(T_TC).update(row).eq('id', so(p.id)) : await db.from(T_TC).insert(row);
  if (error) throwDbError(error, { resource: `${T_TC}.save` });
}

export async function xoaTieuChi(id: string): Promise<void> {
  const { error } = await db.from(T_TC).delete().eq('id', so(id));
  if (error) throwDbError(error, { resource: `${T_TC}.delete` });
}

/** Ghi lại thứ tự theo đúng danh sách id (thu_tu = 1, 2, 3…). */
export async function luuThuTuTieuChi(ids: readonly string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 1) {
    const { error } = await db.from(T_TC).update({ thu_tu: i + 1 }).eq('id', so(ids[i]));
    if (error) throwDbError(error, { resource: `${T_TC}.thuTu` });
  }
}

// ---- Nhập theo tháng ----
export async function getNhapThangAudit(thang: string, idNhanVien: string): Promise<NhapThangAudit> {
  const { data, error } = await db
    .from(T_THANG)
    .select('so_luot_ke_hoach,so_vi_pham_quy_trinh,so_de_xuat_cai_tien,vi_pham_nghiem_trong,ghi_chu')
    .eq('thang', thangDauThang(thang))
    .eq('id_nhan_vien', so(idNhanVien))
    .maybeSingle();
  if (error) throwDbError(error, { resource: `${T_THANG}.select` });
  return mapNhapThangAudit(data as Record<string, unknown> | null);
}

export async function luuNhapThangAudit(thang: string, idNhanVien: string, p: NhapThangAudit): Promise<void> {
  const { error } = await db.from(T_THANG).upsert(
    {
      thang: thangDauThang(thang),
      id_nhan_vien: so(idNhanVien),
      so_luot_ke_hoach: p.soLuotKeHoach,
      so_vi_pham_quy_trinh: p.soViPhamQuyTrinh,
      so_de_xuat_cai_tien: p.soDeXuatCaiTien,
      vi_pham_nghiem_trong: p.viPhamNghiemTrong,
      ghi_chu: p.ghiChu.trim() || null,
    },
    { onConflict: 'thang,id_nhan_vien' }
  );
  if (error) throwDbError(error, { resource: `${T_THANG}.upsert` });
}

// ---- Cấu hình ----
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

export async function luuCauHinh(hieuLucTu: string, cauHinh: KpiAuditCauHinh): Promise<void> {
  const { error } = await db
    .from(T_CD)
    .upsert({ hieu_luc_tu: thangDauThang(hieuLucTu), cau_hinh: cauHinh }, { onConflict: 'hieu_luc_tu' });
  if (error) throwDbError(error, { resource: `${T_CD}.upsert` });
}

// ---- Chốt ----
export async function getChot(thang: string, idNhanVien: string): Promise<KpiAuditChot | null> {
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
    du_lieu: DuLieuChotAudit;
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

export async function chotThang(p: {
  thang: string;
  idNhanVien: string;
  tongDiem: number;
  xepLoai: string;
  duLieu: DuLieuChotAudit;
}): Promise<void> {
  const { error } = await db.rpc('rpc_kpi_audit_chot_thang', {
    p_thang: thangDauThang(p.thang),
    p_id_nhan_vien: so(p.idNhanVien),
    p_tong_diem: Math.round(p.tongDiem * 10000) / 10000,
    p_xep_loai: p.xepLoai,
    p_du_lieu: p.duLieu,
  });
  if (error) throwDbError(error, { resource: 'rpc_kpi_audit_chot_thang' });
}

export async function moChotThang(thang: string, idNhanVien: string): Promise<void> {
  const { error } = await db.rpc('rpc_kpi_audit_mo_chot_thang', { p_thang: thangDauThang(thang), p_id_nhan_vien: so(idNhanVien) });
  if (error) throwDbError(error, { resource: 'rpc_kpi_audit_mo_chot_thang' });
}
