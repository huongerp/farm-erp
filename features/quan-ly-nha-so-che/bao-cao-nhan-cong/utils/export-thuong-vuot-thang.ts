/** Xuất XLSX bảng thưởng vượt thùng tháng (sheet tổng theo người + chi tiết từng ngày) và bảng một ngày. */
import i18n from '../../../../lib/i18n';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import { tenFileAnToan } from '../../../../lib/phieu-in/ten-file';
import { formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { tongThuongThang } from '../core/chot-thuong-thang';
import { chuoiKhoangHeSo, tongBangNgay, type CaiDatThuongVuot, type DongThuongNgay, type DongThuongThang } from '../core/thuong-vuot-thung';

const r2 = (v: number) => Math.round(v * 100) / 100;
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });

/**
 * Dòng «Quỹ thưởng vượt tháng» (tab, bản in, Excel). Tháng có hơn một đơn giá (đổi mốc cài đặt giữa tháng)
 * → bỏ phần «× đơn giá» vì không còn một đơn giá chung.
 */
export function chuoiDongQuyThang(tong: { thung: number; truocKi: number }, donGia: number, nhieuDonGia = false): string {
  const thung = formatNumberVN(tong.thung, { maxFractionDigits: 2 });
  const tien = formatNumberVN(Math.round(tong.truocKi));
  return nhieuDonGia
    ? i18n.t('baoCaoNhanCong.vuot.dongQuyThangNhieuGia', { thung, tien })
    : i18n.t('baoCaoNhanCong.vuot.dongQuyThang', { thung, donGia: formatNumberVN(donGia), tien });
}

