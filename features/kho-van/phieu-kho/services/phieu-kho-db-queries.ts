/**
 * Truy vấn đọc: danh sách, chi tiết, thống kê.
 * (Tách từ phieu-kho-db.service.ts — file gốc là barrel re-export.)
 */
import { db, fetchAllRows, fetchTablePage, type PaginatedTableResult, throwDbError } from '../../../../lib/db';
import type { PhieuKho, PhieuKhoChiTiet, LoaiPhieuKho, ChiTietPhieuKhoFlat } from '../core/types';
import { TRANG_THAI_KHONG_DUYET } from '../core/constants';
import { getKhoRef } from '../../danh-sach-kho/services/kho-service';
import { getDoiTacRef } from '../../danh-sach-doi-tac/services/doi-tac-service';
import { getHangHoaRef } from '../../danh-sach-hang-hoa/services/hang-hoa-service';
import { getEmployeesRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import type { BranchListScope } from '../../../../lib/branch-scope-query';
import { postgrestQuotedIlikePattern } from '../../../../lib/postgrest-or-ilike';
import type { ChiTietPhieuKhoListServerQuery, PhieuKhoListServerQuery } from './phieu-kho-list-query';
import type { PgFilterable } from '../../../../lib/postgrest-search';
import { ChiTietDbRow, PHIEU_KHO_CHI_TIET_FLAT_SELECT, PHIEU_KHO_CHI_TIET_ROW_SELECT, PHIEU_KHO_HEADER_ROW_SELECT, PHIEU_KHO_SUMMARY_SELECT, PhieuKhoChiTietFlatViewRow, PhieuKhoDbRow, PhieuKhoSummaryRow, TABLE_CHI_TIET, TABLE_PHIEU, VIEW_PHIEU_KHO_CHI_TIET_FLAT, VIEW_PHIEU_KHO_SUMMARY, getChiTietEnrichmentMaps, mapPhieuKhoChiTietFlatViewRows, mapPhieuKhoSummaryRowToPhieu, rowToChiTiet, rowToPhieu } from './phieu-kho-db-mappers';

/** Dòng lịch sử nhập/xuất/chuyển theo hàng hóa. */
export interface LichSuNhapXuatRow {
  id_phieu_kho: string;
  id_chi_tiet: string;
  /** Hàng hóa của dòng chi tiết — partition luỹ kế tồn theo kho. */
  id_hang_hoa: string;
  so_phieu: string;
  ngay: string;
  loai: LoaiPhieuKho;
  so_luong: number;
  don_vi_tinh?: string;
  ghi_chu?: string;
  ten_kho?: string;
  ten_kho_den?: string;
  /** Kho nguồn trên phiếu (fp_mh_phieu_kho.kho_id) — dùng lọc theo kho. */
  kho_id: string;
  kho_den_id?: string | null;
  /** Thời gian tạo phiếu — ưu tiên hiển thị thay cho chỉ có ngày chứng từ. */
  tg_tao?: string | null;
}

/** Dòng lịch sử theo kho (có thêm ma_hang, ten_hang). */
export interface LichSuNhapXuatByKhoRow extends LichSuNhapXuatRow {
  ma_hang?: string;
  ten_hang?: string;
}

/** Lấy số phiếu tiếp theo theo loại (Option B: RPC dùng bảng counter). Gọi khi tạo phiếu mới. */
export async function getNextSoPhieuDb(loai: LoaiPhieuKho): Promise<string> {
  const { data, error } = await db.rpc('get_next_so_phieu', { p_loai: loai });
  if (error) throwDbError(error);
  if (typeof data !== 'string') throw new Error('get_next_so_phieu did not return string');
  return data;
}

export async function getAllPhieuKhoDb(): Promise<PhieuKho[]> {
  const rows = await fetchAllRows<PhieuKhoSummaryRow>((from, to) =>
    db
      .from(VIEW_PHIEU_KHO_SUMMARY)
      .select(PHIEU_KHO_SUMMARY_SELECT)
      .order('ngay', { ascending: false })
      .order('so_phieu', { ascending: false })
      .range(from, to)
  );
  return rows.map((row) => mapPhieuKhoSummaryRowToPhieu(row));
}

export async function getPhieuKhoByIdDb(id: string): Promise<PhieuKho | null> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) return null;
  const { data: row, error } = await db
    .from(TABLE_PHIEU)
    .select(PHIEU_KHO_HEADER_ROW_SELECT)
    .eq('id', idNum)
    .maybeSingle();
  if (error) throwDbError(error);
  if (!row) return null;

  const [khoList, doiTacList, employees, ctRows, hangHoaList] = await Promise.all([
    getKhoRef(),
    getDoiTacRef(),
    getEmployeesRef(),
    db
      .from(TABLE_CHI_TIET)
      .select(PHIEU_KHO_CHI_TIET_ROW_SELECT)
      .eq('id_phieu_kho', idNum)
      .order('id', { ascending: true })
      .then((r) => r.data ?? []),
    getHangHoaRef(),
  ]);
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => { khoMap[k.id] = k.ten_kho; });
  const doiTacMap: Record<string, string> = {};
  doiTacList.forEach((d) => { doiTacMap[d.id] = d.ten_ncc; });
  const nvMap: Record<string, string> = {};
  employees.forEach((e) => { nvMap[e.id] = e.ho_ten; });
  const hangHoaMap: Record<string, { ma_hang: string; ten_danh_muc?: string }> = {};
  hangHoaList.forEach((h) => { hangHoaMap[h.id] = { ma_hang: h.ma_hang ?? h.ma_hang_hoa ?? '', ten_danh_muc: h.ten_danh_muc }; });

  const p = row as PhieuKhoDbRow;
  let soPoDon: string | undefined;
  if (p.id_don_dat_hang != null) {
    const { data: dh } = await db
      .from('fp_mh_don_dat_hang')
      .select('so_po')
      .eq('id', p.id_don_dat_hang)
      .maybeSingle();
    const raw = (dh as { so_po?: string | null } | null)?.so_po;
    if (raw != null && String(raw).trim() !== '') soPoDon = String(raw).trim();
  }
  let maPhieuChiPhi: string | undefined;
  if (p.id_chi_phi_tai_san != null) {
    const { data: cp } = await db
      .from('fp_ts_chi_phi_tai_san')
      .select('ma_phieu')
      .eq('id', p.id_chi_phi_tai_san)
      .maybeSingle();
    const raw = (cp as { ma_phieu?: string | null } | null)?.ma_phieu;
    if (raw != null && String(raw).trim() !== '') maPhieuChiPhi = String(raw).trim();
  }
  const ten_kho = khoMap[String(p.kho_id)] ?? p.ten_kho ?? undefined;
  const ten_kho_den = p.kho_den_id != null ? (khoMap[String(p.kho_den_id)] ?? p.ten_kho_den ?? undefined) : undefined;
  const ten_nha_cung_cap = p.id_nha_cung_cap != null ? doiTacMap[String(p.id_nha_cung_cap)] : undefined;
  const ten_khach_hang = p.id_khach_hang != null ? doiTacMap[String(p.id_khach_hang)] : undefined;
  const ten_nguoi_tao = p.nguoi_tao_id != null ? nvMap[String(p.nguoi_tao_id)] : undefined;
  const ten_nguoi_duyet = p.id_nguoi_duyet != null ? nvMap[String(p.id_nguoi_duyet)] : undefined;
  const phieu = rowToPhieu(p, { ten_kho, ten_kho_den, ten_nha_cung_cap, ten_khach_hang, ten_nguoi_tao, ten_nguoi_duyet, so_po_don_dat_hang: soPoDon, ma_phieu_chi_phi_tai_san: maPhieuChiPhi });

  const chi_tiet: PhieuKhoChiTiet[] = (ctRows as ChiTietDbRow[]).map((ct) => {
    const h = hangHoaMap[String(ct.id_hang_hoa)];
    return rowToChiTiet(ct, id, { ma_hang: h?.ma_hang, ten_danh_muc: h?.ten_danh_muc });
  });
  phieu.chi_tiet = chi_tiet;
  phieu.tong_so_dong = chi_tiet.length;
  phieu.tong_so_luong = chi_tiet.reduce((s, c) => s + (Number(c.so_luong) || 0), 0);
  phieu.tong_tien = chi_tiet.reduce((s, c) => s + (Number(c.thanh_tien) || 0), 0);
  return phieu;
}

