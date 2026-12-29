/** Xuất XLSX theo bố cục file «Theo Dõi Định Biên Vật Tư»: khối sản lượng, tổng hợp, bảng 3 nhóm cột. */
import type { CellObject } from 'xlsx';
import i18n from '../../../../lib/i18n';
import { ghiXlsxCoBangHinh } from '../../../../lib/export/xlsx-bang-hinh';
import { tenFileAnToan } from '../../../../lib/phieu-in/ten-file';
import { demKetQua, type DongDinhBien, type OSanLuong } from '../core/tinh-dinh-bien';
import { fmtDinhMuc, fmtKy } from './dinh-dang';

type O = string | number | CellObject | null;
const so = (v: number | null): O => (v == null ? '—' : { t: 'n', v, z: Number.isInteger(v) ? '#,##0' : '#,##0.##' });
const pct = (v: number | null): O => (v == null ? '—' : { t: 'n', v, z: '0.0%' });

export async function exportDinhBienToXLSX(p: { tu: string; den: string; tenNoi: string[]; sanLuong: OSanLuong[]; dong: DongDinhBien[] }): Promise<void> {
  const t = i18n.t.bind(i18n);
  const k = (s: string) => t(`dinhBienVatTu.bang.${s}`);
  const XLSX = await import('xlsx');
  const dem = demKetQua(p.dong);
  const ky = fmtKy(p.tu, p.den) || t('common.kyNgay.all');
  const aoa: O[][] = [
    [t('dinhBienVatTu.xuat.tieuDe', { ky })],
    [t('dinhBienVatTu.xuat.noi', { noi: p.tenNoi.join(', ') })],
    [],
    [t('dinhBienVatTu.sanLuong.tieuDe'), k('dvt'), t('dinhBienVatTu.xuat.soLuong'), k('ghiChu')],
    ...p.sanLuong.map((o): O[] => [
      o.loai.ten,
      o.loai.dvt,
      so(o.so),
      o.loai.nguon === 'nhap_tay' ? t('dinhBienVatTu.sanLuong.nhapTay') : o.suaTay ? t('dinhBienVatTu.xuat.suaTay') : t('dinhBienVatTu.sanLuong.tuDong'),
    ]),
    [],
    [t('dinhBienVatTu.tong.tatCa'), p.dong.length, t('dinhBienVatTu.tong.dat'), dem.dat, t('dinhBienVatTu.tong.vuot'), dem.vuot],
    [],
  ];
  const dongNhom = aoa.length;
  aoa.push([k('nhomA'), null, null, null, null, null, k('nhomB'), null, null, null, k('nhomC')]);
  aoa.push(
    ['vatTu', 'dvtKho', 'dvtSuDung', 'heSo', 'loaiSanLuong', 'dinhMuc', 'tonDau', 'nhan', 'xuat', 'tonCuoi', 'thucTeKho', 'thucTeSuDung', 'tieuHao', 'chenh', 'tyLe', 'danhGia', 'ghiChu'].map(k)
  );
  for (const d of p.dong) {
    const mot = d.dinhMuc.length === 1 ? d.dinhMuc[0].dinhMuc : null;
    aoa.push([
      d.vatTu.ten,
      d.vatTu.dvtKho,
      d.vatTu.dvtSuDung,
      d.vatTu.heSoQuyDoi,
      d.dinhMuc.map((m) => m.loai.ten).join(' + ') || '—',
      mot ?? (d.dinhMuc.map((m) => fmtDinhMuc(m.dinhMuc)).join(' + ') || '—'),
      so(d.kho.tonDau),
      so(d.kho.nhan),
      so(d.kho.xuat),
      so(d.kho.tonCuoi),
      so(d.kho.thucTe),
      so(d.thucTeSuDung),
      so(d.dinhMucSuDung),
      so(d.chenh),
      pct(d.tyLe),
      d.ketQua === 'chua_du' ? '—' : t(`dinhBienVatTu.danhGia.${d.ketQua}`),
      d.ghiChuThang || d.vatTu.ghiChu,
    ]);
  }
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = [30, 10, 12, 12, 32, 14, 12, 12, 14, 12, 14, 14, 16, 14, 11, 24, 46].map((wch) => ({ wch }));
  sheet['!merges'] = [
    { s: { r: dongNhom, c: 0 }, e: { r: dongNhom, c: 5 } },
    { s: { r: dongNhom, c: 6 }, e: { r: dongNhom, c: 9 } },
    { s: { r: dongNhom, c: 10 }, e: { r: dongNhom, c: 16 } },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Dinh_bien_vat_tu');
  const kyFile = p.tu || p.den ? [p.tu || 'dau', p.den || 'cuoi'].join('_') : 'tat-ca';
  await ghiXlsxCoBangHinh(XLSX, wb, `${tenFileAnToan(`dinh-bien-vat-tu-${kyFile}-${p.tenNoi.length <= 2 ? p.tenNoi.join('-') : `${p.tenNoi.length}-noi`}`)}.xlsx`);
}
