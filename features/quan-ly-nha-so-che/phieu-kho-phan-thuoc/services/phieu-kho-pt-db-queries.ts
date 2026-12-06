/**
 * Truy vấn đọc: danh sách, chi tiết, thống kê.
 * (Tách từ phieu-kho-pt-db.service.ts — file gốc là barrel re-export.)
 */
import { db, fetchTablePage, type PaginatedTableResult, throwDbError } from '../../../../lib/db';
import type { PhieuKhoPT, PhieuKhoPTChiTiet, LoaiPhieuKhoPT, ChiTietPhieuKhoPTFlat } from '../core/types';
import { TRANG_THAI_PT_KHONG_DUYET } from '../core/constants';
import { getKhoRef } from '../../../kho-van/danh-sach-kho/services/kho-service';
import { getAllFarmHangHoa } from '../../hang-hoa-phan-thuoc/services/farm-hang-hoa-service';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import { postgrestQuotedIlikePattern } from '../../../../lib/postgrest-or-ilike';
import { giaoHangHoaIds, hangHoaIdsTheoPhamCap, phamViOrFilter, type ChiTietPhieuKhoPTListServerQuery, type PhieuKhoPTListServerQuery } from './phieu-kho-pt-list-query';
import type { KhoBienThe } from '../../kho-bien-the/bien-the';
import { chuanHoaGiaTriXuatChuyen, type GiaTriXuatChuyen, type GiaTriXuatChuyenRaw } from '../core/tong-hop-hang-muc';
import type { PgFilterable } from '../../../../lib/postgrest-search';
import { ChiTietDbRow, PHIEU_PT_CHI_TIET_FLAT_SELECT, PHIEU_PT_CHI_TIET_ROW_SELECT, PHIEU_PT_HEADER_ROW_SELECT, PHIEU_PT_SUMMARY_SELECT, PhieuKhoPTChiTietFlatViewRow, PhieuKhoPTDbRow, PhieuKhoPTSummaryRow, getNvMap, mapPhieuKhoPTChiTietFlatViewRows, mapPhieuKhoPTSummaryRowToPhieu, rowToChiTiet, rowToPhieu } from './phieu-kho-pt-db-mappers';

export async function getNextSoPhieuFarmPtDb(bt: KhoBienThe, loai: LoaiPhieuKhoPT): Promise<string> {
  const { data, error } = await db.rpc(bt.rpc.soPhieuKho, { p_loai: loai });
  if (error) throwDbError(error);
  if (typeof data !== 'string') throw new Error(`${bt.rpc.soPhieuKho} did not return string`);
  return data;
}

export async function getPhieuKhoPTByIdDb(bt: KhoBienThe, id: string): Promise<PhieuKhoPT | null> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) return null;
  const { data: row, error } = await db
    .from(bt.bang.phieuKho)
    .select(PHIEU_PT_HEADER_ROW_SELECT)
    .eq('id', idNum)
    .maybeSingle();
  if (error) throwDbError(error);
  if (!row) return null;

  const [khoList, employees, ctRows, hangHoaList] = await Promise.all([
    getKhoRef(),
    getEmployeesRef(),
    db
      .from(bt.bang.phieuKhoChiTiet)
      .select(PHIEU_PT_CHI_TIET_ROW_SELECT)
      .eq('id_phieu_kho', idNum)
      .order('id', { ascending: true })
      .then((r) => r.data ?? []),
    getAllFarmHangHoa(bt),
  ]);
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => {
    khoMap[k.id] = k.ten_kho;
  });
  const nvMap: Record<string, string> = {};
  employees.forEach((e) => {
    nvMap[e.id] = e.ho_ten;
  });
  const hangHoaMap: Record<string, { ma_hang: string; ten_danh_muc?: string }> = {};
  hangHoaList.forEach((h) => {
    hangHoaMap[h.id] = { ma_hang: h.ma_hang_hoa ?? '', ten_danh_muc: h.ten_danh_muc };
  });

  const p = row as PhieuKhoPTDbRow;
  const ten_kho = khoMap[String(p.kho_id)] ?? p.ten_kho ?? undefined;
  const ten_kho_den = p.kho_den_id != null ? (khoMap[String(p.kho_den_id)] ?? p.ten_kho_den ?? undefined) : undefined;
  const ten_nguoi_tao = p.nguoi_tao_id != null ? nvMap[String(p.nguoi_tao_id)] : undefined;
  const ten_nguoi_duyet = p.id_nguoi_duyet != null ? nvMap[String(p.id_nguoi_duyet)] : undefined;
  const ten_nguoi_nhan = p.id_nguoi_nhan != null ? nvMap[String(p.id_nguoi_nhan)] : undefined;
  const phieu = rowToPhieu(p, { ten_kho, ten_kho_den, ten_nguoi_tao, ten_nguoi_duyet, ten_nguoi_nhan });

  const chi_tiet: PhieuKhoPTChiTiet[] = (ctRows as ChiTietDbRow[]).map((ct) => {
    const h = hangHoaMap[String(ct.id_hang_hoa)];
    return rowToChiTiet(ct, id, { ma_hang: h?.ma_hang, ten_danh_muc: h?.ten_danh_muc });
  });
  phieu.chi_tiet = chi_tiet;
  phieu.tong_so_dong = chi_tiet.length;
  phieu.tong_so_luong = chi_tiet.reduce((s, c) => s + (Number(c.so_luong) || 0), 0);
  phieu.tong_tien = chi_tiet.reduce((s, c) => s + (Number(c.thanh_tien) || 0), 0);
  return phieu;
}

