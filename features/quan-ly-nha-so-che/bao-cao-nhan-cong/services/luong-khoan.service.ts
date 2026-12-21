/**
 * Lương khoán theo kg (migration 134): đơn giá đ/kg theo nhà sơ chế × mốc «áp dụng từ ngày» và phẩm cấp của
 * Báo cáo sơ chế. Tiền tính ở `core/luong-khoan.ts` — chỉ để so sánh, không lưu.
 */
import { db, throwDbError } from '../../../../lib/db';
import { nowTz } from '../../../../lib/utils';
import { normalizePhamCapKey } from '../../bao-cao-so-che/core/pham-cap';
import { gonTen } from '../../danh-gia-dau-vao/core/chuan-hoa-ten';
import {
  donGiaKhoanTuDb,
  khoanCaiDatTuDb,
  laXepLoaiKhoan,
  type BcscKhoanNgay,
  type DongPhamCapKhoanDb,
  type MocDonGiaKhoan,
  type TuyChonKhoan,
  type XepLoaiKhoan,
} from '../core/luong-khoan';

const TABLE_DON_GIA = 'fp_var_bcnc_don_gia_khoan';
const TABLE_KHOAN_CAI_DAT = 'fp_var_bcnc_khoan_cai_dat';
const TABLE_XEP_LOAI = 'fp_var_bcnc_khoan_xep_loai';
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

// ---------------------------------------------------------------------------
// Tuỳ chọn lương khoán + xếp loại A/B/C theo tháng
// ---------------------------------------------------------------------------

/** Tuỳ chọn tab Lương khoán của một nhà sơ chế; chưa có dòng → mặc định (bỏ QL, bật thưởng, 20k/13k). */
export async function fetchKhoanCaiDat(idChiNhanh: string): Promise<TuyChonKhoan> {
  const { data, error } = await db
    .from(TABLE_KHOAN_CAI_DAT)
    .select('bo_ql,thuong_xep_loai,muc_a,muc_b')
    .eq('id_chi_nhanh', idSo(idChiNhanh))
    .maybeSingle();
  if (error) throwDbError(error, { resource: TABLE_KHOAN_CAI_DAT });
  return khoanCaiDatTuDb(data as { bo_ql?: unknown; thuong_xep_loai?: unknown; muc_a?: unknown; muc_b?: unknown } | null);
}

/** Lưu tuỳ chọn lương khoán của một nhà sơ chế (upsert 1 dòng / nhà). */
export async function luuKhoanCaiDat(idChiNhanh: string, tc: TuyChonKhoan): Promise<void> {
  const { error } = await db.from(TABLE_KHOAN_CAI_DAT).upsert(
    {
      id_chi_nhanh: idSo(idChiNhanh),
      bo_ql: tc.boQl,
      thuong_xep_loai: tc.thuongXepLoai,
      muc_a: tc.mucA,
      muc_b: tc.mucB,
    },
    { onConflict: 'id_chi_nhanh' }
  );
  if (error) throwDbError(error, { resource: `${TABLE_KHOAN_CAI_DAT}.upsert` });
}

const ngayDauThang = (thang: string) => {
  const m = /^(\d{4})-(\d{2})$/.exec(thang);
  if (!m) throw new Error(`tháng không hợp lệ: ${thang}`);
  return `${m[1]}-${m[2]}-01`;
};

/** Xếp loại tháng "yyyy-mm" theo khoá người (`khoaNguoi`). */
export async function fetchXepLoaiKhoanThang(idChiNhanh: string, thang: string): Promise<Map<string, XepLoaiKhoan>> {
  const { data, error } = await db
    .from(TABLE_XEP_LOAI)
    .select('khoa_nv,xep_loai')
    .eq('id_chi_nhanh', idSo(idChiNhanh))
    .eq('thang', ngayDauThang(thang));
  if (error) throwDbError(error, { resource: `${TABLE_XEP_LOAI}.select` });
  const out = new Map<string, XepLoaiKhoan>();
  for (const r of (data ?? []) as { khoa_nv: string; xep_loai: string }[]) {
    if (laXepLoaiKhoan(r.xep_loai)) out.set(r.khoa_nv, r.xep_loai);
  }
  return out;
}

export interface DongXepLoaiKhoan {
  khoa: string;
  idNhanVien: string | null;
  hoTen: string;
  xepLoai: XepLoaiKhoan | null;
}

/** Lưu xếp loại tháng: dòng có loại → upsert; dòng bỏ trống → xoá. */
export async function luuXepLoaiKhoanThang(p: {
  idChiNhanh: string;
  thang: string;
  dong: readonly DongXepLoaiKhoan[];
}): Promise<void> {
  const id = idSo(p.idChiNhanh);
  const thang = ngayDauThang(p.thang);
  const xoa = p.dong.filter((d) => d.xepLoai == null).map((d) => d.khoa);
  if (xoa.length > 0) {
    const { error } = await db.from(TABLE_XEP_LOAI).delete().eq('id_chi_nhanh', id).eq('thang', thang).in('khoa_nv', xoa);
    if (error) throwDbError(error, { resource: `${TABLE_XEP_LOAI}.delete` });
  }
  const upsert = p.dong.flatMap((d) => {
    if (d.xepLoai == null || !laXepLoaiKhoan(d.xepLoai)) return [];
    const idNv = d.idNhanVien != null && Number.isFinite(Number(d.idNhanVien)) ? Number(d.idNhanVien) : null;
    return [{ id_chi_nhanh: id, thang, khoa_nv: d.khoa, id_nhan_vien: idNv, ho_ten: d.hoTen, xep_loai: d.xepLoai }];
  });
  if (upsert.length > 0) {
    const { error } = await db.from(TABLE_XEP_LOAI).upsert(upsert, { onConflict: 'id_chi_nhanh,thang,khoa_nv' });
    if (error) throwDbError(error, { resource: `${TABLE_XEP_LOAI}.upsert` });
  }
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
