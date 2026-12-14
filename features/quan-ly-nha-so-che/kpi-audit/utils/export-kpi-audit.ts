/** Xuất XLSX bảng KPI audit tháng: sheet bảng KPI + sheet nhật ký lượt audit. */
import i18n from '../../../../lib/i18n';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import { tenFileAnToan } from '../../../../lib/phieu-in/ten-file';
import { formatDateTime, formatYmdToDisplay } from '../../../../lib/utils';
import { MA_KPI, NHOM_KPI, tongHopNhatKy } from '../core/kpi-audit';
import type { BangKpiAudit } from '../hooks/use-kpi-audit';
import { fmtGiaTriKpi, fmtPct, fmtSo, fmtThucDat, soKpi, trangThaiLech } from '../utils/dinh-dang';

export async function exportKpiAuditToXLSX(p: { thang: string; tenNv: string; bang: BangKpiAudit }): Promise<void> {
  const kq = p.bang.ketQua;
  if (!kq) return;
  const t = i18n.t.bind(i18n);
  const XLSX = await import('xlsx');
  const [y, m] = p.thang.split('-');
  const dong = new Map(kq.dong.map((d) => [d.ma, d]));
  const d = p.bang.dauBang;

  const aoa: (string | number)[][] = [
    [t('kpiAudit.tieuDe')],
    [t('kpiAudit.phuDe')],
    [],
    [t('kpiAudit.bang.hoTen'), d?.hoTen ?? p.tenNv, '', t('kpiAudit.bang.maNv'), d?.maAudit ?? ''],
    [t('kpiAudit.bang.kyDanhGia'), t('kpiAudit.bang.kyDanhGiaGiaTri', { thang: `${m}/${y}` }), '', t('kpiAudit.bang.ngayChot'), p.bang.chot ? formatDateTime(p.bang.chot.tgChot) : t('kpiAudit.chuaChot')],
    [t('kpiAudit.bang.phamVi'), (d?.phamVi ?? []).join(', '), '', t('kpiAudit.bang.quanLy'), d?.quanLy ?? ''],
    [],
    [
      t('kpiAudit.bang.colMa'),
      t('kpiAudit.bang.colChiSo'),
      t('kpiAudit.bang.colCongThuc'),
      t('kpiAudit.bang.colDonVi'),
      t('kpiAudit.bang.colChiTieu'),
      t('kpiAudit.bang.colThucDat'),
      t('kpiAudit.bang.colTrongSo'),
      t('kpiAudit.bang.colDiem'),
    ],
  ];
  for (const nhom of NHOM_KPI) {
    const tyTrongNhom = nhom.kpi.reduce((s, ma) => s + (dong.get(ma)?.tyTrong ?? 0), 0);
    aoa.push([t('kpiAudit.bang.nhomTieuDe', { ma: nhom.ma, ten: t(`kpiAudit.nhom.${nhom.ma}`), pct: fmtPct(tyTrongNhom, 0) }), '', '', '', '', '', fmtPct(tyTrongNhom, 0), fmtPct(kq.diemNhom[nhom.ma], 2)]);
    for (const ma of nhom.kpi) {
      const k = dong.get(ma);
      if (!k) continue;
      aoa.push([
        t('kpiAudit.bang.maKpi', { so: String(soKpi(ma, MA_KPI)).padStart(2, '0') }),
        t(`kpiAudit.kpi.${ma}.ten`),
        t(`kpiAudit.kpi.${ma}.congThuc`),
        t(`kpiAudit.kpi.${ma}.donVi`),
        fmtGiaTriKpi(ma, k.chiTieu),
        fmtThucDat(k) + (k.ghiChu ? ` (${t(`kpiAudit.ghiChu.${k.ghiChu}`)})` : ''),
        fmtPct(k.tyTrong, 0),
        fmtPct(k.diem, 2),
      ]);
    }
  }
  aoa.push([]);
  aoa.push([t('kpiAudit.bang.tong'), '', '', '', '', '', fmtPct(kq.dong.reduce((s, k) => s + k.tyTrong, 0), 0), fmtPct(kq.tongDiem, 2)]);
  aoa.push([t('kpiAudit.bang.xepLoaiTheoDiem'), kq.xepLoaiTheoDiem]);
  aoa.push([t('kpiAudit.bang.xepLoaiCuoi'), kq.xepLoai, t('kpiAudit.bang.pctThuong'), fmtPct(kq.pctThuong, 0)]);
  for (const ly of kq.lyDoTutHang) aoa.push([t('kpiAudit.bang.lyDoTutHang'), t(`kpiAudit.lyDo.${ly}`, { nguong: fmtPct(p.bang.cauHinh.capaToiThieuHangB, 0) })]);
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = [{ wch: 16 }, { wch: 44 }, { wch: 56 }, { wch: 12 }, { wch: 10 }, { wch: 22 }, { wch: 10 }, { wch: 14 }];

  const nguong = p.bang.cauHinh.nguongLechDiem;
  const nk: (string | number)[][] = [
    [t('kpiAudit.nhatKy.tieuDeSheet')],
    [],
    [
      t('kpiAudit.nhatKy.colStt'),
      t('kpiAudit.nhatKy.colNgay'),
      t('kpiAudit.nhatKy.colCoSo'),
      t('kpiAudit.nhatKy.colHinhThuc'),
      t('kpiAudit.nhatKy.colDiemAudit'),
      t('kpiAudit.nhatKy.colDiemTaiKiem'),
      t('kpiAudit.nhatKy.colDoLech'),
      t('kpiAudit.nhatKy.colDu20Muc'),
      t('kpiAudit.nhatKy.colSoLoi'),
      t('kpiAudit.nhatKy.colCoBangChung'),
      t('kpiAudit.nhatKy.colDongDungHan'),
      t('kpiAudit.nhatKy.colLoiLap'),
      t('kpiAudit.nhatKy.colGhiChu'),
    ],
  ];
  p.bang.luot.forEach((l, i) => {
    const tl = trangThaiLech(l, nguong);
    nk.push([
      i + 1,
      formatYmdToDisplay(l.ngay),
      p.bang.tenChiNhanh[l.idChiNhanh] ?? l.idChiNhanh,
      t(`kpiAudit.nhatKy.hinhThuc.${l.hinhThuc}`),
      l.diemAudit,
      l.diemTaiKiem ?? t('kpiAudit.nhatKy.chuaTaiKiem'),
      tl.lech == null ? '' : fmtSo(tl.lech, 1) + (tl.boSot ? ` (${t('kpiAudit.nhatKy.boSotNt')})` : ''),
      l.du20Muc && l.guiBcDungHan ? '✓' : '✗',
      l.soLoi,
      l.soLoiCoBangChung,
      l.soLoiDongDungHan,
      l.soLoiLapLai,
      l.ghiChu,
    ]);
  });
  const th = tongHopNhatKy(p.bang.luot, nguong);
  nk.push([
    t('kpiAudit.nhatKy.tongHop'),
    '',
    '',
    '',
    fmtSo(th.tbDiemAudit, 1),
    fmtSo(th.tbDiemTaiKiem, 1),
    fmtSo(th.tbDoLech, 1),
    '',
    th.tongLoi,
    th.tongLoiBangChung,
    th.tongLoiDongDungHan,
    th.tongLoiLapLai,
    th.tongLoi > 0 ? t('kpiAudit.nhatKy.capaDungHan', { pct: fmtPct(th.tongLoiDongDungHan / th.tongLoi, 1) }) : '',
  ]);
  const sheetNk = XLSX.utils.aoa_to_sheet(nk);
  sheetNk['!cols'] = [{ wch: 6 }, { wch: 12 }, { wch: 24 }, { wch: 10 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 30 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, t('kpiAudit.xuat.sheetKpi'));
  XLSX.utils.book_append_sheet(wb, sheetNk, t('kpiAudit.xuat.sheetNhatKy'));
  await ghiXlsxCoBangHinh(XLSX, wb, `${tenFileAnToan(`kpi-audit-${p.thang}-${p.tenNv}`)}.xlsx`);
}
