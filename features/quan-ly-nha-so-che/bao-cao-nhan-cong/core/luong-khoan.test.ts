import { describe, expect, it } from 'vitest';
import {
  docDonGiaNhap,
  donGiaKhoanTaiNgay,
  donGiaKhoanTuDb,
  donGiaNhapSangDb,
  khoanNgay,
  khoanThang,
  tienKhoanNgay,
  type BcscKhoanNgay,
  type PhieuKhoan,
} from './luong-khoan';
import { caiDatThuongVuotMacDinh, type CaiDatThuongVuot } from './thuong-vuot-thung';
import type { LoaiChuyen } from './types';

/** Phẩm cấp thật của fp1 ngày 25/11/2026 (so_tham_chieu = kg/thùng). */
const PHAM_CAP_25_11 = [
  { ten_pham_cap: 'Nải', so_thung: 311, so_tham_chieu: 13, thu_tu: 1 },
  { ten_pham_cap: 'CP lớn', so_thung: 130, so_tham_chieu: 13, thu_tu: 2 },
  { ten_pham_cap: 'CP nhỏ', so_thung: 58, so_tham_chieu: 13, thu_tu: 3 },
  { ten_pham_cap: 'CL', so_thung: 24, so_tham_chieu: 13, thu_tu: 4 },
  { ten_pham_cap: 'Nội địa', so_thung: 74, so_tham_chieu: 13, thu_tu: 5 },
  { ten_pham_cap: 'Nội địa 8kg', so_thung: 51, so_tham_chieu: 6, thu_tu: 6 },
];

const LICH = donGiaKhoanTuDb([
  { tu_ngay: '2026-11-01', don_gia: { Nải: 700, 'CP lớn': 900, 'CP nhỏ': 1000, CL: 600, 'Nội địa': 600, 'nội địa 8KG': 600 } },
]);
const GIA = LICH[0].donGia;
const CD = caiDatThuongVuotMacDinh();

const bcsc = (ngay: string, phamCap: BcscKhoanNgay['phamCap'] = PHAM_CAP_25_11, soChe: number | null = 2400): BcscKhoanNgay => ({
  ngay,
  phamCap,
  ct: soChe == null ? [] : [{ ma_chi_tieu: 'tong_buong_so_che', gia_tri: soChe }],
});

const nv = (ho_ten: string, so_gio_cong: number, so_gio_tc = 0, so_nhom: number | null = 1) => ({
  id_nhan_vien: null,
  ho_ten,
  vi_tri: null,
  so_nhom,
  so_gio_cong,
  so_gio_tc,
});

/** 22 người 7,5h; 6 người TC 2h → tổng TC 12h. */
const phieu22 = (ngay: string): PhieuKhoan => ({
  ngay,
  chi_tiet: [
    {
      loai_chuyen: 'XAN_NAI',
      nhan_vien: Array.from({ length: 22 }, (_, i) => nv(`Người ${i + 1}`, 7.5, i < 6 ? 2 : 0)),
    },
    // Dòng V / Ngoài lô không vào pool.
    { loai_chuyen: 'CONG_DINH_BIEN_KHONG_SAN_XUAT', nhan_vien: [nv('Bảo vệ', 8)] },
  ],
});

