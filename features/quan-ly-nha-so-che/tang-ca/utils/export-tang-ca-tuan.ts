/** Xuất Excel Báo cáo tăng ca tuần của một nhà sơ chế: bảng theo ngày + nhật ký các tuần. */
import i18n from '../../../../lib/i18n';
import { formatYmdToDisplay } from '../../../../lib/utils';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import type { TuanFarm } from '../../danh-gia-dau-vao/core/types';
import type { DongTuanTangCa, KetQuaTuanTangCa } from '../core/tong-hop-tuan';

const lam1 = (n: number) => Math.round(n * 100) / 100;

export async function xuatExcelTangCaTuan(args: {
  tenFarm: string;
  tuan: TuanFarm;
  tuanHienTai: TuanFarm;
  ketQuaTuan: KetQuaTuanTangCa;
  nhatKy: DongTuanTangCa[];
}): Promise<void> {
  const { tenFarm, tuan, tuanHienTai, ketQuaTuan, nhatKy } = args;
  const t = (k: string, o?: Record<string, unknown>) => i18n.t(k, o) as string;
  const { dong, tong } = ketQuaTuan;
  const nhanTuan = t('tangCa.tuan.nhanTuan', {
    tuan: tuan.tuan,
    nam: tuan.nam,
    tu: formatYmdToDisplay(dong[0].ngay),
    den: formatYmdToDisplay(dong[6].ngay),
  });

  const rows: (string | number)[][] = [
    [`${t('page.quanLyNhaSoChe.modules.tangCa')} — ${tenFarm}`],
    [nhanTuan],
    [],
    [t('tangCa.tuan.bang1')],
    [
      t('tangCa.col.thu'),
      t('tangCa.col.ngay'),
      t('tangCa.col.soNguoiNsc'),
      t('tangCa.col.gioNsc'),
      t('tangCa.col.gioQl'),
      t('tangCa.col.gioNs'),
      t('tangCa.col.tongGio'),
      t('tangCa.col.chuoiTreo'),
    ],
    ...dong.map((d) => [
      t(`tangCa.thu.${d.thuIndex}`),
      formatYmdToDisplay(d.ngay),
      d.soNguoiNsc,
      lam1(d.gioNsc),
      lam1(d.gioQl),
      lam1(d.gioNs),
      lam1(d.tongGio),
      d.chuoiTreo,
    ]),
    [
      t('tangCa.tuan.tongCongTuan'),
      '',
      tong.soNguoiNsc,
      lam1(tong.gioNsc),
      lam1(tong.gioQl),
      lam1(tong.gioNs),
      lam1(tong.tongGio),
      tong.chuoiTreo,
    ],
    [],
    [t('tangCa.tuan.bang2')],
    [
      t('tangCa.col.tuan'),
      t('tangCa.col.tuNgay'),
      t('tangCa.col.denNgay'),
      t('tangCa.col.tongGioNsc'),
      t('tangCa.col.tongGioQl'),
      t('tangCa.col.tongGioNs'),
      t('tangCa.col.tongChuoiTreo'),
    ],
    ...nhatKy.map((w) => [
      `${t('tangCa.col.tuan')} ${w.tuan.tuan}${
        w.tuan.nam === tuanHienTai.nam && w.tuan.tuan === tuanHienTai.tuan ? ` ${t('tangCa.tuan.hienTai')}` : ''
      }`,
      formatYmdToDisplay(w.tuNgay),
      formatYmdToDisplay(w.denNgay),
      lam1(w.gioNsc),
      lam1(w.gioQl),
      lam1(w.gioNs),
      w.chuoiTreo,
    ]),
    [],
    [t('tangCa.tuan.ghiChu')],
  ];

  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Tuan ${tuan.tuan}`);
  const slug = tenFarm.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '_');
  await ghiXlsxCoBangHinh(XLSX, wb, `tang_ca_${slug}_tuan_${tuan.tuan}_${tuan.nam}.xlsx`);
}
