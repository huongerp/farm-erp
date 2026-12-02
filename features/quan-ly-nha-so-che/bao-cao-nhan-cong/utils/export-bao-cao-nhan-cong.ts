/**
 * Xuất XLSX một báo cáo nhân công theo nội dung in: sheet bảng chuyền, sheet danh sách tên, hoặc cả hai.
 */
import type { FarmBaoCaoNhanCong, FarmBaoCaoNhanCongCt } from '../core/types';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import { NGOAI_LE_CODE, chuyenTtLabelByThuTu, normalizeChiTietForDisplay, sumSlCongNgay, sumSlCongNua, sumSlTangCa, sumSoGioTc, sumTongCongQuyDoiPhieu, sumTongCongQuyDoiTuChiTiet, sumTongGioTangCaTichPhieu, sumTongGioTangCaTichTuChiTiet, tongCongQuyDoiNgayVaNua, tongGioTangCaTichMotDong } from '../core/types';
import { combinedRowGhiChuAtIndex, displayLoaiTotalsOnCt, formatGioTbVN, hasSubLinesOnCt, isSubFormRowEmpty, subAlignedRowCount, subByLoaiForCtDisplay, sumDisplayLoaiTotalsOnRows, sumTongGioQuyDoiRowIVFromRows, tongGioCongNgayVaNua } from '../core/ct-sub';
import { formatNumberVN, formatYmdToDisplay, getTodayISODate } from '../../../../lib/utils';
import {
  caiDatThuongVuotMacDinh,
  dsThuongVuotPhieu,
  lyDoChuaTinhVuot,
  thuongVuotCuaPhieu,
  vuotTheoChuyenNhom,
  type CaiDatThuongVuot,
  type DongThuongVuotPhieu,
  type KpiSoCheNgay,
  type QuyVuotNgay,
} from '../core/thuong-vuot-thung';
import i18n from '../../../../lib/i18n';
import { useUIStore } from '../../../../store/useStore';
import { bcncTrangThaiLabel, getBcncPreviewSignLabels } from '../core/bcnc-preview-layout';
import { tenFileAnToan } from '../../../../lib/phieu-in/ten-file';
import type { NoiDungIn } from '../core/preview-url';
import { buoiCuaChamCong, nhomNhanVienTheoChuyen, tongHopNgoaiLe } from '../core/danh-sach-nv';
import { tongHopTheoNhom } from '../core/tong-hop-nhom';

type XlsxModule = typeof import('xlsx');
type Aoa = (string | number)[][];

const EMPTY = '—';

function safe(v: string | number | null | undefined): string {
  if (v == null || v === '') return EMPTY;
  return String(v);
}

export function fileName(data: FarmBaoCaoNhanCong): string {
  const branch = tenFileAnToan(data.ten_chi_nhanh ?? 'chi_nhanh');
  return `Bao_cao_nhan_cong_${data.ngay}_${branch}_${getTodayISODate()}`;
}

function tableHeaders(t: (k: string) => string): string[] {
  return [
    t('baoCaoNhanCong.form.colTt'),
    t('baoCaoNhanCong.form.colChuyen'),
    `${t('baoCaoNhanCong.form.colSlNgay')} - ${t('baoCaoNhanCong.detail.colNhanSu')}`,
    `${t('baoCaoNhanCong.form.colSlNgay')} - ${t('baoCaoNhanCong.form.colGioTb')}`,
    `${t('baoCaoNhanCong.form.colSlNua')} - ${t('baoCaoNhanCong.detail.colNhanSu')}`,
    `${t('baoCaoNhanCong.form.colSlNua')} - ${t('baoCaoNhanCong.form.colGioTb')}`,
    t('baoCaoNhanCong.form.colTongCongQuyDoi'),
    t('baoCaoNhanCong.form.colTongGio'),
    `${t('baoCaoNhanCong.form.colSlTangCa')} - ${t('baoCaoNhanCong.detail.colNhanSu')}`,
    `${t('baoCaoNhanCong.form.colSlTangCa')} - ${t('baoCaoNhanCong.form.colGioTb')}`,
    t('baoCaoNhanCong.form.colTongGioTc'),
    t('baoCaoNhanCong.form.colGhiChu'),
  ];
}