export async function getPhieuKhoByDoiTacDb(idDoiTac: string, loaiDoiTac: 'nha_cung_cap' | 'khach_hang'): Promise<PhieuKho[]> {
  const idNum = Number(idDoiTac);
  if (Number.isNaN(idNum)) return [];
  const loaiDb: LoaiPhieuKho = loaiDoiTac === 'nha_cung_cap' ? 'nhập' : 'xuất';
  const col = loaiDoiTac === 'nha_cung_cap' ? 'id_nha_cung_cap' : 'id_khach_hang';
  const { data, error } = await db
    .from(VIEW_PHIEU_KHO_SUMMARY)
    .select(PHIEU_KHO_SUMMARY_SELECT)
    .eq('loai', loaiDb)
    .eq(col, idNum)
    .order('ngay', { ascending: false })
    .order('so_phieu', { ascending: false });
  if (error) throwDbError(error);
  const rows = (data ?? []) as PhieuKhoSummaryRow[];
  return rows.map((row) => mapPhieuKhoSummaryRowToPhieu(row));
}

/**
 * Phiếu xuất vật tư lập từ một phiếu chi phí tài sản (section «Vật tư xuất kho» trong drawer chi phí),
 * kèm dòng hàng (một request nhờ embed). Đọc bảng gốc vì view summary chưa có id_chi_phi_tai_san.
 */
