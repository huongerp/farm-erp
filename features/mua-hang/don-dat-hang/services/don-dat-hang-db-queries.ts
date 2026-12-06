/**
 * Truy vấn đọc: danh sách, chi tiết, thống kê.
 * (Tách từ don-dat-hang-db.service.ts — file gốc là barrel re-export.)
 */
import { db, fetchAllRows, fetchTablePage, type PaginatedTableResult, throwDbError } from '../../../../lib/db';
import type { ChiTietDonDatHangFlat, DonDatHang, DonDatHangChiTiet } from '../core/types';
import { TRANG_THAI_HUY } from '../core/types';
import { getHangHoaRef, type HangHoaRefLite } from '../../../kho-van/danh-sach-hang-hoa/services/hang-hoa-service';
import type { BranchListScope } from '../../../../lib/branch-scope-query';
import { postgrestQuotedIlikePattern } from '../../../../lib/postgrest-or-ilike';
import { DM_KE_TOAN_CHUA_GAN, type DonDatHangListServerQuery } from './don-dat-hang-list-query';
import { TRANG_THAI_DON_DAT_HANG, TRANG_THAI_KEY } from '../core/constants';
import type { DonDatHangStatsByTrangThai, DonDatHangStatsSummary, StatsChartItem } from '../components/stats/useDonDatHangStats';
import type { PgFilterable } from '../../../../lib/postgrest-search';
import { ChiTietDbRow, DON_DAT_HANG_CHI_TIET_FLAT_SELECT, DonDatHangChiTietFlatViewRow, DonSummaryRow, TABLE_CHI_TIET, TABLE_DON, VIEW_DON_DAT_HANG_CHI_TIET_FLAT, VIEW_DON_DAT_HANG_SUMMARY, VIEW_DON_DAT_HANG_SUMMARY_COLUMNS, buildHangHoaLineMap, mapDonDatHangChiTietFlatViewRows, mapDonSummaryRowToDon, rowToChiTiet } from './don-dat-hang-db-mappers';

/** Toàn bộ đơn trong phạm vi xem (fallback tab Thống kê khi RPC lỗi). */
export async function getAllDonDatHangDb(scope: BranchListScope): Promise<DonDatHang[]> {
  const rows = await fetchAllRows<DonSummaryRow>((from, to) => {
    const base = db.from(VIEW_DON_DAT_HANG_SUMMARY).select(VIEW_DON_DAT_HANG_SUMMARY_COLUMNS);
    return applyDonDatHangScope(base, scope)
      .order('ngay_dat', { ascending: false })
      .order('so_po', { ascending: false })
      .range(from, to);
  });
  return rows.map((row) => mapDonSummaryRowToDon(row));
}

const DON_DAT_HANG_PAGE_SIZE_DEFAULT = 50;
const IMPOSSIBLE_NUM_ID = -2147483647;

function applyDonDatHangScope<Q extends PgFilterable>(q: Q, scope: BranchListScope): Q {
  const b = q;
  if (scope.viewAll) return b;
  const own = scope.ownEmployeeIdNum;
  if (!scope.viewByBranch) {
    if (own != null) return b.eq('id_nguoi_dat', own);
    return b.eq('id', IMPOSSIBLE_NUM_ID);
  }
  const ids = scope.allowedKhoNumericIds;
  const parts: string[] = [];
  if (own != null) parts.push(`id_nguoi_dat.eq.${own}`);
  if (ids.length > 0) {
    const inl = `(${ids.join(',')})`;
    parts.push(`id_kho_nhan.in.${inl}`);
  }
  if (parts.length === 0) return b.eq('id', IMPOSSIBLE_NUM_ID);
  return b.or(parts.join(','));
}

