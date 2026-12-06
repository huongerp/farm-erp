/**
 * Ghi dữ liệu: tạo, sửa, đổi trạng thái, xoá, import.
 * (Tách từ don-dat-hang-db.service.ts — file gốc là barrel re-export.)
 */
import { db, throwDbError } from '../../../../lib/db';
import type { DonDatHang, DonDatHangTrangThai } from '../core/types';
import type { DonDatHangFormValues } from '../core/schema';
import { TRANG_THAI_DA_NHAN_DU } from '../core/types';
import i18n from '../../../../lib/i18n';
import { getKhoRef } from '../../../kho-van/danh-sach-kho/services/kho-service';
import { getDoiTacRef } from '../../../kho-van/danh-sach-doi-tac/services/doi-tac-service';
import { getHangHoaRef } from '../../../kho-van/danh-sach-hang-hoa/services/hang-hoa-service';
import { trangThaiSauHoanTacNhanDu } from '../core/constants';
import { DON_DAT_HANG_ROW_COLUMNS, DonDbRow, TABLE_CHI_TIET, TABLE_DON, toNum } from './don-dat-hang-db-mappers';
import { getDonDatHangByIdDb } from './don-dat-hang-db-queries';

export async function createDonDatHangDb(data: DonDatHangFormValues): Promise<DonDatHang> {
  const soPo = data.so_po.trim();
  const { data: existing } = await db.from(TABLE_DON).select('id').eq('so_po', soPo).maybeSingle();
  if (existing) throw new Error(i18n.t('donDatHang.service.duplicateCode'));

  const [doiTacList, khoList] = await Promise.all([
    getDoiTacRef('nha_cung_cap'),
    getKhoRef(),
  ]);
  const nccMap: Record<string, string> = {};
  doiTacList.forEach((d) => { nccMap[d.id] = d.ten_ncc; });
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => { khoMap[k.id] = k.ten_kho; });

  const payload = {
    so_po: soPo,
    ngay_dat: data.ngay_dat.trim(),
    ngay_giao_dk: data.ngay_giao_dk.trim(),
    id_nha_cung_cap: Number(data.id_nha_cung_cap),
    ten_nha_cung_cap: nccMap[data.id_nha_cung_cap] ?? null,
    id_kho_nhan: toNum(data.id_kho_nhan),
    ten_kho_nhan: data.id_kho_nhan ? (khoMap[data.id_kho_nhan] ?? null) : null,
    id_phieu_de_xuat_vat_tu: toNum(data.id_phieu_de_xuat_vat_tu),
    id_farm_de_xuat_mua_hang: toNum(data.id_farm_de_xuat_mua_hang),
    id_nguoi_dat: Number(data.id_nguoi_dat),
    id_nguoi_duyet: toNum(data.id_nguoi_duyet),
    dieu_khoan_thanh_toan: data.dieu_khoan_thanh_toan?.trim() || null,
    vat_phan_tram: data.vat_phan_tram ?? null,
    ghi_chu: data.ghi_chu?.trim() || null,
    trang_thai: data.trang_thai,
  };

  const { data: inserted, error } = await db.from(TABLE_DON).insert(payload).select(DON_DAT_HANG_ROW_COLUMNS).single();
  if (error) throwDbError(error);
  const idDon = (inserted as DonDbRow).id;
  const idStr = String(idDon);

  const hangHoaList = await getHangHoaRef();
  const hangHoaMap: Record<string, string> = {};
  hangHoaList.forEach((h) => { hangHoaMap[h.id] = h.dvt ?? ''; });

  const chiTietPayload = (data.chi_tiet ?? []).filter((ct) => ct.id_hang_hoa?.trim() && Number(ct.so_luong) > 0);
  if (chiTietPayload.length > 0) {
    const ctRows = chiTietPayload.map((c) => ({
      id_don_dat_hang: idDon,
      id_hang_hoa: Number(c.id_hang_hoa),
      phan_loai: c.phan_loai?.trim() || null,
      id_danh_muc_ke_toan: c.id_danh_muc_ke_toan ? Number(c.id_danh_muc_ke_toan) : null,
      muc_dich_su_dung: c.muc_dich_su_dung?.trim() || null,
      so_luong: Number(c.so_luong),
      don_vi_tinh: hangHoaMap[c.id_hang_hoa.trim()] ?? null,
      don_gia: Number(c.don_gia ?? 0),
      ghi_chu: c.ghi_chu?.trim() || null,
      id_hang_hoa_nguon: toNum(c.id_hang_hoa_nguon),
    }));
    const { error: errCt } = await db.from(TABLE_CHI_TIET).insert(ctRows);
    if (errCt) throwDbError(errCt);
  }

  const got = await getDonDatHangByIdDb(idStr);
  if (!got) throw new Error(i18n.t('donDatHang.service.notFound'));
  return got;
}

