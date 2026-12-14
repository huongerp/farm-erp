import { describe, expect, it } from 'vitest';
import type { FarmThuHoach } from './types';
import { traiPhangNgay } from './ngay-thu-hoach';
import { khoaKeHoachThang, pivotThongKe } from './stats-pivot';
import { taoAoaThongKe } from './thong-ke-xlsx';

const NHAN = {
  tieuDe: 'Báo cáo',
  moTaLoc: 'Kỳ: …',
  farm: 'Farm',
  chiTieu: 'Chỉ tiêu',
  dt: 'DT',
  huy: 'Huỷ',
  kh: 'KH',
  tt: 'TT',
  cl: 'CL',
  pct: '%',
  tongCot: 'Tổng',
  tongHang: 'Tổng cộng',
};

describe('taoAoaThongKe', () => {
  it('chế độ tháng: mỗi farm 6 dòng DT/Huỷ/KH/TT/CL/% + 6 dòng tổng, cột cuối là tổng hàng', () => {
    const pivot = pivotThongKe(
      traiPhangNgay([
        { nam: 2026, tuan: 18, id_chi_nhanh: '1', ten_chi_nhanh: 'fp1', ke_hoach_t2: 10, thuc_te_t2: 12, ke_hoach_t6: 20, thuc_te_t6: 15 },
      ] as unknown as FarmThuHoach[]),
      'thang',
      new Map([[khoaKeHoachThang('1', 2026, 4), 50]]),
      new Map([[khoaKeHoachThang('1', 2026, 4), 5]])
    );
    const aoa = taoAoaThongKe(pivot, ['T4/2026', 'T5/2026'], (fk) => `F${fk}`, NHAN, 'thang');
    expect(aoa[3]).toEqual(['Farm', 'Chỉ tiêu', 'T4/2026', 'T5/2026', 'Tổng']);
    expect(aoa.slice(4, 10)).toEqual([
      ['F1', 'DT', 50, '', 50],
      ['', 'Huỷ', 5, '', 5],
      ['', 'KH', 10, 20, 30],
      ['', 'TT', 12, 15, 27],
      ['', 'CL', 33, 5, 38], // T4: DT − Huỷ − TT; T5 chưa nhập DT: KH − TT
      ['', '%', 66, 25, 54.3], // T4: 33 ÷ 50; T5: 5 ÷ 20; tổng: 38 ÷ 70
    ]);
    expect(aoa[10]).toEqual(['Tổng cộng', 'DT', 50, '', 50]);
    expect(aoa).toHaveLength(16);
  });
});