export async function getPhieuKhoByChiPhiTaiSanDb(idChiPhi: string): Promise<PhieuKho[]> {
  const idNum = Number(idChiPhi);
  if (!idChiPhi || Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from(TABLE_PHIEU)
    .select(`${PHIEU_KHO_HEADER_ROW_SELECT}, chi_tiet:${TABLE_CHI_TIET}(${PHIEU_KHO_CHI_TIET_ROW_SELECT})`)
    .eq('loai', 'xuất')
    .eq('id_chi_phi_tai_san', idNum)
    .order('ngay', { ascending: false })
    .order('so_phieu', { ascending: false });
  if (error) throwDbError(error);
  return ((data ?? []) as unknown as (PhieuKhoDbRow & { chi_tiet?: ChiTietDbRow[] })[]).map((row) => {
    const phieu = rowToPhieu(row);
    const idStr = String(row.id);
    const chi_tiet = [...(row.chi_tiet ?? [])].sort((a, b) => a.id - b.id).map((ct) => rowToChiTiet(ct, idStr));
    phieu.chi_tiet = chi_tiet;
    phieu.tong_so_dong = chi_tiet.length;
    phieu.tong_so_luong = chi_tiet.reduce((s, c) => s + (Number(c.so_luong) || 0), 0);
    phieu.tong_tien = chi_tiet.reduce((s, c) => s + (Number(c.thanh_tien) || 0), 0);
    return phieu;
  });
}

/** Phiếu nhập kho lập theo một đơn đặt hàng (section "Phiếu nhập kho" trong drawer đơn). */
export async function getPhieuKhoByDonDatHangDb(idDonDatHang: string): Promise<PhieuKho[]> {
  const idNum = Number(idDonDatHang);
  if (Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from(VIEW_PHIEU_KHO_SUMMARY)
    .select(PHIEU_KHO_SUMMARY_SELECT)
    .eq('loai', 'nhập')
    .eq('id_don_dat_hang', idNum)
    .order('ngay', { ascending: false })
    .order('so_phieu', { ascending: false });
  if (error) throwDbError(error);
  const rows = (data ?? []) as PhieuKhoSummaryRow[];
  return rows.map((row) => mapPhieuKhoSummaryRowToPhieu(row));
}

type DongSoLuongDb = { id_hang_hoa: number; so_luong: number | string };
const toDongSoLuong = (rows: unknown) =>
  ((rows ?? []) as DongSoLuongDb[]).map((l) => ({ id_hang_hoa: String(l.id_hang_hoa), so_luong: Number(l.so_luong) || 0 }));

/**
 * Số lượng ĐÃ NHẬP theo đơn đặt hàng (nhập kho từng phần): dòng của mọi phiếu nhập trỏ về đơn,
 * trừ phiếu "Không duyệt". `boQuaPhieuId`: phiếu đang sửa, không tính vào chính nó.
 */
export async function getDaNhapTheoDonDatHangDb(
  idDonDatHang: string,
  boQuaPhieuId?: string | null
): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idDonDatHang);
  if (!idDonDatHang || Number.isNaN(idNum)) return [];
  let q = db
    .from(TABLE_PHIEU)
    .select('id')
    .eq('id_don_dat_hang', idNum)
    .eq('loai', 'nhập')
    .neq('trang_thai', TRANG_THAI_KHONG_DUYET);
  if (boQuaPhieuId && !Number.isNaN(Number(boQuaPhieuId))) q = q.neq('id', Number(boQuaPhieuId));
  const { data: phieu, error } = await q;
  if (error) throwDbError(error);
  const ids = ((phieu ?? []) as { id: number }[]).map((p) => p.id);
  if (ids.length === 0) return [];
  const { data, error: errCt } = await db.from(TABLE_CHI_TIET).select('id_hang_hoa, so_luong').in('id_phieu_kho', ids);
  if (errCt) throwDbError(errCt);
  return toDongSoLuong(data);
}