describe('tienKhoanNgay', () => {
  it('số thật fp1 25/11/2026: kg = số thùng × kg/thùng, tiền theo phẩm cấp', () => {
    const kq = tienKhoanNgay(PHAM_CAP_25_11, GIA);
    expect(kq.dong.map((d) => d.tien)).toEqual([2_830_100, 1_521_000, 754_000, 187_200, 577_200, 183_600]);
    expect(kq.tongTien).toBe(6_053_100);
    expect(kq.thieuGia).toEqual([]);
  });

  it('phẩm cấp thiếu giá → thieuGia, không cộng; kg 0 bỏ; trùng tên (hoa thường) gộp', () => {
    const kq = tienKhoanNgay(
      [
        { ten_pham_cap: 'Nải', so_thung: 10, so_tham_chieu: 13 },
        { ten_pham_cap: ' nải ', so_thung: 1, so_tham_chieu: 13 },
        { ten_pham_cap: '18KG', so_thung: 5, so_tham_chieu: 18 },
        { ten_pham_cap: 'CL', so_thung: 0, so_tham_chieu: 13 },
      ],
      GIA
    );
    expect(kq.dong.map((d) => [d.khoa, d.kg, d.tien])).toEqual([
      ['nải', 143, 100_100],
      ['18kg', 90, 0],
    ]);
    expect(kq.thieuGia).toEqual(['18KG']);
    expect(kq.tongTien).toBe(100_100);
  });
});

describe('khoanNgay', () => {
  it('22 người, tổng giờ 177, TB = round(6.053.100 ÷ 22)', () => {
    const k = khoanNgay(phieu22('2026-11-25'), bcsc('2026-11-25'), GIA, CD);
    expect(k.slNhanSu).toBe(22);
    expect(k.tongGio).toBe(177);
    expect(k.tongTien).toBe(6_053_100);
    expect(k.tb).toBe(275_141);
    expect(k.slSoChe).toBe(2400);
    expect(k.nguoi.reduce((s, p) => s + p.tien, 0)).toBeCloseTo(6_053_100, 6);
    // Người có TC nhận theo giờ: 9,5h so với 7,5h.
    expect(k.nguoi[0].tien / k.nguoi[10].tien).toBeCloseTo(9.5 / 7.5, 9);
  });

  it('có phiếu nhưng chưa có Báo cáo sơ chế → tiền 0, coBcsc false', () => {
    const k = khoanNgay(phieu22('2026-11-26'), undefined, GIA, CD);
    expect(k.coBcsc).toBe(false);
    expect(k.coPhieu).toBe(true);
    expect(k.tongTien).toBe(0);
    expect(k.slSoChe).toBeNull();
    expect(k.slNhanSu).toBe(22);
  });

  it('hệ số chuyền 1,2: người đó nhận nhiều hơn, tổng giữ nguyên; chưa chia nhóm vẫn nhân hệ số chuyền', () => {
    const cd: CaiDatThuongVuot = { ...CD, heSoChuyen: { TIA_DANH_GIA: 1.2 } };
    const phieu: PhieuKhoan = {
      ngay: '2026-11-25',
      chi_tiet: [
        { loai_chuyen: 'XAN_NAI', nhan_vien: [nv('A', 8)] },
        { loai_chuyen: 'TIA_DANH_GIA' as LoaiChuyen, nhan_vien: [nv('B', 8, 0, null)] },
      ],
    };
    const k = khoanNgay(phieu, bcsc('2026-11-25'), GIA, cd);
    const [a, b] = k.nguoi;
    expect(b.tien).toBeGreaterThan(a.tien);
    expect(b.tien / a.tien).toBeCloseTo(1.2, 9);
    expect(a.tien + b.tien).toBeCloseTo(6_053_100, 6);
    expect(k.tb).toBe(Math.round(6_053_100 / 2));
  });
});

