/** Xuất XLSX bảng KPI giám sát tháng: sheet bảng KPI + sheet số gốc từng farm. */
import i18n from '../../../../lib/i18n';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import { tenFileAnToan } from '../../../../lib/phieu-in/ten-file';
import { MA_TIEU_CHI, NHOM_TIEU_CHI } from '../core/kpi-giam-sat';
import type { BangKpi } from '../hooks/use-kpi-giam-sat';
import { chiTietTieuChi, donViTieuChi, fmtGiaTri, fmtPct } from './dinh-dang';

export async function exportKpiGiamSatToXLSX(p: { thang: string; tenGiamSat: string; bang: BangKpi }): Promise<void> {
  const kq = p.bang.ketQua;
  if (!kq) return;
  const t = i18n.t.bind(i18n);
  const XLSX = await import('xlsx');
  const [y, m] = p.thang.split('-');
  const tenFarm = kq.idChiNhanhs.map((id) => p.bang.tenFarm[id] ?? id);
  const dongTheoMa = new Map(kq.dong.map((d) => [d.ma, d]));

  const aoa: (string | number)[][] = [
    [t('kpiGiamSat.xuat.tieuDe', { thang: `${m}/${y}`, ten: p.tenGiamSat })],
    [t('kpiGiamSat.xuat.farm', { farm: tenFarm.join(', ') })],
    [],
    [
      t('kpiGiamSat.bang.colStt'),
      t('kpiGiamSat.bang.colTieuChi'),
      t('kpiGiamSat.bang.colDonVi'),
      t('kpiGiamSat.bang.colTyTrong'),
      t('kpiGiamSat.bang.colChiTieu'),
      ...tenFarm.map((ten) => t('kpiGiamSat.bang.colThucTe', { ten })),
      t('kpiGiamSat.bang.colChung'),
      t('kpiGiamSat.bang.colHoanThanh'),
      t('kpiGiamSat.bang.colDiem'),
    ],
  ];
  for (const nhom of NHOM_TIEU_CHI) {
    const tyTrongNhom = nhom.tieuChi.reduce((s, ma) => s + (dongTheoMa.get(ma)?.tyTrong ?? 0), 0);
    aoa.push([nhom.ma, t(`kpiGiamSat.nhom.${nhom.ma}`), '', fmtPct(tyTrongNhom, 0), '', ...tenFarm.map(() => ''), '', '', fmtPct(kq.diemNhom[nhom.ma], 2)]);
    for (const ma of nhom.tieuChi) {
      const d = dongTheoMa.get(ma);
      if (!d) continue;
      aoa.push([
        MA_TIEU_CHI.indexOf(ma) + 1,
        t(`kpiGiamSat.tieuChi.${ma}`),
        donViTieuChi(ma),
        fmtPct(d.tyTrong, 0),
        fmtGiaTri(ma, d.chiTieu),
        ...d.thucTe.map((v) => fmtGiaTri(ma, v)),
        d.chung == null ? t('kpiGiamSat.bang.thieuSoLieu') : fmtGiaTri(ma, d.chung) + (d.biTruLech ? ` (${t('kpiGiamSat.bang.lech')})` : ''),
        fmtPct(d.hoanThanh, 1),
        fmtPct(d.diem, 2),
      ]);
    }
  }
  aoa.push([]);
  aoa.push([t('kpiGiamSat.bang.tong'), '', '', fmtPct(kq.dong.reduce((s, d) => s + d.tyTrong, 0), 0), '', ...tenFarm.map(() => ''), '', '', fmtPct(kq.tongDiem, 2)]);
  aoa.push([t('kpiGiamSat.bang.xepLoai'), kq.xepLoai, t('kpiGiamSat.bang.thuong', { pct: fmtPct(kq.pctThuong, 0) })]);
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = [{ wch: 6 }, { wch: 40 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, ...tenFarm.map(() => ({ wch: 14 })), { wch: 14 }, { wch: 14 }, { wch: 10 }];

  const goc: (string | number)[][] = [[t('kpiGiamSat.xuat.tieuDeGoc', { thang: `${m}/${y}`, ten: p.tenGiamSat })], [], [t('kpiGiamSat.bang.colTieuChi'), 'Farm', t('kpiGiamSat.xuat.chiTiet'), t('kpiGiamSat.xuat.giaTri')]];
  for (const ma of MA_TIEU_CHI) {
    for (const s of p.bang.soLieu) {
      for (const r of chiTietTieuChi(ma, s, p.bang.cauHinh)) {
        goc.push([t(`kpiGiamSat.tieuChi.${ma}`), p.bang.tenFarm[s.idChiNhanh] ?? s.idChiNhanh, t(`kpiGiamSat.chiTiet.${r.key}`), r.value]);
      }
    }
  }
  const sheetGoc = XLSX.utils.aoa_to_sheet(goc);
  sheetGoc['!cols'] = [{ wch: 40 }, { wch: 18 }, { wch: 36 }, { wch: 16 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'KPI_giam_sat');
  XLSX.utils.book_append_sheet(wb, sheetGoc, 'So_goc_farm');
  await ghiXlsxCoBangHinh(XLSX, wb, `${tenFileAnToan(`kpi-giam-sat-${p.thang}-${p.tenGiamSat}`)}.xlsx`);
}