/** Dòng hàng của đơn đặt hàng — nguồn để chặn phiếu nhập vượt số lượng đặt. */
export async function getDongDonDatHangDb(idDonDatHang: string): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idDonDatHang);
  if (!idDonDatHang || Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from('fp_mh_don_dat_hang_chi_tiet')
    .select('id_hang_hoa, so_luong')
    .eq('id_don_dat_hang', idNum);
  if (error) throwDbError(error);
  return toDongSoLuong(data);
}

/** @deprecated Dùng getChiTietPhieuKhoPageDb — tải ~19k dòng gây egress lớn. */
export async function getChiTietPhieuKhoAllDb(): Promise<ChiTietPhieuKhoFlat[]> {
  console.warn(
    '[phieu-kho] getChiTietPhieuKhoAllDb is deprecated — use paginated getChiTietPhieuKhoPageDb'
  );
  return [];
}

const IMPOSSIBLE_NUM_ID = -2147483647;

function applyScopePhieuKhoSummary<Q extends PgFilterable>(q: Q, scope: BranchListScope): Q {
  const b = q;
  if (scope.viewAll) return b;
  const own = scope.ownEmployeeIdNum;
  if (!scope.viewByBranch) {
    if (own != null) return b.eq('nguoi_tao_id', own);
    return b.eq('id', IMPOSSIBLE_NUM_ID);
  }
  const ids = scope.allowedKhoNumericIds;
  const parts: string[] = [];
  if (own != null) parts.push(`nguoi_tao_id.eq.${own}`);
  if (ids.length > 0) {
    const inl = `(${ids.join(',')})`;
    parts.push(`kho_id.in.${inl}`);
    parts.push(`kho_den_id.in.${inl}`);
  }
  if (parts.length === 0) return b.eq('id', IMPOSSIBLE_NUM_ID);
  return b.or(parts.join(','));
}

function applyScopePhieuKhoChiTietFlat<Q extends PgFilterable>(q: Q, scope: BranchListScope): Q {
  const b = q;
  if (scope.viewAll) return b;
  const own = scope.ownEmployeeIdNum;
  if (!scope.viewByBranch) {
    if (own != null) return b.eq('phieu_nguoi_tao_id', own);
    return b.eq('phieu_id', IMPOSSIBLE_NUM_ID);
  }
  const ids = scope.allowedKhoNumericIds;
  const parts: string[] = [];
  if (own != null) parts.push(`phieu_nguoi_tao_id.eq.${own}`);
  if (ids.length > 0) {
    const inl = `(${ids.join(',')})`;
    parts.push(`kho_id.in.${inl}`);
    parts.push(`kho_den_id.in.${inl}`);
  }
  if (parts.length === 0) return b.eq('phieu_id', IMPOSSIBLE_NUM_ID);
  return b.or(parts.join(','));
}

function applyPhieuKhoListQueryToSummarySelect<Q extends PgFilterable>(q: Q, query: PhieuKhoListServerQuery): Q {
  let b = applyScopePhieuKhoSummary(q, query.scope);
  b = b.eq('loai', query.loaiDb);
  if (query.trangThaiViet.length) b = b.in('trang_thai', query.trangThaiViet);
  if (query.khoIds.length) b = b.in('kho_id', query.khoIds);
  if (query.khoDenIds.length) b = b.in('kho_den_id', query.khoDenIds);
  if (query.ngayFrom) b = b.gte('ngay', query.ngayFrom);
  if (query.ngayTo) b = b.lte('ngay', query.ngayTo);
  if (query.nguoiTaoIds.length) b = b.in('nguoi_tao_id', query.nguoiTaoIds);
  if (query.nguoiDuyetIds.length) b = b.in('id_nguoi_duyet', query.nguoiDuyetIds);
  if (query.doiTacColumn && query.doiTacIds.length) b = b.in(query.doiTacColumn, query.doiTacIds);
  const term = (query.searchTerm ?? '').trim();
  if (term) {
    const esc = term.replace(/%/g, '\\%').replace(/_/g, '\\_');
    const pat = postgrestQuotedIlikePattern(`%${esc}%`);
    b = b.or(`so_phieu.ilike.${pat},mo_ta.ilike.${pat},ten_kho.ilike.${pat},ten_kho_den.ilike.${pat},ref_so_po_don_dat_hang.ilike.${pat}`);
  }
  return b;
}