function mainRowXlsx(
  row: FarmBaoCaoNhanCongCt,
  t: (k: string, o?: Record<string, unknown>) => string,
  tt?: string,
  idx?: number
): (string | number)[] {
  const labelKey = `baoCaoNhanCong.chuyen.${row.loai_chuyen}`;
  const displayTt =
    tt ?? chuyenTtLabelByThuTu(row.thu_tu && row.thu_tu > 0 ? row.thu_tu : (idx ?? 0) + 1);
  const cnNgay = displayLoaiTotalsOnCt(row, 'CN_NGAY');
  const cnNua = displayLoaiTotalsOnCt(row, 'CN_NUA');
  const tc = displayLoaiTotalsOnCt(row, 'TANG_CA');
  return [
    displayTt,
    t(labelKey),
    cnNgay.nhanSu,
    formatGioTbVN(cnNgay.nhanSu, cnNgay.tongGio),
    cnNua.nhanSu,
    formatGioTbVN(cnNua.nhanSu, cnNua.tongGio),
    tongCongQuyDoiNgayVaNua(row),
    tongGioCongNgayVaNua(cnNgay, cnNua),
    tc.nhanSu,
    formatGioTbVN(tc.nhanSu, tc.tongGio),
    tongGioTangCaTichMotDong(row),
    row.ghi_chu?.trim() ?? '',
  ];
}

function subRowXlsx(
  row: FarmBaoCaoNhanCongCt,
  t: (k: string, o?: Record<string, unknown>) => string
): (string | number)[][] {
  if (!hasSubLinesOnCt(row)) return [];
  const sub = subByLoaiForCtDisplay(row);
  const rowCount = subAlignedRowCount(sub);
  const out: (string | number)[][] = [];
  for (let i = 0; i < rowCount; i++) {
    const ghiChu = combinedRowGhiChuAtIndex(sub, i);
    const ng = sub.CN_NGAY[i];
    const nu = sub.CN_NUA[i];
    const tc = sub.TANG_CA[i];
    const sl = (line: { sl_cong: number; so_gio: number } | undefined) =>
      line != null && !isSubFormRowEmpty(line) ? Number(line.sl_cong) : '';
    const gio = (line: { sl_cong: number; so_gio: number } | undefined) =>
      line != null && !isSubFormRowEmpty(line) ? Number(line.so_gio) : '';
    out.push([
      '·',
      t('baoCaoNhanCong.sub.detailRow', { index: i + 1 }),
      sl(ng),
      gio(ng),
      sl(nu),
      gio(nu),
      '',
      '',
      sl(tc),
      gio(tc),
      '',
      ghiChu,
    ]);
  }
  return out;
}

/** Đầu sheet: công ty + tiêu đề + thông tin phiếu + số tổng. */
function dongDauPhieu(data: FarmBaoCaoNhanCong, tieuDe: string): Aoa {
  const t = i18n.t.bind(i18n);
  const info = useUIStore.getState().companyInfo;
  const status = bcncTrangThaiLabel(data, t);
  return [
    [info.companyName],
    ...(info.address ? [[t('company.address'), info.address]] : []),
    [],
    [tieuDe],
    [t('baoCaoNhanCong.form.ngay'), formatYmdToDisplay(data.ngay?.slice(0, 10))],
    [t('baoCaoNhanCong.form.branch'), safe(data.ten_chi_nhanh)],
    [t('baoCaoNhanCong.store.colTrangThai'), status],
    [t('baoCaoNhanCong.store.colTongCongNgay'), sumSlCongNgay(data)],
    [t('baoCaoNhanCong.store.colTongCongNua'), sumSlCongNua(data)],
    [t('baoCaoNhanCong.store.colTongCongQuyDoi'), sumTongCongQuyDoiPhieu(data)],
    [t('baoCaoNhanCong.store.colTongTangCa'), sumSlTangCa(data)],
    [t('baoCaoNhanCong.store.colGioTangCa'), sumSoGioTc(data)],
    [t('baoCaoNhanCong.store.colTongGioTangCa'), sumTongGioTangCaTichPhieu(data)],
    [t('baoCaoNhanCong.store.colNguoiTao'), safe(data.ten_nguoi_tao)],
    ...(data.ghi_chu?.trim() ? [[t('baoCaoNhanCong.form.ghiChuPhieu'), data.ghi_chu]] : []),
    [],
  ];
}