function applyDonDatHangListQuery<Q extends PgFilterable>(q: Q, query: DonDatHangListServerQuery): Q {
  let b = applyDonDatHangScope(q, query.scope);
  if (query.trangThaiViet.length) b = b.in('trang_thai', query.trangThaiViet);
  if (query.idNhaCungCap.length) b = b.in('id_nha_cung_cap', query.idNhaCungCap);
  if (query.idKhoNhan.length) b = b.in('id_kho_nhan', query.idKhoNhan);
  if (query.idNguoiDat.length) b = b.in('id_nguoi_dat', query.idNguoiDat);
  if (query.ngayFrom) b = b.gte('ngay_dat', query.ngayFrom);
  if (query.ngayTo) b = b.lte('ngay_dat', query.ngayTo);
  const term = (query.searchTerm ?? '').trim();
  if (term) {
    const esc = term.replace(/%/g, '\\%').replace(/_/g, '\\_');
    const pat = postgrestQuotedIlikePattern(`%${esc}%`);
    const parts = [
      `so_po.ilike.${pat}`,
      `ghi_chu.ilike.${pat}`,
      `ten_nha_cung_cap.ilike.${pat}`,
      `ten_kho_nhan.ilike.${pat}`,
      `trang_thai.ilike.${pat}`,
      `so_phieu_de_xuat_ref.ilike.${pat}`,
      `ref_ma_nha_cung_cap.ilike.${pat}`,
      `ref_ten_nha_cung_cap.ilike.${pat}`,
      `ref_ten_kho_nhan.ilike.${pat}`,
      `ref_ten_nguoi_dat.ilike.${pat}`,
      `ref_ma_nguoi_dat.ilike.${pat}`,
      `ref_ten_nguoi_duyet.ilike.${pat}`,
      `ref_ma_nguoi_duyet.ilike.${pat}`,
    ];
    if (/^\d+$/.test(term)) {
      const n = Number(term);
      if (Number.isSafeInteger(n)) parts.push(`id.eq.${n}`);
    }
    b = b.or(parts.join(','));
  }
  return b;
}

/** Tab chi tiết: cùng scope/filter danh sách + tìm thêm mã/tên hàng, ghi chú dòng. */
function applyChiTietDonDatHangFlatListQuery<Q extends PgFilterable>(q: Q, query: DonDatHangListServerQuery): Q {
  let b = applyDonDatHangScope(q, query.scope);
  if (query.trangThaiViet.length) b = b.in('trang_thai', query.trangThaiViet);
  if (query.idNhaCungCap.length) b = b.in('id_nha_cung_cap', query.idNhaCungCap);
  if (query.idKhoNhan.length) b = b.in('id_kho_nhan', query.idKhoNhan);
  if (query.idNguoiDat.length) b = b.in('id_nguoi_dat', query.idNguoiDat);
  if (query.ngayFrom) b = b.gte('ngay_dat', query.ngayFrom);
  if (query.ngayTo) b = b.lte('ngay_dat', query.ngayTo);
  if (query.phanLoai.length) b = b.in('phan_loai', query.phanLoai);
  if (query.idDanhMucKeToan.length) {
    const ids = query.idDanhMucKeToan.filter((x) => x !== DM_KE_TOAN_CHUA_GAN);
    const coChuaGan = ids.length !== query.idDanhMucKeToan.length;
    if (coChuaGan && ids.length) b = b.or(`id_danh_muc_ke_toan.is.null,id_danh_muc_ke_toan.in.(${ids.join(',')})`);
    else if (coChuaGan) b = b.is('id_danh_muc_ke_toan', null);
    else b = b.in('id_danh_muc_ke_toan', ids);
  }
  if (query.idHangHoaByProductFilters?.length) b = b.in('id_hang_hoa', query.idHangHoaByProductFilters);
  const term = (query.searchTerm ?? '').trim();
  if (term) {
    const esc = term.replace(/%/g, '\\%').replace(/_/g, '\\_');
    const pat = postgrestQuotedIlikePattern(`%${esc}%`);
    const parts = [
      `so_po.ilike.${pat}`,
      `ghi_chu.ilike.${pat}`,
      `ten_nha_cung_cap.ilike.${pat}`,
      `ten_kho_nhan.ilike.${pat}`,
      `ma_hang.ilike.${pat}`,
      `ten_hang.ilike.${pat}`,
      `chi_tiet_ghi_chu.ilike.${pat}`,
      `phan_loai.ilike.${pat}`,
      `ten_danh_muc_ke_toan.ilike.${pat}`,
      `muc_dich_su_dung.ilike.${pat}`,
      `don_vi_tinh.ilike.${pat}`,
      `trang_thai.ilike.${pat}`,
      `so_phieu_de_xuat_ref.ilike.${pat}`,
      `ref_ma_nha_cung_cap.ilike.${pat}`,
      `ref_ten_nha_cung_cap.ilike.${pat}`,
      `ref_ten_kho_nhan.ilike.${pat}`,
      `ref_ten_nguoi_dat.ilike.${pat}`,
      `ref_ma_nguoi_dat.ilike.${pat}`,
      `ref_ten_nguoi_duyet.ilike.${pat}`,
      `ref_ma_nguoi_duyet.ilike.${pat}`,
    ];
    if (/^\d+$/.test(term)) {
      const n = Number(term);
      if (Number.isSafeInteger(n)) {
        parts.push(`id.eq.${n}`, `chi_tiet_id.eq.${n}`, `id_hang_hoa.eq.${n}`);
      }
    }
    b = b.or(parts.join(','));
  }
  return b;
}

