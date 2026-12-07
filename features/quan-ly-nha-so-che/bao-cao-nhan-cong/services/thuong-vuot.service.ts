/**
 * Thưởng vượt thùng (migration 087): cài đặt đơn giá / ngưỡng / hệ số theo nhà sơ chế — nhiều mốc «áp dụng từ
 * ngày» (migration 130) — và hệ số lỗi Ki theo tháng. Tiền tính ở `core/thuong-vuot-thung.ts`; chỉ lưu ảnh chụp khi chốt tháng (089).
 */
import { db, throwDbError } from '../../../../lib/db';
import { docHeSo, kpiSoCheTuDong, type CaiDatThuongVuot, type DongThuongThang, type KpiSoCheNgay } from '../core/thuong-vuot-thung';
import { lichCaiDatTuDb, type MocCaiDat } from '../core/lich-cai-dat';
import { dongChotTuThuongThang, dongThuongTuChot, type DongChotDb } from '../core/chot-thuong-thang';
import { CHUYEN_PRODUCTION_CODES } from '../core/types';
import { SO_NHOM_TOI_DA } from '../core/tong-hop-nhom';

const TABLE_CAI_DAT = 'fp_var_bcnc_cai_dat_thuong';
const TABLE_HE_SO = 'fp_var_bcnc_he_so_ns';
const TABLE_KI = 'fp_farm_bcnc_he_so_loi_thang';
const TABLE_BCSC = 'fp_farm_bao_cao_so_che';
const TABLE_BCSC_KPI = 'fp_farm_bao_cao_so_che_kpi';

const idSo = (idChiNhanh: string) => {
  const n = Number(idChiNhanh);
  if (!Number.isFinite(n)) throw new Error(`id chi nhánh không hợp lệ: ${idChiNhanh}`);
  return n;
};

/** Lịch cài đặt (các mốc tăng dần) của một nhà sơ chế. */
export async function getLichCaiDatThuongVuot(idChiNhanh: string): Promise<MocCaiDat[]> {
  const id = idSo(idChiNhanh);
  const [cd, hs] = await Promise.all([
    // `*` thay vì liệt kê cột: DB chưa chạy migration 127 / 130 vẫn đọc được (đơn giá giờ = 0, một mốc «từ đầu»).
    db.from(TABLE_CAI_DAT).select('*').eq('id_chi_nhanh', id),
    db.from(TABLE_HE_SO).select('*').eq('id_chi_nhanh', id),
  ]);
  if (cd.error) throwDbError(cd.error, { resource: TABLE_CAI_DAT });
  if (hs.error) throwDbError(hs.error, { resource: TABLE_HE_SO });
  return lichCaiDatTuDb((cd.data ?? []) as Parameters<typeof lichCaiDatTuDb>[0], (hs.data ?? []) as Parameters<typeof lichCaiDatTuDb>[1]);
}

type DongBcscKpi = { ngay: string; [TABLE_BCSC_KPI]?: { ten_hang_muc: string | null; muc_tieu: unknown; thuc_te: unknown }[] | null };

/**
 * KPI đã lưu của Báo cáo sơ chế (thu hồi + năng suất) theo ngày "yyyy-mm-dd" của một nhà sơ chế, một request
 * (embed). Ngày chưa có Báo cáo sơ chế thì không có khoá.
 */
export async function getKpiSoChe(idChiNhanh: string, tuNgay: string, denNgay: string): Promise<Map<string, KpiSoCheNgay>> {
  const { data, error } = await db
    .from(TABLE_BCSC)
    .select(`ngay,${TABLE_BCSC_KPI}(ten_hang_muc,muc_tieu,thuc_te)`)
    .eq('id_chi_nhanh', idSo(idChiNhanh))
    .gte('ngay', tuNgay)
    .lte('ngay', denNgay);
  if (error) throwDbError(error, { resource: `${TABLE_BCSC}.select` });
  const out = new Map<string, KpiSoCheNgay>();
  for (const r of (data ?? []) as unknown as DongBcscKpi[]) {
    const kpi = kpiSoCheTuDong(r[TABLE_BCSC_KPI]);
    if (kpi) out.set(String(r.ngay).slice(0, 10), kpi);
  }
  return out;
}

/**
 * Lưu một mốc: upsert đơn giá / ngưỡng / lương giờ ở ngày `tuNgay`, thay toàn bộ hệ số của mốc đó
 * (ô trống = không có dòng = 1). Mốc khác của nhà sơ chế không đổi.
 */
