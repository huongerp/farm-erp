import { describe, expect, it } from 'vitest';
import { danhGia, dinhMucHieuLuc, gopSanLuong, thangTruoc, tinhDinhBien, tinhSoKho, vatTuDungLoai, type DuLieuDinhBien } from './tinh-dinh-bien';
import type { DongKho, LoaiSanLuong, NguonSanLuong, VatTu } from './types';

const loai = (id: string, nguon: NguonSanLuong = 'bcsc_thung'): LoaiSanLuong => ({
  id, ten: id, dvt: 'Thùng', nguon, phamCap: [], coThung: null, thuTu: 0, dangDung: true,
});
const kho = (idVatTu: string, p: Partial<DongKho>): DongKho => ({
  idChiNhanh: '1', idMaHangGan: idVatTu, idVatTu, tonDau: 0, nhap: 0, chuyenDen: 0, chuyenDi: 0, xuat: 0, dieuChinh: 0, tonCuoi: 0, ...p,
});
const vatTu = (id: string, heSoQuyDoi: number, dinhMuc: Record<string, number>): VatTu => ({
  id, ten: id, dvtKho: 'Kho', dvtSuDung: 'SD', heSoQuyDoi, nguongPct: 2, ghiChu: '', thuTu: 0, dangDung: true, hangHoa: [],
  dinhMuc: Object.entries(dinhMuc).map(([idSanLuong, dm]) => ({ hieuLucTu: '2026-01-01', idSanLuong, dinhMuc: dm })),
});
const chay = (p: Partial<DuLieuDinhBien>) =>
  tinhDinhBien({ tu: '2026-12-01', den: '2026-12-31', chiNhanhIds: ['1'], vatTu: [], loaiSanLuong: [], kho: [], tuDong: [], nhapTay: [], tonDem: [], ...p });

describe('khớp file Excel mẫu', () => {
  const loaiSanLuong = [loai('t13'), loai('t18'), loai('tong'), loai('buong', 'nhap_tay')];
  const kq = chay({
    loaiSanLuong,
    tuDong: [
      { idChiNhanh: '1', idSanLuong: 't13', soLuong: 1500 },
      { idChiNhanh: '1', idSanLuong: 't18', soLuong: 500 },
      { idChiNhanh: '1', idSanLuong: 'tong', soLuong: 2000 },
    ],
    nhapTay: [{ idChiNhanh: '1', idSanLuong: 'buong', soLuong: 800 }],
    vatTu: [
      vatTu('keo', 1, { tong: 0.0105 }),
      vatTu('hutAm', 200, { t13: 1, t18: 2 }),
      vatTu('phen', 1, {}),
      vatTu('chongDo', 435, { buong: 0.8 }),
      vatTu('nilong', 85, { buong: 0.85 }),
    ],
    kho: [
      kho('keo', { tonDau: 2, nhap: 20, xuat: 21, tonCuoi: 1 }),
      kho('hutAm', { tonDau: 0.5, nhap: 12.5, xuat: 12.75, tonCuoi: 0.25 }),
      kho('phen', { tonDau: 10, xuat: 3, tonCuoi: 7 }),
      kho('chongDo', { tonDau: 4, nhap: 1, xuat: 2, tonCuoi: 3 }),
      kho('nilong', { nhap: 13, xuat: 12.5, tonCuoi: 0.5 }),
    ],
  });
  const dong = (id: string) => kq.dong.find((d) => d.vatTu.id === id)!;

  it('keo 21/21 đạt; dây chống đổ +35,9%; nilong +56,25%', () => {
    expect(dong('keo')).toMatchObject({ thucTeSuDung: 21, dinhMucSuDung: 21, chenh: 0, ketQua: 'dat' });
    expect(dong('chongDo')).toMatchObject({ thucTeSuDung: 870, dinhMucSuDung: 640, chenh: 230, ketQua: 'vuot' });
    expect(dong('chongDo').tyLe).toBeCloseTo(0.359375, 6);
    expect(dong('nilong').tyLe).toBeCloseTo(0.5625, 6);
  });
  it('một mã dùng cho hai loại thùng: định mức cộng cả hai (1.500×1 + 500×2)', () => {
    expect(dong('hutAm')).toMatchObject({ thucTeSuDung: 2550, dinhMucSuDung: 2500, chenh: 50, ketQua: 'dat' });
  });
  it('chưa khai định mức → vẫn hiện số dùng, không đánh giá', () => {
    expect(dong('phen')).toMatchObject({ thucTeSuDung: 3, dinhMucSuDung: null, tyLe: null, ketQua: 'chua_du' });
  });
});