async function resolveChiTietHangHoaFilters(
  query?: DonDatHangListServerQuery
): Promise<{ query?: DonDatHangListServerQuery; hangHoaList?: HangHoaRefLite[] }> {
  const hasProductFilter =
    !!query?.idDanhMucCap1?.length ||
    !!query?.idDanhMucCap2?.length;
  if (!query || !hasProductFilter) return { query };
  const hangHoaList = await getHangHoaRef();
  const selectedCap1 = new Set(query.idDanhMucCap1.map((x) => x.trim()).filter(Boolean));
  const selectedCap2 = new Set(query.idDanhMucCap2.map((x) => x.trim()).filter(Boolean));
  const ids = hangHoaList
    .filter((h) => {
      const matchCap1 = selectedCap1.size === 0 || (h.danh_muc_cha_id != null && selectedCap1.has(h.danh_muc_cha_id));
      const matchCap2 = selectedCap2.size === 0 || (h.danh_muc_id != null && selectedCap2.has(h.danh_muc_id));
      return matchCap1 && matchCap2;
    })
    .map((h) => Number(h.id))
    .filter((id) => Number.isSafeInteger(id));
  return {
    query: {
      ...query,
      idHangHoaByProductFilters: ids.length > 0 ? ids : [IMPOSSIBLE_NUM_ID],
    },
    hangHoaList,
  };
}

const CHI_TIET_DON_DAT_HANG_PAGE_SIZE_DEFAULT = 100;

/** Một trang danh sách đơn đặt hàng (server-side). */
export async function getDonDatHangPageDb(
  page: number,
  pageSize: number = DON_DAT_HANG_PAGE_SIZE_DEFAULT,
  listQuery?: DonDatHangListServerQuery
): Promise<PaginatedTableResult<DonDatHang>> {
  const pageResult = await fetchTablePage<DonSummaryRow>(page, pageSize, async (from, to) => {
    let sel = db.from(VIEW_DON_DAT_HANG_SUMMARY).select(VIEW_DON_DAT_HANG_SUMMARY_COLUMNS, { count: 'exact' });
    if (listQuery) sel = applyDonDatHangListQuery(sel, listQuery);
    const res = await sel.order('ngay_dat', { ascending: false }).order('so_po', { ascending: false }).range(from, to);
    return { data: res.data as DonSummaryRow[] | null, error: res.error, count: res.count };
  });
  const data = pageResult.data.map((row) => mapDonSummaryRowToDon(row));
  return { data, totalCount: pageResult.totalCount, page: pageResult.page, pageSize: pageResult.pageSize };
}