function applyChiTietPhieuKhoListQueryToFlatSelect<Q extends PgFilterable>(q: Q, query: ChiTietPhieuKhoListServerQuery): Q {
  let b = applyScopePhieuKhoChiTietFlat(q, query.scope);
  if (query.loaiDb.length) b = b.in('loai', query.loaiDb);
  if (query.trangThaiViet.length) b = b.in('trang_thai', query.trangThaiViet);
  if (query.khoIds.length) b = b.in('kho_id', query.khoIds);
  if (query.khoDenIds.length) b = b.in('kho_den_id', query.khoDenIds);
  if (query.ngayFrom) b = b.gte('ngay', query.ngayFrom);
  if (query.ngayTo) b = b.lte('ngay', query.ngayTo);
  if (query.nguoiTaoIds.length) b = b.in('phieu_nguoi_tao_id', query.nguoiTaoIds);
  if (query.nguoiDuyetIds.length) b = b.in('id_nguoi_duyet', query.nguoiDuyetIds);
  if (query.doiTacIds.length) {
    const inl = `(${query.doiTacIds.join(',')})`;
    b = b.or(`id_nha_cung_cap.in.${inl},id_khach_hang.in.${inl}`);
  }
  if (query.maHangIds.length) b = b.in('id_hang_hoa', query.maHangIds);
  if (query.tenHangIds.length) b = b.in('id_hang_hoa', query.tenHangIds);
  const term = (query.searchTerm ?? '').trim();
  if (term) {
    const esc = term.replace(/%/g, '\\%').replace(/_/g, '\\_');
    const pat = postgrestQuotedIlikePattern(`%${esc}%`);
    b = b.or(`so_phieu.ilike.${pat},ten_hang_hoa.ilike.${pat},pham_cap.ilike.${pat},mo_ta.ilike.${pat},ghi_chu.ilike.${pat},so_po_don_dat_hang.ilike.${pat}`);
  }
  return b;
}

const CHI_TIET_PHIEU_KHO_PAGE_SIZE_DEFAULT = 100;

/** Một trang chi tiết phiếu kho phẳng (server-side). */
export async function getChiTietPhieuKhoPageDb(
  page: number,
  pageSize: number = CHI_TIET_PHIEU_KHO_PAGE_SIZE_DEFAULT,
  listQuery?: ChiTietPhieuKhoListServerQuery
): Promise<PaginatedTableResult<ChiTietPhieuKhoFlat>> {
  const [pageResult, maps] = await Promise.all([
    fetchTablePage<PhieuKhoChiTietFlatViewRow>(page, pageSize, async (from, to) => {
      let sel = db.from(VIEW_PHIEU_KHO_CHI_TIET_FLAT).select(PHIEU_KHO_CHI_TIET_FLAT_SELECT, { count: 'exact' });
      if (listQuery) sel = applyChiTietPhieuKhoListQueryToFlatSelect(sel, listQuery);
      const res = await sel
        .order('ngay', { ascending: false })
        .order('so_phieu', { ascending: false })
        .order('chi_tiet_id', { ascending: false })
        .range(from, to);
      return { data: res.data as PhieuKhoChiTietFlatViewRow[] | null, error: res.error, count: res.count };
    }),
    getChiTietEnrichmentMaps(),
  ]);
  const data = mapPhieuKhoChiTietFlatViewRows(pageResult.data, maps.khoMap, maps.doiTacMap, maps.nvMap);
  return { data, totalCount: pageResult.totalCount, page: pageResult.page, pageSize: pageResult.pageSize };
}

const LICH_SU_NHAP_XUAT_MAX_ROWS = 500;