export async function luuMocCaiDatThuongVuot(idChiNhanh: string, tuNgay: string, caiDat: CaiDatThuongVuot): Promise<void> {
  const id = idSo(idChiNhanh);
  const { error: e1 } = await db.from(TABLE_CAI_DAT).upsert(
    {
      id_chi_nhanh: id,
      tu_ngay: tuNgay,
      don_gia_vuot: caiDat.donGia,
      nguong_ns_pct: caiDat.nguongPct,
      don_gia_gio_cong: caiDat.donGiaGioCong,
      don_gia_gio_tc: caiDat.donGiaGioTc,
      don_gia_gio_cong_ql: caiDat.donGiaGioCongQl,
      don_gia_gio_tc_ql: caiDat.donGiaGioTcQl,
      don_gia_gio_cong_nt: caiDat.donGiaGioCongNt,
      don_gia_gio_tc_nt: caiDat.donGiaGioTcNt,
      cach_tinh: caiDat.cachTinh,
    },
    { onConflict: 'id_chi_nhanh,tu_ngay' }
  );
  if (e1) throwDbError(e1, { resource: `${TABLE_CAI_DAT}.upsert` });

  const dong: { id_chi_nhanh: number; tu_ngay: string; loai_chuyen: string; so_nhom: number | null; he_so: number }[] = [];
  for (const loai of CHUYEN_PRODUCTION_CODES) {
    const hsChuyen = docHeSo(caiDat.heSoChuyen[loai]);
    if (hsChuyen != null) dong.push({ id_chi_nhanh: id, tu_ngay: tuNgay, loai_chuyen: loai, so_nhom: null, he_so: hsChuyen });
    for (let n = 1; n <= SO_NHOM_TOI_DA; n++) {
      const hs = docHeSo(caiDat.heSoNhom[loai]?.[String(n)]);
      if (hs != null) dong.push({ id_chi_nhanh: id, tu_ngay: tuNgay, loai_chuyen: loai, so_nhom: n, he_so: hs });
    }
  }
  // Index unique dùng biểu thức coalesce(so_nhom,0) nên không upsert được → xoá hệ số của mốc rồi chèn lại.
  const { error: e2 } = await db.from(TABLE_HE_SO).delete().eq('id_chi_nhanh', id).eq('tu_ngay', tuNgay);
  if (e2) throwDbError(e2, { resource: `${TABLE_HE_SO}.delete` });
  if (dong.length > 0) {
    const { error: e3 } = await db.from(TABLE_HE_SO).insert(dong);
    if (e3) throwDbError(e3, { resource: `${TABLE_HE_SO}.insert` });
  }
}

/** Xoá một mốc (cả hệ số của mốc); các ngày của mốc đó quay về mốc trước. */
export async function xoaMocCaiDatThuongVuot(idChiNhanh: string, tuNgay: string): Promise<void> {
  const id = idSo(idChiNhanh);
  const { error: e1 } = await db.from(TABLE_HE_SO).delete().eq('id_chi_nhanh', id).eq('tu_ngay', tuNgay);
  if (e1) throwDbError(e1, { resource: `${TABLE_HE_SO}.delete` });
  const { error: e2 } = await db.from(TABLE_CAI_DAT).delete().eq('id_chi_nhanh', id).eq('tu_ngay', tuNgay);
  if (e2) throwDbError(e2, { resource: `${TABLE_CAI_DAT}.delete` });
}

/** Ngày đầu tháng từ "yyyy-mm". */
export const ngayDauThang = (thang: string) => `${thang.slice(0, 7)}-01`;

/** Hệ số lỗi Ki của tháng: khoá người → Ki. */
export async function getHeSoLoiThang(idChiNhanh: string, thang: string): Promise<Record<string, number>> {
  const { data, error } = await db
    .from(TABLE_KI)
    .select('khoa_nv,he_so_loi')
    .eq('id_chi_nhanh', idSo(idChiNhanh))
    .eq('thang', ngayDauThang(thang));
  if (error) throwDbError(error, { resource: TABLE_KI });
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as { khoa_nv: string; he_so_loi: number | string }[]) {
    const v = docHeSo(r.he_so_loi);
    if (v != null) out[r.khoa_nv] = v;
  }
  return out;
}

export interface LuuHeSoLoi {
  idChiNhanh: string;
  thang: string;
  khoa: string;
  hoTen: string;
  idNhanVien: string | null;
  /** null = về mặc định 1 (xoá dòng). */
  heSoLoi: number | null;
}