export async function fetchAllDonDatHangForListQueryDb(
  listQuery: DonDatHangListServerQuery,
  pageSize = 500,
  maxRows = 25000
): Promise<DonDatHang[]> {
  const out: DonDatHang[] = [];
  let page = 0;
  while (out.length < maxRows) {
    const { data, totalCount } = await getDonDatHangPageDb(page, pageSize, listQuery);
    out.push(...data);
    if (data.length === 0 || out.length >= totalCount) break;
    page += 1;
  }
  return out;
}

/** Một trang chi tiết đơn đặt hàng phẳng (server-side). */
export async function getChiTietDonDatHangPageDb(
  page: number,
  pageSize: number = CHI_TIET_DON_DAT_HANG_PAGE_SIZE_DEFAULT,
  listQuery?: DonDatHangListServerQuery
): Promise<PaginatedTableResult<ChiTietDonDatHangFlat>> {
  const { query: effectiveQuery, hangHoaList: preloadedHangHoaList } = await resolveChiTietHangHoaFilters(listQuery);
  const pageResult = await fetchTablePage<DonDatHangChiTietFlatViewRow>(page, pageSize, async (from, to) => {
    let sel = db.from(VIEW_DON_DAT_HANG_CHI_TIET_FLAT).select(DON_DAT_HANG_CHI_TIET_FLAT_SELECT, { count: 'exact' });
    if (effectiveQuery) sel = applyChiTietDonDatHangFlatListQuery(sel, effectiveQuery);
    const res = await sel
      .order('ngay_dat', { ascending: false })
      .order('so_po', { ascending: false })
      .order('chi_tiet_id', { ascending: false })
      .range(from, to);
    return { data: res.data as DonDatHangChiTietFlatViewRow[] | null, error: res.error, count: res.count };
  });
  const hangHoaMap = pageResult.data.length > 0 ? buildHangHoaLineMap(preloadedHangHoaList ?? (await getHangHoaRef())) : {};
  const data = mapDonDatHangChiTietFlatViewRows(pageResult.data, hangHoaMap);
  return { data, totalCount: pageResult.totalCount, page: pageResult.page, pageSize: pageResult.pageSize };
}

/** Gom tối đa `maxRows` dòng chi tiết phẳng khớp `listQuery` — dùng export. */
export async function fetchAllChiTietDonDatHangForListQueryDb(
  listQuery: DonDatHangListServerQuery,
  pageSize = 500,
  maxRows = 25000
): Promise<ChiTietDonDatHangFlat[]> {
  const out: ChiTietDonDatHangFlat[] = [];
  let page = 0;
  while (out.length < maxRows) {
    const { data, totalCount } = await getChiTietDonDatHangPageDb(page, pageSize, listQuery);
    out.push(...data);
    if (data.length === 0 || out.length >= totalCount) break;
    page += 1;
  }
  return out;
}

export async function getPhanLoaiDonDatHangChiTietDb(): Promise<string[]> {
  const rows = await fetchAllRows<{ phan_loai: string | null }>((from, to) =>
    db
      .from(TABLE_CHI_TIET)
      .select('phan_loai')
      .not('phan_loai', 'is', null)
      .range(from, to)
  );
  return [...new Set(rows.map((row) => row.phan_loai?.trim()).filter((value): value is string => !!value))]
    .sort((a, b) => a.localeCompare(b));
}