function sheetChuyen(XLSX: XlsxModule, data: FarmBaoCaoNhanCong) {
  const t = i18n.t.bind(i18n);
  const { production, vRow } = normalizeChiTietForDisplay(data.chi_tiet ?? []);
  const rows: Aoa = [...dongDauPhieu(data, t('baoCaoNhanCong.preview.title')), tableHeaders(t)];

  production.forEach((row, idx) => {
    rows.push(mainRowXlsx(row, t, undefined, idx));
    rows.push(...subRowXlsx(row, t));
  });

  const ivCnNgay = sumDisplayLoaiTotalsOnRows(production, 'CN_NGAY');
  const ivCnNua = sumDisplayLoaiTotalsOnRows(production, 'CN_NUA');
  const ivTangCa = sumDisplayLoaiTotalsOnRows(production, 'TANG_CA');
  rows.push([
    'IV',
    t('baoCaoNhanCong.form.rowCongNhanDinhBien'),
    ivCnNgay.nhanSu,
    formatGioTbVN(ivCnNgay.nhanSu, ivCnNgay.tongGio),
    ivCnNua.nhanSu,
    formatGioTbVN(ivCnNua.nhanSu, ivCnNua.tongGio),
    sumTongCongQuyDoiTuChiTiet(production),
    sumTongGioQuyDoiRowIVFromRows(production),
    ivTangCa.nhanSu,
    formatGioTbVN(ivTangCa.nhanSu, ivTangCa.tongGio),
    sumTongGioTangCaTichTuChiTiet(production),
    '',
  ]);

  rows.push(mainRowXlsx(vRow, t, 'V'));
  rows.push(...subRowXlsx(vRow, t));

  const tongCnNgay = sumDisplayLoaiTotalsOnRows(data.chi_tiet ?? [], 'CN_NGAY');
  const tongCnNua = sumDisplayLoaiTotalsOnRows(data.chi_tiet ?? [], 'CN_NUA');
  const tongTangCa = sumDisplayLoaiTotalsOnRows(data.chi_tiet ?? [], 'TANG_CA');
  rows.push([
    '',
    t('baoCaoNhanCong.form.rowTongNgay'),
    tongCnNgay.nhanSu,
    formatGioTbVN(tongCnNgay.nhanSu, tongCnNgay.tongGio),
    tongCnNua.nhanSu,
    formatGioTbVN(tongCnNua.nhanSu, tongCnNua.tongGio),
    sumTongCongQuyDoiPhieu(data),
    tongGioCongNgayVaNua(tongCnNgay, tongCnNua),
    tongTangCa.nhanSu,
    formatGioTbVN(tongTangCa.nhanSu, tongTangCa.tongGio),
    sumTongGioTangCaTichPhieu(data),
    '',
  ]);

  rows.push([]);
  rows.push(getBcncPreviewSignLabels(t));

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 10 },
    { wch: 10 },
    { wch: 8 },
    { wch: 8 },
    { wch: 10 },
    { wch: 24 },
  ];
  return ws;
}

