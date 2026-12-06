/**
 * Ghi dữ liệu: tạo, sửa, đổi trạng thái, xoá, import.
 * (Tách từ phieu-kho-db.service.ts — file gốc là barrel re-export.)
 */
import { db, throwDbError } from '../../../../lib/db';
import type { PhieuKho, LoaiPhieuKho, TrangThaiPhieuKho } from '../core/types';
import { filterPhieuKhoChiTietForSave, type PhieuKhoFormValues } from '../core/schema';
import i18n from '../../../../lib/i18n';
import { getKhoRef } from '../../danh-sach-kho/services/kho-service';
import { getHangHoaRef } from '../../danh-sach-hang-hoa/services/hang-hoa-service';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import { PHIEU_KHO_HEADER_ROW_SELECT, PhieuKhoDbRow, TABLE_CHI_TIET, TABLE_DOT_KK_KHO_CHI_TIET, TABLE_PHIEU, toNum } from './phieu-kho-db-mappers';
import { getPhieuKhoByIdDb } from './phieu-kho-db-queries';

/** Trước khi xóa phiếu kho: gỡ 3 cột liên kết điều chỉnh tồn trên kiểm kê (trùng với trigger DB / reconcile đọc). */
async function clearKiemKeKhoDieuChinhLinksByPhieuIds(phieuIds: number[]): Promise<void> {
  if (phieuIds.length === 0) return;
  const { error } = await db
    .from(TABLE_DOT_KK_KHO_CHI_TIET)
    .update({
      id_phieu_kho_dieu_chinh: null,
      so_luong_dieu_chinh: null,
      tg_dieu_chinh_ton: null,
    })
    .in('id_phieu_kho_dieu_chinh', phieuIds);
  if (error) throwDbError(error);
}

export async function createPhieuKhoDb(loai: LoaiPhieuKho, data: PhieuKhoFormValues): Promise<PhieuKho> {
  const soPhieu = data.so_phieu.trim();
  const { data: existing } = await db.from(TABLE_PHIEU).select('id').eq('so_phieu', soPhieu).eq('loai', loai).maybeSingle();
  if (existing) throw new Error(i18n.t('phieuKho.service.duplicateCode'));

  const [khoList, employees] = await Promise.all([getKhoRef(), getEmployeesRef()]);
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => { khoMap[k.id] = k.ten_kho; });
  const nvMap: Record<string, string> = {};
  employees.forEach((e) => { nvMap[e.id] = e.ho_ten; });

  const nguoiTaoId = data.nguoi_tao_id != null ? Number(data.nguoi_tao_id) : null;

  const payload = {
    so_phieu: soPhieu,
    ngay: data.ngay.trim(),
    loai,
    kho_id: Number(data.kho_id),
    ten_kho: khoMap[String(data.kho_id)] ?? null,
    kho_den_id: loai === 'chuyển' && data.kho_den_id ? Number(data.kho_den_id) : null,
    ten_kho_den: loai === 'chuyển' && data.kho_den_id ? (khoMap[String(data.kho_den_id)] ?? null) : null,
    id_nha_cung_cap: toNum(data.id_nha_cung_cap),
    id_khach_hang: toNum(data.id_khach_hang),
    id_don_dat_hang: loai === 'nhập' ? toNum(data.id_don_dat_hang) : null,
    // Chỉ ghi lúc tạo; sửa phiếu không đụng liên kết (form sửa từ module Phiếu kho không mang trường này).
    id_chi_phi_tai_san: loai === 'xuất' ? toNum(data.id_chi_phi_tai_san) : null,
    trang_thai: data.trang_thai,
    mo_ta: data.mo_ta?.trim() || null,
    nguoi_tao_id: nguoiTaoId,
    ten_nguoi_tao: nguoiTaoId != null ? (nvMap[String(nguoiTaoId)] ?? null) : null,
  };

  const { data: inserted, error } = await db.from(TABLE_PHIEU).insert(payload).select(PHIEU_KHO_HEADER_ROW_SELECT).single();
  if (error) throwDbError(error);
  const idPhieu = (inserted as PhieuKhoDbRow).id;
  const idStr = String(idPhieu);

  const hangHoaList = await getHangHoaRef();
  const hangHoaMap: Record<string, { ten_hang_hoa: string; don_vi_tinh?: string; pham_cap?: string | null }> = {};
  hangHoaList.forEach((h) => {
    hangHoaMap[h.id] = {
      ten_hang_hoa: h.ten_hang_hoa ?? h.ten_hang ?? '',
      don_vi_tinh: h.don_vi_tinh ?? undefined,
      pham_cap: h.pham_cap ?? null,
    };
  });

  const chiTietPayload = filterPhieuKhoChiTietForSave(data.chi_tiet);
  if (chiTietPayload.length > 0) {
    const ctRows = chiTietPayload.map((c) => {
      const h = hangHoaMap[c.id_hang_hoa.trim()];
      const sl = Number(c.so_luong);
      const dg = c.don_gia != null ? Number(c.don_gia) : 0;
      const phamCap = c.pham_cap?.trim() || h?.pham_cap?.trim() || null;
      return {
        id_phieu_kho: idPhieu,
        id_hang_hoa: Number(c.id_hang_hoa),
        ten_hang_hoa: h?.ten_hang_hoa ?? null,
        don_vi_tinh: h?.don_vi_tinh ?? null,
        pham_cap: phamCap,
        so_luong: sl,
        don_gia: dg,
        thanh_tien: sl * dg,
        so_lot: c.so_lot?.trim() || null,
        ghi_chu: c.ghi_chu?.trim() || null,
        nguoi_tao_id: nguoiTaoId,
        ten_nguoi_tao: nguoiTaoId != null ? (nvMap[String(nguoiTaoId)] ?? null) : null,
      };
    });
    const { error: errCt } = await db.from(TABLE_CHI_TIET).insert(ctRows);
    if (errCt) throwDbError(errCt);
  }

  const got = await getPhieuKhoByIdDb(idStr);
  if (!got) throw new Error(i18n.t('phieuKho.service.notFound'));
  return got;
}

