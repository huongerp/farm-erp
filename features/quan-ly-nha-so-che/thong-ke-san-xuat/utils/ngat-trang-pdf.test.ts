import { describe, it, expect } from 'vitest';
import { chonDiemNgatTrang } from './ngat-trang-pdf';

describe('chonDiemNgatTrang', () => {
  it('vừa một trang → chỉ một điểm kết thúc', () => {
    expect(chonDiemNgatTrang(800, 1000, [100, 200])).toEqual([800]);
  });

  it('cắt ở mép dòng xa nhất còn vừa trang, không cắt cố định', () => {
    // dòng cao 30px: mép 30, 60, …; trang 100px → cắt ở 90, 180, 270 rồi hết ở 300
    const mep = Array.from({ length: 10 }, (_, i) => (i + 1) * 30);
    expect(chonDiemNgatTrang(300, 100, mep)).toEqual([90, 180, 270, 300]);
  });

  it('không có mép dòng trong nửa sau trang (khối quá cao) → cắt cứng ở chiều cao trang', () => {
    expect(chonDiemNgatTrang(250, 100, [20, 240])).toEqual([100, 200, 250]);
  });

  it('bỏ điểm ngoài khoảng, trùng lặp, chưa sắp xếp', () => {
    expect(chonDiemNgatTrang(200, 100, [180, 90, 90, -5, 0, 200, 999])).toEqual([90, 180, 200]);
  });

  it('chiều cao trang không hợp lệ → một trang; ảnh rỗng → không trang nào', () => {
    expect(chonDiemNgatTrang(500, 0, [])).toEqual([500]);
    expect(chonDiemNgatTrang(0, 100, [])).toEqual([]);
  });
});