describe('đơn giá theo mốc', () => {
  const lich = donGiaKhoanTuDb([
    { tu_ngay: '2026-11-15', don_gia: { Nải: 800 } },
    { tu_ngay: '2026-11-01', don_gia: { Nải: 700, CL: '' } },
  ]);

  it('mốc tu_ngay lớn nhất ≤ ngày; trước mốc đầu → null; giá trống không thành 0', () => {
    expect(donGiaKhoanTaiNgay(lich, '2026-10-31')).toBeNull();
    expect(donGiaKhoanTaiNgay(lich, '2026-11-14')?.donGia).toEqual({ 'nải': 700 });
    expect(donGiaKhoanTaiNgay(lich, '2026-11-15')?.donGia).toEqual({ 'nải': 800 });
  });

  it('khoanThang: ngày trước / sau mốc dùng giá khác, cột không ghi đơn giá; Σ tiền người = Σ tiền ngày', () => {
    const nai = [{ ten_pham_cap: 'Nải', so_thung: 10, so_tham_chieu: 13 }];
    const ph = (ngay: string): PhieuKhoan => ({
      ngay,
      chi_tiet: [{ loai_chuyen: 'XAN_NAI', nhan_vien: [nv('A', 7.5), nv('B', 7.5), nv('C', 7.5, 1)] }],
    });
    const kq = khoanThang({
      phieus: [ph('2026-11-20'), ph('2026-11-10'), ph('2026-11-21')],
      bcscTheoNgay: new Map([
        ['2026-11-10', bcsc('2026-11-10', nai)],
        ['2026-11-20', bcsc('2026-11-20', nai)],
      ]),
      lichDonGia: lich,
      caiDatNgay: () => ({ ...CD, donGiaGioCong: 20_000, donGiaGioTc: 30_000 }),
    });
    expect(kq.ngay.map((k) => [k.ngay, k.tongTien, k.coBcsc])).toEqual([
      ['2026-11-10', 91_000, true],
      ['2026-11-20', 104_000, true],
      ['2026-11-21', 0, false],
    ]);
    expect(kq.cotPhamCap).toEqual([{ khoa: 'nải', ten: 'Nải', donGia: null }]);
    expect(kq.tong.tongTien).toBe(195_000);
    expect(kq.nguoi.reduce((s, d) => s + d.tienKhoan, 0)).toBe(195_000);
    const c = kq.nguoi.find((d) => d.ho_ten === 'C')!;
    expect(c.soNgay).toBe(3);
    expect(c.luongGio).toBe(3 * (7.5 * 20_000 + 30_000));
    expect(c.chenhLech).toBe(c.tienKhoan - c.luongGio);
  });

  it('một giá cả tháng → cột có đơn giá', () => {
    const kq = khoanThang({
      phieus: [phieu22('2026-11-25')],
      bcscTheoNgay: new Map([['2026-11-25', bcsc('2026-11-25')]]),
      lichDonGia: LICH,
      caiDatNgay: () => CD,
    });
    expect(kq.cotPhamCap.map((c) => [c.ten, c.donGia])).toEqual([
      ['Nải', 700],
      ['CP lớn', 900],
      ['CP nhỏ', 1000],
      ['CL', 600],
      ['Nội địa', 600],
      ['Nội địa 8kg', 600],
    ]);
    expect(kq.tong.tb).toBe(275_141);
    expect(kq.nguoi.reduce((s, d) => s + d.tienKhoan, 0)).toBe(6_053_100);
  });
});

describe('ô nhập đơn giá', () => {
  it('trống không phải 0đ; «1.000» = 1000; sai → lỗi', () => {
    expect(docDonGiaNhap('')).toBe('trong');
    expect(docDonGiaNhap('  ')).toBe('trong');
    expect(docDonGiaNhap('0')).toBe(0);
    expect(docDonGiaNhap('1.000')).toBe(1000);
    expect(docDonGiaNhap('0,5')).toBe(0.5);
    expect(docDonGiaNhap('0.5')).toBe(0.5);
    expect(docDonGiaNhap('abc')).toBe('loi');
    expect(docDonGiaNhap('-5')).toBe('loi');
  });

  it('bảng nhập → jsonb theo tên gốc, bỏ ô trống; có ô sai → null', () => {
    const ten = { 'nải': 'Nải', cl: 'CL' };
    expect(donGiaNhapSangDb(ten, { 'nải': '700', cl: '' })).toEqual({ Nải: 700 });
    expect(donGiaNhapSangDb(ten, { 'nải': '700', cl: 'x' })).toBeNull();
  });
});
