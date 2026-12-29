import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { db, throwDbError } from '../../../../lib/db';
import { formatDbError } from '../../../../lib/db-errors';
import { docTdxcData, type TdInput, type TdxcData } from '../core/tien-do';

export const KEY_TDXC = ['tienDoXuatCont'] as const;

export interface TdxcQuery {
  page: number;
  pageSize: number;
  search: string;
  chi_nhanh_id: string;
  tu: string;
  den: string;
  trang_thai: string;
  chi_thieu: boolean;
  id?: string;
}

export const QUERY_TDXC_MAC_DINH: TdxcQuery = {
  page: 1, pageSize: 25, search: '', chi_nhanh_id: '', tu: '', den: '', trang_thai: '', chi_thieu: false,
};

async function goi<T>(ten: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = args === undefined ? await db.rpc(ten) : await db.rpc(ten, args);
  if (error) throw new Error(formatDbError(error, { resource: ten }));
  return data as T;
}

async function taiBang(query: TdxcQuery, tonTu: string, tonDen: string, all: boolean): Promise<TdxcData> {
  return docTdxcData(await goi<unknown>('rpc_tdxc_bang', {
    p_chi_nhanh_ids: null, p_query: { ...query, all }, p_tu: tonTu || null, p_den: tonDen || null,
  }));
}
export const getTdxcBangAll = (query: TdxcQuery, tonTu: string, tonDen: string) => taiBang(query, tonTu, tonDen, true);
export const useTdxcBang = (query: TdxcQuery, tonTu: string, tonDen: string, enabled = true) => useQuery({
  queryKey: [...KEY_TDXC, 'bang', query, tonTu, tonDen],
  queryFn: () => taiBang(query, tonTu, tonDen, false),
  enabled, staleTime: 30_000, placeholderData: keepPreviousData,
});

export const useTdxcLuaChon = (id: string) => useQuery({
  queryKey: [...KEY_TDXC, 'lua-chon', id],
  queryFn: async () => docTdxcData(await goi<unknown>('rpc_tdxc_lua_chon', { p_id_ke_hoach: id })),
  staleTime: 30_000, enabled: !!id,
});

export interface TdKeHoachLienKetPa { id: string; ngay_xuat_du_kien: string; khach_hang: string; port: string | null; so_cont: number; trang_thai: string; thuc_so_cont: string | null }
export async function layKeHoachCuaPhanAnh(idVuViec: string): Promise<TdKeHoachLienKetPa[]> {
  const raw = await goi<unknown>('rpc_tdxc_ke_hoach_cua_phan_anh', { p_id_vu_viec: idVuViec });
  return (Array.isArray(raw) ? raw : []).map((x) => {
    const r = x as Record<string, unknown>;
    return { id: String(r.id ?? ''), ngay_xuat_du_kien: String(r.ngay_xuat_du_kien ?? ''), khach_hang: String(r.khach_hang ?? ''), port: r.port == null ? null : String(r.port), so_cont: Number(r.so_cont) || 0, trang_thai: String(r.trang_thai ?? ''), thuc_so_cont: r.thuc_so_cont == null ? null : String(r.thuc_so_cont) };
  });
}

function useMut<T>(fn: (x: T) => Promise<unknown>, ok: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: KEY_TDXC }), qc.invalidateQueries({ queryKey: ['phanAnhKhachHang'] })]);
    },
    meta: { ok },
  });
}

export const useLuuKeHoach = () => useMut((p: { id?: string | null; data: unknown }) => goi('rpc_tdxc_luu_ke_hoach', { p_id: p.id ?? null, p_data: p.data }), 'Đã lưu kế hoạch');
export const useLuuNhap = () => useMut((ds: unknown[]) => goi('rpc_tdxc_luu_nhap', { p_ds: ds }), 'Đã nhập kế hoạch');
export const useDoiTrangThai = () => useMut((p: { id: string; tt: string }) => goi('rpc_tdxc_doi_trang_thai', { p_id: p.id, p_trang_thai: p.tt }), 'Đã cập nhật trạng thái');
export const useXoaKeHoach = () => useMut((id: string) => goi('rpc_tdxc_xoa_ke_hoach', { p_id: id }), 'Đã xoá kế hoạch');
export const useGanXe = () => useMut((p: { id: string; dk: string; cuoi: boolean }) => goi('rpc_tdxc_gan_xe', { p_id_ke_hoach: p.id, p_id_dang_ky: p.dk, p_la_cuoi: p.cuoi }), 'Đã gắn chuyến');
export const useGoXe = () => useMut((id: string) => goi('rpc_tdxc_go_xe', { p_id: id }), 'Đã gỡ chuyến');
export const useXacNhanXuat = () => useMut((p: { id: string; cont: string | null; luc: string | null }) => goi('rpc_tdxc_xac_nhan_xuat', { p_id: p.id, p_so_cont: p.cont, p_thoi_diem: p.luc }), 'Đã ghi nhận xuất cont');
export const useGanChungTu = () => useMut((p: { pb: string; loai: string; phieu: string; kho: string; sl: number }) => goi('rpc_tdxc_gan_chung_tu', { p_id_phan_bo: p.pb, p_loai: p.loai, p_id_phieu: p.phieu, p_id_kho: p.kho, p_so_luong: p.sl }), 'Đã gắn chứng từ');
export const useGoChungTu = () => useMut((id: string) => goi('rpc_tdxc_go_chung_tu', { p_id: id }), 'Đã gỡ chứng từ');
export function useDoiChieuPhieuXe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await goi<{ da_gan?: number; bo_qua?: number }>('rpc_tdxc_doi_chieu_phieu_xe', { p_id_ke_hoach: id });
      return { daGan: Number(r?.da_gan) || 0, boQua: Number(r?.bo_qua) || 0 };
    },
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: KEY_TDXC }), qc.invalidateQueries({ queryKey: ['phanAnhKhachHang'] })]);
    },
  });
}
export const useNguCanhPhanAnh = (id: string | null) => useQuery({
  queryKey: [...KEY_TDXC, 'ngu-canh-pa', id], enabled: !!id && id !== 'tao',
  queryFn: () => goi<Record<string, unknown>>('rpc_tdxc_ngu_canh_phan_anh', { p_id_ke_hoach: id }),
});