export async function updatePhieuKhoDb(id: string, data: PhieuKhoFormValues): Promise<PhieuKho> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('phieuKho.service.notFound'));

  const { data: oldRow, error: fetchErr } = await db.from(TABLE_PHIEU).select(PHIEU_KHO_HEADER_ROW_SELECT).eq('id', idNum).maybeSingle();
  if (fetchErr || !oldRow) throw new Error(i18n.t('phieuKho.service.notFound'));

  const soPhieu = data.so_phieu.trim();
  const { data: other } = await db.from(TABLE_PHIEU).select('id').eq('so_phieu', soPhieu).eq('loai', (oldRow as PhieuKhoDbRow).loai).neq('id', idNum).maybeSingle();
  if (other) throw new Error(i18n.t('phieuKho.service.duplicateCode'));

  const [khoList, employees] = await Promise.all([getKhoRef(), getEmployeesRef()]);
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => { khoMap[k.id] = k.ten_kho; });
  const nvMap: Record<string, string> = {};
  employees.forEach((e) => { nvMap[e.id] = e.ho_ten; });

  const loaiDb = (oldRow as PhieuKhoDbRow).loai as LoaiPhieuKho;
  const nguoiTaoId = data.nguoi_tao_id != null ? Number(data.nguoi_tao_id) : null;

  const payload = {
    so_phieu: soPhieu,
    ngay: data.ngay.trim(),
    kho_id: Number(data.kho_id),
    ten_kho: khoMap[String(data.kho_id)] ?? null,
    kho_den_id: loaiDb === 'chuyển' && data.kho_den_id ? Number(data.kho_den_id) : null,
    ten_kho_den: loaiDb === 'chuyển' && data.kho_den_id ? (khoMap[String(data.kho_den_id)] ?? null) : null,
    id_nha_cung_cap: toNum(data.id_nha_cung_cap),
    id_khach_hang: toNum(data.id_khach_hang),
    id_don_dat_hang: loaiDb === 'nhập' ? toNum(data.id_don_dat_hang) : null,
    trang_thai: data.trang_thai,
    mo_ta: data.mo_ta?.trim() || null,
    nguoi_tao_id: nguoiTaoId,
    ten_nguoi_tao: nguoiTaoId != null ? (nvMap[String(nguoiTaoId)] ?? null) : null,
  };

  // Chặn ghi đè chi_tiet bằng payload rỗng: nếu data.chi_tiet trống (ví dụ do
  // form được mở từ một dòng "summary" chưa load đủ chi_tiet — xem
  // usePhieuKhoById trong PhieuKhoTabContent), lưu edit sẽ xoá sạch dòng hàng
  // của phiếu mà không có cách nào phục hồi. Từ chối ngay tại đây, không chỉ
  // ở form, vì dữ liệu tới service có thể đã cũ hơn lúc form validate.
  const chiTietPayload = filterPhieuKhoChiTietForSave(data.chi_tiet);
  if (chiTietPayload.length === 0) {
    throw new Error(i18n.t('phieuKho.validation.atLeastOneItem'));
  }

  const { error: updateErr } = await db.from(TABLE_PHIEU).update(payload).eq('id', idNum);
  if (updateErr) throwDbError(updateErr);

  const hangHoaList = await getHangHoaRef();
  const hangHoaMap: Record<string, { ten_hang_hoa: string; don_vi_tinh?: string; pham_cap?: string | null }> = {};
  hangHoaList.forEach((h) => {
    hangHoaMap[h.id] = {
      ten_hang_hoa: h.ten_hang_hoa ?? h.ten_hang ?? '',
      don_vi_tinh: h.don_vi_tinh ?? undefined,
      pham_cap: h.pham_cap ?? null,
    };
  });

  // Không có transaction ở tầng client, nên thứ tự các bước được chọn để
  // giảm thiệt hại nếu đứt giữa chừng: chèn dòng mới TRƯỚC, chỉ xoá dòng cũ
  // (theo id đã chụp từ đầu) SAU KHI chèn thành công. Nếu insert lỗi, dòng cũ
  // vẫn còn nguyên — hỏng ở bước xoá thì thừa dữ liệu (dễ dọn) thay vì mất
  // sạch dòng hàng (không thể phục hồi).
  const { data: oldCtRows, error: oldCtErr } = await db
    .from(TABLE_CHI_TIET)
    .select('id')
    .eq('id_phieu_kho', idNum);
  if (oldCtErr) throwDbError(oldCtErr);
  const oldCtIds = (oldCtRows ?? []).map((r: { id: number }) => r.id);

  const ctRows = chiTietPayload.map((c) => {
    const h = hangHoaMap[c.id_hang_hoa.trim()];
    const sl = Number(c.so_luong);
    const dg = c.don_gia != null ? Number(c.don_gia) : 0;
    const phamCap = c.pham_cap?.trim() || h?.pham_cap?.trim() || null;
    return {
      id_phieu_kho: idNum,
      id_hang_hoa: Number(c.id_hang_hoa),
      ten_hang_hoa: h?.ten_hang_hoa ?? null,
      don_vi_tinh: h?.don_vi_tinh ?? null,
      pham_cap: phamCap,
      so_luong: sl,
      don_gia: dg,
      thanh_tien: sl * dg,
      so_lot: c.so_lot?.trim() || null,
      ghi_chu: c.ghi_chu?.trim() || null,
      nguoi_tao_id: nguoiTaoId,
      ten_nguoi_tao: nguoiTaoId != null ? (nvMap[String(nguoiTaoId)] ?? null) : null,
    };
  });
  const { error: errCt } = await db.from(TABLE_CHI_TIET).insert(ctRows);
  if (errCt) throwDbError(errCt);

  if (oldCtIds.length > 0) {
    const { error: delErr } = await db.from(TABLE_CHI_TIET).delete().in('id', oldCtIds);
    if (delErr) throwDbError(delErr);
  }

  const got = await getPhieuKhoByIdDb(id);
  if (!got) throw new Error(i18n.t('phieuKho.service.notFound'));
  return got;
}