export async function getDonDatHangByIdDb(id: string): Promise<DonDatHang | null> {
  const idNum = Number(id);
  if (Number.isNaN(idNum)) return null;

  const { data: row, error } = await db
    .from(VIEW_DON_DAT_HANG_SUMMARY)
    .select(VIEW_DON_DAT_HANG_SUMMARY_COLUMNS)
    .eq('id', idNum)
    .maybeSingle();
  if (error) throwDbError(error);
  if (!row) return null;

  const [ctRows, hangHoaList] = await Promise.all([
    db
      .from(TABLE_CHI_TIET)
      .select(
        'id, id_don_dat_hang, id_hang_hoa, phan_loai, muc_dich_su_dung, id_danh_muc_ke_toan, dmkt:fp_var_danh_muc_ke_toan(ten), so_luong, don_vi_tinh, don_gia, thanh_tien, ghi_chu, id_hang_hoa_nguon'
      )
      .eq('id_don_dat_hang', idNum)
      .order('id', { ascending: true })
      .then((r) => r.data ?? []),
    getHangHoaRef(),
  ]);

  const hangHoaMap = buildHangHoaLineMap(hangHoaList);

  const p = row as DonSummaryRow;
  const don = mapDonSummaryRowToDon(p);

  const chi_tiet: DonDatHangChiTiet[] = (ctRows as unknown as ChiTietDbRow[]).map((ct) => {
    const enrich = hangHoaMap[String(ct.id_hang_hoa)];
    return rowToChiTiet(ct, id, enrich);
  });
  don.chi_tiet = chi_tiet;
  return don;
}

/** Các đơn lập từ một phiếu đề xuất vật tư (section trong drawer đề xuất) — chỉ header, không kéo chi tiết. */
export async function getDonDatHangByPhieuDeXuatDb(idPhieuDeXuat: string): Promise<DonDatHang[]> {
  const idNum = Number(idPhieuDeXuat);
  if (Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from(VIEW_DON_DAT_HANG_SUMMARY)
    .select(VIEW_DON_DAT_HANG_SUMMARY_COLUMNS)
    .eq('id_phieu_de_xuat_vat_tu', idNum)
    .order('ngay_dat', { ascending: false })
    .order('so_po', { ascending: false });
  if (error) throwDbError(error);
  return ((data ?? []) as DonSummaryRow[]).map((row) => mapDonSummaryRowToDon(row));
}

type DongSoLuongDb = { id_hang_hoa: number; so_luong: number | string };
const toDongSoLuong = (rows: unknown) =>
  ((rows ?? []) as DongSoLuongDb[]).map((l) => ({ id_hang_hoa: String(l.id_hang_hoa), so_luong: Number(l.so_luong) || 0 }));

/**
 * Số lượng ĐÃ ĐẶT theo phiếu đề xuất vật tư (đặt hàng từng phần): dòng của mọi đơn lập từ phiếu,
 * trừ đơn "Hủy". `boQuaDonId`: đơn đang sửa, không tính vào chính nó.
 */
export async function getDaDatTheoPhieuDeXuatDb(
  idPhieuDeXuat: string,
  boQuaDonId?: string | null
): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idPhieuDeXuat);
  if (!idPhieuDeXuat || Number.isNaN(idNum)) return [];
  let q = db.from(TABLE_DON).select('id').eq('id_phieu_de_xuat_vat_tu', idNum).neq('trang_thai', TRANG_THAI_HUY);
  if (boQuaDonId && !Number.isNaN(Number(boQuaDonId))) q = q.neq('id', Number(boQuaDonId));
  const { data: don, error } = await q;
  if (error) throwDbError(error);
  const ids = ((don ?? []) as { id: number }[]).map((d) => d.id);
  if (ids.length === 0) return [];
  const { data, error: errCt } = await db.from(TABLE_CHI_TIET).select('id_hang_hoa, so_luong').in('id_don_dat_hang', ids);
  if (errCt) throwDbError(errCt);
  return toDongSoLuong(data);
}

