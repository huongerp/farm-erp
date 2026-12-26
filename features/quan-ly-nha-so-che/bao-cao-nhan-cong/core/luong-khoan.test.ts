import { describe, expect, it } from 'vitest';
import {
  docDonGiaNhap,
  donGiaKhoanTaiNgay,
  donGiaKhoanTuDb,
  donGiaNhapSangDb,
  khoanCaiDatTuDb,
  khoanNgay,
  khoanThang,
  tienKhoanNgay,
  tinhThuongXepLoai,
  TUY_CHON_KHOAN_MAC_DINH,
  type BcscKhoanNgay,
  type PhieuKhoan,
  type XepLoaiKhoan,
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
  it('22 người, tổng giờ 177, Đ/giờ = round(6.053.100 ÷ 177)', () => {
    const k = khoanNgay(phieu22('2026-11-25'), bcsc('2026-11-25'), GIA, CD);
    expect(k.slNhanSu).toBe(22);
    expect(k.tongGio).toBe(177);
    expect(k.tongTien).toBe(6_053_100);
    expect(k.donGiaGio).toBe(Math.round(6_053_100 / 177));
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
    expect(k.donGiaGio).toBe(Math.round(6_053_100 / 16));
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
    expect(kq.tong.donGiaGio).toBe(Math.round(6_053_100 / 177));
    expect(kq.nguoi.reduce((s, d) => s + d.tienKhoan, 0)).toBe(6_053_100);
  });
});