/**
 * Phiếu kho đã sinh ra từ các đề xuất mua hàng (section "Phiếu kho liên quan" trong drawer Đề xuất).
 * Đọc view summary để có sẵn tên kho, tổng số lượng — không phải tra thêm bảng con.
 */
export async function getPhieuKhoPTByDeXuatIdsDb(bt: KhoBienThe, deXuatIds: string[]): Promise<PhieuKhoPT[]> {
  const numIds = [...new Set(deXuatIds.map((s) => Number(s)).filter((n) => !Number.isNaN(n)))];
  if (numIds.length === 0) return [];
  const { data, error } = await db
    .from(bt.view.phieuKhoSummary)
    .select(PHIEU_PT_SUMMARY_SELECT)
    .in('id_de_xuat_mua_hang', numIds)
    .order('ngay', { ascending: true })
    .order('id', { ascending: true });
  if (error) throwDbError(error);
  return ((data ?? []) as PhieuKhoPTSummaryRow[]).map(mapPhieuKhoPTSummaryRowToPhieu);
}

/**
 * Số lượng ĐÃ NHẬP theo đề xuất (nhập kho từng phần): dòng của mọi phiếu NHẬP trỏ về đề xuất,
 * trừ phiếu "Không duyệt" — phiếu chờ duyệt vẫn giữ chỗ để hai người không nhập trùng phần còn lại.
 * `boQuaPhieuId`: phiếu đang sửa, không tính vào "đã nhập" của chính nó.
 */
export async function getDaNhapTheoDeXuatDb(
  bt: KhoBienThe,
  idDeXuat: string,
  boQuaPhieuId?: string | null
): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idDeXuat);
  if (!idDeXuat || Number.isNaN(idNum)) return [];
  let q = db
    .from(bt.bang.phieuKho)
    .select('id')
    .eq('id_de_xuat_mua_hang', idNum)
    .eq('loai', 'nhập')
    .neq('trang_thai', TRANG_THAI_PT_KHONG_DUYET);
  if (boQuaPhieuId && !Number.isNaN(Number(boQuaPhieuId))) q = q.neq('id', Number(boQuaPhieuId));
  const { data: phieu, error } = await q;
  if (error) throwDbError(error);
  const ids = ((phieu ?? []) as { id: number }[]).map((p) => p.id);
  if (ids.length === 0) return [];
  const { data: lines, error: errCt } = await db
    .from(bt.bang.phieuKhoChiTiet)
    .select('id_hang_hoa, so_luong')
    .in('id_phieu_kho', ids);
  if (errCt) throwDbError(errCt);
  return ((lines ?? []) as { id_hang_hoa: number; so_luong: number | string }[]).map((l) => ({
    id_hang_hoa: String(l.id_hang_hoa),
    so_luong: Number(l.so_luong) || 0,
  }));
}

