/**
 * Mục tiêu KPI theo farm × ngày hiệu lực (`fp_var_bcsc_kpi_muc_tieu`, migration 103) + tính lại phiếu đã lưu.
 * Ghi bảng cài đặt chỉ super admin (RLS `fn_la_super_admin`).
 */
import { db, throwDbError } from '../../../../lib/db';
import {
  khoangApDung,
  phamCapXuatKhauDeLuu,
  tinhLaiDongKpiPreset,
  BCSC_SO_DONG_MUC_TIEU_CAI_DAT,
  type KpiMucTieuCaiDatRow,
} from '../core/kpi-muc-tieu-cai-dat';
import { BCSC_XUAT_KHAU } from '../core/kpi-thuong-cong-thuc';
import { computeTyLeXuatKhauPct } from '../core/bcsc-kpi';
import { mucThuongTheoNgay } from '../core/muc-thuong-cai-dat';
import { docDongKpiTheoPhieu, fetchMucThuongCaiDat, ghiDongKpi, LO_ID, phieuTrongKhoang, TABLE_PHIEU, type KhoangPhieu } from './kpi-tinh-lai.service';

const TABLE_CAI_DAT = 'fp_var_bcsc_kpi_muc_tieu';
const TABLE_PHAM_CAP = 'fp_farm_bao_cao_so_che_pham_cap';

export async function fetchKpiMucTieuCaiDat(): Promise<KpiMucTieuCaiDatRow[]> {
  const { data, error } = await db
    .from(TABLE_CAI_DAT)
    .select('id,id_chi_nhanh,ap_dung_tu,muc_tieu_nang_suat,muc_tieu_loi,muc_tieu_xuat_khau,nguong_xuat_khau,pham_cap_xuat_khau')
    .order('id_chi_nhanh', { ascending: true })
    .order('ap_dung_tu', { ascending: true });
  if (error) throwDbError(error, { resource: `${TABLE_CAI_DAT}.list` });
  return (data ?? []) as KpiMucTieuCaiDatRow[];
}

type Khoang = KhoangPhieu & { idChiNhanh: number };

function khoangTheoFarm(caiDat: KpiMucTieuCaiDatRow[], idChiNhanhList: (string | number)[], apDungTu: string): Khoang[] {
  return idChiNhanhList.map((id) => {
    const n = Number(id);
    if (!Number.isFinite(n)) throw new Error(`id chi nhánh không hợp lệ: ${id}`);
    return { idChiNhanh: n, ...khoangApDung(caiDat, n, apDungTu) };
  });
}

/** Số phiếu đã lưu sẽ bị tính lại nếu lưu bản `apDungTu` cho các farm này. */
export async function demPhieuAnhHuong(
  caiDat: KpiMucTieuCaiDatRow[],
  idChiNhanhList: (string | number)[],
  apDungTu: string
): Promise<number> {
  let tong = 0;
  for (const k of khoangTheoFarm(caiDat, idChiNhanhList, apDungTu)) {
    let q = db
      .from(TABLE_PHIEU)
      .select('id', { count: 'exact', head: true })
      .eq('id_chi_nhanh', k.idChiNhanh)
      .gte('ngay', k.tu);
    if (k.denTruoc) q = q.lt('ngay', k.denTruoc);
    const { count, error } = await q;
    if (error) throwDbError(error, { resource: `${TABLE_PHIEU}.count` });
    tong += count ?? 0;
  }
  return tong;
}

export interface LuuKpiMucTieuInput {
  /** Danh sách cài đặt hiện có (để tìm mốc kế tiếp của từng farm). */
  caiDat: KpiMucTieuCaiDatRow[];
  idChiNhanhList: (string | number)[];
  /** `yyyy-mm-dd` */
  apDungTu: string;
  nangSuat: number | null;
  loi: number | null;
  /** Dòng Số lượng thùng xuất khẩu (%); null = mặc định 85 / 80. */
  xuatKhau: number | null;
  nguongXuatKhau: number | null;
  /** Phẩm cấp tính vào dòng thùng xuất khẩu; null / trùng mặc định (Nải + CP) → lưu NULL. */
  phamCapXuatKhau: string[] | null;
}

type PhamCapDb = { id_bao_cao: number; ten_pham_cap: string; so_thung: number; so_tham_chieu: number };

