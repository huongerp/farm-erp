/**
 * Lương khoán theo kg (migration 134): đơn giá đ/kg theo nhà sơ chế × mốc «áp dụng từ ngày» và phẩm cấp của
 * Báo cáo sơ chế. Tiền tính ở `core/luong-khoan.ts` — chỉ để so sánh, không lưu.
 */
import { db, throwDbError } from '../../../../lib/db';
import { nowTz } from '../../../../lib/utils';
import { normalizePhamCapKey } from '../../bao-cao-so-che/core/pham-cap';
import { gonTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import { donGiaKhoanTuDb, type BcscKhoanNgay, type DongPhamCapKhoanDb, type MocDonGiaKhoan } from '../core/luong-khoan';

const TABLE_DON_GIA = 'fp_var_bcnc_don_gia_khoan';
const TABLE_BCSC = 'fp_farm_bao_cao_so_che';
const TABLE_BCSC_PC = 'fp_farm_bao_cao_so_che_pham_cap';
const TABLE_BCSC_CT = 'fp_farm_bao_cao_so_che_ct';

const idSo = (idChiNhanh: string) => {
  const n = Number(idChiNhanh);
  if (!Number.isFinite(n)) throw new Error(`id chi nhánh không hợp lệ: ${idChiNhanh}`);
  return n;
};

/** Lịch đơn giá khoán (các mốc tăng dần) của một nhà sơ chế. */
export async function fetchLichDonGiaKhoan(idChiNhanh: string): Promise<MocDonGiaKhoan[]> {
  const { data, error } = await db.from(TABLE_DON_GIA).select('tu_ngay,don_gia').eq('id_chi_nhanh', idSo(idChiNhanh)).order('tu_ngay');
  if (error) throwDbError(error, { resource: TABLE_DON_GIA });
  return donGiaKhoanTuDb((data ?? []) as { tu_ngay: string | null; don_gia: unknown }[]);
}

/** Lưu một mốc: thay toàn bộ đơn giá của ngày `tuNgay` (`donGia` theo tên gốc; ô trống đã bị bỏ khoá). */
export async function luuMocDonGiaKhoan(idChiNhanh: string, tuNgay: string, donGia: Record<string, number>): Promise<void> {
  const { error } = await db
    .from(TABLE_DON_GIA)
    .upsert({ id_chi_nhanh: idSo(idChiNhanh), tu_ngay: tuNgay, don_gia: donGia }, { onConflict: 'id_chi_nhanh,tu_ngay' });
  if (error) throwDbError(error, { resource: `${TABLE_DON_GIA}.upsert` });
}

/** Xoá một mốc; các ngày của mốc đó quay về mốc trước (không có thì chưa có giá). */
export async function xoaMocDonGiaKhoan(idChiNhanh: string, tuNgay: string): Promise<void> {
  const { error } = await db.from(TABLE_DON_GIA).delete().eq('id_chi_nhanh', idSo(idChiNhanh)).eq('tu_ngay', tuNgay);
  if (error) throwDbError(error, { resource: `${TABLE_DON_GIA}.delete` });
}

type DongBcscKhoanDb = {
  ngay: string;
  [TABLE_BCSC_PC]?: DongPhamCapKhoanDb[] | null;
  [TABLE_BCSC_CT]?: { ma_chi_tieu: string; gia_tri: unknown }[] | null;
};

/**
 * Phẩm cấp + chỉ tiêu số liệu của Báo cáo sơ chế theo ngày "yyyy-mm-dd" (một request, embed). Ngày chưa có báo
 * cáo thì không có khoá; nhiều báo cáo cùng ngày (hiếm) → gộp dòng.
 */
export async function fetchBcscKhoanThang(idChiNhanh: string, tu: string, den: string): Promise<Map<string, BcscKhoanNgay>> {
  const { data, error } = await db
    .from(TABLE_BCSC)
    .select(`ngay,${TABLE_BCSC_PC}(ten_pham_cap,so_thung,so_tham_chieu,thu_tu),${TABLE_BCSC_CT}(ma_chi_tieu,gia_tri)`)
    .eq('id_chi_nhanh', idSo(idChiNhanh))
    .gte('ngay', tu)
    .lte('ngay', den);
  if (error) throwDbError(error, { resource: `${TABLE_BCSC}.select` });
  const out = new Map<string, BcscKhoanNgay>();
  for (const r of (data ?? []) as unknown as DongBcscKhoanDb[]) {
    const ngay = String(r.ngay).slice(0, 10);
    const cu = out.get(ngay);
    const phamCap = r[TABLE_BCSC_PC] ?? [];
    const ct = r[TABLE_BCSC_CT] ?? [];
    out.set(ngay, cu ? { ngay, phamCap: [...cu.phamCap, ...phamCap], ct: [...cu.ct, ...ct] } : { ngay, phamCap, ct });
  }
  return out;
}

/** Tên phẩm cấp đã gõ ở Báo cáo sơ chế của nhà trong `soNgay` ngày gần đây (không trùng theo `normalizePhamCapKey`). */
export async function fetchTenPhamCapDaGap(idChiNhanh: string, soNgay = 90): Promise<string[]> {
  const tu = nowTz().subtract(soNgay, 'day').format('YYYY-MM-DD');
  const { data, error } = await db
    .from(TABLE_BCSC)
    .select(`ngay,${TABLE_BCSC_PC}(ten_pham_cap)`)
    .eq('id_chi_nhanh', idSo(idChiNhanh))
    .gte('ngay', tu)
    .order('ngay', { ascending: false });
  if (error) throwDbError(error, { resource: `${TABLE_BCSC}.select` });
  const theoKhoa = new Map<string, string>();
  for (const r of (data ?? []) as unknown as { [TABLE_BCSC_PC]?: { ten_pham_cap: string | null }[] | null }[]) {
    for (const pc of r[TABLE_BCSC_PC] ?? []) {
      const khoa = normalizePhamCapKey(pc.ten_pham_cap);
      const ten = gonTen(pc.ten_pham_cap);
      if (khoa !== '' && ten && !theoKhoa.has(khoa)) theoKhoa.set(khoa, ten);
    }
  }
  return [...theoKhoa.values()];
}
