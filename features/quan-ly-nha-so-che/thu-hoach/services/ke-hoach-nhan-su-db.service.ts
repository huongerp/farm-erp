/**
 * Kế hoạch nhân sự sơ chế theo ngày — DB fp_farm_ke_hoach_nhan_su_so_che (phần nhập tay)
 * + đọc nguồn tự động: kế hoạch ngày của Thu hoạch tuần, Báo cáo sơ chế và Báo cáo nhân công cùng ngày.
 */
import { db, fetchAllRows, throwDbError } from '../../../../lib/db';
import i18n from '../../../../lib/i18n';
import {
  chuanHoaGhiChuNhap,
  chuanHoaSoNhanSu,
  docTonDauPhieuTruoc,
  gopDuThuNgay,
  gopNsThucTeNgay,
  gopTonDauTuPhieuTruoc,
  tachSoLieuBcscTheoChiNhanh,
  tuanIsoCuaNgay,
  type BcscNgayNguon,
  type DongDuThuNgay,
  type DongKeHoachTuan,
  type KeHoachNhanSuNhap,
  type NsThucTeNgay,
  type PhieuCongNgay,
  type SoLieuBcscTheoChiNhanh,
  type TonDauPhieuTruoc,
} from '../core/ke-hoach-nhan-su';
import { parseIdToInt8 } from '../core/utils';

const TABLE_NHAP = 'fp_farm_ke_hoach_nhan_su_so_che';
const TABLE_THU_HOACH = 'fp_farm_thu_hoach';
const TABLE_BCSC = 'fp_farm_bao_cao_so_che';
const TABLE_BCNC = 'fp_farm_bao_cao_nhan_cong';

const COT_NHAP =
  'id,id_chi_nhanh,ten_chi_nhanh,tong_nhan_su,ns_dk_lam_viec,ns_ky_vong_sc,ns_dam_bao_so_che,ns_kho,ns_can_bo_sung,ns_du,tang_cuong_nsc,tang_cuong_lo,ghi_chu,' +
  'tg_nhap,tg_chot,nguoi_nhap:fp_var_nhan_vien!fp_farm_khnssc_nguoi_nhap_fkey(ho_va_ten),' +
  'nguoi_chot:fp_var_nhan_vien!fp_farm_khnssc_nguoi_chot_fkey(ho_va_ten)';

interface DbRowNhap {
  id: number | string;
  id_chi_nhanh: number | string;
  ten_chi_nhanh: string | null;
  tong_nhan_su: number | string | null;
  ns_dk_lam_viec: number | string | null;
  ns_ky_vong_sc: number | string | null;
  ns_dam_bao_so_che: number | string | null;
  ns_kho: number | string | null;
  ns_can_bo_sung: number | string | null;
  ns_du: number | string | null;
  tang_cuong_nsc: number | string | null;
  tang_cuong_lo: number | string | null;
  ghi_chu: string | null;
  tg_nhap: string | null;
  tg_chot: string | null;
  nguoi_nhap: { ho_va_ten: string | null } | null;
  nguoi_chot: { ho_va_ten: string | null } | null;
}

function rowNhapToModel(row: DbRowNhap): KeHoachNhanSuNhap {
  return {
    id_chi_nhanh: String(row.id_chi_nhanh),
    ten_chi_nhanh: row.ten_chi_nhanh ?? null,
    tong_nhan_su: chuanHoaSoNhanSu(row.tong_nhan_su),
    ns_dk_lam_viec: chuanHoaSoNhanSu(row.ns_dk_lam_viec),
    ns_ky_vong_sc: chuanHoaSoNhanSu(row.ns_ky_vong_sc),
    ns_dam_bao_so_che: chuanHoaSoNhanSu(row.ns_dam_bao_so_che),
    ns_kho: chuanHoaSoNhanSu(row.ns_kho),
    ns_can_bo_sung: chuanHoaSoNhanSu(row.ns_can_bo_sung),
    ns_du: chuanHoaSoNhanSu(row.ns_du),
    tang_cuong_nsc: chuanHoaSoNhanSu(row.tang_cuong_nsc),
    tang_cuong_lo: chuanHoaSoNhanSu(row.tang_cuong_lo),
    ghi_chu: row.ghi_chu ?? null,
    tg_nhap: row.tg_nhap ?? null,
    nguoi_nhap: row.nguoi_nhap?.ho_va_ten ?? null,
    tg_chot: row.tg_chot ?? null,
    nguoi_chot: row.nguoi_chot?.ho_va_ten ?? null,
  };
}