/** Danh sách tên dạng phẳng (mỗi người một dòng, có cột chuyền) — lọc/sắp được trong Excel. */
function sheetNhanVien(XLSX: XlsxModule, data: FarmBaoCaoNhanCong) {
  const t = i18n.t.bind(i18n);
  const rows: Aoa = [
    ...dongDauPhieu(data, t('baoCaoNhanCong.preview.tieuDeDanhSachNv')),
    [
      t('baoCaoNhanCong.nv.stt'),
      t('baoCaoNhanCong.form.colTt'),
      t('baoCaoNhanCong.form.colChuyen'),
      t('baoCaoNhanCong.nv.hoTen'),
      t('baoCaoNhanCong.nv.viTri'),
      t('baoCaoNhanCong.nvBang.nhom'),
      t('baoCaoNhanCong.nv.sang'),
      t('baoCaoNhanCong.nv.chieu'),
      t('baoCaoNhanCong.nv.nghi'),
      t('baoCaoNhanCong.nv.gioCong'),
      t('baoCaoNhanCong.nv.gioTc'),
      t('baoCaoNhanCong.form.colGhiChu'),
    ],
  ];
  let stt = 0;
  for (const { ct, tt, nhanVien } of nhomNhanVienTheoChuyen(data)) {
    for (const nv of nhanVien) {
      stt += 1;
      const buoi = buoiCuaChamCong(nv.cham_cong);
      const nuaCu = nv.cham_cong === 'NUA_NGAY';
      rows.push([
        stt,
        tt,
        t(`baoCaoNhanCong.chuyen.${ct.loai_chuyen}`),
        nv.ho_ten,
        nv.vi_tri ?? '',
        nv.so_nhom ?? '',
        nuaCu ? '½' : buoi.sang ? '✓' : '',
        buoi.chieu ? '✓' : '',
        nv.cham_cong === 'NGHI' ? '✓' : '',
        ct.loai_chuyen === NGOAI_LE_CODE ? EMPTY : Number(nv.so_gio_cong),
        ct.loai_chuyen === NGOAI_LE_CODE ? EMPTY : Number(nv.so_gio_tc),
        nv.ghi_chu ?? '',
      ]);
    }
  }
  const ngoaiLe = tongHopNgoaiLe(data.chi_tiet.find((ct) => ct.loai_chuyen === NGOAI_LE_CODE)?.nhan_vien ?? []);
  rows.push(['', '', t('baoCaoNhanCong.ngoaiLe.tongNsc', { n: stt - ngoaiLe.soNguoi })]);
  if (ngoaiLe.soNguoi > 0) {
    rows.push([t('baoCaoNhanCong.ngoaiLe.tong', { n: ngoaiLe.soNguoi, sang: ngoaiLe.sang, chieu: ngoaiLe.chieu, cong: ngoaiLe.cong })]);
    rows.push([t('baoCaoNhanCong.ngoaiLe.hint')]);
  }
  rows.push([]);
  rows.push(getBcncPreviewSignLabels(t));

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 5 }, { wch: 5 }, { wch: 30 }, { wch: 26 }, { wch: 22 }, { wch: 7 }, { wch: 7 }, { wch: 7 }, { wch: 7 }, { wch: 9 }, { wch: 9 }, { wch: 24 }];
  return ws;
}

