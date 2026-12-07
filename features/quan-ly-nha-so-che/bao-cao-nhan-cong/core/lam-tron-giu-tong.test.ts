import { describe, expect, it } from 'vitest';
import { bangThuongNgay, caiDatThuongVuotMacDinh, lamTronGiuTong, tongHopThuongThang, type KpiSoCheNgay } from './thuong-vuot-thung';
import type { FarmBaoCaoNhanCongCt, FarmBaoCaoNhanCongNv } from './types';

const tong = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);

describe('lamTronGiuTong — làm tròn từng người mà tổng vẫn = round(tổng gốc)', () => {
  it('chia 100đ cho 3 người: tổng giữ 100, phần dư cho người đứng trước khi phần lẻ bằng nhau', () => {
    expect(lamTronGiuTong([100 / 3, 100 / 3, 100 / 3])).toEqual([34, 33, 33]);
  });

  it('phần dư cho số có phần lẻ lớn nhất trước', () => {
    expect(lamTronGiuTong([1.6, 1.6, 1.8])).toEqual([2, 1, 2]);
  });

  it('mỗi số lệch < 1đ so với gốc, số nguyên giữ nguyên', () => {
    const goc = [33217.6, 31773.9, 33217.6, 7000, 0, 12.49];
    const kq = lamTronGiuTong(goc);
    expect(tong(kq)).toBe(Math.round(tong(goc)));
    kq.forEach((v, i) => {
      expect(Number.isInteger(v)).toBe(true);
      expect(Math.abs(v - goc[i])).toBeLessThan(1);
    });
    expect(kq[3]).toBe(7000);
    expect(kq[4]).toBe(0);
  });

  it('rỗng → rỗng', () => {
    expect(lamTronGiuTong([])).toEqual([]);
  });
});

describe('bảng thưởng tháng / ngày: tổng thưởng khớp quỹ', () => {
  const nv = (ho_ten: string, p: Partial<FarmBaoCaoNhanCongNv> = {}): FarmBaoCaoNhanCongNv => ({
    id: ho_ten,
    id_bcnc_ct: 'ct',
    id_nhan_vien: null,
    ho_ten,
    vi_tri: null,
    so_nhom: 1,
    cham_cong: 'CA_NGAY',
    so_gio_cong: 7.5,
    so_gio_tc: 0,
    ghi_chu: null,
    thu_tu: 0,
    ...p,
  });
  const ct = (nhan_vien: FarmBaoCaoNhanCongNv[]): FarmBaoCaoNhanCongCt => ({
    id: 'c',
    id_bao_cao: 'p',
    loai_chuyen: 'TIA_DANH_GIA',
    sl_cong_ngay: 0,
    sl_cong_nua: 0,
    sl_tang_ca: 0,
    so_gio_tc: 0,
    ghi_chu: null,
    thu_tu: 1,
    nhan_vien,
    he_so_nhom: {},
  });
  // Quỹ 42 thùng × 10.000đ = 420.000đ chia 13 người theo giờ (giờ lệch nhau → tiền lẻ).
  const nguoi = Array.from({ length: 13 }, (_, i) => nv(`CN ${i + 1}`, { so_gio_cong: 7.5 + (i % 3) * 0.75, so_gio_tc: i % 2 }));
  const phieu = [{ ngay: '2026-12-02', chi_tiet: [ct(nguoi)] }];
  const kpi = new Map<string, KpiSoCheNgay>([['2026-12-02', { thuHoiThucTe: 242, thuHoiMucTieu: 200, nsThucTe: 3, nsMucTieu: 3 }]]);
  const caiDat = { ...caiDatThuongVuotMacDinh(), donGia: 10_000 };

  it('Ki = 1: tổng cột Thưởng đúng bằng quỹ 420.000đ, mỗi người lệch < 1đ', () => {
    const ds = tongHopThuongThang(phieu, kpi, caiDat, new Set());
    expect(ds).toHaveLength(13);
    expect(tong(ds.map((d) => d.tien))).toBe(420_000);
    ds.forEach((d) => expect(Math.abs(d.tien - d.tienTruocKi)).toBeLessThan(1));
    ds.forEach((d) => expect(d.tongThuNhap).toBe(d.luong + d.tienTc + d.tien));
  });

  it('có Ki ≠ 1: tổng = round(Σ tiền trước Ki × Ki)', () => {
    const ki = { 'ten:cn 1': 0.9, 'ten:cn 5': 0.95 };
    const ds = tongHopThuongThang(phieu, kpi, caiDat, new Set(), ki);
    const goc = ds.map((d) => d.tienTruocKi * d.ki);
    expect(tong(ds.map((d) => d.tien))).toBe(Math.round(tong(goc)));
  });

  it('bảng ngày: tổng thưởng ngày = quỹ ngày', () => {
    const ds = tongHopThuongThang(phieu, kpi, caiDat, new Set());
    const ngay = bangThuongNgay(ds, '2026-12-02');
    expect(tong(ngay.map((d) => d.thuong))).toBe(420_000);
    ngay.forEach((d) => expect(d.tong).toBe(d.luong + d.tienTc + d.thuong));
  });
});