/** Định dạng thời điểm ghi vào cột trao_doi: dd/mm/yyyy hh:mm:ss (24h). */
function formatPhieuKhoTraoDoiTimestamp(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export interface UpdatePhieuKhoTrangThaiOptions {
  ghi_chu?: string;
  id_nguoi_duyet?: number | null;
  /** Tên hiển thị khi ghi dòng trao_doi (ưu tiên hơn map nhân viên lúc ghi). */
  ten_nguoi_duyet_hien_thi?: string;
}

/** Bỏ NaN/không hữu hạn — dùng chung cho duyệt lẻ và duyệt hàng loạt. */
function normalizeNguoiDuyetId(id?: number | null): number | null {
  return id != null && Number.isFinite(id) && !Number.isNaN(id) ? id : null;
}

/**
 * Dòng log nối vào cột trao_doi khi đổi trạng thái.
 * Duyệt lẻ và duyệt hàng loạt phải đi qua đây để định dạng log không lệch nhau.
 */
function buildTraoDoiEntry(
  trang_thai: TrangThaiPhieuKho,
  idNguoiDuyet: number | null,
  options?: UpdatePhieuKhoTrangThaiOptions
): string {
  const ts = formatPhieuKhoTraoDoiTimestamp();
  const who =
    options?.ten_nguoi_duyet_hien_thi?.trim() ||
    (idNguoiDuyet != null ? `Nhân viên #${idNguoiDuyet}` : 'Người dùng');
  const actionVerb =
    trang_thai === 'Đã duyệt'
      ? 'đã duyệt'
      : trang_thai === 'Đợi duyệt'
        ? 'chuyển sang đợi duyệt'
        : 'không duyệt';
  const ghi_chu = options?.ghi_chu;
  return ghi_chu?.trim()
    ? `${ts} — ${who} ${actionVerb}. Ghi chú: ${ghi_chu.trim()}`
    : `${ts} — ${who} ${actionVerb}.`;
}

function appendTraoDoi(existing: string | null | undefined, entry: string): string {
  return existing ? existing + '\n' + entry : entry;
}

/** Cập nhật chỉ trạng thái, id_nguoi_duyet và trao_doi; không đụng bảng chi tiết. */
export async function updatePhieuKhoTrangThaiDb(
  id: string,
  trang_thai: TrangThaiPhieuKho,
  options?: UpdatePhieuKhoTrangThaiOptions
): Promise<void> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('phieuKho.service.notFound'));
  const idNguoiDuyet = normalizeNguoiDuyetId(options?.id_nguoi_duyet);

  const { data: row } = await db.from(TABLE_PHIEU).select('trao_doi').eq('id', idNum).maybeSingle();
  const existing = (row as { trao_doi?: string } | null)?.trao_doi ?? '';
  const newTraoDoi = appendTraoDoi(existing, buildTraoDoiEntry(trang_thai, idNguoiDuyet, options));
  const { error } = await db
    .from(TABLE_PHIEU)
    .update({ trang_thai, trao_doi: newTraoDoi, id_nguoi_duyet: idNguoiDuyet })
    .eq('id', idNum);
  if (error) throwDbError(error);
}