/** Dòng hàng của phiếu đề xuất vật tư — nguồn để chặn đơn đặt vượt số lượng đề xuất. */
export async function getDongPhieuDeXuatVatTuDb(idPhieuDeXuat: string): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idPhieuDeXuat);
  if (!idPhieuDeXuat || Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from('fp_mh_phieu_de_xuat_vat_tu_chi_tiet')
    .select('id_hang_hoa, so_luong')
    .eq('id_phieu_de_xuat_vat_tu', idNum);
  if (error) throwDbError(error);
  return toDongSoLuong(data);
}

/** Các đơn lập từ một Đề xuất mua hàng NSC (section trong drawer đề xuất NSC) — chỉ header. */
export async function getDonDatHangByDeXuatNscDb(idDeXuat: string): Promise<DonDatHang[]> {
  const idNum = Number(idDeXuat);
  if (!idDeXuat || Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from(VIEW_DON_DAT_HANG_SUMMARY)
    .select(VIEW_DON_DAT_HANG_SUMMARY_COLUMNS)
    .eq('id_farm_de_xuat_mua_hang', idNum)
    .order('ngay_dat', { ascending: false })
    .order('so_po', { ascending: false });
  if (error) throwDbError(error);
  return ((data ?? []) as DonSummaryRow[]).map((row) => mapDonSummaryRowToDon(row));
}

/**
 * SL ĐÃ ĐẶT theo Đề xuất mua hàng NSC, tính theo HÀNG NSC (`id_hang_hoa_nguon`) vì hàng của PO thuộc
 * danh mục Mua hàng khác id. Trừ đơn "Hủy"; `boQuaDonId`: đơn đang sửa.
 */
export async function getDaDatTheoDeXuatNscDb(
  idDeXuat: string,
  boQuaDonId?: string | null
): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idDeXuat);
  if (!idDeXuat || Number.isNaN(idNum)) return [];
  let q = db.from(TABLE_DON).select('id').eq('id_farm_de_xuat_mua_hang', idNum).neq('trang_thai', TRANG_THAI_HUY);
  if (boQuaDonId && !Number.isNaN(Number(boQuaDonId))) q = q.neq('id', Number(boQuaDonId));
  const { data: don, error } = await q;
  if (error) throwDbError(error);
  const ids = ((don ?? []) as { id: number }[]).map((d) => d.id);
  if (ids.length === 0) return [];
  const { data, error: errCt } = await db
    .from(TABLE_CHI_TIET)
    .select('id_hang_hoa_nguon, so_luong')
    .in('id_don_dat_hang', ids)
    .not('id_hang_hoa_nguon', 'is', null);
  if (errCt) throwDbError(errCt);
  return ((data ?? []) as { id_hang_hoa_nguon: number; so_luong: number | string }[]).map((l) => ({
    id_hang_hoa: String(l.id_hang_hoa_nguon),
    so_luong: Number(l.so_luong) || 0,
  }));
}

/** Dòng hàng (hàng NSC) của Đề xuất mua hàng NSC — nguồn để chặn PO đặt vượt SL đề xuất. */
export async function getDongDeXuatNscDb(idDeXuat: string): Promise<{ id_hang_hoa: string; so_luong: number }[]> {
  const idNum = Number(idDeXuat);
  if (!idDeXuat || Number.isNaN(idNum)) return [];
  const { data, error } = await db
    .from('fp_farm_de_xuat_mua_hang_chi_tiet')
    .select('id_hang_hoa, so_luong')
    .eq('id_de_xuat_mua_hang', idNum);
  if (error) throwDbError(error);
  return toDongSoLuong(data);
}

/** Gọi RPC lấy số thứ tự tiếp theo cho so_po (app format: PO-YYYY- + pad). */
export async function getNextSoPoDonDatHangDb(): Promise<number> {
  const { data, error } = await db.rpc('get_next_so_po_don_dat_hang');
  if (error) throwDbError(error);
  if (typeof data === 'number' && Number.isFinite(data)) return data;
  const n = Number(data);
  return Number.isFinite(n) ? n : 1;
}