export async function updateDonDatHangDb(id: string, data: DonDatHangFormValues): Promise<DonDatHang> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('donDatHang.service.notFound'));

  const { data: oldRow, error: fetchErr } = await db.from(TABLE_DON).select(DON_DAT_HANG_ROW_COLUMNS).eq('id', idNum).maybeSingle();
  if (fetchErr || !oldRow) throw new Error(i18n.t('donDatHang.service.notFound'));

  const soPo = data.so_po.trim();
  const { data: other } = await db.from(TABLE_DON).select('id').eq('so_po', soPo).neq('id', idNum).maybeSingle();
  if (other) throw new Error(i18n.t('donDatHang.service.duplicateCode'));

  const [doiTacList, khoList] = await Promise.all([
    getDoiTacRef('nha_cung_cap'),
    getKhoRef(),
  ]);
  const nccMap: Record<string, string> = {};
  doiTacList.forEach((d) => { nccMap[d.id] = d.ten_ncc; });
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => { khoMap[k.id] = k.ten_kho; });

  const payload = {
    so_po: soPo,
    ngay_dat: data.ngay_dat.trim(),
    ngay_giao_dk: data.ngay_giao_dk.trim(),
    id_nha_cung_cap: Number(data.id_nha_cung_cap),
    ten_nha_cung_cap: nccMap[data.id_nha_cung_cap] ?? null,
    id_kho_nhan: toNum(data.id_kho_nhan),
    ten_kho_nhan: data.id_kho_nhan ? (khoMap[data.id_kho_nhan] ?? null) : null,
    id_phieu_de_xuat_vat_tu: toNum(data.id_phieu_de_xuat_vat_tu),
    id_farm_de_xuat_mua_hang: toNum(data.id_farm_de_xuat_mua_hang),
    id_nguoi_dat: Number(data.id_nguoi_dat),
    id_nguoi_duyet: toNum(data.id_nguoi_duyet),
    dieu_khoan_thanh_toan: data.dieu_khoan_thanh_toan?.trim() || null,
    vat_phan_tram: data.vat_phan_tram ?? null,
    ghi_chu: data.ghi_chu?.trim() || null,
    trang_thai: data.trang_thai,
  };

  const { error: updateErr } = await db.from(TABLE_DON).update(payload).eq('id', idNum);
  if (updateErr) throwDbError(updateErr);

  await db.from(TABLE_CHI_TIET).delete().eq('id_don_dat_hang', idNum);

  const hangHoaList = await getHangHoaRef();
  const hangHoaMap: Record<string, string> = {};
  hangHoaList.forEach((h) => { hangHoaMap[h.id] = h.dvt ?? ''; });

  const chiTietPayload = (data.chi_tiet ?? []).filter((ct) => ct.id_hang_hoa?.trim() && Number(ct.so_luong) > 0);
  if (chiTietPayload.length > 0) {
    const ctRows = chiTietPayload.map((c) => ({
      id_don_dat_hang: idNum,
      id_hang_hoa: Number(c.id_hang_hoa),
      phan_loai: c.phan_loai?.trim() || null,
      id_danh_muc_ke_toan: c.id_danh_muc_ke_toan ? Number(c.id_danh_muc_ke_toan) : null,
      muc_dich_su_dung: c.muc_dich_su_dung?.trim() || null,
      so_luong: Number(c.so_luong),
      don_vi_tinh: hangHoaMap[c.id_hang_hoa.trim()] ?? null,
      don_gia: Number(c.don_gia ?? 0),
      ghi_chu: c.ghi_chu?.trim() || null,
      id_hang_hoa_nguon: toNum(c.id_hang_hoa_nguon),
    }));
    const { error: errCt } = await db.from(TABLE_CHI_TIET).insert(ctRows);
    if (errCt) throwDbError(errCt);
  }

  const got = await getDonDatHangByIdDb(id);
  if (!got) throw new Error(i18n.t('donDatHang.service.notFound'));
  return got;
}

/**
 * Đổi trạng thái PO (duyệt/chuyển trạng thái) — chỉ update trang_thai + ghi_chu,
 * KHÔNG đụng chi_tiet. Tự đọc ghi_chu hiện tại từ DB để nối thêm ghi chú, không
 * phụ thuộc vào object PO caller đang giữ (item/viewingPoFull) — tránh lặp lại
 * bug "duyệt khi viewingPoFull chưa load xong ⇒ gửi object cũ/thiếu chi_tiet
 * ⇒ updateDonDatHangDb xoá sạch dòng hàng" vì đường này không gọi
 * updateDonDatHangDb (full update) nữa.
 */
