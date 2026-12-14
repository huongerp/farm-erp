/**
 * Đọc số liệu cho Báo cáo tăng ca tuần — chỉ select cột cần (giờ TC theo chuyền, số buồng sơ chế)
 * của MỘT nhà sơ chế trong một khoảng ngày. Không ghi gì; quyền đọc do RLS của hai bảng nguồn.
 */
import { db, fetchAllRows } from '../../../../lib/db';
import type { PgFilterable } from '../../../../lib/postgrest-search';
import { phamCapTongQuyDoiRow } from '../../bao-cao-so-che/core/pham-cap-derived';
import type { ChuyenTangCaInput, PhieuNhanCongTangCa, SoBuongSoCheNgay } from '../core/tong-hop-tuan';

const BCNC = 'fp_farm_bao_cao_nhan_cong';
const BCNC_CT = 'fp_farm_bao_cao_nhan_cong_ct';
const BCNC_SUB = 'fp_farm_bao_cao_nhan_cong_ct_sub';
const BCSC = 'fp_farm_bao_cao_so_che';
const BCSC_CT = 'fp_farm_bao_cao_so_che_ct';

/** Chỉ tiêu «chuối treo» trên Báo cáo sơ chế — số buồng tồn cuối ngày. */
const MA_CHUOI_TREO = 'sl_buong_ton_cuoi_ngay';

interface DbBcnc {
  ngay: string;
  [BCNC_CT]?: {
    loai_chuyen: string;
    sl_tang_ca: unknown;
    so_gio_tc: unknown;
    [BCNC_SUB]?: { loai_chi_tieu: string; sl_cong: unknown; so_gio: unknown }[];
  }[];
}

interface DbBcsc {
  ngay: string;
  [BCSC_CT]?: { ma_chi_tieu: string; gia_tri: unknown }[];
}

export interface KhoangTangCa {
  idChiNhanh: string;
  tuNgay: string;
  denNgay: string;
}

export async function fetchPhieuNhanCongTangCa({ idChiNhanh, tuNgay, denNgay }: KhoangTangCa): Promise<PhieuNhanCongTangCa[]> {
  const rows = await fetchAllRows<DbBcnc>((from, to) =>
    db
      .from(BCNC)
      .select(`ngay,${BCNC_CT}(loai_chuyen,sl_tang_ca,so_gio_tc,${BCNC_SUB}(loai_chi_tieu,sl_cong,so_gio))`)
      .eq('id_chi_nhanh', Number(idChiNhanh))
      .gte('ngay', tuNgay)
      .lte('ngay', denNgay)
      .order('id', { ascending: true })
      .range(from, to)
  );
  return rows.map((r) => ({
    ngay: String(r.ngay).slice(0, 10),
    chi_tiet: (r[BCNC_CT] ?? []).map((ct) => ({
      loai_chuyen: ct.loai_chuyen,
      sl_tang_ca: ct.sl_tang_ca,
      so_gio_tc: ct.so_gio_tc,
      sub_tang_ca: (ct[BCNC_SUB] ?? []).filter((s) => s.loai_chi_tieu === 'TANG_CA'),
    })),
  }));
}

export async function fetchSoBuongSoChe({ idChiNhanh, tuNgay, denNgay }: KhoangTangCa): Promise<SoBuongSoCheNgay[]> {
  const rows = await fetchAllRows<DbBcsc>((from, to) =>
    db
      .from(BCSC)
      .select(`ngay,${BCSC_CT}(ma_chi_tieu,gia_tri)`)
      .eq('id_chi_nhanh', Number(idChiNhanh))
      .gte('ngay', tuNgay)
      .lte('ngay', denNgay)
      .order('id', { ascending: true })
      .range(from, to)
  );
  return rows.flatMap((r) =>
    (r[BCSC_CT] ?? [])
      .filter((ct) => ct.ma_chi_tieu === MA_CHUOI_TREO)
      .map((ct) => ({ ngay: String(r.ngay).slice(0, 10), so_buong: ct.gia_tri }))
  );
}

// ─── Nhiều nhà sơ chế (tab Tổng hợp các farm, Suất cơm tháng) ────────────────────────────────

