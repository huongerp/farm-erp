/** Định biên vật tư (migration 161): đọc / ghi qua PostgREST. Công thức ở `core/tinh-dinh-bien.ts`. */
import { db, throwDbError } from '../../../../lib/db';
import i18n from '../../../../lib/i18n';
import { dauThang, thangTruoc } from '../core/tinh-dinh-bien';
import type { DongKho, LoaiSanLuong, LoaiSanLuongInput, NguonSanLuong, SoSanLuong, TonDem, VatTu, VatTuInput } from '../core/types';

const T_SL = 'fp_var_dinh_bien_san_luong';
const T_VT = 'fp_var_dinh_bien_vat_tu';
const T_SLT = 'fp_farm_dinh_bien_san_luong_thang';
const T_TD = 'fp_farm_dinh_bien_ton_dem';

type Id = number | string;
type So = number | string | null;

const so = (id: string) => {
  const n = Number(id);
  if (!Number.isFinite(n)) throw new Error(`id không hợp lệ: ${id}`);
  return n;
};
const num = (v: So) => Number(v ?? 0);

// ---- Cài đặt ----
export async function getLoaiSanLuong(): Promise<LoaiSanLuong[]> {
  const { data, error } = await db.from(T_SL).select('id,ten,dvt,nguon,pham_cap,co_thung,thu_tu,dang_dung').order('thu_tu').order('id');
  if (error) throwDbError(error, { resource: `${T_SL}.select` });
  type Row = { id: Id; ten: string; dvt: string; nguon: NguonSanLuong; pham_cap: string[] | null; co_thung: 13 | 18 | null; thu_tu: number; dang_dung: boolean };
  return ((data ?? []) as Row[]).map((r) => ({
    id: String(r.id),
    ten: r.ten,
    dvt: r.dvt,
    nguon: r.nguon,
    phamCap: r.pham_cap ?? [],
    coThung: r.co_thung,
    thuTu: r.thu_tu,
    dangDung: r.dang_dung,
  }));
}

export async function luuLoaiSanLuong(p: LoaiSanLuongInput): Promise<void> {
  const laThung = p.nguon === 'bcsc_thung';
  const row = {
    ten: p.ten.trim(),
    dvt: p.dvt.trim(),
    nguon: p.nguon,
    pham_cap: laThung ? p.phamCap : [],
    co_thung: laThung ? p.coThung : null,
    thu_tu: p.thuTu,
    dang_dung: p.dangDung,
  };
  const { error } = p.id ? await db.from(T_SL).update(row).eq('id', so(p.id)) : await db.from(T_SL).insert(row);
  if (error) throwDbError(error, { resource: `${T_SL}.save` });
}

/** Khoá ngoại RESTRICT chặn khi loại đã có số nhập theo tháng hoặc còn trong định mức. */
export async function xoaLoaiSanLuong(id: string): Promise<void> {
  const { error } = await db.from(T_SL).delete().eq('id', so(id));
  if (error?.code === '23503' || error?.code === '23001') throw new Error(i18n.t('dinhBienVatTu.loai.xoaDaCoSo'));
  if (error) throwDbError(error, { resource: `${T_SL}.delete` });
}

interface HangEmbed {
  ma_hang_hoa: string | null;
  ten_hang_hoa: string | null;
  dvt: string | null;
}
interface VatTuRow {
  id: Id;
  ten: string;
  dvt_kho: string;
  dvt_su_dung: string;
  he_so_quy_doi: So;
  nguong_pct: So;
  ghi_chu: string | null;
  thu_tu: number;
  dang_dung: boolean;
  dinh_muc: { hieu_luc_tu: string; id_san_luong: Id; dinh_muc: So }[] | null;
  hang_hoa: { id: Id; id_hang_hoa_mh: Id | null; id_hang_hoa_sc: Id | null; he_so: So; mh: HangEmbed | null; sc: HangEmbed | null }[] | null;
}

const VT_COLUMNS =
  'id,ten,dvt_kho,dvt_su_dung,he_so_quy_doi,nguong_pct,ghi_chu,thu_tu,dang_dung,' +
  'dinh_muc:fp_var_dinh_bien_dinh_muc(hieu_luc_tu,id_san_luong,dinh_muc),' +
  'hang_hoa:fp_var_dinh_bien_hang_hoa(id,id_hang_hoa_mh,id_hang_hoa_sc,he_so,' +
  'mh:fp_mh_danh_sach_hang_hoa(ma_hang_hoa,ten_hang_hoa,dvt),sc:fp_farm_danh_sach_hang_hoa(ma_hang_hoa,ten_hang_hoa,dvt))';