/** Phần nhập tay đã lưu của một ngày (mọi chi nhánh; phạm vi lọc ở app). */
export async function getKeHoachNhanSuNhapNgayDb(ngay: string): Promise<KeHoachNhanSuNhap[]> {
  const rows = await fetchAllRows<DbRowNhap>((from, to) =>
    db
      .from(TABLE_NHAP)
      .select(COT_NHAP)
      .eq('ngay', ngay)
      .order('id', { ascending: true })
      .range(from, to)
  );
  return rows.map(rowNhapToModel);
}

/**
 * Dự thu theo ngày của tất cả nhà sơ chế: tra phiếu Thu hoạch tuần chứa ngày đó rồi cộng đúng
 * cột thứ tương ứng. Chi nhánh chưa có phiếu tuần không có trong kết quả.
 */
export async function getDuThuNgayDb(ngay: string): Promise<DongDuThuNgay[]> {
  const { nam, tuan, thu } = tuanIsoCuaNgay(ngay);
  const cot = `ke_hoach_${thu}`;
  const rows = await fetchAllRows<DongKeHoachTuan>((from, to) =>
    db
      .from(TABLE_THU_HOACH)
      .select(`id_chi_nhanh,${cot}`)
      .eq('nam', nam)
      .eq('tuan', tuan)
      .order('id', { ascending: true })
      .range(from, to)
  );
  return gopDuThuNgay(rows, thu);
}

/**
 * Tồn đầu ngày, tổng thu hoạch, năng suất sơ chế từ Báo cáo sơ chế cùng ngày.
 * Chi nhánh chưa lập Báo cáo sơ chế hôm nay thì tồn đầu ngày lấy tồn cuối phiếu liền trước
 * (cùng chuỗi tồn với Báo cáo sơ chế, `fn_bcsc_ton_dau_ngay`) để ngày chưa có phiếu vẫn thấy tồn mang sang.
 */
export async function getBcscSoLieuNgayDb(
  ngay: string,
  idChiNhanh: readonly string[] = []
): Promise<SoLieuBcscTheoChiNhanh[]> {
  const rows = await fetchAllRows<BcscNgayNguon>((from, to) =>
    db
      .from(TABLE_BCSC)
      .select(
        `id_chi_nhanh,ct:fp_farm_bao_cao_so_che_ct(ma_chi_tieu,gia_tri),kpi:fp_farm_bao_cao_so_che_kpi(ten_hang_muc,thuc_te)`
      )
      .eq('ngay', ngay)
      .order('id', { ascending: true })
      .range(from, to)
  );
  const homNay = tachSoLieuBcscTheoChiNhanh(rows);
  const coTonDau = new Set(homNay.filter((r) => r.ton_dau_ngay != null).map((r) => r.id_chi_nhanh));
  const thieu = [...new Set(idChiNhanh.map(String))].filter((id) => !coTonDau.has(id));
  if (thieu.length === 0) return homNay;

  const truoc = (
    await Promise.all(
      thieu.map(async (id): Promise<TonDauPhieuTruoc | null> => {
        const { data, error } = await db.rpc('fn_bcsc_ton_dau_ngay', {
          p_ngay: ngay,
          p_id_chi_nhanh: Number(id),
        });
        if (error) throwDbError(error);
        const tonDau = docTonDauPhieuTruoc(data);
        return tonDau == null ? null : { id_chi_nhanh: id, ton_dau: tonDau };
      })
    )
  ).filter((x): x is TonDauPhieuTruoc => x != null);
  return gopTonDauTuPhieuTruoc(homNay, truoc);
}