export interface UpdatePhieuKhoTrangThaiManyResult {
  okIds: string[];
  failed: { id: string; message: string }[];
}

/**
 * Đổi trạng thái hàng loạt (duyệt hàng loạt).
 *
 * Cột trao_doi là log nối thêm, nội dung trước đó khác nhau từng phiếu, nên KHÔNG gộp được thành
 * một `update().in()`. Thay vào đó: gom log cũ bằng 1 SELECT, rồi PATCH tuần tự từng phiếu và gom
 * lỗi lại thay vì dừng cả lô — phiếu lỗi không chặn phiếu còn lại.
 */
export async function updatePhieuKhoTrangThaiManyDb(
  ids: string[],
  trang_thai: TrangThaiPhieuKho,
  options?: UpdatePhieuKhoTrangThaiOptions
): Promise<UpdatePhieuKhoTrangThaiManyResult> {
  const numIds = ids.map((id) => Number(id)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return { okIds: [], failed: [] };

  const idNguoiDuyet = normalizeNguoiDuyetId(options?.id_nguoi_duyet);
  const { data, error: selErr } = await db.from(TABLE_PHIEU).select('id,trao_doi').in('id', numIds);
  if (selErr) throwDbError(selErr);
  const traoDoiById = new Map<number, string>();
  ((data ?? []) as { id: number; trao_doi?: string | null }[]).forEach((row) => {
    traoDoiById.set(Number(row.id), row.trao_doi ?? '');
  });

  // Cả lô dùng chung một mốc thời gian + ghi chú: đây là một thao tác duyệt duy nhất.
  const entry = buildTraoDoiEntry(trang_thai, idNguoiDuyet, options);
  const okIds: string[] = [];
  const failed: { id: string; message: string }[] = [];

  for (const idNum of numIds) {
    try {
      const { error } = await db
        .from(TABLE_PHIEU)
        .update({
          trang_thai,
          trao_doi: appendTraoDoi(traoDoiById.get(idNum), entry),
          id_nguoi_duyet: idNguoiDuyet,
        })
        .eq('id', idNum);
      if (error) throwDbError(error);
      okIds.push(String(idNum));
    } catch (err) {
      failed.push({ id: String(idNum), message: err instanceof Error ? err.message : String(err) });
    }
  }

  return { okIds, failed };
}

export async function deletePhieuKhoDb(id: string): Promise<void> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('phieuKho.service.notFound'));
  await clearKiemKeKhoDieuChinhLinksByPhieuIds([idNum]);
  const { error } = await db.from(TABLE_PHIEU).delete().eq('id', idNum);
  if (error) throwDbError(error);
}

export async function deletePhieuKhoManyDb(ids: string[]): Promise<void> {
  const numIds = ids.map((id) => Number(id)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return;
  await clearKiemKeKhoDieuChinhLinksByPhieuIds(numIds);
  const { error } = await db.from(TABLE_PHIEU).delete().in('id', numIds);
  if (error) throwDbError(error);
}

/** Kho đến xác nhận đã nhận hàng (phiếu loại chuyển) — RPC migration 075, kiểm quyền ở server. */
export async function xacNhanNhanPhieuKhoDb(id: string): Promise<void> {
  const { error } = await db.rpc('rpc_mh_phieu_kho_xac_nhan_nhan', { p_id: Number(id) });
  if (error) throwDbError(error);
}

/** Ghi đè cả cột trao_doi của phiếu (khoá lạc quan) — RPC migration 075, kiểm quyền ở server. */
export async function suaTraoDoiPhieuKhoDb(
  id: string,
  traoDoi: string | null,
  traoDoiCu: string | null
): Promise<void> {
  const { error } = await db.rpc('rpc_mh_phieu_kho_sua_trao_doi', {
    p_id: Number(id),
    p_trao_doi: traoDoi,
    p_trao_doi_cu: traoDoiCu,
  });
  if (error) throwDbError(error);
}
