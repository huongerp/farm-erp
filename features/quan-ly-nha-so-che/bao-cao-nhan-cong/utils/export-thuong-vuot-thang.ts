/** Xuất XLSX bảng thưởng vượt thùng tháng (sheet tổng theo người + chi tiết từng ngày) và bảng một ngày. */
import i18n from '../../../../lib/i18n';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import { tenFileAnToan } from '../../../../lib/phieu-in/ten-file';
import { formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { tongThuongThang } from '../core/chot-thuong-thang';
import {
  chuoiKhoangHeSo,
  quyVuotNgay,
  tongBangNgay,
  type CaiDatThuongVuot,
  type DongLuongQlNt,
  type DongThuongNgay,
  type DongThuongThang,
  type KpiSoCheNgay,
} from '../core/thuong-vuot-thung';

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const fmt2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });

/** Quỹ gốc (trước hệ số) của một tập ngày: Σ thùng vượt và Σ quỹ của các ngày đạt năng suất. */
export interface QuyGoc {
  thung: number;
  /** Đã làm tròn đồng. */
  quy: number;
}

/**
 * Quỹ gốc = Σ `quyVuotNgay` (KPI Báo cáo sơ chế × cài đặt của từng ngày). Dùng cho dòng quỹ khi «nhân thẳng»
 * (tổng chi lớn hơn quỹ vì hệ số nhân vào từng người). Không có KPI (tháng đã chốt không tải) → null.
 */
export function tinhQuyGoc(
  cacNgay: readonly string[],
  kpiTheoNgay: ReadonlyMap<string, KpiSoCheNgay> | undefined,
  caiDatNgay: (ngay: string) => CaiDatThuongVuot
): QuyGoc | null {
  if (!kpiTheoNgay) return null;
  let thung = 0;
  let quy = 0;
  for (const ngay of new Set(cacNgay)) {
    const q = quyVuotNgay(kpiTheoNgay.get(ngay), caiDatNgay(ngay));
    if (!q?.datNs) continue;
    thung += q.thungVuot;
    quy += q.quy;
  }
  return { thung, quy: Math.round(quy) };
}

/** Tổng khối «Quản lý · Nhóm trưởng» (giờ = công + TC). */
export function tongLuongQlNt(ds: readonly DongLuongQlNt[]) {
  return ds.reduce(
    (s, d) => ({ gio: s.gio + d.gioLam + d.gioTc, luong: s.luong + d.luong, tienTc: s.tienTc + d.tienTc, tong: s.tong + d.tong }),
    { gio: 0, luong: 0, tienTc: 0, tong: 0 }
  );
}

/** «QL · Quản lý nhà sơ chế» — nhãn nhóm lương ngắn kèm vị trí (bản in / Excel). */
export function chuoiViTriQlNt(d: Pick<DongLuongQlNt, 'nhomLuong' | 'vi_tri'>): string {
  const nhan = i18n.t(`baoCaoNhanCong.vuot.nhomLuongNgan_${d.nhomLuong}`);
  return d.vi_tri ? `${nhan} · ${d.vi_tri}` : nhan;
}

/** Dòng quỹ khi nhân thẳng: quỹ gốc (nếu biết) và tổng chi sau hệ số. `donGia` null = nhiều đơn giá trong kỳ. */
function chuoiQuyNhanThang(quyGoc: QuyGoc | null, tongChi: number, donGia: number | null): string {
  const tc = formatNumberVN(Math.round(tongChi));
  if (!quyGoc) return i18n.t('baoCaoNhanCong.vuot.dongQuyNhanThangKhongGoc', { tongChi: tc });
  const thung = fmt2(quyGoc.thung);
  const qg = formatNumberVN(quyGoc.quy);
  return donGia == null
    ? i18n.t('baoCaoNhanCong.vuot.dongQuyThangNhanThangNhieuGia', { thung, quyGoc: qg, tongChi: tc })
    : i18n.t('baoCaoNhanCong.vuot.dongQuyThangNhanThang', { thung, donGia: formatNumberVN(donGia), quyGoc: qg, tongChi: tc });
}

/**
 * Dòng «Quỹ thưởng vượt tháng» (tab, bản in, Excel). Tháng có hơn một đơn giá (đổi mốc cài đặt giữa tháng)
 * → bỏ phần «× đơn giá» vì không còn một đơn giá chung. Nhân thẳng → quỹ gốc (`quyGoc`) + tổng chi (Σ tiền trước Ki).
 */