/** Nhân sự thực tế đi làm (Công QĐ) theo chi nhánh từ Báo cáo nhân công cùng ngày. */
export async function getNsThucTeNgayDb(ngay: string): Promise<NsThucTeNgay[]> {
  const rows = await fetchAllRows<PhieuCongNgay>((from, to) =>
    db
      .from(TABLE_BCNC)
      .select('id_chi_nhanh,chi_tiet:fp_farm_bao_cao_nhan_cong_ct(loai_chuyen,sl_cong_ngay,sl_cong_nua)')
      .eq('ngay', ngay)
      .order('id', { ascending: true })
      .range(from, to)
  );
  return gopNsThucTeNgay(rows);
}

/** Ghi (thêm hoặc đè) các dòng nhập tay đã thay đổi theo khoá (ngày, chi nhánh). */
export async function luuKeHoachNhanSuNhapDb(
  ngay: string,
  rows: readonly KeHoachNhanSuNhap[]
): Promise<KeHoachNhanSuNhap[]> {
  if (rows.length === 0) return [];
  const payload = rows.map((r) => {
    const idChiNhanh = parseIdToInt8(r.id_chi_nhanh);
    if (idChiNhanh == null) throw new Error(i18n.t('thuHoach.validation.branchRequired'));
    const ghiChu = chuanHoaGhiChuNhap(r.ghi_chu);
    return {
      ngay,
      id_chi_nhanh: idChiNhanh,
      ten_chi_nhanh: r.ten_chi_nhanh ?? null,
      tong_nhan_su: chuanHoaSoNhanSu(r.tong_nhan_su),
      ns_dk_lam_viec: chuanHoaSoNhanSu(r.ns_dk_lam_viec),
      ns_ky_vong_sc: chuanHoaSoNhanSu(r.ns_ky_vong_sc),
      ns_dam_bao_so_che: chuanHoaSoNhanSu(r.ns_dam_bao_so_che),
      ns_kho: chuanHoaSoNhanSu(r.ns_kho),
      ns_can_bo_sung: chuanHoaSoNhanSu(r.ns_can_bo_sung),
      ns_du: chuanHoaSoNhanSu(r.ns_du),
      tang_cuong_nsc: chuanHoaSoNhanSu(r.tang_cuong_nsc),
      tang_cuong_lo: chuanHoaSoNhanSu(r.tang_cuong_lo),
      ghi_chu: ghiChu || null,
    };
  });
  const { data, error } = await db
    .from(TABLE_NHAP)
    .upsert(payload, { onConflict: 'ngay,id_chi_nhanh' })
    .select(COT_NHAP);
  if (error) throwDbError(error);
  return ((data ?? []) as unknown as DbRowNhap[]).map(rowNhapToModel);
}

export interface DongChot {
  id_chi_nhanh: string;
  tg_nhap?: string | null;
  /** Chỉ gửi khi số này tự tính: DB ghi cùng lúc chốt. */
  ns_ky_vong_sc?: number;
}

/** Chốt các dòng; `tg_nhap` là mốc đang thấy trên màn — farm sửa sau đó thì DB từ chối. */
export async function chotKeHoachNhanSuDb(
  ngay: string,
  rows: readonly DongChot[]
): Promise<void> {
  const { error } = await db.rpc('rpc_khns_chot', {
    p_ngay: ngay,
    p_dong: rows.map((r) => ({
      id_chi_nhanh: Number(r.id_chi_nhanh),
      tg_nhap: r.tg_nhap ?? null,
      ...(r.ns_ky_vong_sc == null ? null : { ns_ky_vong_sc: r.ns_ky_vong_sc }),
    })),
  });
  if (error) throwDbError(error);
}

export async function moChotKeHoachNhanSuDb(ngay: string, idChiNhanh: string): Promise<void> {
  const { error } = await db.rpc('rpc_khns_mo_chot', { p_ngay: ngay, p_id_chi_nhanh: Number(idChiNhanh) });
  if (error) throwDbError(error);
}
