import { describe, expect, it } from 'vitest';
import { locMocThayDoi, mocTheoNgay, tinhNsKyVong, type MocKyVong } from './ke-hoach-nhan-su-cai-dat';

const moc = (id_chi_nhanh: string, tu_ngay: string, kg_moi_buong = 15, kg_moi_nguoi = 300): MocKyVong => ({
  id: `${id_chi_nhanh}-${tu_ngay}`,
  id_chi_nhanh,
  tu_ngay,
  kg_moi_buong,
  kg_moi_nguoi,
});

describe('công thức NS kỳ vọng SC', () => {
  it('lấy mốc gần nhất ≤ ngày, đúng nhà', () => {
    const mocs = [moc('10', '2027-01-10', 16), moc('10', '2026-12-26'), moc('11', '2026-12-30', 14)];
    expect(mocTheoNgay(mocs, '10', '2026-12-25')).toBeNull();
    expect(mocTheoNgay(mocs, '10', '2027-01-09')?.kg_moi_buong).toBe(15);
    expect(mocTheoNgay(mocs, '10', '2027-01-10')?.kg_moi_buong).toBe(16);
    expect(mocTheoNgay(mocs, '12', '2027-01-10')).toBeNull();
  });

  it('dự thu × kg/buồng ÷ kg/người, làm tròn thường', () => {
    const h = { kg_moi_buong: 15, kg_moi_nguoi: 300 };
    expect(tinhNsKyVong(400, h)).toBe(20);
    expect(tinhNsKyVong(350, h)).toBe(18);
    expect(tinhNsKyVong(349, h)).toBe(17);
    expect(tinhNsKyVong(0, h)).toBe(0);
    expect(tinhNsKyVong(null, h)).toBe(0);
  });

  it('chỉ lưu nhà đã đổi số; thiếu một số hoặc xoá trống số đang có thì báo', () => {
    const mocs = [moc('10', '2026-12-26'), moc('13', '2026-12-26')];
    const kq = locMocThayDoi(
      {
        '10': { kg_moi_buong: 15, kg_moi_nguoi: 300 },
        '11': { kg_moi_buong: 14.5, kg_moi_nguoi: 280 },
        '12': { kg_moi_buong: 14, kg_moi_nguoi: 0 },
        '13': { kg_moi_buong: 0, kg_moi_nguoi: 0 },
        '15': { kg_moi_buong: 0, kg_moi_nguoi: 0 },
      },
      mocs,
      '2026-12-28'
    );
    expect(kq.rows).toEqual([{ id_chi_nhanh: '11', tu_ngay: '2026-12-28', kg_moi_buong: 14.5, kg_moi_nguoi: 280 }]);
    expect(kq.thieu).toEqual(['12', '13']);
  });
});