export async function getVatTu(): Promise<VatTu[]> {
  const { data, error } = await db.from(T_VT).select(VT_COLUMNS).order('thu_tu').order('id');
  if (error) throwDbError(error, { resource: `${T_VT}.select` });
  return ((data ?? []) as unknown as VatTuRow[]).map((r) => ({
    id: String(r.id),
    ten: r.ten,
    dvtKho: r.dvt_kho,
    dvtSuDung: r.dvt_su_dung,
    heSoQuyDoi: num(r.he_so_quy_doi),
    nguongPct: num(r.nguong_pct),
    ghiChu: r.ghi_chu ?? '',
    thuTu: r.thu_tu,
    dangDung: r.dang_dung,
    dinhMuc: (r.dinh_muc ?? []).map((d) => ({ hieuLucTu: d.hieu_luc_tu, idSanLuong: String(d.id_san_luong), dinhMuc: num(d.dinh_muc) })),
    hangHoa: (r.hang_hoa ?? []).map((h) => {
      const nguon = h.id_hang_hoa_mh != null ? ('mh' as const) : ('sc' as const);
      const hang = nguon === 'mh' ? h.mh : h.sc;
      return {
        id: String(h.id),
        nguon,
        idHangHoa: String(h.id_hang_hoa_mh ?? h.id_hang_hoa_sc),
        ma: hang?.ma_hang_hoa ?? '',
        ten: hang?.ten_hang_hoa ?? '',
        dvt: hang?.dvt ?? '',
        heSo: num(h.he_so),
      };
    }),
  }));
}

export async function luuVatTu(p: VatTuInput): Promise<void> {
  const { error } = await db.rpc('rpc_dinh_bien_luu_vat_tu', {
    p_id: p.id ? so(p.id) : null,
    p_du_lieu: {
      ten: p.ten,
      dvt_kho: p.dvtKho,
      dvt_su_dung: p.dvtSuDung,
      he_so_quy_doi: p.heSoQuyDoi,
      nguong_pct: p.nguongPct,
      ghi_chu: p.ghiChu.trim() || null,
      thu_tu: p.thuTu,
      dang_dung: p.dangDung,
      hieu_luc_tu: dauThang(p.hieuLucTu),
      dinh_muc: p.dinhMuc.map((d) => ({ id_san_luong: so(d.idSanLuong), dinh_muc: d.dinhMuc })),
      hang_hoa: p.hangHoa.map((h) => ({ [h.nguon === 'mh' ? 'id_hang_hoa_mh' : 'id_hang_hoa_sc']: so(h.idHangHoa), he_so: h.heSo })),
    },
  });
  if (error) throwDbError(error, { resource: 'rpc_dinh_bien_luu_vat_tu' });
}

// ---- Số liệu theo kỳ ngày [tu, den] (chuỗi rỗng = không giới hạn đầu/cuối) ----
export async function getKhoKy(tu: string, den: string, chiNhanhIds: readonly string[]): Promise<DongKho[]> {
  const { data, error } = await db.rpc('rpc_dinh_bien_kho_ky', {
    p_tu: tu || null,
    p_den: den || null,
    p_chi_nhanh_ids: chiNhanhIds.map(so),
  });
  if (error) throwDbError(error, { resource: 'rpc_dinh_bien_kho_ky' });
  type Row = Record<'id_chi_nhanh' | 'id_dinh_bien_hang_hoa' | 'id_vat_tu', Id> &
    Record<'ton_dau' | 'nhap' | 'chuyen_den' | 'chuyen_di' | 'xuat' | 'dieu_chinh' | 'ton_cuoi', So>;
  return ((data ?? []) as Row[]).map((r) => ({
    idChiNhanh: String(r.id_chi_nhanh),
    idMaHangGan: String(r.id_dinh_bien_hang_hoa),
    idVatTu: String(r.id_vat_tu),
    tonDau: num(r.ton_dau),
    nhap: num(r.nhap),
    chuyenDen: num(r.chuyen_den),
    chuyenDi: num(r.chuyen_di),
    xuat: num(r.xuat),
    dieuChinh: num(r.dieu_chinh),
    tonCuoi: num(r.ton_cuoi),
  }));
}