/** Mỗi chuyền × nhóm một dòng — giống bảng «Tổng hợp theo nhóm» của bản in theo nhóm. */
function sheetTongHopNhom(XLSX: XlsxModule, data: FarmBaoCaoNhanCong, tv: ThuongVuotXuat) {
  const t = i18n.t.bind(i18n);
  const rows: Aoa = [
    ...dongDauPhieu(data, t('baoCaoNhanCong.preview.tongHopTheoNhom')),
    [
      t('baoCaoNhanCong.preview.colChuyen'),
      t('baoCaoNhanCong.nvBang.nhom'),
      t('baoCaoNhanCong.preview.colNguoiDiLam'),
      t('baoCaoNhanCong.preview.colCongQuyDoi'),
      t('baoCaoNhanCong.nv.gioCong'),
      t('baoCaoNhanCong.nv.gioTc'),
      t('baoCaoNhanCong.vuot.colGioTinh'),
      t('baoCaoNhanCong.vuot.colXuongSom'),
      t('baoCaoNhanCong.vuot.heSoNhom'),
      t('baoCaoNhanCong.vuot.thuongVuotNhom'),
    ],
  ];
  const vuotPhieu = thuongVuotCuaPhieu(data, tv.kpi, tv.caiDat, tv.viTriLoai);
  const vuotTheoChuyen = vuotTheoChuyenNhom(vuotPhieu.chuyen);
  for (const { ct, tt, nhanVien } of nhomNhanVienTheoChuyen(data)) {
    // Ngoại lệ không quy đổi giờ → giờ để «—» như bản in.
    const ngoaiLe = ct.loai_chuyen === NGOAI_LE_CODE;
    for (const g of tongHopTheoNhom(nhanVien)) {
      // Nhóm null / chuyền không tính thưởng → các ô thưởng để trống.
      const vuot = g.soNhom == null ? undefined : vuotTheoChuyen.get(ct.loai_chuyen)?.get(g.soNhom);
      rows.push([
        `${tt}. ${t(`baoCaoNhanCong.chuyen.${ct.loai_chuyen}`)}`,
        g.soNhom == null ? t('baoCaoNhanCong.preview.chuaChiaNhom') : t('baoCaoNhanCong.preview.nhomN', { n: g.soNhom }),
        g.soNguoiDiLam,
        g.cong,
        ngoaiLe ? EMPTY : g.gioCong,
        ngoaiLe ? EMPTY : g.gioTc,
        vuot ? Math.round(vuot.gioCong * 100) / 100 : '',
        vuot ? vuot.soXuongSom : '',
        vuot ? vuot.heSoNhom : '',
        vuot && vuotPhieu.quy ? Math.round(vuot.tien) : '',
      ]);
    }
  }
  rows.push([]);
  rows.push([dongQuyText(vuotPhieu.quy, tv.kpi, tv.caiDat.nguongPct)]);
  rows.push([
    t('baoCaoNhanCong.vuot.ghiChuMucTieu', {
      nguongPct: formatNumberVN(tv.caiDat.nguongPct, { maxFractionDigits: 2 }),
      donGia: formatNumberVN(tv.caiDat.donGia),
    }),
  ]);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 34 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 10 }, { wch: 14 }];
  return ws;
}

/** Công nhân có thưởng vượt thùng (> 0) — mỗi người một dòng, có dòng Tổng. */
function sheetThuongVuot(XLSX: XlsxModule, data: FarmBaoCaoNhanCong, ds: readonly DongThuongVuotPhieu[]) {
  const t = i18n.t.bind(i18n);
  const ttTheoLoai = new Map(nhomNhanVienTheoChuyen(data).map((g) => [g.ct.loai_chuyen, g.tt]));
  const rows: Aoa = [
    ...dongDauPhieu(data, t('baoCaoNhanCong.vuot.thuongTheoNguoi')),
    [
      t('baoCaoNhanCong.nsNhom.colHoTen'),
      t('baoCaoNhanCong.nsNhom.colChuyen'),
      t('baoCaoNhanCong.nsNhom.colNhom'),
      t('baoCaoNhanCong.vuot.colGioTinh'),
      t('baoCaoNhanCong.nsNhom.colThuong'),
    ],
    ...ds.map((p) => [
      p.ho_ten,
      `${ttTheoLoai.get(p.loai_chuyen) ?? ''}. ${t(`baoCaoNhanCong.chuyen.${p.loai_chuyen}`)}`,
      t('baoCaoNhanCong.preview.nhomN', { n: p.soNhom }),
      p.gioCong,
      p.tien,
    ]),
    [t('baoCaoNhanCong.nsNhom.tong'), '', '', ds.reduce((s, p) => s + p.gioCong, 0), ds.reduce((s, p) => s + p.tien, 0)],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 26 }, { wch: 34 }, { wch: 12 }, { wch: 8 }, { wch: 14 }];
  return ws;
}