/** Dòng hàng (đã gộp cả dòng trùng) của đề xuất — nguồn để chặn phiếu nhập vượt số lượng. */
export async function getDongDeXuatDb(bt: KhoBienThe, idDeXuat: string): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idDeXuat);
  if (!idDeXuat || Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from(bt.bang.deXuatChiTiet)
    .select('id_hang_hoa, so_luong')
    .eq('id_de_xuat_mua_hang', idNum);
  if (error) throwDbError(error);
  return ((data ?? []) as { id_hang_hoa: number; so_luong: number | string }[]).map((l) => ({
    id_hang_hoa: String(l.id_hang_hoa),
    so_luong: Number(l.so_luong) || 0,
  }));
}

function applyPhieuKhoPTListQueryToSummarySelect<Q extends PgFilterable>(q: Q, query: PhieuKhoPTListServerQuery): Q {
  let b = q;
  const phamVi = phamViOrFilter(query.phamVi, 'nguoi_tao_id');
  // Chuỗi rỗng = không được xem phiếu nào, KHÔNG phải xem tất cả.
  if (phamVi != null) b = phamVi ? b.or(phamVi) : b.eq('id', -1);
  if (query.loaiDb.length) b = b.in('loai', query.loaiDb);
  if (query.trangThaiViet.length) b = b.in('trang_thai', query.trangThaiViet);
  if (query.khoIds.length) b = b.in('kho_id', query.khoIds);
  if (query.khoDenIds.length) b = b.in('kho_den_id', query.khoDenIds);
  if (query.ngayFrom) b = b.gte('ngay', query.ngayFrom);
  if (query.ngayTo) b = b.lte('ngay', query.ngayTo);
  if (query.nguoiTaoIds.length) b = b.in('nguoi_tao_id', query.nguoiTaoIds);
  if (query.nguoiDuyetIds.length) b = b.in('id_nguoi_duyet', query.nguoiDuyetIds);
  const term = (query.searchTerm ?? '').trim();
  if (term) {
    const esc = term.replace(/%/g, '\\%').replace(/_/g, '\\_');
    const pat = postgrestQuotedIlikePattern(`%${esc}%`);
    b = b.or(`so_phieu.ilike.${pat},mo_ta.ilike.${pat},ten_kho.ilike.${pat},ten_kho_den.ilike.${pat}`);
  }
  return b;
}

function applyChiTietPhieuKhoPTListQueryToFlatSelect<Q extends PgFilterable>(
  q: Q,
  query: ChiTietPhieuKhoPTListServerQuery,
  /** Id hàng thuộc danh mục / phẩm cấp đã chọn; `null` = không lọc theo hàng hoá. */
  hangHoaIdsTheoDm: number[] | null
): Q {
  let b = q;
  if (hangHoaIdsTheoDm != null) {
    // Danh mục chưa có hàng nào → không dòng nào khớp (không phải "xem tất cả").
    b = hangHoaIdsTheoDm.length ? b.in('id_hang_hoa', hangHoaIdsTheoDm) : b.eq('chi_tiet_id', -1);
  }
  const phamVi = phamViOrFilter(query.phamVi, 'phieu_nguoi_tao_id');
  if (phamVi != null) b = phamVi ? b.or(phamVi) : b.eq('phieu_id', -1);
  if (query.loaiDb.length) b = b.in('loai', query.loaiDb);
  if (query.trangThaiViet.length) b = b.in('trang_thai', query.trangThaiViet);
  if (query.khoIds.length) b = b.in('kho_id', query.khoIds);
  if (query.khoDenIds.length) b = b.in('kho_den_id', query.khoDenIds);
  if (query.ngayFrom) b = b.gte('ngay', query.ngayFrom);
  if (query.ngayTo) b = b.lte('ngay', query.ngayTo);
  if (query.nguoiTaoIds.length) b = b.in('phieu_nguoi_tao_id', query.nguoiTaoIds);
  if (query.nguoiDuyetIds.length) b = b.in('id_nguoi_duyet', query.nguoiDuyetIds);
  if (query.hangMuc.length) {
    const none = query.hangMuc.includes('__none__');
    const rest = query.hangMuc.filter((h) => h !== '__none__');
    if (none && rest.length) {
      // "Chưa phân hạng mục" (NULL) HOẶC thuộc danh sách đã chọn — giá trị text trong `or`
      // phải bọc ngoặc kép (dấu phẩy/ngoặc trong hạng mục làm parser tách sai).
      const eq = rest.map((h) => `hang_muc.eq.${postgrestQuotedIlikePattern(h)}`).join(',');
      b = b.or(`hang_muc.is.null,${eq}`);
    } else if (none) {
      b = b.is('hang_muc', null);
    } else {
      b = b.in('hang_muc', rest);
    }
  }
  const term = (query.searchTerm ?? '').trim();
  if (term) {
    const esc = term.replace(/%/g, '\\%').replace(/_/g, '\\_');
    const pat = postgrestQuotedIlikePattern(`%${esc}%`);
    b = b.or(`so_phieu.ilike.${pat},ten_hang_hoa.ilike.${pat},mo_ta.ilike.${pat},ghi_chu.ilike.${pat},ma_hang.ilike.${pat}`);
  }
  return b;
}