export interface PhamViChiNhanh {
  viewAll: boolean;
  allowedBranchIds: string[];
}

export interface PhieuNhanCongTheoFarm {
  id_chi_nhanh: string;
  ten_chi_nhanh: string | null;
  ngay: string;
  chi_tiet: ChuyenTangCaInput[];
}

function apPhamViChiNhanh<Q extends PgFilterable>(q: Q, p: PhamViChiNhanh): Q {
  if (p.viewAll) return q;
  const ids = p.allowedBranchIds.map(Number).filter(Number.isFinite);
  return ids.length === 0 ? q.eq('id', -1) : q.in('id_chi_nhanh', ids);
}

const SEL_BCNC_NHIEU_FARM: string = `id_chi_nhanh,ten_chi_nhanh,ngay,${BCNC_CT}(loai_chuyen,sl_tang_ca,so_gio_tc,${BCNC_SUB}(loai_chi_tieu,sl_cong,so_gio))`;

/** Giờ TC theo chuyền của mọi nhà trong phạm vi xem, trong khoảng ngày. */
export async function fetchNhanCongTangCaNhieuFarm(
  tuNgay: string,
  denNgay: string,
  p: PhamViChiNhanh
): Promise<PhieuNhanCongTheoFarm[]> {
  const rows = await fetchAllRows<DbBcnc & { id_chi_nhanh: unknown; ten_chi_nhanh: string | null }>((from, to) => {
    const base = db.from(BCNC).select(SEL_BCNC_NHIEU_FARM);
    return apPhamViChiNhanh(base, p).gte('ngay', tuNgay).lte('ngay', denNgay).order('id', { ascending: true }).range(from, to);
  });
  return rows
    .filter((r) => r.id_chi_nhanh != null)
    .map((r) => ({
      id_chi_nhanh: String(r.id_chi_nhanh),
      ten_chi_nhanh: r.ten_chi_nhanh,
      ngay: String(r.ngay).slice(0, 10),
      chi_tiet: (r[BCNC_CT] ?? []).map((ct) => ({
        loai_chuyen: ct.loai_chuyen,
        sl_tang_ca: ct.sl_tang_ca,
        so_gio_tc: ct.so_gio_tc,
        sub_tang_ca: (ct[BCNC_SUB] ?? []).filter((s) => s.loai_chi_tieu === 'TANG_CA'),
      })),
    }));
}

const BCSC_PCAP = 'fp_farm_bao_cao_so_che_pham_cap';
const SEL_BCSC_PCAP: string = `id_chi_nhanh,${BCSC_PCAP}(so_thung,so_thung_quy_doi,he_so_quy_doi)`;

/** Thùng thành phẩm quy đổi cả ngày theo id chi nhánh (Σ phẩm cấp của Báo cáo sơ chế). */
export async function fetchThungThanhPhamNgay(ngay: string, p: PhamViChiNhanh): Promise<Map<string, number>> {
  type Row = {
    id_chi_nhanh: unknown;
    [BCSC_PCAP]?: { so_thung: unknown; so_thung_quy_doi: unknown; he_so_quy_doi: unknown }[];
  };
  const rows = await fetchAllRows<Row>((from, to) => {
    const base = db.from(BCSC).select(SEL_BCSC_PCAP);
    return apPhamViChiNhanh(base, p).eq('ngay', ngay).order('id', { ascending: true }).range(from, to);
  });
  const m = new Map<string, number>();
  for (const r of rows) {
    if (r.id_chi_nhanh == null) continue;
    const pc = r[BCSC_PCAP] ?? [];
    if (pc.length === 0) continue;
    const k = String(r.id_chi_nhanh);
    const tong = pc.reduce(
      (s, x) =>
        s +
        phamCapTongQuyDoiRow({
          so_thung: Number(x.so_thung) || 0,
          so_thung_quy_doi: Number(x.so_thung_quy_doi) || 0,
          he_so_quy_doi: x.he_so_quy_doi == null ? null : Number(x.he_so_quy_doi),
        } as Parameters<typeof phamCapTongQuyDoiRow>[0]),
      0
    );
    m.set(k, (m.get(k) ?? 0) + tong);
  }
  return m;
}