export function chuoiDongQuyThang(
  tong: { thung: number; truocKi: number },
  donGia: number,
  nhieuDonGia = false,
  nhanThang = false,
  quyGoc: QuyGoc | null = null
): string {
  if (nhanThang) return chuoiQuyNhanThang(quyGoc, tong.truocKi, nhieuDonGia ? null : donGia);
  const thung = formatNumberVN(tong.thung, { maxFractionDigits: 2 });
  const tien = formatNumberVN(Math.round(tong.truocKi));
  return nhieuDonGia
    ? i18n.t('baoCaoNhanCong.vuot.dongQuyThangNhieuGia', { thung, tien })
    : i18n.t('baoCaoNhanCong.vuot.dongQuyThang', { thung, donGia: formatNumberVN(donGia), tien });
}

/** Dòng quỹ của bảng một ngày (bản in, Excel); nhân thẳng → quỹ gốc + tổng chi như dòng tháng. */
export function chuoiDongQuyNgay(tong: { thung: number; thuong: number }, donGia: number, nhanThang = false, quyGoc: QuyGoc | null = null): string {
  if (nhanThang) return chuoiQuyNhanThang(quyGoc, tong.thuong, donGia);
  return i18n.t('baoCaoNhanCong.vuot.dongQuyNgay', {
    thung: formatNumberVN(tong.thung, { maxFractionDigits: 2 }),
    donGia: formatNumberVN(donGia),
    tien: formatNumberVN(tong.thuong),
  });
}