/** Kết quả Thống kê (giống computeDonDatHangStats + chip counts). */
export type DonDatHangThongKeRpcResult = {
  summary: DonDatHangStatsSummary;
  byTrangThai: DonDatHangStatsByTrangThai[];
  bySupplier: StatsChartItem[];
  byBuyer: StatsChartItem[];
  byMonth: StatsChartItem[];
  chipByTrangThai: Record<string, number>;
  chipBySupplierId: Record<string, number>;
  chipByBuyerId: Record<string, number>;
};

type RpcDonStatsJson = {
  summary: DonDatHangThongKeRpcResult['summary'];
  byTrangThai: { id: string; count: number }[];
  bySupplier: StatsChartItem[];
  byBuyer: StatsChartItem[];
  byMonth: StatsChartItem[];
  chipByTrangThai: Record<string, number>;
  chipBySupplierId: Record<string, number>;
  chipByBuyerId: Record<string, number>;
};

/** Tham số phạm vi cho rpc_don_dat_hang_stats (migration 045) — cùng luật applyDonDatHangScope. */
function phamViRpcParams(scope: BranchListScope) {
  if (scope.viewAll) return { p_gioi_han: false };
  return {
    p_gioi_han: true,
    p_kho_ids: scope.viewByBranch ? scope.allowedKhoNumericIds : [],
    p_nguoi_dat_id: scope.ownEmployeeIdNum,
  };
}

/** Gọi rpc_don_dat_hang_stats (docs/db-schema-baseline.sql). Trả null nếu RPC chưa deploy / lỗi. */
export async function fetchDonDatHangThongKeFromRpc(params: {
  dateFrom: string;
  dateTo: string;
  filterStatus: string[];
  filterSupplier: string[];
  filterBuyer: string[];
  scope: BranchListScope;
}): Promise<DonDatHangThongKeRpcResult | null> {
  const toDate = (s: string) => (s && s.trim() !== '' ? s.trim().slice(0, 10) : null);
  const pSupplier = params.filterSupplier.map((x) => Number(x)).filter((n) => !Number.isNaN(n));
  const pBuyer = params.filterBuyer.map((x) => Number(x)).filter((n) => !Number.isNaN(n));
  const { data, error } = await db.rpc('rpc_don_dat_hang_stats', {
    p_date_from: toDate(params.dateFrom),
    p_date_to: toDate(params.dateTo),
    p_trang_thai: params.filterStatus.length ? params.filterStatus : null,
    p_supplier_ids: pSupplier.length ? pSupplier : null,
    p_buyer_ids: pBuyer.length ? pBuyer : null,
    ...phamViRpcParams(params.scope),
  });
  if (error || data == null || typeof data !== 'object') return null;
  const j = data as RpcDonStatsJson;
  if (!j.summary || !Array.isArray(j.byTrangThai)) return null;
  const byTrangThai: DonDatHangStatsByTrangThai[] = TRANG_THAI_DON_DAT_HANG.map((s) => {
    const row = j.byTrangThai.find((r) => r.id === s);
    return {
      id: s,
      ten: `status.${TRANG_THAI_KEY[s]}`,
      count: row?.count ?? 0,
    };
  });
  return {
    summary: j.summary,
    byTrangThai,
    bySupplier: Array.isArray(j.bySupplier) ? j.bySupplier : [],
    byBuyer: Array.isArray(j.byBuyer) ? j.byBuyer : [],
    byMonth: Array.isArray(j.byMonth) ? j.byMonth : [],
    chipByTrangThai: j.chipByTrangThai && typeof j.chipByTrangThai === 'object' ? j.chipByTrangThai : {},
    chipBySupplierId: j.chipBySupplierId && typeof j.chipBySupplierId === 'object' ? j.chipBySupplierId : {},
    chipByBuyerId: j.chipByBuyerId && typeof j.chipByBuyerId === 'object' ? j.chipByBuyerId : {},
  };
}