/** Id hàng hoá thuộc các danh mục cấp 2 đã chọn (view chi tiết không có cột danh mục). */
async function getHangHoaIdsTheoDanhMucDb(bt: KhoBienThe, danhMucIds: number[]): Promise<number[]> {
  const { data, error } = await db.from(bt.bang.hangHoa).select('id').in('danh_muc_id', danhMucIds);
  if (error) throwDbError(error);
  return ((data ?? []) as { id: number }[]).map((r) => Number(r.id));
}

/** Id hàng hoá theo phẩm cấp của danh mục hàng hoá (khớp nhóm của tab «Theo phẩm cấp»). */
async function getHangHoaIdsTheoPhamCapDb(bt: KhoBienThe, phamCap: string[]): Promise<number[]> {
  const { data, error } = await db.from(bt.bang.hangHoa).select('id, pham_cap');
  if (error) throwDbError(error);
  return hangHoaIdsTheoPhamCap((data ?? []) as { id: number; pham_cap: string | null }[], phamCap);
}

const CHI_TIET_PAGE_SIZE_DEFAULT = 100;
const DANH_SACH_PAGE_SIZE_DEFAULT = 50;

export async function getPhieuKhoPTPageDb(
  bt: KhoBienThe,
  page: number,
  pageSize: number = DANH_SACH_PAGE_SIZE_DEFAULT,
  listQuery?: PhieuKhoPTListServerQuery
): Promise<PaginatedTableResult<PhieuKhoPT>> {
  const pageResult = await fetchTablePage<PhieuKhoPTSummaryRow>(page, pageSize, async (from, to) => {
    let sel = db.from(bt.view.phieuKhoSummary).select(PHIEU_PT_SUMMARY_SELECT, { count: 'exact' });
    if (listQuery) sel = applyPhieuKhoPTListQueryToSummarySelect(sel, listQuery);
    const res = await sel.order('ngay', { ascending: false }).order('so_phieu', { ascending: false }).range(from, to);
    return { data: (res.data ?? null) as PhieuKhoPTSummaryRow[] | null, error: res.error, count: res.count };
  });
  const data = pageResult.data.map((row) => mapPhieuKhoPTSummaryRowToPhieu(row));
  return { data, totalCount: pageResult.totalCount, page: pageResult.page, pageSize: pageResult.pageSize };
}