describe('tuỳ chọn khoán + thưởng xếp loại A/B (migration 147)', () => {
  const nai = [{ ten_pham_cap: 'Nải', so_thung: 10, so_tham_chieu: 13 }];
  const nvCoViTri = (ho_ten: string, vi_tri: string, gio = 7.5) => ({
    id_nhan_vien: null,
    ho_ten,
    vi_tri,
    so_nhom: 1,
    so_gio_cong: gio,
    so_gio_tc: 0,
  });
  const nhomLuong = (vt: string | null | undefined) => (vt === 'Quản lý' ? ('quan_ly' as const) : null);

  it('khoanCaiDatTuDb: thiếu dòng / sai → mặc định bỏ QL, bật thưởng, 20k/13k', () => {
    expect(khoanCaiDatTuDb(null)).toEqual(TUY_CHON_KHOAN_MAC_DINH);
    expect(khoanCaiDatTuDb({ bo_ql: false, thuong_xep_loai: false, muc_a: '25000', muc_b: 15000 })).toEqual({
      boQl: false,
      thuongXepLoai: false,
      mucA: 25000,
      mucB: 15000,
    });
    expect(khoanCaiDatTuDb({ muc_a: 'x', muc_b: -1 })).toMatchObject({ mucA: 20000, mucB: 13000 });
  });

  it('tinhThuongXepLoai: A/B × số ngày, C/chưa xếp/tắt = 0', () => {
    const tc = TUY_CHON_KHOAN_MAC_DINH;
    expect(tinhThuongXepLoai('A', 26, tc)).toBe(520_000);
    expect(tinhThuongXepLoai('B', 26, tc)).toBe(338_000);
    expect(tinhThuongXepLoai('C', 26, tc)).toBe(0);
    expect(tinhThuongXepLoai(null, 26, tc)).toBe(0);
    expect(tinhThuongXepLoai('A', 26, { ...tc, thuongXepLoai: false })).toBe(0);
    expect(tinhThuongXepLoai('A', 0, tc)).toBe(0);
  });

  it('bỏ QL khỏi chia khoán: QL có dòng nhưng tiền khoán 0, người khác nhận hết quỹ; tắt bỏ QL → chia như cũ', () => {
    const phieu: PhieuKhoan = {
      ngay: '2026-12-10',
      chi_tiet: [
        {
          loai_chuyen: 'XAN_NAI',
          nhan_vien: [nvCoViTri('Quản lý A', 'Quản lý'), nvCoViTri('Công nhân B', 'Công nhân')],
        },
      ],
    };
    const kq = khoanThang({
      phieus: [phieu],
      bcscTheoNgay: new Map([['2026-12-10', bcsc('2026-12-10', nai)]]),
      lichDonGia: LICH,
      caiDatNgay: () => CD,
      nhomLuong,
      tuyChon: TUY_CHON_KHOAN_MAC_DINH,
    });
    const ql = kq.nguoi.find((d) => d.ho_ten === 'Quản lý A')!;
    const cn = kq.nguoi.find((d) => d.ho_ten === 'Công nhân B')!;
    expect(ql.duocChiaKhoan).toBe(false);
    expect(ql.tienKhoan).toBe(0);
    expect(cn.tienKhoan).toBe(kq.tong.tongTien);
    expect(kq.ngay[0].donGiaGio).toBe(Math.round(kq.tong.tongTien / 7.5));

    const kqTat = khoanThang({
      phieus: [phieu],
      bcscTheoNgay: new Map([['2026-12-10', bcsc('2026-12-10', nai)]]),
      lichDonGia: LICH,
      caiDatNgay: () => CD,
      nhomLuong,
      tuyChon: { ...TUY_CHON_KHOAN_MAC_DINH, boQl: false },
    });
    const qlTat = kqTat.nguoi.find((d) => d.ho_ten === 'Quản lý A')!;
    expect(qlTat.duocChiaKhoan).toBe(true);
    expect(qlTat.tienKhoan).toBeCloseTo(kqTat.tong.tongTien / 2, 6);
  });

  it('thưởng xếp loại theo tháng: A/B × số ngày công (QL vẫn được thưởng), C/trống 0; tắt thưởng → 0', () => {
    const ph = (ngay: string): PhieuKhoan => ({
      ngay,
      chi_tiet: [
        {
          loai_chuyen: 'XAN_NAI',
          nhan_vien: [
            nvCoViTri('Quản lý A', 'Quản lý'),
            nvCoViTri('Công nhân B', 'Công nhân'),
            nvCoViTri('Công nhân C', 'Công nhân'),
            nvCoViTri('Công nhân D', 'Công nhân'),
          ],
        },
      ],
    });
    const xepLoai = new Map<string, XepLoaiKhoan>([
      ['ten:quản lý a', 'A'],
      ['ten:công nhân b', 'B'],
      ['ten:công nhân c', 'C'],
    ]);
    const kq = khoanThang({
      phieus: [ph('2026-12-10'), ph('2026-12-11'), ph('2026-12-12')],
      bcscTheoNgay: new Map([
        ['2026-12-10', bcsc('2026-12-10', nai)],
        ['2026-12-11', bcsc('2026-12-11', nai)],
        ['2026-12-12', bcsc('2026-12-12', nai)],
      ]),
      lichDonGia: LICH,
      caiDatNgay: () => CD,
      nhomLuong,
      tuyChon: TUY_CHON_KHOAN_MAC_DINH,
      xepLoaiTheoKhoa: xepLoai,
    });
    const lay = (ten: string) => kq.nguoi.find((d) => d.ho_ten === ten)!;
    expect(lay('Quản lý A')).toMatchObject({ xepLoai: 'A', soNgay: 3, thuongXepLoai: 60_000 });
    expect(lay('Công nhân B')).toMatchObject({ xepLoai: 'B', soNgay: 3, thuongXepLoai: 39_000 });
    expect(lay('Công nhân C')).toMatchObject({ xepLoai: 'C', thuongXepLoai: 0 });
    expect(lay('Công nhân D')).toMatchObject({ xepLoai: null, thuongXepLoai: 0 });
    expect(kq.tong.thuongXepLoai).toBe(99_000);

    const kqTat = khoanThang({
      phieus: [ph('2026-12-10')],
      bcscTheoNgay: new Map([['2026-12-10', bcsc('2026-12-10', nai)]]),
      lichDonGia: LICH,
      caiDatNgay: () => CD,
      nhomLuong,
      tuyChon: { ...TUY_CHON_KHOAN_MAC_DINH, thuongXepLoai: false },
      xepLoaiTheoKhoa: xepLoai,
    });
    expect(kqTat.tong.thuongXepLoai).toBe(0);
    expect(kqTat.nguoi.find((d) => d.ho_ten === 'Quản lý A')?.xepLoai).toBe('A');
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

describe('khoanThang: xem từng ngày', () => {
  const nai = [{ ten_pham_cap: 'Nải', so_thung: 10, so_tham_chieu: 13 }];
  const lich = donGiaKhoanTuDb([
    { tu_ngay: '2026-11-15', don_gia: { Nải: 800 } },
    { tu_ngay: '2026-11-01', don_gia: { Nải: 700 } },
  ]);
  const cd = () => ({ ...CD, donGiaGioCong: 20_000, donGiaGioTc: 30_000 });
  // 10/11: A, B, C; 20/11: A, B, D (D làm 2 chuyền trong ngày); 21/11: A (chưa có BCSC).
  const phieus: PhieuKhoan[] = [
    { ngay: '2026-11-10', chi_tiet: [{ loai_chuyen: 'XAN_NAI', nhan_vien: [nv('A', 7.5), nv('B', 7.5, 1), nv('C', 8.5)] }] },
    {
      ngay: '2026-11-20',
      chi_tiet: [
        { loai_chuyen: 'XAN_NAI', nhan_vien: [nv('A', 7), nv('B', 7.5, 2), nv('D', 3)] },
        { loai_chuyen: 'TIA_DANH_GIA' as LoaiChuyen, nhan_vien: [nv('D', 4.5, 1)] },
      ],
    },
    { ngay: '2026-11-21', chi_tiet: [{ loai_chuyen: 'XAN_NAI', nhan_vien: [nv('A', 8)] }] },
  ];
  const bcscTheoNgay = new Map([
    ['2026-11-10', bcsc('2026-11-10', nai)],
    ['2026-11-20', bcsc('2026-11-20', nai)],
  ]);
  const tinh = (chiNgay?: string) => khoanThang({ phieus, bcscTheoNgay, lichDonGia: lich, caiDatNgay: cd, chiNgay });

  it('chi tiết ngày của mỗi người cộng lại đúng số tháng; chênh lệch ngày = tiền − lương', () => {
    const kq = tinh();
    for (const d of kq.nguoi) {
      expect(d.chiTietNgay.map((x) => x.ngay)).toEqual([...d.chiTietNgay.map((x) => x.ngay)].sort());
      expect(d.chiTietNgay).toHaveLength(d.soNgay);
      expect(d.chiTietNgay.reduce((s, x) => s + x.tienKhoan, 0)).toBe(d.tienKhoan);
      expect(d.chiTietNgay.reduce((s, x) => s + x.luongGio, 0)).toBe(d.luongGio);
      expect(d.chiTietNgay.reduce((s, x) => s + x.gio, 0)).toBeCloseTo(d.gio, 9);
      for (const x of d.chiTietNgay) {
        expect(Number.isInteger(x.tienKhoan)).toBe(true);
        expect(x.chenhLech).toBe(x.tienKhoan - x.luongGio);
      }
    }
    const a = kq.nguoi.find((d) => d.ho_ten === 'A')!;
    expect(a.chiTietNgay.map((x) => [x.ngay, x.luongGio])).toEqual([
      ['2026-11-10', 150_000],
      ['2026-11-20', 140_000],
      ['2026-11-21', 160_000],
    ]);
    expect(a.chiTietNgay[2].tienKhoan).toBe(0);
  });

  it('chiNgay: chỉ còn đúng ngày đó, người không làm ngày đó không có dòng, Σ tiền người = tiền ngày', () => {
    const kq = tinh('2026-11-20');
    expect(kq.ngay.map((k) => k.ngay)).toEqual(['2026-11-20']);
    expect(kq.nguoi.map((d) => d.ho_ten).sort()).toEqual(['A', 'B', 'D']);
    expect(kq.tong.tongTien).toBe(104_000);
    expect(kq.nguoi.reduce((s, d) => s + d.tienKhoan, 0)).toBe(104_000);
    for (const d of kq.nguoi) {
      expect(d.soNgay).toBe(1);
      expect(d.chiTietNgay).toHaveLength(1);
    }
    const b = kq.nguoi.find((d) => d.ho_ten === 'B')!;
    expect(b.luongGio).toBe(7.5 * 20_000 + 2 * 30_000);
    // Cùng ngày, tiền của một người ở xem ngày = ở xem tháng (±1đ do làm tròn chéo người).
    const bThang = tinh().nguoi.find((d) => d.ho_ten === 'B')!.chiTietNgay.find((x) => x.ngay === '2026-11-20')!;
    expect(Math.abs(b.tienKhoan - bThang.tienKhoan)).toBeLessThanOrEqual(1);
  });

  it('người làm 2 chuyền trong một ngày: dòng ngày đó có đủ cả 2 chuyền, giờ cộng cả hai', () => {
    const d = tinh().nguoi.find((x) => x.ho_ten === 'D')!;
    expect(d.chiTietNgay).toHaveLength(1);
    expect([...d.chiTietNgay[0].chuyen].sort()).toEqual(['TIA_DANH_GIA', 'XAN_NAI'].sort());
    expect(d.chiTietNgay[0].gio).toBeCloseTo(3 + 4.5 + 1, 9);
  });
});

describe('giờ chờ chuối đã duyệt (migration 162)', () => {
  /** Số thật NSC fp1 25/12/2026: 161 giờ, tiền khoán 6.121.050, chờ 19,25 giờ. */
  const NGAY = '2026-12-25';
  const phieu: PhieuKhoan = {
    ngay: NGAY,
    chi_tiet: [{ loai_chuyen: 'XAN_NAI', nhan_vien: [...Array.from({ length: 18 }, (_, i) => nv(`CN ${i + 1}`, 8)), nv('QL', 17)] }],
  };
  const bc = bcsc(NGAY, [{ ten_pham_cap: 'Nải', so_thung: 1, so_tham_chieu: 6_121_050 }]);
  const opts = (gioCho: number, boQl = false) => ({ gioCho, tuyChon: { ...TUY_CHON_KHOAN_MAC_DINH, boQl } });

  it('Đ/giờ = tiền khoán ÷ (tổng giờ − giờ chờ); tiền từng người không đổi', () => {
    const truoc = khoanNgay(phieu, bc, { nải: 1 }, CD, opts(0));
    const sau = khoanNgay(phieu, bc, { nải: 1 }, CD, opts(19.25));
    expect(truoc).toMatchObject({ tongGio: 161, gioThanhToan: 161, donGiaGio: 38_019 });
    expect(sau).toMatchObject({ tongGio: 161, gioCho: 19.25, gioThanhToan: 141.75, donGiaGio: 43_182 });
    expect(sau.nguoi.map((p) => p.tien)).toEqual(truoc.nguoi.map((p) => p.tien));
  });

  it('bật Bỏ QL: trừ trên giờ người được chia', () => {
    const laQl = khoanNgay({ ...phieu, chi_tiet: [{ loai_chuyen: 'XAN_NAI', nhan_vien: [nv('A', 8), { ...nv('QL', 8), vi_tri: 'QL' }] }] }, bc, { nải: 1 }, CD, {
      ...opts(2, true),
      nhomLuong: (v) => (v === 'QL' ? 'quan_ly' : null),
    });
    expect(laQl).toMatchObject({ tongGio: 16, tongGioTinhKhoan: 8, gioThanhToan: 6 });
  });

  it('giờ chờ ≥ tổng giờ → giờ thanh toán 0, Đ/giờ trống', () => {
    expect(khoanNgay(phieu, bc, { nải: 1 }, CD, opts(200))).toMatchObject({ gioThanhToan: 0, donGiaGio: null });
  });

  it('tháng: chỉ trừ đúng ngày có giờ chờ, Đ/giờ tháng = Σ tiền ÷ Σ giờ thanh toán', () => {
    const N2 = '2026-12-26';
    const kq = khoanThang({
      phieus: [phieu, { ...phieu, ngay: N2 }],
      bcscTheoNgay: new Map([[NGAY, bc], [N2, { ...bc, ngay: N2 }]]),
      lichDonGia: donGiaKhoanTuDb([{ tu_ngay: '2026-12-01', don_gia: { Nải: 1 } }]),
      caiDatNgay: () => CD,
      tuyChon: { ...TUY_CHON_KHOAN_MAC_DINH, boQl: false },
      gioChoTheoNgay: new Map([[NGAY, 19.25]]),
    });
    expect(kq.ngay.map((k) => k.gioThanhToan)).toEqual([141.75, 161]);
    expect(kq.tong).toMatchObject({ tongGio: 322, gioCho: 19.25, gioThanhToan: 302.75, donGiaGio: Math.round(12_242_100 / 302.75) });
  });
});
