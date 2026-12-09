import type { BaoCaoNhanCongFormValues } from '../core/schema';
import type { FarmBaoCaoNhanCong, TrangThaiBaoCaoNhanCongPhieu, VarNhanVienSoChe, VarViTriSoChe } from '../core/types';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import type { PaginatedTableResult } from '../../../../lib/db';
import type { BaoCaoNhanCongListServerQuery } from './bao-cao-nhan-cong-list-query';
import {
  getAllBaoCaoNhanCongDb,
  type LuuThietLapNhanVienInput,
  getBaoCaoNhanCongPageDb,
  getBaoCaoNhanCongTomTatDb,
  fetchAllBaoCaoNhanCongForListQuery as fetchAllBaoCaoNhanCongForListQueryDb,
  getBaoCaoNhanCongTheoNgayDb,
  type BaoCaoNhanCongTomTatRow,
  getBaoCaoNhanCongByIdDb,
  createBaoCaoNhanCongDb,
  updateBaoCaoNhanCongDb,
  deleteBaoCaoNhanCongDb,
  deleteBaoCaoNhanCongManyDb,
  updateBaoCaoNhanCongTrangThaiDb,
  updateBaoCaoNhanCongTrangThaiManyDb,
  getNhanVienSoCheDb,
  updateNhanVienSoCheDb,
  getViTriSoCheDb,
  luuViTriSoCheDb,
  xoaViTriSoCheDb,
  themViTriNeuChuaCoDb,
} from './bao-cao-nhan-cong-db.service';

async function enrichTenNguoiTao(items: FarmBaoCaoNhanCong[]): Promise<FarmBaoCaoNhanCong[]> {
  if (items.length === 0) return items;
  const employees = await getEmployeesRef();
  const hoTenById = new Map(employees.map((e) => [String(e.id), e.ho_ten]));
  return items.map((item) => ({
    ...item,
    ten_nguoi_tao:
      item.id_nguoi_tao != null && item.id_nguoi_tao !== ''
        ? (hoTenById.get(String(item.id_nguoi_tao)) ?? null)
        : null,
  }));
}

export async function getAllBaoCaoNhanCong(): Promise<FarmBaoCaoNhanCong[]> {
  const rows = await getAllBaoCaoNhanCongDb();
  return enrichTenNguoiTao(rows);
}

/** Một trang danh sách (lọc / sắp xếp / phân trang ở PostgREST). */
export async function getBaoCaoNhanCongPage(
  query: BaoCaoNhanCongListServerQuery
): Promise<PaginatedTableResult<FarmBaoCaoNhanCong>> {
  const page = await getBaoCaoNhanCongPageDb(query);
  return { ...page, data: await enrichTenNguoiTao(page.data) };
}

/** Danh sách tóm tắt: chip lọc + số đếm, chi nhánh gợi ý, chặn trùng ngày×chi nhánh. */
export async function getBaoCaoNhanCongTomTat(
  viewAll: boolean,
  allowedBranchIds: string[]
): Promise<BaoCaoNhanCongTomTat[]> {
  const rows = await getBaoCaoNhanCongTomTatDb(viewAll, allowedBranchIds);
  return rows.map((r) => ({
    id: String(r.id),
    ngay: typeof r.ngay === 'string' ? r.ngay.slice(0, 10) : String(r.ngay),
    id_chi_nhanh: r.id_chi_nhanh != null ? String(r.id_chi_nhanh) : null,
    ten_chi_nhanh: r.ten_chi_nhanh ?? null,
    trang_thai: r.trang_thai ?? null,
    id_nguoi_tao: r.id_nguoi_tao != null ? String(r.id_nguoi_tao) : null,
    tg_tao: r.tg_tao ?? null,
  }));
}

/** Bản rút gọn của một phiếu — đủ cho chip lọc, gợi ý chi nhánh và chặn trùng. */
export interface BaoCaoNhanCongTomTat {
  id: string;
  ngay: string;
  id_chi_nhanh: string | null;
  ten_chi_nhanh: string | null;
  trang_thai: string | null;
  id_nguoi_tao: string | null;
  tg_tao: string | null;
}

/** Toàn bộ bản ghi khớp bộ lọc — chỉ gọi khi mở hộp thoại Xuất file. */
export async function fetchAllBaoCaoNhanCongForListQuery(
  query: BaoCaoNhanCongListServerQuery
): Promise<FarmBaoCaoNhanCong[]> {
  return enrichTenNguoiTao(await fetchAllBaoCaoNhanCongForListQueryDb(query));
}