/** Kết quả tổng hợp theo danh mục / phân loại cho tab Thống kê. */
export interface ChiTietCategoryStatsItem {
  id_hang_hoa: string;
  phan_loai: string | null;
  ten_danh_muc_cap1?: string;
  ten_danh_muc_cap2?: string;
  /** DM kế toán của dòng PO (migration 106); null = dòng chưa gắn. */
  ten_danh_muc_ke_toan: string | null;
  thanh_tien: number;
}

/** Lấy dữ liệu tối thiểu từ flat view để tính thống kê theo danh mục cấp 1/2 và phân loại. */
export async function fetchChiTietForCategoryStatsDb(params: {
  dateFrom?: string;
  dateTo?: string;
  filterStatus?: string[];
  filterSupplier?: string[];
  filterBuyer?: string[];
  scope: BranchListScope;
}): Promise<ChiTietCategoryStatsItem[]> {
  const rows = await fetchAllRows<{
    id_hang_hoa: number;
    phan_loai: string | null;
    ten_danh_muc_ke_toan: string | null;
    thanh_tien: number | string | null;
  }>((from, to) => {
    const base = db
      .from(VIEW_DON_DAT_HANG_CHI_TIET_FLAT)
      .select('id_hang_hoa,phan_loai,ten_danh_muc_ke_toan,thanh_tien');
    let q = applyDonDatHangScope(base, params.scope).range(from, to);
    if (params.filterStatus?.length) q = q.in('trang_thai', params.filterStatus);
    if (params.filterSupplier?.length) {
      const nums = params.filterSupplier.map(Number).filter((n) => !Number.isNaN(n));
      if (nums.length) q = q.in('id_nha_cung_cap', nums);
    }
    if (params.filterBuyer?.length) {
      const nums = params.filterBuyer.map(Number).filter((n) => !Number.isNaN(n));
      if (nums.length) q = q.in('id_nguoi_dat', nums);
    }
    if (params.dateFrom) q = q.gte('ngay_dat', params.dateFrom);
    if (params.dateTo) q = q.lte('ngay_dat', params.dateTo);
    return q;
  });

  const hangHoaList = await getHangHoaRef();
  const hangHoaMap: Record<string, { ten_danh_muc_cap1?: string; ten_danh_muc_cap2?: string }> = {};
  hangHoaList.forEach((h) => {
    hangHoaMap[h.id] = { ten_danh_muc_cap1: h.ten_danh_muc_cap1, ten_danh_muc_cap2: h.ten_danh_muc_cap2 };
  });

  return rows.map((r) => ({
    id_hang_hoa: String(r.id_hang_hoa),
    phan_loai: r.phan_loai ?? null,
    ten_danh_muc_cap1: hangHoaMap[String(r.id_hang_hoa)]?.ten_danh_muc_cap1,
    ten_danh_muc_cap2: hangHoaMap[String(r.id_hang_hoa)]?.ten_danh_muc_cap2,
    ten_danh_muc_ke_toan: r.ten_danh_muc_ke_toan ?? null,
    thanh_tien: Number(r.thanh_tien) || 0,
  }));
}

/** Chỉ id + số PO + ngày đặt — dropdown liên kết phiếu nhập ↔ đơn đặt hàng (giảm egress). */
export type DonDatHangSoPoOption = { id: string; so_po: string; ngay: string };

export async function listDonDatHangSoPoMinimalDb(limit = 2500): Promise<DonDatHangSoPoOption[]> {
  const { data, error } = await db
    .from(TABLE_DON)
    .select('id, so_po, ngay_dat')
    .order('id', { ascending: false })
    .limit(limit);
  if (error) throwDbError(error);
  return (data ?? []).map((r: { id: number; so_po: string | null; ngay_dat: string | null }) => ({
    id: String(r.id),
    so_po: r.so_po ?? '',
    ngay: r.ngay_dat ?? '',
  }));
}
