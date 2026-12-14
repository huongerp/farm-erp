/** Xuất Excel «Suất cơm tăng ca tháng» (kèm hàng ký). */
import i18n from '../../../../lib/i18n';
import { formatDateTime } from '../../../../lib/utils';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import type { NgaySuatCom } from '../core/types';
import type { DongSuatComFarm } from '../hooks/use-tong-hop-tang-ca';

/** Đơn giá của cả tháng: một mức → số; nhiều mức → 'nhieu'; không ngày nào có suất → null. */
export function donGiaMotMuc(ngay: NgaySuatCom[]): number | 'nhieu' | null {
  const muc = new Set(ngay.filter((d) => d.suat > 0).map((d) => d.donGia));
  if (muc.size === 0) return null;
  if (muc.size === 1) return [...muc][0];
  return 'nhieu';
}

export async function xuatExcelSuatComThang(args: {
  thang: string;
  ngays: string[];
  cot: DongSuatComFarm[];
}): Promise<void> {
  const { thang, ngays, cot } = args;
  const t = (k: string, o?: Record<string, unknown>) => i18n.t(k, o) as string;
  const [y, m] = thang.split('-');
  const thuCua = (d: string) => {
    const [yy, mm, dd] = d.split('-').map(Number);
    return t(`tangCa.thu.${(new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay() + 6) % 7}`);
  };

  const tongNgay = ngays.map((_, i) => cot.reduce((s, c) => s + (c.ngay[i]?.suat ?? 0), 0));
  const tongSuat = cot.reduce((s, c) => s + c.tongSuat, 0);
  const tongTien = cot.reduce((s, c) => s + c.tongTien, 0);

  const rows: (string | number)[][] = [
    [t('tangCa.suatCom.tieuDe')],
    [t('tangCa.suatCom.nhanThang', { thang: `${m}/${y}` })],
    [],
    [t('tangCa.col.ngay'), t('tangCa.col.thu'), ...cot.map((c) => c.tenChiNhanh), t('tangCa.suatCom.tongSuatNgay')],
    ...ngays.map((d, i) => [
      `${d.slice(8, 10)}/${d.slice(5, 7)}`,
      thuCua(d),
      ...cot.map((c) => c.ngay[i]?.suat ?? 0),
      tongNgay[i],
    ]),
    [t('tangCa.suatCom.tongSuat'), '', ...cot.map((c) => c.tongSuat), tongSuat],
    [
      t('tangCa.suatCom.donGia'),
      '',
      ...cot.map((c) => {
        const g = donGiaMotMuc(c.ngay);
        return g === 'nhieu' ? t('tangCa.suatCom.nhieuMuc') : (g ?? '');
      }),
      '',
    ],
    [t('tangCa.suatCom.thanhTien'), '', ...cot.map((c) => c.tongTien), tongTien],
    [
      t('tangCa.suatCom.trangThaiChot'),
      '',
      ...cot.map((c) =>
        c.daChot && c.tgChot ? t('tangCa.suatCom.daChotLuc', { luc: formatDateTime(c.tgChot) }) : t('tangCa.suatCom.chuaChot')
      ),
      '',
    ],
    [],
    [],
    [t('tangCa.suatCom.nguoiLap'), t('tangCa.suatCom.quanLy'), t('tangCa.suatCom.keToan'), t('tangCa.suatCom.giamDoc')],
    [t('tangCa.suatCom.kyGhiRoHoTen'), t('tangCa.suatCom.kyGhiRoHoTen'), t('tangCa.suatCom.kyGhiRoHoTen'), t('tangCa.suatCom.kyGhiRoHoTen')],
  ];

  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 18 }, { wch: 10 }, ...cot.map(() => ({ wch: 16 })), { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Suat com ${m}-${y}`);
  await ghiXlsxCoBangHinh(XLSX, wb, `suat_com_tang_ca_${thang}.xlsx`);
}
