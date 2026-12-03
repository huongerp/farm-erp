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

  it('cụm 2 và 3 farm xoay vòng không sót farm', () => {
    const t12 = [
      { idChiNhanh: 'f1', idNhanVien: 'A' },
      { idChiNhanh: 'f2', idNhanVien: 'A' },
      { idChiNhanh: 'f3', idNhanVien: 'A' },
      { idChiNhanh: 'f4', idNhanVien: 'B' },
      { idChiNhanh: 'f5', idNhanVien: 'B' },
    ];
    const t1 = xoayVongPhanCong(t12, FARMS);
    expect(t1.filter((r) => r.idNhanVien === 'A').map((r) => r.idChiNhanh)).toEqual(['f4', 'f5']);
    expect(t1.filter((r) => r.idNhanVien === 'B').map((r) => r.idChiNhanh)).toEqual(['f1', 'f2', 'f3']);
  });

  it('1 giám sát thì giữ nguyên', () => {
    const rows = [{ idChiNhanh: 'f1', idNhanVien: 'A' }];
    expect(xoayVongPhanCong(rows, FARMS)).toEqual(rows);
  });
});

describe('giamSatSaiSoFarm', () => {
  it('báo giám sát ngoài 2–3 farm (1 farm và 4 farm), 2 và 3 farm hợp lệ', () => {
    const pc = (nv: string, ...fs: string[]) => fs.map((f) => ({ idChiNhanh: f, idNhanVien: nv }));
    expect(
      giamSatSaiSoFarm([
        ...pc('A', 'f1', 'f2'),
        ...pc('B', 'f3'),
        ...pc('C', 'f4', 'f5', 'f6'),
        ...pc('D', 'g1', 'g2', 'g3', 'g4'),
      ])
    ).toEqual([
      { idNhanVien: 'B', soFarm: 1 },
      { idNhanVien: 'D', soFarm: 4 },
    ]);
  });
});