it('ví dụ của khách: mua 1.500 tem, đánh dấu 1.200 → lệch 300 (25%)', () => {
  const { dong } = chay({
    loaiSanLuong: [loai('cay', 'nhap_tay')],
    nhapTay: [{ idChiNhanh: '1', idSanLuong: 'cay', soLuong: 1200 }],
    vatTu: [vatTu('tem', 100, { cay: 1 })],
    kho: [kho('tem', { nhap: 15, xuat: 15 })],
  });
  expect(dong[0]).toMatchObject({ thucTeSuDung: 1500, chenh: 300, tyLe: 0.25, ketQua: 'vuot' });
});

describe('danhGia', () => {
  it('đúng ngưỡng vẫn đạt, quá ngưỡng là vượt; thấp quá 10% là bất thường', () => {
    expect(danhGia(102, 100, 2).ketQua).toBe('dat');
    expect(danhGia(102.1, 100, 2).ketQua).toBe('vuot');
    expect(danhGia(90, 100, 2).ketQua).toBe('dat');
    expect(danhGia(89.9, 100, 2).ketQua).toBe('thap');
  });
  it('định mức 0 / chưa có → chưa đủ số', () => {
    expect(danhGia(5, 0, 2)).toEqual({ tyLe: null, ketQua: 'chua_du' });
    expect(danhGia(5, null, 2).ketQua).toBe('chua_du');
  });
});

describe('tinhSoKho', () => {
  it('không có tồn đếm: thực tế = phiếu xuất; chuyển kho không phải là dùng', () => {
    const s = tinhSoKho([kho('a', { tonDau: 13, chuyenDen: 100, chuyenDi: 5, xuat: 50, tonCuoi: 58 })], null, null);
    expect(s).toEqual({ tonDau: 13, nhan: 95, xuat: 50, tonCuoi: 58, thucTe: 50 });
  });
  it('điều chỉnh kiểm kê: tăng = hàng nhận chưa ghi phiếu, giảm = đã dùng / hao hụt', () => {
    expect(tinhSoKho([kho('a', { tonDau: 2, xuat: 9, dieuChinh: 7, tonCuoi: 0 })], null, null)).toMatchObject({ nhan: 7, thucTe: 9 });
    expect(tinhSoKho([kho('a', { tonDau: 13, xuat: 49, nhap: 100, dieuChinh: -1, tonCuoi: 63 })], null, null)).toMatchObject({ nhan: 100, thucTe: 50 });
  });
  it('tồn đếm cuối tháng đè tồn sổ: sổ còn 5, đếm còn 3 → dùng thêm 2', () => {
    expect(tinhSoKho([kho('a', { tonDau: 10, xuat: 5, tonCuoi: 5 })], null, 3)).toMatchObject({ tonCuoi: 3, thucTe: 7 });
  });
  it('đếm tháng trước 3 (sổ 5): phần thiếu 2 không tính lại vào tháng này, dù kho đã điều chỉnh hay chưa', () => {
    const chuaSua = tinhSoKho([kho('a', { tonDau: 5, nhap: 20, xuat: 10, tonCuoi: 15 })], 3, null);
    expect(chuaSua).toEqual({ tonDau: 3, nhan: 20, xuat: 10, tonCuoi: 13, thucTe: 10 });
    const daSua = tinhSoKho([kho('a', { tonDau: 5, nhap: 20, xuat: 10, dieuChinh: -2, tonCuoi: 13 })], 3, null);
    expect(daSua).toEqual(chuaSua);
  });
  it('đếm tháng trước dư 2 so với sổ: tương tự ở chiều tăng', () => {
    const daSua = tinhSoKho([kho('a', { tonDau: 5, nhap: 20, xuat: 10, dieuChinh: 2, tonCuoi: 17 })], 7, null);
    expect(daSua).toEqual({ tonDau: 7, nhan: 20, xuat: 10, tonCuoi: 17, thucTe: 10 });
  });
});