/** % thùng xuất khẩu theo danh sách mới cho từng phiếu trong lô (phiếu không có dòng phẩm cấp → null). */
async function tyLeXuatKhauTheoPhieu(ids: number[], phamCapXuatKhau: string[] | null): Promise<Map<string, number | null>> {
  const { data, error } = await db
    .from(TABLE_PHAM_CAP)
    .select('id_bao_cao,ten_pham_cap,so_thung,so_tham_chieu')
    .in('id_bao_cao', ids);
  if (error) throwDbError(error, { resource: `${TABLE_PHAM_CAP}.list` });
  const theoPhieu = new Map<string, PhamCapDb[]>();
  for (const r of (data ?? []) as PhamCapDb[]) {
    const key = String(r.id_bao_cao);
    const ds = theoPhieu.get(key) ?? [];
    ds.push(r);
    theoPhieu.set(key, ds);
  }
  const ra = new Map<string, number | null>();
  for (const id of ids) ra.set(String(id), computeTyLeXuatKhauPct(theoPhieu.get(String(id)) ?? [], phamCapXuatKhau));
  return ra;
}

/**
 * Lưu bản mục tiêu cho các farm (ghi đè nếu trùng ngày hiệu lực) rồi tính lại 3 dòng preset
 * (Năng suất, Lỗi, Thùng xuất khẩu) của mọi phiếu farm đó có ngày trong khoảng hiệu lực. Trả số phiếu đã tính lại.
 * Dòng thùng xuất khẩu: thực tế tính lại từ bảng phẩm cấp theo danh sách phẩm cấp XK của bản này.
 */
export async function luuKpiMucTieu(input: LuuKpiMucTieuInput): Promise<number> {
  const { caiDat, idChiNhanhList, apDungTu, nangSuat, loi, xuatKhau, nguongXuatKhau } = input;
  const phamCapXuatKhau = phamCapXuatKhauDeLuu(input.phamCapXuatKhau);
  if (nangSuat == null && loi == null && xuatKhau == null && nguongXuatKhau == null && phamCapXuatKhau == null) {
    throw new Error('Chưa nhập mục tiêu nào');
  }
  const khoang = khoangTheoFarm(caiDat, idChiNhanhList, apDungTu);
  // Đọc trước khi ghi: khoảng hiệu lực có thể trải qua nhiều mốc mức thưởng → tra theo ngày từng phiếu.
  const mucThuongCaiDat = await fetchMucThuongCaiDat();

  const banGhi = khoang.map((k) => ({
    id_chi_nhanh: k.idChiNhanh,
    ap_dung_tu: k.tu,
    muc_tieu_nang_suat: nangSuat,
    muc_tieu_loi: loi,
    muc_tieu_xuat_khau: xuatKhau,
    nguong_xuat_khau: nguongXuatKhau,
    pham_cap_xuat_khau: phamCapXuatKhau,
  }));
  const { error: eLuu } = await db
    .from(TABLE_CAI_DAT)
    .upsert(banGhi, { onConflict: 'id_chi_nhanh,ap_dung_tu' });
  if (eLuu) throwDbError(eLuu, { resource: `${TABLE_CAI_DAT}.upsert` });

  // Dòng thùng xuất khẩu luôn có mục tiêu hiệu lực (ô trống = mặc định) → luôn tính lại.
  const mucTieuTheoDong = [nangSuat, loi, xuatKhau ?? BCSC_XUAT_KHAU.mucTieuPct];
  const nguongXk = nguongXuatKhau ?? BCSC_XUAT_KHAU.nguongThucTePct;
  let soPhieu = 0;
  for (const k of khoang) {
    const phieu = await phieuTrongKhoang(k);
    soPhieu += phieu.length;
    for (let i = 0; i < phieu.length; i += LO_ID) {
      const lo = phieu.slice(i, i + LO_ID);
      const ids = lo.map((p) => p.id);
      const mucThuong = new Map(lo.map((p) => [String(p.id), mucThuongTheoNgay(mucThuongCaiDat, p.ngay)]));
      const tyLeXk = await tyLeXuatKhauTheoPhieu(ids, phamCapXuatKhau);
      const capNhat: Record<string, unknown>[] = [];
      for (const { dong: r, index } of await docDongKpiTheoPhieu(ids)) {
        if (index >= BCSC_SO_DONG_MUC_TIEU_CAI_DAT) continue;
        const key = String(r.id_bao_cao);
        const patch = tinhLaiDongKpiPreset(
          r, index, mucTieuTheoDong[index], mucThuong.get(key)!, nguongXk,
          index === 2 ? (tyLeXk.get(key) ?? null) : undefined
        );
        if (!patch) continue;
        capNhat.push({ id: r.id, id_bao_cao: r.id_bao_cao, thu_tu: r.thu_tu, ten_hang_muc: r.ten_hang_muc, ...patch });
      }
      await ghiDongKpi(capNhat);
    }
  }
  return soPhieu;
}
