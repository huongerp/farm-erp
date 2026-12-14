/** Xuất Excel «Tổng hợp các farm» của một ngày. */
import i18n from '../../../../lib/i18n';
import { formatYmdToDisplay } from '../../../../lib/utils';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import type { KetQuaTongHopFarm } from '../core/tong-hop-farm';

const lam2 = (n: number) => Math.round(n * 100) / 100;
const hoacTrong = (n: number | null) => (n == null ? '' : lam2(n));

export async function xuatExcelTongHopFarm(args: {
  ngay: string;
  nguongGio: number;
  ketQua: KetQuaTongHopFarm;
}): Promise<void> {
  const { ngay, nguongGio, ketQua } = args;
  const { dong, tong } = ketQua;
  const t = (k: string, o?: Record<string, unknown>) => i18n.t(k, o) as string;

  const rows: (string | number)[][] = [
    [t('tangCa.tongHop.tieuDe')],
    [t('tangCa.tongHop.nhanNgay', { ngay: formatYmdToDisplay(ngay) })],
    [],
    [
      t('tangCa.tongHop.col.farm'),
      t('tangCa.tongHop.col.tpThung15h'),
      t('tangCa.tongHop.col.buongTon'),
      t('tangCa.tongHop.col.thungThem'),
      t('tangCa.tongHop.col.quanSo'),
      t('tangCa.tongHop.col.gioDeXuat'),
      t('tangCa.tongHop.col.gioThucTe'),
      t('tangCa.tongHop.col.anh'),
      t('tangCa.tongHop.col.suatCom', { n: nguongGio }),
      t('tangCa.tongHop.col.tpDongThem'),
      t('tangCa.tongHop.col.trangThai'),
    ],
    ...dong.map((d) =>
      d.idPhieu
        ? [
            d.tenChiNhanh,
            lam2(d.tpThung15h),
            d.buongTon15h,
            d.thungDuKienThem,
            d.quanSoDeXuat,
            lam2(d.gioOtDeXuat),
            hoacTrong(d.gioOtThucTe),
            d.anh ? t(`tangCa.anh.${d.anh}`) : '',
            d.suatCom,
            hoacTrong(d.tpDongThemThucTe),
            d.trangThai ? t(`tangCa.trangThai.${d.trangThai}`) : '',
          ]
        : [d.tenChiNhanh, '', '', '', '', '', '', '', '', '', t('tangCa.tongHop.chuaCoPhieu')]
    ),
    [
      t('tangCa.tongHop.tongCong'),
      lam2(tong.tpThung15h),
      tong.buongTon15h,
      tong.thungDuKienThem,
      tong.quanSoDeXuat,
      hoacTrong(tong.gioOtDeXuatTb),
      hoacTrong(tong.gioOtThucTeTb),
      t('tangCa.tongHop.duAnh', { du: tong.soDuAnh, tong: tong.soCoPhieu }),
      tong.suatCom,
      lam2(tong.tpDongThemThucTe),
      '',
    ],
    [],
    [t('tangCa.tongHop.quyDinh', { n: nguongGio })],
  ];

  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 22 }, ...Array.from({ length: 9 }, () => ({ wch: 16 })), { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tong hop farm');
  await ghiXlsxCoBangHinh(XLSX, wb, `tang_ca_tong_hop_farm_${ngay}.xlsx`);
}