export interface PrefillPhanAnh {
  id_ke_hoach: string;
  so_cont: string | null;
  so_xe: string | null;
  khach_hang: string | null;
  ngay_xuat_cont: string | null;
  pham_cap: string | null;
  port: string | null;
  farm_dong: string | null;
}

export interface TdLichSuKho {
  id: string; so_phieu: string; ngay: string; loai: string; trang_thai: string;
  kho_id: string; kho_den_id: string | null; ten_kho: string | null; ten_kho_den: string | null;
  huong: 'tai' | 'di' | 'den'; so_luong: number;
}
export async function getTdxcLichSuKho(idKho: string, idHang: string, tu: string, den: string): Promise<TdLichSuKho[]> {
  const raw = await goi<unknown>('rpc_tdxc_lich_su_kho', { p_id_kho: idKho, p_id_hang_hoa: idHang, p_tu: tu || null, p_den: den || null });
  return (Array.isArray(raw) ? raw : []).map((x) => {
    const r = x as Record<string, unknown>;
    return { id: String(r.id ?? ''), so_phieu: String(r.so_phieu ?? ''), ngay: String(r.ngay ?? ''), loai: String(r.loai ?? ''), trang_thai: String(r.trang_thai ?? ''), kho_id: String(r.kho_id ?? ''), kho_den_id: r.kho_den_id == null ? null : String(r.kho_den_id), ten_kho: r.ten_kho == null ? null : String(r.ten_kho), ten_kho_den: r.ten_kho_den == null ? null : String(r.ten_kho_den), huong: (String(r.huong) === 'di' ? 'di' : String(r.huong) === 'den' ? 'den' : 'tai') as TdLichSuKho['huong'], so_luong: Number(r.so_luong) || 0 };
  });
}
export function useTdxcLichSuKho(idKho: string, idHang: string, tu: string, den: string) {
  return useQuery({
    queryKey: [...KEY_TDXC, 'lich-su-kho', idKho, idHang, tu, den],
    queryFn: () => getTdxcLichSuKho(idKho, idHang, tu, den),
    enabled: !!idKho && !!idHang, staleTime: 15_000,
  });
}

export async function layNguCanhPhanAnh(idKeHoach: string): Promise<PrefillPhanAnh> {
  return goi<PrefillPhanAnh>('rpc_tdxc_ngu_canh_phan_anh', { p_id_ke_hoach: idKeHoach });
}

export async function lienKetPhanAnh(idKeHoach: string, idVuViec: string) {
  return goi('rpc_tdxc_lien_ket_phan_anh', { p_id_ke_hoach: idKeHoach, p_id_vu_viec: idVuViec });
}

/** Lỗi rpc hiển thị nguyên câu tiếng Việt từ DB nếu có. */
export function loiTdxc(e: unknown): string {
  const msg = formatDbError(e);
  return msg || (e instanceof Error ? e.message : 'Có lỗi xảy ra.');
}
export { throwDbError };

/** Input lưu kế hoạch: chỉ gửi mã hàng, farm, kho, số thùng; header theo mô hình. */
export function thanhPayloadLuu(k: TdInput): unknown {
  return {
    ngay_xuat_du_kien: k.ngay_xuat_du_kien, tuan: k.tuan, nam_tuan: k.nam_tuan, khach_hang: k.khach_hang,
    port: k.port ?? '', so_cont: k.so_cont, kho_chinh_id: k.kho_chinh_id ?? '', huong_dan: k.huong_dan ?? '',
    ghi_chu: k.ghi_chu ?? '', trang_thai: k.trang_thai,
    ...(k.huy_phan_bo ? {} : { phan_bo: (k.phan_bo ?? []).map((p) => ({ ...p, so_luong: Number(p.so_luong) })) }),
  };
}