/**
 * Mọi phiếu của một ngày kèm chi tiết — tab Tổng hợp theo ngày.
 * Bảng tổng hợp không hiện người tạo nên bỏ bước tra tên (đỡ một request).
 */
export async function getBaoCaoNhanCongTheoNgay(
  ngay: string,
  viewAll: boolean,
  allowedBranchIds: string[]
): Promise<FarmBaoCaoNhanCong[]> {
  return getBaoCaoNhanCongTheoNgayDb(ngay, viewAll, allowedBranchIds);
}

export type { BaoCaoNhanCongTomTatRow };

export async function getBaoCaoNhanCongById(id: string): Promise<FarmBaoCaoNhanCong | null> {
  const row = await getBaoCaoNhanCongByIdDb(id);
  if (!row) return null;
  const [enriched] = await enrichTenNguoiTao([row]);
  return enriched;
}

export async function createBaoCaoNhanCong(
  values: BaoCaoNhanCongFormValues,
  idNguoiTao: string | null
): Promise<FarmBaoCaoNhanCong> {
  const row = await createBaoCaoNhanCongDb(values, idNguoiTao);
  const [enriched] = await enrichTenNguoiTao([row]);
  return enriched;
}

export async function updateBaoCaoNhanCong(
  id: string,
  values: BaoCaoNhanCongFormValues
): Promise<FarmBaoCaoNhanCong> {
  const row = await updateBaoCaoNhanCongDb(id, values);
  const [enriched] = await enrichTenNguoiTao([row]);
  return enriched;
}

export async function deleteBaoCaoNhanCong(id: string): Promise<void> {
  await deleteBaoCaoNhanCongDb(id);
}

export async function deleteBaoCaoNhanCongMany(ids: string[]): Promise<void> {
  await deleteBaoCaoNhanCongManyDb(ids);
}

export async function updateBaoCaoNhanCongTrangThaiMany(
  ids: string[],
  trang_thai: TrangThaiBaoCaoNhanCongPhieu
): Promise<void> {
  await updateBaoCaoNhanCongTrangThaiManyDb(ids, trang_thai);
}

export async function updateBaoCaoNhanCongTrangThai(
  id: string,
  trang_thai: TrangThaiBaoCaoNhanCongPhieu
): Promise<FarmBaoCaoNhanCong> {
  const row = await updateBaoCaoNhanCongTrangThaiDb(id, trang_thai);
  const [enriched] = await enrichTenNguoiTao([row]);
  return enriched;
}

/** Nhân viên sơ chế của chi nhánh — gợi ý tên trong form + drawer «Thiết lập nhân viên sơ chế». */
export async function getNhanVienSoChe(idChiNhanh: string): Promise<VarNhanVienSoChe[]> {
  return getNhanVienSoCheDb(idChiNhanh);
}

/** Lưu thiết lập sơ chế (vị trí / nhóm / chuyền mặc định) — tên lấy từ Danh sách nhân viên. */
export async function updateNhanVienSoChe(input: LuuThietLapNhanVienInput): Promise<void> {
  await updateNhanVienSoCheDb(input);
}

export type { LuuThietLapNhanVienInput };

/** Danh mục vị trí công việc dùng chung (Cài đặt + gợi ý dropdown trong form). */
export async function getViTriSoChe(): Promise<VarViTriSoChe[]> {
  return getViTriSoCheDb();
}

export async function luuViTriSoChe(
  id: string | null,
  data: {
    ten: string;
    dang_dung: boolean;
    khong_thuong_vuot?: boolean;
    nhom_luong?: 'quan_ly' | 'nhom_truong' | null;
    chuyen_thuong?: 'XAN_NAI' | 'TIA_DANH_GIA' | 'CAN_TEM_DONG_THUNG' | null;
  }
): Promise<void> {
  await luuViTriSoCheDb(id, data);
}

export async function xoaViTriSoChe(id: string): Promise<void> {
  await xoaViTriSoCheDb(id);
}

/** Gõ vị trí mới ở form → thêm vào danh mục để lần sau có gợi ý (im lặng, lỗi bỏ qua ở hook). */
export async function themViTriNeuChuaCo(ten: string): Promise<void> {
  await themViTriNeuChuaCoDb(ten);
}