/** Cài đặt thưởng vượt của nhà sơ chế + vị trí loại trừ + KPI Báo cáo sơ chế cùng ngày (thiếu → mặc định / chưa tính). */
export interface ThuongVuotXuat {
  caiDat: CaiDatThuongVuot;
  viTriLoai: ReadonlySet<string>;
  kpi?: KpiSoCheNgay | null;
}

/** Dòng tóm tắt quỹ ngày (giống `DongQuyVuot` trên màn hình) cho Excel. */
function dongQuyText(quy: QuyVuotNgay | null, kpi: KpiSoCheNgay | null | undefined, nguongPct: number): string {
  const t = i18n.t.bind(i18n);
  if (!quy) return t(`baoCaoNhanCong.vuot.${lyDoChuaTinhVuot(kpi) ?? 'chuaCoBcsc'}`);
  const so = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
  return `${t('baoCaoNhanCong.vuot.dongQuy', {
    thucTe: so(quy.thuHoiThucTe),
    mucTieu: so(quy.thuHoiMucTieu),
    vuot: so(quy.thungVuot),
    ns: quy.nsTyLe == null ? '—' : formatNumberVN(quy.nsTyLe, { maxFractionDigits: 1 }),
    nguong: formatNumberVN(nguongPct, { maxFractionDigits: 2 }),
  })} ${quy.datNs ? t('baoCaoNhanCong.vuot.datNs') : t('baoCaoNhanCong.vuot.khongDatNs')} · ${t('baoCaoNhanCong.vuot.quyNgay', { tien: formatNumberVN(Math.round(quy.quy)) })}`;
}

export async function exportBaoCaoNhanCongToXLSX(
  data: FarmBaoCaoNhanCong,
  noiDung: NoiDungIn = 'ca-hai',
  tv: ThuongVuotXuat = { caiDat: caiDatThuongVuotMacDinh(), viTriLoai: new Set() }
): Promise<void> {
  const XLSX = await import('xlsx');
  const coTen = nhomNhanVienTheoChuyen(data).length > 0;
  const wb = XLSX.utils.book_new();
  // «Theo nhóm» giống «Danh sách NV»: tổng quan nằm ở đầu sheet danh sách, không kèm bảng chuyền.
  const chiDanhSach = noiDung === 'nhan-vien' || noiDung === 'theo-nhom';
  if (!chiDanhSach) XLSX.utils.book_append_sheet(wb, sheetChuyen(XLSX, data), 'Bao_cao_nhan_cong');
  if (noiDung === 'chuyen' && data.chi_tiet.some((ct) => ct.loai_chuyen === NGOAI_LE_CODE && ct.nhan_vien?.length)) {
    XLSX.utils.book_append_sheet(wb, sheetNhanVien(XLSX, { ...data, chi_tiet: data.chi_tiet.filter((ct) => ct.loai_chuyen === NGOAI_LE_CODE) }), 'Ngoai_le');
  }
  if (noiDung !== 'chuyen' && coTen) XLSX.utils.book_append_sheet(wb, sheetNhanVien(XLSX, data), 'Danh_sach_NV');
  if (noiDung === 'theo-nhom' && coTen) XLSX.utils.book_append_sheet(wb, sheetTongHopNhom(XLSX, data, tv), 'Tong_hop_nhom');
  if (noiDung === 'theo-nhom') {
    const dsThuong = dsThuongVuotPhieu(thuongVuotCuaPhieu(data, tv.kpi, tv.caiDat, tv.viTriLoai).chuyen);
    if (dsThuong.length > 0) XLSX.utils.book_append_sheet(wb, sheetThuongVuot(XLSX, data, dsThuong), 'Thuong_vuot');
  }
  if (wb.SheetNames.length === 0) XLSX.utils.book_append_sheet(wb, sheetChuyen(XLSX, data), 'Bao_cao_nhan_cong');
  await ghiXlsxCoBangHinh(XLSX, wb, `${fileName(data)}.xlsx`);
}