export async function getChiTietPhieuKhoPTPageDb(
  bt: KhoBienThe,
  page: number,
  pageSize: number = CHI_TIET_PAGE_SIZE_DEFAULT,
  listQuery?: ChiTietPhieuKhoPTListServerQuery
): Promise<PaginatedTableResult<ChiTietPhieuKhoPTFlat>> {
  const [idsTheoDm, idsTheoPhamCap] = await Promise.all([
    listQuery?.danhMucIds?.length ? getHangHoaIdsTheoDanhMucDb(bt, listQuery.danhMucIds) : null,
    listQuery?.phamCap?.length ? getHangHoaIdsTheoPhamCapDb(bt, listQuery.phamCap) : null,
  ]);
  const hangHoaIdsTheoDm = giaoHangHoaIds(idsTheoDm, idsTheoPhamCap);
  const [pageResult, nvMap] = await Promise.all([
    fetchTablePage<PhieuKhoPTChiTietFlatViewRow>(page, pageSize, async (from, to) => {
      let sel = db.from(bt.view.phieuKhoChiTietFlat).select(PHIEU_PT_CHI_TIET_FLAT_SELECT, { count: 'exact' });
      if (listQuery) sel = applyChiTietPhieuKhoPTListQueryToFlatSelect(sel, listQuery, hangHoaIdsTheoDm);
      const res = await sel
        .order('ngay', { ascending: false })
        .order('so_phieu', { ascending: false })
        .order('chi_tiet_id', { ascending: false })
        .range(from, to);
      return { data: res.data as PhieuKhoPTChiTietFlatViewRow[] | null, error: res.error, count: res.count };
    }),
    getNvMap(),
  ]);
  const data = mapPhieuKhoPTChiTietFlatViewRows(pageResult.data, nvMap);
  return { data, totalCount: pageResult.totalCount, page: pageResult.page, pageSize: pageResult.pageSize };
}

export async function fetchAllPhieuKhoPTForListQueryDb(
  bt: KhoBienThe,
  listQuery: PhieuKhoPTListServerQuery,
  pageSize = 500,
  maxRows = 25000
): Promise<PhieuKhoPT[]> {
  const out: PhieuKhoPT[] = [];
  let p = 0;
  while (out.length < maxRows) {
    const { data, totalCount } = await getPhieuKhoPTPageDb(bt, p, pageSize, listQuery);
    out.push(...data);
    if (data.length === 0 || out.length >= totalCount) break;
    p += 1;
  }
  return out;
}

export async function fetchAllChiTietPhieuKhoPTForListQueryDb(
  bt: KhoBienThe,
  listQuery: ChiTietPhieuKhoPTListServerQuery,
  pageSize = 500,
  maxRows = 25000
): Promise<ChiTietPhieuKhoPTFlat[]> {
  const out: ChiTietPhieuKhoPTFlat[] = [];
  let p = 0;
  while (out.length < maxRows) {
    const { data, totalCount } = await getChiTietPhieuKhoPTPageDb(bt, p, pageSize, listQuery);
    out.push(...data);
    if (data.length === 0 || out.length >= totalCount) break;
    p += 1;
  }
  return out;
}

// ---------------------------------------------------------------------------
// HẠNG MỤC (migration 071)
// ---------------------------------------------------------------------------

/** Hạng mục đang dùng — nguồn gợi ý cho combobox gõ/chọn hạng mục trên dòng phiếu và bộ lọc. */
export async function getHangMucDangDungDb(bt: KhoBienThe): Promise<string[]> {
  const { data, error } = await db.from(bt.view.hangMucDangDung).select('hang_muc');
  if (error) throwDbError(error);
  return ((data ?? []) as { hang_muc: string | null }[])
    .map((r) => r.hang_muc?.trim() ?? '')
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'vi'));
}

/** Tham số báo cáo giá trị xuất / luân chuyển. */
export interface GiaTriXuatChuyenDbParams {
  tu: string;
  den: string;
  /** Rỗng = toàn bộ kho trong phạm vi. */
  khoIds?: string[];
}

/**
 * Giá trị xuất + luân chuyển (suy giá như báo cáo NXT) theo hạng mục, tuyến kho đi → kho đến,
 * theo kho và hàng chưa có giá. `p_trang_thai` để DB mặc định `['Đã duyệt']`.
 */
export async function getGiaTriXuatChuyenDb(
  bt: KhoBienThe,
  { tu, den, khoIds }: GiaTriXuatChuyenDbParams
): Promise<GiaTriXuatChuyen> {
  const params: Record<string, unknown> = { p_tu: tu || null, p_den: den || null };
  if (khoIds && khoIds.length > 0) {
    params.p_kho_ids = khoIds.map((s) => Number(s)).filter((n) => !Number.isNaN(n));
  }
  const { data, error } = await db.rpc(bt.rpc.giaTriXuatChuyen, params);
  if (error) throwDbError(error);
  return chuanHoaGiaTriXuatChuyen(data as GiaTriXuatChuyenRaw | null);
}