export async function exportThuongVuotThangToXLSX(p: {
  ds: readonly DongThuongThang[];
  thang: string;
  tenNhaSoChe: string;
  caiDat: CaiDatThuongVuot;
  nhieuDonGia?: boolean;
  /** Tháng có ngày tính «nhân thẳng» → thêm cột «Số thùng», dòng quỹ ghi quỹ gốc + tổng chi. */
  nhanThang?: boolean;
  quyGoc?: QuyGoc | null;
  /** Khối «Quản lý · Nhóm trưởng» (chỉ lương theo giờ) dưới dòng tổng công nhân. */
  dsQlNt?: readonly DongLuongQlNt[];
}): Promise<void> {
  const t = i18n.t.bind(i18n);
  const XLSX = await import('xlsx');
  const nt = p.nhanThang ?? false;
  /** Chèn ô «Số thùng» khi nhân thẳng. */
  const soThung = <T>(v: T): T[] => (nt ? [v] : []);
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
  const dsQlNt = p.dsQlNt ?? [];
  const tongQl = tongLuongQlNt(dsQlNt);
  const khoiQlNt: (string | number)[][] =
    dsQlNt.length === 0
      ? []
      : [
          [],
          [t('baoCaoNhanCong.vuot.khoiQlNt')],
          ...dsQlNt.map((d, i) => [
            i + 1,
            d.ho_ten,
            chuoiViTriQlNt(d),
            '',
            d.luong,
            d.tienTc,
            d.soNgay,
            r2(d.gioLam + d.gioTc),
            ...soThung('—'),
            '—',
            '—',
            '—',
            '—',
            '—',
            d.tong,
          ]),
          [t('baoCaoNhanCong.vuot.congQlNt'), '', '', '', tongQl.luong, tongQl.tienTc, '', '', ...soThung(''), '', '', '', '', '', tongQl.tong],
          [
            t('baoCaoNhanCong.vuot.tongCongTatCa'),
            '',
            '',
            '',
            tong.luong + tongQl.luong,
            tong.tienTc + tongQl.tienTc,
            '',
            '',
            ...soThung(''),
            '',
            '',
            '',
            '',
            '',
            tong.tongThuNhap + tongQl.tong,
          ],
        ];
  const sheetTong = XLSX.utils.aoa_to_sheet([
    [tieuDe],
    [ghiChu],
    [chuoiDongQuyThang(tong, p.caiDat.donGia, p.nhieuDonGia, nt, p.quyGoc ?? null)],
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
      ...soThung(t('baoCaoNhanCong.vuot.colSoThung')),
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
      ...soThung(r1(d.thungVuotQuyDoi)),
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
      ...soThung(r1(tong.thung)),
      '',
      '',
      Math.round(tong.truocKi),
      '',
      tong.tien,
      tong.tongThuNhap,
    ],
    ...khoiQlNt,
  ]);
  sheetTong['!cols'] = [
    { wch: 5 },
    { wch: 26 },
    { wch: 20 },
    { wch: 34 },
    { wch: 14 },
    { wch: 14 },
    { wch: 8 },
    { wch: 10 },
    ...soThung({ wch: 10 }),
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 6 },
    { wch: 14 },
    { wch: 14 },
  ];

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
      ...soThung(t('baoCaoNhanCong.vuot.colSoThung')),
      t('baoCaoNhanCong.vuot.colLuong'),
      t('baoCaoNhanCong.vuot.colTienTc'),
      t('baoCaoNhanCong.vuot.colTruocKi'),
    ],
    ...p.ds.flatMap((d) =>
      d.ngay.map((n) => [
        d.ho_ten,
        formatYmdToDisplay(n.ngay),
        t(`baoCaoNhanCong.chuyen.${n.loai_chuyen}`),
        n.soNhom === 0 ? t('baoCaoNhanCong.preview.chuaChiaNhom') : n.soNhom,
        n.heSoChuyen ?? '',
        n.heSoNhom ?? '',
        r2(n.gioCong),
        ...soThung(r1(n.thungVuotQuyDoi)),
        Math.round(n.luong ?? 0),
        Math.round(n.tienTc ?? 0),
        Math.round(n.tien),
      ])
    ),
  ]);
  sheetNgay['!cols'] = [
    { wch: 26 },
    { wch: 12 },
    { wch: 34 },
    { wch: 7 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    ...soThung({ wch: 10 }),
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
  ];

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
  /** Ngày tính «nhân thẳng» → thêm cột «Số thùng», dòng quỹ ghi quỹ gốc + tổng chi. */
  nhanThang?: boolean;
  quyGoc?: QuyGoc | null;
}): Promise<void> {
  const t = i18n.t.bind(i18n);
  const XLSX = await import('xlsx');
  const nt = p.nhanThang ?? false;
  const soThung = <T>(v: T): T[] => (nt ? [v] : []);
  const tong = tongBangNgay(p.ds);
  const viec = (d: DongThuongNgay) =>
    d.viec.map((v) => `${t(`baoCaoNhanCong.chuyen.${v.loai_chuyen}`)} · ${v.soNhom === 0 ? t('baoCaoNhanCong.preview.chuaChiaNhom') : t('baoCaoNhanCong.nsNhom.nhomN', { n: v.soNhom })}`).join('; ');
  const sheet = XLSX.utils.aoa_to_sheet([
    [t('baoCaoNhanCong.vuot.tieuDeXuatNgay', { ngay: formatYmdToDisplay(p.ngay), nhaSoChe: p.tenNhaSoChe })],
    [
      t('baoCaoNhanCong.vuot.ghiChuNgay', {
        donGiaGioCong: formatNumberVN(p.caiDat.donGiaGioCong),
        donGiaGioTc: formatNumberVN(p.caiDat.donGiaGioTc),
      }),
    ],
    [chuoiDongQuyNgay(tong, p.caiDat.donGia, nt, p.quyGoc ?? null)],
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
      ...soThung(t('baoCaoNhanCong.vuot.colSoThung')),
      t('baoCaoNhanCong.vuot.colThuongNgay'),
      t('baoCaoNhanCong.vuot.colTongThuNhap'),
    ],
    ...p.ds.map((d, i) => [
      i + 1,
      d.ho_ten,
      d.vi_tri ?? '',
      viec(d),
      r2(d.gioLam),
      r2(d.gioTc),
      d.luong,
      d.tienTc,
      ...soThung(r1(d.thungVuotQuyDoi)),
      d.thuong,
      d.tong,
    ]),
    [
      t('baoCaoNhanCong.nsNhom.tong'),
      '',
      '',
      '',
      r2(tong.gioLam),
      r2(tong.gioTc),
      tong.luong,
      tong.tienTc,
      ...soThung(r1(tong.thung)),
      tong.thuong,
      tong.tong,
    ],
  ]);
  sheet['!cols'] = [
    { wch: 5 },
    { wch: 26 },
    { wch: 20 },
    { wch: 34 },
    { wch: 9 },
    { wch: 9 },
    { wch: 14 },
    { wch: 14 },
    ...soThung({ wch: 10 }),
    { wch: 14 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Luong_thuong_ngay');
  await ghiXlsxCoBangHinh(XLSX, wb, `${tenFileAnToan(`luong-thuong-${p.ngay}-${p.tenNhaSoChe}`)}.xlsx`);
}
