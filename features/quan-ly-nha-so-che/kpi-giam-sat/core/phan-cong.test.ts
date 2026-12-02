import { describe, expect, it } from 'vitest';
import { congThang, giamSatSaiSoFarm, thangDauThang, xoayVongPhanCong } from './phan-cong';

const FARMS = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];

describe('tháng', () => {
  it('chuẩn hoá và cộng qua năm', () => {
    expect(thangDauThang('2026-12')).toBe('2026-12-01');
    expect(thangDauThang('2026-12-17')).toBe('2026-12-01');
    expect(congThang('2026-12-01', 1)).toBe('2027-01-01');
    expect(congThang('2027-01', -1)).toBe('2026-12-01');
  });
});

describe('xoayVongPhanCong', () => {
  it('mỗi giám sát chuyển sang cụm farm kế tiếp', () => {
    const t12 = [
      { idChiNhanh: 'f1', idNhanVien: 'A' },
      { idChiNhanh: 'f2', idNhanVien: 'A' },
      { idChiNhanh: 'f3', idNhanVien: 'B' },
      { idChiNhanh: 'f5', idNhanVien: 'B' },
      { idChiNhanh: 'f4', idNhanVien: 'C' },
      { idChiNhanh: 'f6', idNhanVien: 'C' },
    ];
    const t1 = xoayVongPhanCong(t12, FARMS);
    const cua = (nv: string) => t1.filter((r) => r.idNhanVien === nv).map((r) => r.idChiNhanh).sort();
    expect(cua('A')).toEqual(['f3', 'f5']);
    expect(cua('B')).toEqual(['f4', 'f6']);
    expect(cua('C')).toEqual(['f1', 'f2']);
    expect(new Set(t1.map((r) => r.idChiNhanh)).size).toBe(6);
  });

  it('1 giám sát thì giữ nguyên', () => {
    const rows = [{ idChiNhanh: 'f1', idNhanVien: 'A' }];
    expect(xoayVongPhanCong(rows, FARMS)).toEqual(rows);
  });
});

describe('giamSatSaiSoFarm', () => {
  it('báo giám sát không đúng 2 farm', () => {
    expect(
      giamSatSaiSoFarm([
        { idChiNhanh: 'f1', idNhanVien: 'A' },
        { idChiNhanh: 'f2', idNhanVien: 'A' },
        { idChiNhanh: 'f3', idNhanVien: 'B' },
      ])
    ).toEqual([{ idNhanVien: 'B', soFarm: 1 }]);
  });
});
