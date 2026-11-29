import { describe, expect, it } from 'vitest';
import type { ChiTietDonDatHangFlat } from './types';
import { chenDongVatXuat, coVat, nhanPhanTramVat, tinhVatDon } from './vat';

function dong(id: string, idDon: string, extra: Partial<ChiTietDonDatHangFlat> = {}): ChiTietDonDatHangFlat {
  return {
    id,
    id_don_dat_hang: idDon,
    so_po: `PO-${idDon}`,
    ngay_dat: '2026-11-28',
    ngay_giao_dk: '2026-11-30',
    id_nha_cung_cap: '1',
    id_nguoi_dat: '1',
    trang_thai: 'Chờ duyệt',
    don_tg_tao: '',
    don_tg_cap_nhat: '',
    id_hang_hoa: '9',
    ten_hang: `Hàng ${id}`,
    so_luong: 2,
    don_gia: 10,
    thanh_tien: 20,
    ...extra,
  };
}

describe('tinhVatDon', () => {
  it('làm tròn đồng như file kế toán', () => {
    expect(tinhVatDon(1_047_200, 8)).toEqual({ tienVat: 83_776, tongSauVat: 1_130_976 });
    expect(tinhVatDon(1001, 10)).toEqual({ tienVat: 100, tongSauVat: 1101 });
    expect(tinhVatDon(1005, 10).tienVat).toBe(101);
  });

  it('không VAT / trống / 0% → 0', () => {
    expect(tinhVatDon(500_000, null)).toEqual({ tienVat: 0, tongSauVat: 500_000 });
    expect(tinhVatDon(500_000, '')).toEqual({ tienVat: 0, tongSauVat: 500_000 });
    expect(tinhVatDon(500_000, 0)).toEqual({ tienVat: 0, tongSauVat: 500_000 });
    expect(tinhVatDon(null, 8)).toEqual({ tienVat: 0, tongSauVat: 0 });
  });
});

describe('coVat / nhanPhanTramVat', () => {
  it('0% vẫn là có khai VAT, trống thì không', () => {
    expect(coVat(0)).toBe(true);
    expect(coVat(null)).toBe(false);
    expect(coVat('')).toBe(false);
    expect(nhanPhanTramVat(8)).toBe('8');
    expect(nhanPhanTramVat(8.5)).toBe('8,5');
  });
});

describe('chenDongVatXuat', () => {
  it('chèn 1 dòng VAT sau dòng cuối của đơn, tham chiếu số PĐX', () => {
    const rows = [
      dong('1', 'A', { vat_phan_tram: 8, tien_vat: 83_776, so_phieu_de_xuat: 'PDX-1072', muc_dich_su_dung: 'Lắp xả' }),
      dong('2', 'A', { vat_phan_tram: 8, tien_vat: 83_776, so_phieu_de_xuat: 'PDX-1072' }),
      dong('3', 'B'),
    ];
    const out = chenDongVatXuat(rows);
    expect(out.map((r) => r.id)).toEqual(['1', '2', 'vat-A', '3']);
    const vat = out[2];
    expect(vat.ten_hang).toBe('VAT 8% PDX-1072');
    expect(vat).toMatchObject({ so_luong: 1, don_vi_tinh: 'Đợt', don_gia: 83_776, thanh_tien: 83_776, so_po: 'PO-A' });
  });

  it('không có PĐX thì dùng số PO; dòng rải rác thì đặt sau lần cuối', () => {
    const rows = [
      dong('1', 'A', { vat_phan_tram: 10, tien_vat: 4 }),
      dong('2', 'B', { vat_phan_tram: 5, tien_vat: 2 }),
      dong('3', 'A', { vat_phan_tram: 10, tien_vat: 4 }),
    ];
    const out = chenDongVatXuat(rows);
    expect(out.map((r) => r.id)).toEqual(['1', '2', 'vat-B', '3', 'vat-A']);
    expect(out[4].ten_hang).toBe('VAT 10% PO-A');
  });

  it('không đơn nào có VAT → giữ nguyên', () => {
    const rows = [dong('1', 'A'), dong('2', 'B')];
    expect(chenDongVatXuat(rows)).toEqual(rows);
  });
});
