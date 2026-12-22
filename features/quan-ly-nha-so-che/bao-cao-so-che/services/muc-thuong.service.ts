/**
 * Mức thưởng KPI theo mốc ngày (`fp_var_bcsc_muc_thuong`, migration 152) + tính lại thưởng phiếu đã lưu.
 * Ghi bảng cài đặt chỉ super admin (RLS `fn_la_super_admin`).
 */
import { db, throwDbError } from '../../../../lib/db';
import { mucTieuKpiTheoNgay } from '../core/kpi-muc-tieu-cai-dat';
import { BCSC_XUAT_KHAU } from '../core/kpi-thuong-cong-thuc';
import {
  khoangMucThuong,
  mucThuongTheoNgay,
  tinhLaiThuongTheoMuc,
  type MucThuongCaiDatRow,
  type MucThuongSo,
} from '../core/muc-thuong-cai-dat';
import { fetchKpiMucTieuCaiDat } from './kpi-muc-tieu.service';
import { docDongKpiTheoPhieu, ghiDongKpi, LO_ID, phieuTrongKhoang, TABLE_MUC, TABLE_PHIEU } from './kpi-tinh-lai.service';

/** Số phiếu đã lưu (mọi nhà sơ chế) sẽ bị tính lại thưởng nếu lưu mốc `tuNgay`. */
export async function demPhieuTheoMucThuong(caiDat: MucThuongCaiDatRow[], tuNgay: string): Promise<number> {
  const k = khoangMucThuong(caiDat, tuNgay);
  let q = db.from(TABLE_PHIEU).select('id', { count: 'exact', head: true }).gte('ngay', k.tu);
  if (k.denTruoc) q = q.lt('ngay', k.denTruoc);
  const { count, error } = await q;
  if (error) throwDbError(error, { resource: `${TABLE_PHIEU}.count` });
  return count ?? 0;
}

export interface LuuMucThuongInput {
  /** Các mốc hiện có (để tìm mốc kế tiếp). */
  caiDat: MucThuongCaiDatRow[];
  /** `yyyy-mm-dd` */
  tuNgay: string;
  muc: MucThuongSo;
}

/**
 * Lưu mốc (ghi đè nếu trùng ngày) rồi tính lại 3 cột thưởng của mọi phiếu trong khoảng hiệu lực, từ thực tế +
 * mục tiêu đã lưu trên phiếu. Chỉ ghi dòng có số đổi. Trả số phiếu trong khoảng.
 */
export async function luuMucThuong({ caiDat, tuNgay, muc }: LuuMucThuongInput): Promise<number> {
  const khoang = khoangMucThuong(caiDat, tuNgay);
  const kpiMucTieu = await fetchKpiMucTieuCaiDat();
  const { error } = await db.from(TABLE_MUC).upsert([{ tu_ngay: khoang.tu, ...muc }], { onConflict: 'tu_ngay' });
  if (error) throwDbError(error, { resource: `${TABLE_MUC}.upsert` });

  const mucMoi = mucThuongTheoNgay([{ tu_ngay: khoang.tu, ...muc }], khoang.tu);
  const phieu = await phieuTrongKhoang(khoang);
  for (let i = 0; i < phieu.length; i += LO_ID) {
    const lo = phieu.slice(i, i + LO_ID);
    const nguongXk = new Map(
      lo.map((p) => [
        String(p.id),
        mucTieuKpiTheoNgay(kpiMucTieu, p.id_chi_nhanh, p.ngay)?.nguongXuatKhau ?? BCSC_XUAT_KHAU.nguongThucTePct,
      ])
    );
    const capNhat: Record<string, unknown>[] = [];
    for (const { dong: r, index } of await docDongKpiTheoPhieu(lo.map((p) => p.id))) {
      const patch = tinhLaiThuongTheoMuc(r, index, mucMoi, nguongXk.get(String(r.id_bao_cao)));
      if (!patch) continue;
      if (
        Number(r.thuong_ql) === patch.thuong_ql &&
        Number(r.thuong_nhom_tia) === patch.thuong_nhom_tia &&
        Number(r.thuong_nhom_cp) === patch.thuong_nhom_cp
      ) {
        continue;
      }
      capNhat.push({ id: r.id, id_bao_cao: r.id_bao_cao, thu_tu: r.thu_tu, ten_hang_muc: r.ten_hang_muc, ...patch });
    }
    await ghiDongKpi(capNhat);
  }
  return phieu.length;
}
