import { describe, expect, it } from 'vitest';
import { docKhoaMauBuong, dongThieuSoKy, khoaMauBuong, nhanKhoang, sizeNguoc, tomTatMauBuong, tongTuMauBuong } from './mau-buong';

const b = (id_mau_1: string | null, so_ky: number | null, so_nai: number | null, size_dau: number | null, size_cuoi: number | null, id_mau_2: string | null = null) => ({
  id_mau_1,
  id_mau_2,
  so_ky,
  so_nai,
  size_dau,
  size_cuoi,
});

describe('tongTuMauBuong', () => {
  it('cộng số buồng + kg, bỏ dòng chưa có số nào, không lệch số lẻ', () => {
    expect(tongTuMauBuong([b('1', 20.1, 9, 46, 42), b('1', 20.2, null, null, null), b('1', null, null, null, null)])).toEqual({
      soBuong: 2,
      tongKg: 40.3,
    });
  });

  it('không dòng nào có kg (chỉ ghi nải / size) hoặc chưa nhập → null, gõ tay tổng', () => {
    expect(tongTuMauBuong([b('1', null, 9, 46, 42)])).toBeNull();
    expect(tongTuMauBuong([])).toBeNull();
  });
});

describe('dongThieuSoKy', () => {
  it('chỉ bắt dòng có số mà thiếu kg khi dòng khác đã cân', () => {
    expect(dongThieuSoKy([b('1', 20, 9, 46, 42), b('1', null, 8, 45, 41), b('1', null, null, null, null)])).toEqual([1]);
    expect(dongThieuSoKy([b('1', null, 9, 46, 42), b('1', null, 8, 45, 41)])).toEqual([]);
  });
});

describe('tomTatMauBuong', () => {
  it('gom theo cặp màu, trung bình chỉ tính buồng có số', () => {
    const kq = tomTatMauBuong([b('6', 20, 9, 47, 42), b('8', 18, 8, 45, 40, '9'), b('6', 22, null, 46, null)]);
    expect(kq.map((k) => [k.id_mau_1, k.id_mau_2, k.soBuong])).toEqual([
      ['6', null, 2],
      ['8', '9', 1],
    ]);
    expect(kq[0].soNai).toEqual({ min: 9, max: 9, tb: 9 });
    expect(kq[0].sizeDau).toEqual({ min: 46, max: 47, tb: 46.5 });
  });

  it('không chọn màu vẫn có nhóm riêng', () => {
    expect(tomTatMauBuong([b(null, null, 9, null, null)])).toMatchObject([{ khoa: '', id_mau_1: null, soBuong: 1, soKy: null }]);
  });
});

it('khoá màu đọc ngược lại đúng cặp', () => {
  expect(docKhoaMauBuong(khoaMauBuong({ id_mau_1: '8', id_mau_2: '9' }))).toEqual({ id_mau_1: '8', id_mau_2: '9' });
  expect(docKhoaMauBuong('')).toEqual({ id_mau_1: null, id_mau_2: null });
});

it('size cuối lớn hơn size đầu → cảnh báo; thiếu một bên thì không', () => {
  expect(sizeNguoc(b('1', null, null, 42, 46))).toBe(true);
  expect(sizeNguoc(b('1', null, null, 46, 46))).toBe(false);
  expect(sizeNguoc(b('1', null, null, null, 46))).toBe(false);
});

it('nhãn khoảng: một số, khoảng + TB, trống', () => {
  expect(nhanKhoang({ min: 9, max: 9, tb: 9 }, String, 'TB')).toBe('9');
  expect(nhanKhoang({ min: 46, max: 47, tb: 46.5 }, String, 'TB')).toBe('46–47 (TB 46.5)');
  expect(nhanKhoang(null, String, 'TB')).toBe('—');
});