describe('xuất kho sử dụng', () => {
  it('chỉ là phiếu xuất: không gồm chuyển kho, kiểm kê; tồn đếm đổi thực tế chứ không đổi số xuất', () => {
    const dong = [kho('a', { tonDau: 20, nhap: 10, chuyenDi: 4, xuat: 5, dieuChinh: -1, tonCuoi: 20 }), kho('a', { tonDau: 3, xuat: 1.5, tonCuoi: 1.5 })];
    expect(tinhSoKho(dong, null, null)).toMatchObject({ xuat: 6.5, thucTe: 7.5 });
    expect(tinhSoKho(dong, null, 18)).toMatchObject({ xuat: 6.5, thucTe: 11 });
  });
  it('xem nhiều nơi thì cộng các nơi đang chọn', () => {
    const p = { vatTu: [vatTu('a', 1, {})], kho: [kho('a', { xuat: 2 }), kho('a', { idChiNhanh: '2', xuat: 3 }), kho('a', { idChiNhanh: '3', xuat: 9 })] };
    expect(chay({ ...p, chiNhanhIds: ['1', '2'] }).dong[0].kho.xuat).toBe(5);
  });
});

it('vatTuDungLoai: bắt cả định mức ở mốc cũ', () => {
  const a = vatTu('a', 1, { x: 1 });
  a.dinhMuc.push({ hieuLucTu: '2026-12-01', idSanLuong: 'y', dinhMuc: 2 });
  const ds = [a, vatTu('b', 1, { y: 1 })];
  expect(vatTuDungLoai(ds, 'x')).toEqual(['a']);
  expect(vatTuDungLoai(ds, 'y')).toEqual(['a', 'b']);
  expect(vatTuDungLoai(ds, 'z')).toEqual([]);
});

describe('sản lượng', () => {
  it('số gõ tay đè số tự lấy ở đúng chi nhánh đó, rồi cộng các chi nhánh', () => {
    const [o] = gopSanLuong(
      [loai('t')],
      ['1', '2'],
      [{ idChiNhanh: '1', idSanLuong: 't', soLuong: 100 }, { idChiNhanh: '2', idSanLuong: 't', soLuong: 50 }],
      [{ idChiNhanh: '2', idSanLuong: 't', soLuong: 70 }]
    );
    expect(o).toMatchObject({ so: 170, tuDong: 150, suaTay: true });
  });
  it('gõ tay 0 là số thật, chưa có số thì null', () => {
    expect(gopSanLuong([loai('t')], ['1'], [], [{ idChiNhanh: '1', idSanLuong: 't', soLuong: 0 }])[0].so).toBe(0);
    expect(gopSanLuong([loai('t')], ['1'], [], [])[0].so).toBeNull();
  });
});

it('dinhMucHieuLuc: lấy trọn bộ của mốc gần nhất, không trộn mốc cũ; trước mốc đầu thì rỗng', () => {
  const dm = [
    { hieuLucTu: '2026-01-01', idSanLuong: 'a', dinhMuc: 1 },
    { hieuLucTu: '2026-01-01', idSanLuong: 'b', dinhMuc: 2 },
    { hieuLucTu: '2026-12-01', idSanLuong: 'a', dinhMuc: 3 },
  ];
  expect(dinhMucHieuLuc(dm, '2026-11').map((d) => d.dinhMuc)).toEqual([1, 2]);
  expect(dinhMucHieuLuc(dm, '2026-12').map((d) => d.dinhMuc)).toEqual([3]);
  expect(dinhMucHieuLuc(dm, '2025-12')).toEqual([]);
});

it('thangTruoc qua năm', () => {
  expect(thangTruoc('2027-01-01')).toBe('2026-12-01');
  expect(thangTruoc('2026-12')).toBe('2026-11-01');
});

