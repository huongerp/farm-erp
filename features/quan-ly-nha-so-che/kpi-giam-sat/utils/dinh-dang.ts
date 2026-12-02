import i18n from '../../../../lib/i18n';
import { formatNumberVN } from '../../../../lib/utils';
import type { KpiGsCauHinh, MaTieuChi, SoLieuFarm } from '../core/kpi-giam-sat';

/** 0.9 → «90%». */
export const fmtPct = (v: number | null | undefined, digits = 1): string =>
  v == null ? '—' : `${formatNumberVN(v * 100, { maxFractionDigits: digits })}%`;

/** Chỉ KPI 2 là đơn vị kg/buồng; còn lại là tỷ lệ. */
export const laTieuChiTyLe = (ma: MaTieuChi): boolean => ma !== 'nang_suat_buong';

export const donViTieuChi = (ma: MaTieuChi): string => (laTieuChiTyLe(ma) ? '%' : i18n.t('kpiGiamSat.donViKgBuong'));

export function fmtGiaTri(ma: MaTieuChi, v: number | null | undefined): string {
  if (v == null) return '—';
  return laTieuChiTyLe(ma) ? fmtPct(v) : formatNumberVN(v, { maxFractionDigits: 2 });
}

export interface DongChiTiet {
  /** Khoá i18n (kpiGiamSat.chiTiet.*). */
  key: string;
  value: string;
}

const n2 = (v: number) => formatNumberVN(v, { maxFractionDigits: 2 });
const lanTru = (s: SoLieuFarm, nhom: 4 | 5 | 6 | 7 | 8) => `${s.loiSoLan[nhom]} / ${fmtPct(s.loiTongTru[nhom])}`;

/** Số gốc của một tiêu chí cho một farm (hiện ở khối chi tiết). */
export function chiTietTieuChi(ma: MaTieuChi, s: SoLieuFarm, ch: KpiGsCauHinh): DongChiTiet[] {
  switch (ma) {
    case 'thu_hoi_thung':
      return [
        { key: 'thungThucTe', value: n2(s.thungThucTe) },
        { key: 'thungDuKien', value: n2(s.thungDuKien) },
        { key: 'soNgayThuHoi', value: String(s.soNgayThuHoi) },
      ];
    case 'nang_suat_buong':
      return [
        { key: 'kgXuat', value: n2(s.kgXuatKhau) },
        { key: 'buong', value: n2(s.buongSoChe) },
        { key: 'soNgayBaoCao', value: String(s.soNgayBaoCao) },
      ];
    case 'cont_dat_chuan':
      return [
        { key: 'contXuat', value: String(s.contXuat) },
        { key: 'contPhanAnh', value: String(s.contPhanAnh) },
      ];
    case 'kho_thanh_pham':
      return [
        { key: 'loiLanTru', value: lanTru(s, 4) },
        { key: 'pctThungHu', value: fmtPct(s.pctThungHuKho) },
      ];
    case 'hau_kiem_qc':
      return [
        { key: 'gsclKhongDat', value: `${s.gsclKhongDat} × ${fmtPct(ch.mucTruGscl)}` },
        { key: 'loiLanTru', value: lanTru(s, 5) },
      ];
    case 've_sinh_5s':
      return [{ key: 'loiLanTru', value: lanTru(s, 6) }];
    case 'vat_tu':
      return [
        { key: 'pctVuotVatTu', value: fmtPct(s.pctVuotVatTu) },
        { key: 'loiLanTru', value: lanTru(s, 7) },
      ];
    case 'so_lieu_dieu_phoi':
      return [{ key: 'loiLanTru', value: lanTru(s, 8) }];
  }
}

/** Ô nhập phần trăm: '' → null; «5,5» → 0.055; sai / ngoài 0–100 → undefined. */
export function docPhanTram(s: string): number | null | undefined {
  const v = s.trim().replace(',', '.');
  if (v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100) return undefined;
  return Math.round(n * 100) / 10000;
}

/** 0.055 → «5,5» (hiện trong ô nhập). */
export const hienPhanTram = (v: number | null | undefined): string =>
  v == null ? '' : String(Math.round(v * 10000) / 100).replace('.', ',');

export const MUC_TRU_MAC_DINH = 0.05;
/** Gợi ý nhóm 7 (vật tư) khi đứt hàng — chỉ là gợi ý, người dùng sửa được. */
export const MUC_TRU_GOI_Y_DUT_HANG = 0.1;