export async function getLichSuNhapXuatByHangHoaDb(id_hang_hoa: string): Promise<LichSuNhapXuatRow[]> {
  const idHhNum = Number(id_hang_hoa);
  if (Number.isNaN(idHhNum)) return [];
  const { data: ctRows } = await db
    .from(TABLE_CHI_TIET)
    .select(PHIEU_KHO_CHI_TIET_ROW_SELECT)
    .eq('id_hang_hoa', idHhNum)
    .order('id', { ascending: false })
    .limit(LICH_SU_NHAP_XUAT_MAX_ROWS);
  if (!ctRows?.length) return [];
  const phieuIds = [...new Set((ctRows as ChiTietDbRow[]).map((c) => c.id_phieu_kho))];
  const { data: phieuRows } = await db.from(TABLE_PHIEU).select(PHIEU_KHO_HEADER_ROW_SELECT).in('id', phieuIds);
  if (!phieuRows?.length) return [];
  const khoList = await getKhoRef();
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => { khoMap[k.id] = k.ten_kho; });
  const phieuById = new Map<number, PhieuKhoDbRow>();
  (phieuRows as PhieuKhoDbRow[]).forEach((p) => phieuById.set(p.id, p));
  const rows: LichSuNhapXuatRow[] = (ctRows as ChiTietDbRow[]).map((ct) => {
    const p = phieuById.get(ct.id_phieu_kho);
    return {
      id_phieu_kho: String(ct.id_phieu_kho),
      id_chi_tiet: String(ct.id),
      id_hang_hoa: String(ct.id_hang_hoa),
      so_phieu: p?.so_phieu ?? '',
      ngay: p?.ngay ?? '',
      loai: (p?.loai as LoaiPhieuKho) ?? 'nhập',
      so_luong: Number(ct.so_luong),
      don_vi_tinh: ct.don_vi_tinh ?? undefined,
      ghi_chu: ct.ghi_chu ?? undefined,
      ten_kho: p ? (khoMap[String(p.kho_id)] ?? p.ten_kho ?? undefined) : undefined,
      ten_kho_den: p?.kho_den_id != null ? (khoMap[String(p.kho_den_id)] ?? p.ten_kho_den ?? undefined) : undefined,
      kho_id: p != null ? String(p.kho_id) : '',
      kho_den_id: p?.kho_den_id != null ? String(p.kho_den_id) : null,
      tg_tao: p?.tg_tao ?? null,
    };
  });
  return rows.sort((a, b) => {
    const byNgay = (b.ngay || '').localeCompare(a.ngay || '');
    if (byNgay !== 0) return byNgay;
    const byTg = (b.tg_tao || '').localeCompare(a.tg_tao || '');
    if (byTg !== 0) return byTg;
    const byPhieu = (b.so_phieu || '').localeCompare(a.so_phieu || '');
    if (byPhieu !== 0) return byPhieu;
    return (b.id_chi_tiet || '').localeCompare(a.id_chi_tiet || '');
  });
}