it('ẩn vật tư chỉ nằm tồn; hai nơi cộng lại, chuyển nội bộ triệt tiêu', () => {
  const { dong, soDongAn } = chay({
    chiNhanhIds: ['1', '2'],
    vatTu: [vatTu('nam', 1, {}), vatTu('chay', 1, {})],
    kho: [
      kho('nam', { tonDau: 12, tonCuoi: 12 }),
      kho('chay', { tonDau: 75, chuyenDi: 75 }),
      kho('chay', { idChiNhanh: '2', chuyenDen: 75, xuat: 30, tonCuoi: 45 }),
    ],
  });
  expect(soDongAn).toBe(1);
  expect(dong).toHaveLength(1);
  expect(dong[0].kho).toEqual({ tonDau: 75, nhan: 0, xuat: 30, tonCuoi: 45, thucTe: 30 });
});

describe('kỳ chọn khoảng ngày', () => {
  it('định mức đổi mốc giữa kỳ: cộng theo định mức hiệu lực từng tháng', () => {
    const vt: VatTu = {
      ...vatTu('a', 1, {}),
      dinhMuc: [
        { hieuLucTu: '2026-01-01', idSanLuong: 't', dinhMuc: 1 },
        { hieuLucTu: '2026-12-01', idSanLuong: 't', dinhMuc: 2 },
      ],
    };
    const kq = chay({
      tu: '2026-11-01',
      den: '2026-12-31',
      loaiSanLuong: [loai('t')],
      vatTu: [vt],
      tuDong: [
        { idChiNhanh: '1', idSanLuong: 't', thang: '2026-11', soLuong: 100 },
        { idChiNhanh: '1', idSanLuong: 't', thang: '2026-12', soLuong: 100 },
      ],
      kho: [kho('a', { nhap: 300, xuat: 300 })],
    });
    expect(kq.sanLuong[0]).toMatchObject({ so: 200, tuDong: 200 });
    expect(kq.dong[0].dinhMuc).toEqual([
      { loai: kq.sanLuong[0].loai, dinhMuc: 1, sanLuong: 100 },
      { loai: kq.sanLuong[0].loai, dinhMuc: 2, sanLuong: 100 },
    ]);
    expect(kq.dong[0].dinhMucSuDung).toBe(300);
  });

  it('số gõ tay theo tháng chỉ đè đúng tháng đó, cộng dồn cả kỳ', () => {
    const kq = chay({
      tu: '2026-11-01',
      den: '2026-12-31',
      loaiSanLuong: [loai('t')],
      vatTu: [vatTu('a', 1, { t: 1 })],
      tuDong: [
        { idChiNhanh: '1', idSanLuong: 't', thang: '2026-11', soLuong: 100 },
        { idChiNhanh: '1', idSanLuong: 't', thang: '2026-12', soLuong: 100 },
      ],
      nhapTay: [{ idChiNhanh: '1', idSanLuong: 't', thang: '2026-12', soLuong: 50 }],
      kho: [kho('a', { nhap: 150, xuat: 150 })],
    });
    expect(kq.sanLuong[0]).toMatchObject({
      so: 150,
      tuDong: 200,
      suaTay: true,
      theoThang: [
        { thang: '2026-11', so: 100 },
        { thang: '2026-12', so: 50 },
      ],
    });
    expect(kq.dong[0].dinhMucSuDung).toBe(150);
  });

  it('tồn đếm tháng trước chỉ thành tồn đầu khi kỳ bắt đầu ngày 1; tồn đếm tháng cuối kỳ vẫn đè tồn cuối', () => {
    const p = {
      chiNhanhIds: ['1'],
      vatTu: [vatTu('a', 1, {})],
      kho: [kho('a', { tonDau: 5, xuat: 2, tonCuoi: 3 })],
      tonDem: [
        { thang: '2026-10-01', idChiNhanh: '1', idVatTu: 'a', tonDem: 8, ghiChu: '' },
        { thang: '2026-12-01', idChiNhanh: '1', idVatTu: 'a', tonDem: 4, ghiChu: '' },
      ],
    };
    const tuDauThang = chay({ ...p, tu: '2026-11-01', den: '2026-12-31' }).dong[0];
    expect(tuDauThang.kho).toMatchObject({ tonDau: 8, tonCuoi: 4, thucTe: 4 });
    const giuaThang = chay({ ...p, tu: '2026-11-10', den: '2026-12-31' }).dong[0];
    expect(giuaThang.kho).toMatchObject({ tonDau: 5, tonCuoi: 4, thucTe: 1 });
  });
});
