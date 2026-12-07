import { describe, expect, it } from 'vitest';
import type { FarmThuHoach } from './types';
import { thangCuaTuan, traiPhangNgay } from './ngay-thu-hoach';
import { chenhLech, khoaKeHoachThang, pivotThongKe } from './stats-pivot';

function banGhi(p: Partial<FarmThuHoach>): FarmThuHoach {
  return { nam: 2026, tuan: 18, id_chi_nhanh: '1', ten_chi_nhanh: 'NSC fp1', ...p } as FarmThuHoach;
}

describe('thangCuaTuan — tháng mặc định của tuần theo ngày Thứ 5', () => {
  it('tuần vắt tháng rơi vào tháng chứa Thứ 5', () => {
    // Tuần 18/2026: 27/04 … 03/05, Thứ 5 = 30/04.
    expect(thangCuaTuan(2026, 18)).toEqual({ nam: 2026, thang: 4 });
    // Tuần 6/2026: 02/02 … 08/02.
    expect(thangCuaTuan(2026, 6)).toEqual({ nam: 2026, thang: 2 });
  });

  it('tuần 1 bắt đầu từ năm trước vẫn thuộc tháng 1 năm sau; tuần 53 thuộc tháng 12', () => {
    // Tuần 1/2026: 29/12/2025 … 04/01/2026, Thứ 5 = 01/01/2026.
    expect(thangCuaTuan(2026, 1)).toEqual({ nam: 2026, thang: 1 });
    // Tuần 53/2026: 28/12/2026 … 03/01/2027, Thứ 5 = 31/12/2026.
    expect(thangCuaTuan(2026, 53)).toEqual({ nam: 2026, thang: 12 });
  });
});

// Tuần 18/2026: T2–T5 thuộc tháng 4, T6–CN thuộc tháng 5.
const dong = traiPhangNgay([
  banGhi({ ke_hoach_t2: 10, thuc_te_t2: 12, ke_hoach_t5: 20, thuc_te_t5: 15, ke_hoach_cn: 5, thuc_te_cn: 5 }),
  banGhi({ tuan: 19, id_chi_nhanh: '2', ten_chi_nhanh: 'NSC fp2', ke_hoach_t3: 7, thuc_te_t3: 9 }),
]);

describe('pivotThongKe — KH theo dự thu tháng', () => {
  it('chế độ tháng: ô có dự thu tháng thì KH = dự thu tháng; chưa nhập thì giữ Σ KH ngày', () => {
    const keHoachThang = new Map([[khoaKeHoachThang('1', 2026, 4), 100]]);
    const p = pivotThongKe(dong, 'thang', keHoachThang);
    expect(p.matrix.get('1')!.get('2026-04')).toEqual({ keHoach: 100, thucTe: 27 });
    expect(p.matrix.get('1')!.get('2026-05')).toEqual({ keHoach: 5, thucTe: 5 });
    expect(p.rowTotals.get('1')).toEqual({ keHoach: 105, thucTe: 32 });
    expect(p.colTotals.get('2026-04')).toEqual({ keHoach: 100, thucTe: 27 });
    expect(p.grandTotal).toEqual({ keHoach: 112, thucTe: 41 });
  });

  it('chế độ thứ / tuần bỏ qua dự thu tháng', () => {
    const keHoachThang = new Map([[khoaKeHoachThang('1', 2026, 4), 100]]);
    expect(pivotThongKe(dong, 'tuan', keHoachThang).grandTotal).toEqual(pivotThongKe(dong, 'tuan').grandTotal);
    expect(pivotThongKe(dong, 'thu', keHoachThang).grandTotal).toEqual({ keHoach: 42, thucTe: 41 });
  });
});

describe('chenhLech', () => {
  it('tháng = KH − TT (còn thiếu); thứ / tuần = TT − KH', () => {
    const o = { keHoach: 100, thucTe: 27 };
    expect(chenhLech(o, 'thang')).toBe(73);
    expect(chenhLech(o, 'tuan')).toBe(-73);
    expect(chenhLech(o, 'thu')).toBe(-73);
  });
});