export async function exportThuongVuotThangToXLSX(p: {
  ds: readonly DongThuongThang[];
  thang: string;
  tenNhaSoChe: string;
  caiDat: CaiDatThuongVuot;
  nhieuDonGia?: boolean;
}): Promise<void> {
  const t = i18n.t.bind(i18n);
  const XLSX = await import('xlsx');
  const [y, m] = p.thang.split('-');
  const tieuDe = t('baoCaoNhanCong.vuot.tieuDeXuat', { thang: `${m}/${y}`, nhaSoChe: p.tenNhaSoChe });
  const ghiChu = t('baoCaoNhanCong.vuot.ghiChuThang', {
    nguongPct: formatNumberVN(p.caiDat.nguongPct, { maxFractionDigits: 2 }),
    donGia: formatNumberVN(p.caiDat.donGia),
    donGiaGioCong: formatNumberVN(p.caiDat.donGiaGioCong),
    donGiaGioTc: formatNumberVN(p.caiDat.donGiaGioTc),
  });
  const tenChuyen = (d: DongThuongThang) => d.chuyen.map((l) => t(`baoCaoNhanCong.chuyen.${l}`)).join(', ');

  const tong = tongThuongThang(p.ds);
  const sheetTong = XLSX.utils.aoa_to_sheet([
    [tieuDe],
    [ghiChu],
    [chuoiDongQuyThang(tong, p.caiDat.donGia, p.nhieuDonGia)],
    [],
    [
      t('baoCaoNhanCong.vuot.colStt'),
      t('baoCaoNhanCong.nsNhom.colHoTen'),
      t('baoCaoNhanCong.vuot.colViTri'),
      t('baoCaoNhanCong.nsNhom.colChuyen'),
      t('baoCaoNhanCong.vuot.colLuong'),
      t('baoCaoNhanCong.vuot.colTienTc'),
      t('baoCaoNhanCong.vuot.colSoNgay'),
      t('baoCaoNhanCong.vuot.colGioTinh'),
      t('baoCaoNhanCong.vuot.colHsChuyen'),
      t('baoCaoNhanCong.vuot.colHsNhom'),
      t('baoCaoNhanCong.vuot.colTruocKi'),
      t('baoCaoNhanCong.vuot.colKi'),
      t('baoCaoNhanCong.vuot.colThuong'),
      t('baoCaoNhanCong.vuot.colTongThuNhap'),
    ],
    ...p.ds.map((d, i) => [
      i + 1,
      d.ho_ten,
      d.vi_tri ?? '',
      tenChuyen(d),
      d.luong,
      d.tienTc,
      d.soNgay,
      r2(d.gioCong),
      chuoiKhoangHeSo(d.ngay, 'heSoChuyen', fmt2),
      chuoiKhoangHeSo(d.ngay, 'heSoNhom', fmt2),
      Math.round(d.tienTruocKi),
      d.ki,
      d.tien,
      d.tongThuNhap,
    ]),
    [
      t('baoCaoNhanCong.nsNhom.tong'),
      '',
      '',
      '',
      tong.luong,
      tong.tienTc,
      '',
      r2(tong.gio),
      '',
      '',
      Math.round(tong.truocKi),
      '',
      tong.tien,
      tong.tongThuNhap,
    ],
  ]);
  sheetTong['!cols'] = [{ wch: 5 }, { wch: 26 }, { wch: 20 }, { wch: 34 }, { wch: 14 }, { wch: 14 }, { wch: 8 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 6 }, { wch: 14 }, { wch: 14 }];

  const sheetNgay = XLSX.utils.aoa_to_sheet([
    [tieuDe],
    [],
    [
      t('baoCaoNhanCong.nsNhom.colHoTen'),
      t('baoCaoNhanCong.vuot.colNgay'),
      t('baoCaoNhanCong.nsNhom.colChuyen'),
      t('baoCaoNhanCong.nsNhom.colNhom'),
      t('baoCaoNhanCong.vuot.colHsChuyen'),
      t('baoCaoNhanCong.vuot.colHsNhom'),
      t('baoCaoNhanCong.vuot.colGioTinh'),
      t('baoCaoNhanCong.vuot.colLuong'),
      t('baoCaoNhanCong.vuot.colTienTc'),
      t('baoCaoNhanCong.vuot.colTruocKi'),
    ],
    ...p.ds.flatMap((d) =>
      d.ngay.map((n) => [
        d.ho_ten,
        formatYmdToDisplay(n.ngay),
        t(`baoCaoNhanCong.chuyen.${n.loai_chuyen}`),
        n.soNhom,
        n.heSoChuyen ?? '',
        n.heSoNhom ?? '',
        r2(n.gioCong),
        Math.round(n.luong ?? 0),
        Math.round(n.tienTc ?? 0),
        Math.round(n.tien),
      ])
    ),
  ]);
  sheetNgay['!cols'] = [{ wch: 26 }, { wch: 12 }, { wch: 34 }, { wch: 7 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheetTong, 'Thuong_vuot_thang');
  XLSX.utils.book_append_sheet(wb, sheetNgay, 'Chi_tiet_ngay');
  await ghiXlsxCoBangHinh(XLSX, wb, `${tenFileAnToan(`thuong-vuot-${p.thang}-${p.tenNhaSoChe}`)}.xlsx`);
}

/** Bảng một ngày (chế độ «Ngày» của tab): lương, tiền TC, thưởng vượt trước Ki, tổng. */
export async function exportThuongVuotNgayToXLSX(p: {
  ds: readonly DongThuongNgay[];
  ngay: string;
  tenNhaSoChe: string;
  caiDat: CaiDatThuongVuot;
}): Promise<void> {
  const t = i18n.t.bind(i18n);
  const XLSX = await import('xlsx');
  const tong = tongBangNgay(p.ds);
  const viec = (d: DongThuongNgay) =>
    d.viec.map((v) => `${t(`baoCaoNhanCong.chuyen.${v.loai_chuyen}`)} · ${t('baoCaoNhanCong.nsNhom.nhomN', { n: v.soNhom })}`).join('; ');
  const sheet = XLSX.utils.aoa_to_sheet([
    [t('baoCaoNhanCong.vuot.tieuDeXuatNgay', { ngay: formatYmdToDisplay(p.ngay), nhaSoChe: p.tenNhaSoChe })],
    [
      t('baoCaoNhanCong.vuot.ghiChuNgay', {
        donGiaGioCong: formatNumberVN(p.caiDat.donGiaGioCong),
        donGiaGioTc: formatNumberVN(p.caiDat.donGiaGioTc),
      }),
    ],
    [
      t('baoCaoNhanCong.vuot.dongQuyNgay', {
        thung: formatNumberVN(tong.thung, { maxFractionDigits: 2 }),
        donGia: formatNumberVN(p.caiDat.donGia),
        tien: formatNumberVN(tong.thuong),
      }),
    ],
    [],
    [
      t('baoCaoNhanCong.vuot.colStt'),
      t('baoCaoNhanCong.nsNhom.colHoTen'),
      t('baoCaoNhanCong.vuot.colViTri'),
      t('baoCaoNhanCong.nsNhom.colChuyen'),
      t('baoCaoNhanCong.vuot.colGioCong'),
      t('baoCaoNhanCong.vuot.colGioTc'),
      t('baoCaoNhanCong.vuot.colLuong'),
      t('baoCaoNhanCong.vuot.colTienTc'),
      t('baoCaoNhanCong.vuot.colThuongNgay'),
      t('baoCaoNhanCong.vuot.colTongThuNhap'),
    ],
    ...p.ds.map((d, i) => [i + 1, d.ho_ten, d.vi_tri ?? '', viec(d), r2(d.gioLam), r2(d.gioTc), d.luong, d.tienTc, d.thuong, d.tong]),
    [t('baoCaoNhanCong.nsNhom.tong'), '', '', '', r2(tong.gioLam), r2(tong.gioTc), tong.luong, tong.tienTc, tong.thuong, tong.tong],
  ]);
  sheet['!cols'] = [{ wch: 5 }, { wch: 26 }, { wch: 20 }, { wch: 34 }, { wch: 9 }, { wch: 9 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Luong_thuong_ngay');
  await ghiXlsxCoBangHinh(XLSX, wb, `${tenFileAnToan(`luong-thuong-${p.ngay}-${p.tenNhaSoChe}`)}.xlsx`);
}
