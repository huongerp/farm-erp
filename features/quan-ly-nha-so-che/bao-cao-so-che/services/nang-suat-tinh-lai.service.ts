/**
 * Ghi lại dòng KPI «Năng suất sơ chế» của Báo cáo sơ chế ĐÃ LƯU khi giờ chờ chuối đã duyệt thay đổi (migration 162).
 * Thưởng vượt và Kế hoạch nhân sự đọc năng suất từ dòng đã lưu, không tính sống như màn chi tiết.
 * Ghi KPI cần admin module Báo cáo sơ chế (migration 155) — người duyệt phiếu chờ (super admin / cấp bậc 1) luôn có.
 */
import { addCalendarDaysIso } from '../../bao-cao-nhan-cong/core/form-mappers';
import { getBaoCaoNhanCongTheoNgayDb } from '../../bao-cao-nhan-cong/services/bao-cao-nhan-cong-db.service';
import { khoaNgayNha } from '../../tang-ca/core/cho-chuoi';
import { fetchGioTruDaDuyet } from '../../tang-ca/services/cho-chuoi.service';
import { computeBaoCaoSoCheKpis } from '../core/bcsc-kpi';
import { dongNangSuatTinhLai, mucTieuKpiTheoNgay } from '../core/kpi-muc-tieu-cai-dat';
import { mucThuongTheoNgay } from '../core/muc-thuong-cai-dat';
import { sumPhamCapDisplayTotals } from '../core/pham-cap-derived';
import { getBaoCaoSoCheByIdDb } from './bao-cao-so-che-db.service';
import { fetchKpiMucTieuCaiDat } from './kpi-muc-tieu.service';
import { docDongKpiTheoPhieu, fetchMucThuongCaiDat, ghiDongKpi, phieuTrongKhoang } from './kpi-tinh-lai.service';

/** Trả `true` nếu có ghi lại; `false` khi ngày đó chưa có Báo cáo sơ chế / Báo cáo nhân công (lưu sau sẽ tự tính đúng). */
export async function tinhLaiNangSuatNgay(idChiNhanh: string, ngay: string): Promise<boolean> {
  const [phieu] = await phieuTrongKhoang({ idChiNhanh: Number(idChiNhanh), tu: ngay, denTruoc: addCalendarDaysIso(ngay, 1) });
  if (!phieu) return false;
  const [bcsc, bcncs, gioTru, mucTieuCaiDat, mucThuongCaiDat, dongKpi] = await Promise.all([
    getBaoCaoSoCheByIdDb(String(phieu.id)),
    getBaoCaoNhanCongTheoNgayDb(ngay, false, [idChiNhanh]),
    fetchGioTruDaDuyet({ idChiNhanh, tuNgay: ngay, denNgay: ngay }),
    fetchKpiMucTieuCaiDat(),
    fetchMucThuongCaiDat(),
    docDongKpiTheoPhieu([phieu.id]),
  ]);
  const dong = dongKpi.find((d) => d.index === 0)?.dong;
  if (!bcsc || !bcncs[0] || !dong) return false;
  const tong = sumPhamCapDisplayTotals(bcsc.pham_cap ?? []);
  const kpis = computeBaoCaoSoCheKpis(
    tong.so_thung_quy_doi,
    bcncs[0],
    tong.tong_kg,
    bcsc.tong_luong,
    gioTru.get(khoaNgayNha(ngay, idChiNhanh)) ?? 0
  );
  const patch = dongNangSuatTinhLai(
    dong,
    kpis.nsThungGioCong,
    mucTieuKpiTheoNgay(mucTieuCaiDat, idChiNhanh, ngay)?.nangSuat ?? null,
    mucThuongTheoNgay(mucThuongCaiDat, ngay)
  );
  if (!patch) return false;
  await ghiDongKpi([{ id: dong.id, id_bao_cao: dong.id_bao_cao, thu_tu: dong.thu_tu, ten_hang_muc: dong.ten_hang_muc, ...patch }]);
  return true;
}