type SanLuongRow = { id_chi_nhanh: Id; id_san_luong: Id; so_luong: So; thang?: string };
const mapSanLuong = (r: SanLuongRow, coThang: boolean): SoSanLuong => ({
  idChiNhanh: String(r.id_chi_nhanh),
  idSanLuong: String(r.id_san_luong),
  ...(coThang ? { thang: String(r.thang ?? '').slice(0, 7) } : {}),
  soLuong: num(r.so_luong),
});

export async function getSanLuongTuDongKy(tu: string, den: string, chiNhanhIds: readonly string[]): Promise<SoSanLuong[]> {
  const { data, error } = await db.rpc('rpc_dinh_bien_san_luong_tu_dong_ky', {
    p_tu: tu || null,
    p_den: den || null,
    p_chi_nhanh_ids: chiNhanhIds.map(so),
  });
  if (error) throwDbError(error, { resource: 'rpc_dinh_bien_san_luong_tu_dong_ky' });
  return ((data ?? []) as SanLuongRow[]).map((r) => mapSanLuong(r, true));
}

/** Số gõ tay: sản lượng các tháng trong kỳ + tồn đếm tháng cuối kỳ và tháng trước đầu kỳ (thành tồn đầu). */
export async function getSoNhapTay(tu: string, den: string, chiNhanhIds: readonly string[]): Promise<{ sanLuong: SoSanLuong[]; tonDem: TonDem[] }> {
  const ids = chiNhanhIds.map(so);
  const slQ = db.from(T_SLT).select('thang,id_chi_nhanh,id_san_luong,so_luong').in('id_chi_nhanh', ids);
  if (tu) slQ.gte('thang', dauThang(tu));
  if (den) slQ.lte('thang', dauThang(den));
  const tdQ = db.from(T_TD).select('thang,id_chi_nhanh,id_vat_tu,ton_dem,ghi_chu').in('id_chi_nhanh', ids);
  if (tu) tdQ.gte('thang', thangTruoc(dauThang(tu)));
  if (den) tdQ.lte('thang', dauThang(den));
  const [sl, td] = await Promise.all([slQ, tdQ]);
  if (sl.error) throwDbError(sl.error, { resource: `${T_SLT}.select` });
  if (td.error) throwDbError(td.error, { resource: `${T_TD}.select` });
  type TonDemRow = { thang: string; id_chi_nhanh: Id; id_vat_tu: Id; ton_dem: So; ghi_chu: string | null };
  return {
    sanLuong: ((sl.data ?? []) as SanLuongRow[]).map((r) => mapSanLuong(r, true)),
    tonDem: ((td.data ?? []) as TonDemRow[]).map((r) => ({
      thang: r.thang,
      idChiNhanh: String(r.id_chi_nhanh),
      idVatTu: String(r.id_vat_tu),
      tonDem: r.ton_dem == null ? null : Number(r.ton_dem),
      ghiChu: r.ghi_chu ?? '',
    })),
  };
}

/** `soLuong` null = bỏ số gõ tay (trả về số tự lấy). */
export async function luuSanLuongThang(p: { thang: string; idChiNhanh: string; idSanLuong: string; soLuong: number | null }): Promise<void> {
  const khoa = { thang: dauThang(p.thang), id_chi_nhanh: so(p.idChiNhanh), id_san_luong: so(p.idSanLuong) };
  const { error } =
    p.soLuong == null
      ? await db.from(T_SLT).delete().match(khoa)
      : await db.from(T_SLT).upsert({ ...khoa, so_luong: p.soLuong }, { onConflict: 'thang,id_chi_nhanh,id_san_luong' });
  if (error) throwDbError(error, { resource: `${T_SLT}.save` });
}

/** Chỉ gửi trường vừa sửa: hai ô (tồn đếm, ghi chú) cùng một dòng, gửi cả hai là ô này đè số cũ lên ô kia. */
export async function luuTonDem(p: { thang: string; idChiNhanh: string; idVatTu: string } & ({ tonDem: number | null } | { ghiChu: string })): Promise<void> {
  const gia = 'tonDem' in p ? { ton_dem: p.tonDem } : { ghi_chu: p.ghiChu.trim() || null };
  const { error } = await db
    .from(T_TD)
    .upsert({ thang: dauThang(p.thang), id_chi_nhanh: so(p.idChiNhanh), id_vat_tu: so(p.idVatTu), ...gia }, { onConflict: 'thang,id_chi_nhanh,id_vat_tu' });
  if (error) throwDbError(error, { resource: `${T_TD}.save` });
}
