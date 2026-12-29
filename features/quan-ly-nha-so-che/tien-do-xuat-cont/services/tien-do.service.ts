import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { db, throwDbError } from '../../../../lib/db';
import { formatDbError } from '../../../../lib/db-errors';
import { docTdxcData, type TdInput, type TdxcData } from '../core/tien-do';

export const KEY_TDXC = ['tienDoXuatCont'] as const;

async function goi<T>(ten: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = args === undefined ? await db.rpc(ten) : await db.rpc(ten, args);
  if (error) throw new Error(formatDbError(error, { resource: ten }));
  return data as T;
}

export async function getTdxcBang(): Promise<TdxcData> {
  return docTdxcData(await goi<unknown>('rpc_tdxc_bang', { p_chi_nhanh_ids: null }));
}
export const useTdxcBang = () => useQuery({ queryKey: [...KEY_TDXC, 'bang'], queryFn: getTdxcBang, staleTime: 30_000 });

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