export async function getLichSuNhapXuatByKhoDb(id_kho: string): Promise<LichSuNhapXuatByKhoRow[]> {
  const idKhoNum = Number(id_kho);
  if (Number.isNaN(idKhoNum)) return [];
  const { data: phieuRows } = await db
    .from(TABLE_PHIEU)
    .select(PHIEU_KHO_HEADER_ROW_SELECT)
    .or(`kho_id.eq.${idKhoNum},kho_den_id.eq.${idKhoNum}`)
    .order('ngay', { ascending: false })
    .limit(200);
  if (!phieuRows?.length) return [];
  const phieuIds = (phieuRows as PhieuKhoDbRow[]).map((p) => p.id);
  const { data: ctRows } = await db
    .from(TABLE_CHI_TIET)
    .select(PHIEU_KHO_CHI_TIET_ROW_SELECT)
    .in('id_phieu_kho', phieuIds)
    .order('id', { ascending: false })
    .limit(LICH_SU_NHAP_XUAT_MAX_ROWS);
  if (!ctRows?.length) return [];
  const hangHoaList = await getHangHoaRef();
  const hangHoaMap: Record<string, { ma_hang: string; ten_hang: string }> = {};
  hangHoaList.forEach((h) => { hangHoaMap[h.id] = { ma_hang: h.ma_hang ?? '', ten_hang: h.ten_hang ?? '' }; });
  const phieuById = new Map<number, PhieuKhoDbRow>();
  (phieuRows as PhieuKhoDbRow[]).forEach((p) => phieuById.set(p.id, p));
  const khoList = await getKhoRef();
  const khoMap: Record<string, string> = {};
  khoList.forEach((k) => { khoMap[k.id] = k.ten_kho; });

  const rows: LichSuNhapXuatByKhoRow[] = (ctRows as ChiTietDbRow[]).map((ct) => {
    const p = phieuById.get(ct.id_phieu_kho);
    const h = hangHoaMap[String(ct.id_hang_hoa)];
    return {
      id_phieu_kho: String(ct.id_phieu_kho),
      id_chi_tiet: String(ct.id),
      id_hang_hoa: String(ct.id_hang_hoa),
      so_phieu: p?.so_phieu ?? '',
      ngay: p?.ngay ?? '',
      loai: (p?.loai as LoaiPhieuKho) ?? 'nhập',
      so_luong: Number(ct.so_luong),
      don_vi_tinh: ct.don_vi_tinh ?? undefined,
      ghi_chu: ct.ghi_chu ?? undefined,
      ten_kho: p ? (khoMap[String(p.kho_id)] ?? p.ten_kho ?? undefined) : undefined,
      ten_kho_den: p?.kho_den_id != null ? (khoMap[String(p.kho_den_id)] ?? p.ten_kho_den ?? undefined) : undefined,
      kho_id: p != null ? String(p.kho_id) : '',
      kho_den_id: p?.kho_den_id != null ? String(p.kho_den_id) : null,
      tg_tao: p?.tg_tao ?? null,
      ma_hang: h?.ma_hang,
      ten_hang: h?.ten_hang ?? ct.ten_hang_hoa ?? undefined,
    };
  });
  return rows.sort((a, b) => {
    const byNgay = (b.ngay || '').localeCompare(a.ngay || '');
    if (byNgay !== 0) return byNgay;
    const byTg = (b.tg_tao || '').localeCompare(a.tg_tao || '');
    if (byTg !== 0) return byTg;
    const byPhieu = (b.so_phieu || '').localeCompare(a.so_phieu || '');
    if (byPhieu !== 0) return byPhieu;
    return (b.id_chi_tiet || '').localeCompare(a.id_chi_tiet || '');
  });
}

/** Một trang danh sách phiếu kho (server-side pagination). */
export async function getPhieuKhoPageDb(
  page: number,
  pageSize: number,
  listQuery?: PhieuKhoListServerQuery
): Promise<PaginatedTableResult<PhieuKho>> {
  const pageResult = await fetchTablePage<PhieuKhoSummaryRow>(page, pageSize, async (from, to) => {
    let sel = db.from(VIEW_PHIEU_KHO_SUMMARY).select(PHIEU_KHO_SUMMARY_SELECT, { count: 'exact' });
    if (listQuery) sel = applyPhieuKhoListQueryToSummarySelect(sel, listQuery);
    const res = await sel
      .order('ngay', { ascending: false })
      .order('so_phieu', { ascending: false })
      .range(from, to);
    return { data: (res.data ?? null) as PhieuKhoSummaryRow[] | null, error: res.error, count: res.count };
  });
  const data = pageResult.data.map((row) => mapPhieuKhoSummaryRowToPhieu(row));
  return { data, totalCount: pageResult.totalCount, page: pageResult.page, pageSize: pageResult.pageSize };
}

/** Gom tối đa `maxRows` phiếu khớp `listQuery` (lặp trang server) — dùng export. */
export async function fetchAllPhieuKhoForListQueryDb(
  listQuery: PhieuKhoListServerQuery,
  pageSize = 500,
  maxRows = 25000
): Promise<PhieuKho[]> {
  const out: PhieuKho[] = [];
  let page = 0;
  while (out.length < maxRows) {
    const { data, totalCount } = await getPhieuKhoPageDb(page, pageSize, listQuery);
    out.push(...data);
    if (data.length === 0 || out.length >= totalCount) break;
    page += 1;
  }
  return out;
}

/** Gom tối đa `maxRows` dòng chi tiết phẳng khớp `listQuery` — dùng export. */
export async function fetchAllChiTietPhieuKhoForListQueryDb(
  listQuery: ChiTietPhieuKhoListServerQuery,
  pageSize = 500,
  maxRows = 25000
): Promise<ChiTietPhieuKhoFlat[]> {
  const out: ChiTietPhieuKhoFlat[] = [];
  let page = 0;
  while (out.length < maxRows) {
    const { data, totalCount } = await getChiTietPhieuKhoPageDb(page, pageSize, listQuery);
    out.push(...data);
    if (data.length === 0 || out.length >= totalCount) break;
    page += 1;
  }
  return out;
}