export async function luuHeSoLoiThang(p: LuuHeSoLoi): Promise<void> {
  const id = idSo(p.idChiNhanh);
  const thang = ngayDauThang(p.thang);
  if (p.heSoLoi == null || p.heSoLoi === 1) {
    const { error } = await db.from(TABLE_KI).delete().eq('id_chi_nhanh', id).eq('thang', thang).eq('khoa_nv', p.khoa);
    if (error) throwDbError(error, { resource: `${TABLE_KI}.delete` });
    return;
  }
  const idNv = p.idNhanVien != null && Number.isFinite(Number(p.idNhanVien)) ? Number(p.idNhanVien) : null;
  const { error } = await db
    .from(TABLE_KI)
    .upsert(
      { id_chi_nhanh: id, thang, khoa_nv: p.khoa, id_nhan_vien: idNv, ho_ten: p.hoTen, he_so_loi: p.heSoLoi },
      { onConflict: 'id_chi_nhanh,thang,khoa_nv' }
    );
  if (error) throwDbError(error, { resource: `${TABLE_KI}.upsert` });
}

// ---------------------------------------------------------------------------
// Chốt thưởng tháng (migration 089): ảnh chụp số tiền từng người; ghi chỉ qua RPC.
// ---------------------------------------------------------------------------

const TABLE_CHOT = 'fp_farm_bcnc_chot_thang';

export interface ChotThuongThang {
  id: string;
  tgChot: string;
  nguoiChot: string | null;
  soNguoi: number;
  tongTien: number;
  donGia: number | null;
  nguongPct: number | null;
  dong: DongThuongThang[];
}

/** Ảnh chụp tháng đã chốt của một nhà sơ chế; chưa chốt → null. */
export async function getChotThang(idChiNhanh: string, thang: string): Promise<ChotThuongThang | null> {
  const { data, error } = await db
    .from(TABLE_CHOT)
    .select(
      'id,tg_chot,so_nguoi,tong_tien,don_gia_vuot,nguong_ns_pct,nguoi:fp_var_nhan_vien!nguoi_chot(ho_va_ten),' +
        'dong:fp_farm_bcnc_chot_thang_ct(thu_tu,khoa_nv,id_nhan_vien,ho_ten,vi_tri,chuyen,so_ngay,gio_cong,thung_vuot,tien_truoc_ki,ki,tien,chi_tiet_ngay)'
    )
    .eq('id_chi_nhanh', idSo(idChiNhanh))
    .eq('thang', ngayDauThang(thang))
    .maybeSingle();
  if (error) throwDbError(error, { resource: TABLE_CHOT });
  if (!data) return null;
  const r = data as unknown as {
    id: number;
    tg_chot: string;
    so_nguoi: number;
    tong_tien: number | string;
    don_gia_vuot: number | string | null;
    nguong_ns_pct: number | string | null;
    nguoi: { ho_va_ten: string | null } | null;
    dong: DongChotDb[] | null;
  };
  const soHoacNull = (v: number | string | null) => (v == null ? null : Number(v));
  return {
    id: String(r.id),
    tgChot: r.tg_chot,
    nguoiChot: r.nguoi?.ho_va_ten ?? null,
    soNguoi: Number(r.so_nguoi) || 0,
    tongTien: Number(r.tong_tien) || 0,
    donGia: soHoacNull(r.don_gia_vuot),
    nguongPct: soHoacNull(r.nguong_ns_pct),
    dong: dongThuongTuChot(r.dong ?? []),
  };
}

export interface ChotThangInput {
  idChiNhanh: string;
  thang: string;
  caiDat: CaiDatThuongVuot;
  ds: readonly DongThuongThang[];
}

export async function chotThang(p: ChotThangInput): Promise<void> {
  const { error } = await db.rpc('rpc_bcnc_chot_thang', {
    p_id_chi_nhanh: idSo(p.idChiNhanh),
    p_thang: ngayDauThang(p.thang),
    p_don_gia: p.caiDat.donGia,
    p_nguong_pct: p.caiDat.nguongPct,
    p_dong: dongChotTuThuongThang(p.ds),
  });
  if (error) throwDbError(error, { resource: 'rpc_bcnc_chot_thang' });
}

export async function moChotThang(idChiNhanh: string, thang: string): Promise<void> {
  const { error } = await db.rpc('rpc_bcnc_mo_chot_thang', { p_id_chi_nhanh: idSo(idChiNhanh), p_thang: ngayDauThang(thang) });
  if (error) throwDbError(error, { resource: 'rpc_bcnc_mo_chot_thang' });
}
