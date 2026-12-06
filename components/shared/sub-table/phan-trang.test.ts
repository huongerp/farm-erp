import { describe, expect, it } from 'vitest';

import { kepTrang, tongSoTrang, trangChuaDong } from './phan-trang';

describe('phân trang SubTable', () => {
  it('tongSoTrang: tối thiểu 1, làm tròn lên', () => {
    expect(tongSoTrang(0, 100)).toBe(1);
    expect(tongSoTrang(100, 100)).toBe(1);
    expect(tongSoTrang(1404, 100)).toBe(15);
  });

  it('kepTrang: trang vượt quá sau khi lọc → về trang cuối hợp lệ', () => {
    expect(kepTrang(15, 230, 100)).toBe(3);
    expect(kepTrang(7, 0, 100)).toBe(1);
  });

  it('kepTrang: giữ nguyên trang hợp lệ, trang < 1 về 1', () => {
    expect(kepTrang(2, 230, 100)).toBe(2);
    expect(kepTrang(0, 230, 100)).toBe(1);
  });

  it('trangChuaDong: dòng đầu/cuối của một trang', () => {
    expect(trangChuaDong(0, 100)).toBe(1);
    expect(trangChuaDong(99, 100)).toBe(1);
    expect(trangChuaDong(100, 100)).toBe(2);
  });
});