export async function updateDonDatHangTrangThaiDb(
  id: string,
  trang_thai: DonDatHangTrangThai,
  options?: { ghi_chu?: string; notePrefix?: string }
): Promise<void> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('donDatHang.service.notFound'));

  const { data: row, error: fetchErr } = await db.from(TABLE_DON).select('ghi_chu').eq('id', idNum).maybeSingle();
  if (fetchErr || !row) throw new Error(i18n.t('donDatHang.service.notFound'));

  const existingGhiChu = (row as { ghi_chu?: string | null } | null)?.ghi_chu ?? '';
  const noteText = options?.ghi_chu?.trim();
  const mergedGhiChu = noteText
    ? (existingGhiChu ? existingGhiChu + '\n' : '') + `${options?.notePrefix ?? ''}${noteText}`
    : existingGhiChu || null;

  const { error } = await db
    .from(TABLE_DON)
    .update({ trang_thai, ghi_chu: mergedGhiChu })
    .eq('id', idNum);
  if (error) throwDbError(error);
}

/**
 * Hoàn tác "Nhận đủ": đưa đơn về trạng thái trigger DB đã nhớ (trang_thai_truoc_nhan_du, migration 050).
 * Điều kiện `trang_thai = Đã nhận đủ` nằm ngay trong câu UPDATE → bấm đôi / người khác vừa đổi thì không ghi đè.
 * Trả về trạng thái đích để toast báo đơn đã về đâu.
 */
export async function hoanTacNhanDuDonDatHangDb(id: string): Promise<DonDatHangTrangThai> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('donDatHang.service.notFound'));

  const { data: row, error: fetchErr } = await db
    .from(TABLE_DON)
    .select('trang_thai, trang_thai_truoc_nhan_du')
    .eq('id', idNum)
    .maybeSingle();
  if (fetchErr) throwDbError(fetchErr);
  if (!row) throw new Error(i18n.t('donDatHang.service.notFound'));

  const r = row as { trang_thai: string; trang_thai_truoc_nhan_du?: string | null };
  if (r.trang_thai !== TRANG_THAI_DA_NHAN_DU) throw new Error(i18n.t('donDatHang.nhanDu.khongConNhanDu'));

  const dich = trangThaiSauHoanTacNhanDu(r.trang_thai_truoc_nhan_du);
  const { data: updated, error } = await db
    .from(TABLE_DON)
    .update({ trang_thai: dich })
    .eq('id', idNum)
    .eq('trang_thai', TRANG_THAI_DA_NHAN_DU)
    .select('id');
  if (error) throwDbError(error);
  if (!updated?.length) throw new Error(i18n.t('donDatHang.nhanDu.khongConNhanDu'));
  return dich;
}

export interface UpdateDonDatHangTrangThaiManyResult {
  okIds: string[];
  failed: { id: string; message: string }[];
}

/**
 * Đổi trạng thái hàng loạt (duyệt / hủy theo lô).
 *
 * Ghi chú duyệt được nối vào cột `ghi_chu` vốn khác nhau từng đơn, nên không gộp được thành một
 * `update().in()`: gom ghi chú cũ bằng 1 SELECT, rồi PATCH tuần tự và gom lỗi thay vì dừng cả lô.
 */
export async function updateDonDatHangTrangThaiManyDb(
  ids: string[],
  trang_thai: DonDatHangTrangThai,
  options?: { ghi_chu?: string; notePrefix?: string }
): Promise<UpdateDonDatHangTrangThaiManyResult> {
  const numIds = ids.map((s) => Number(s)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return { okIds: [], failed: [] };

  const { data, error: selErr } = await db.from(TABLE_DON).select('id,ghi_chu').in('id', numIds);
  if (selErr) throwDbError(selErr);
  const ghiChuById = new Map<number, string>();
  ((data ?? []) as { id: number; ghi_chu?: string | null }[]).forEach((row) => {
    ghiChuById.set(Number(row.id), row.ghi_chu ?? '');
  });

  const noteText = options?.ghi_chu?.trim();
  const okIds: string[] = [];
  const failed: { id: string; message: string }[] = [];

  for (const idNum of numIds) {
    try {
      const existing = ghiChuById.get(idNum) ?? '';
      const mergedGhiChu = noteText
        ? (existing ? existing + '\n' : '') + `${options?.notePrefix ?? ''}${noteText}`
        : existing || null;
      const { error } = await db
        .from(TABLE_DON)
        .update({ trang_thai, ghi_chu: mergedGhiChu })
        .eq('id', idNum);
      if (error) throwDbError(error);
      okIds.push(String(idNum));
    } catch (err) {
      failed.push({ id: String(idNum), message: err instanceof Error ? err.message : String(err) });
    }
  }

  return { okIds, failed };
}

export async function deleteDonDatHangDb(id: string): Promise<void> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) throw new Error(i18n.t('donDatHang.service.notFound'));
  const { error } = await db.from(TABLE_DON).delete().eq('id', idNum);
  if (error) throwDbError(error);
}

export async function deleteDonDatHangManyDb(ids: string[]): Promise<void> {
  const numIds = ids.map((s) => Number(s)).filter((n) => !Number.isNaN(n));
  if (numIds.length === 0) return;
  const { error } = await db.from(TABLE_DON).delete().in('id', numIds);
  if (error) throwDbError(error);
}
