/**
 * Test đặc tả «Huỷ ngoài đồng tháng» + «% lệch» (yêu cầu khách 14/12/2026, migration 142).
 * Tháng: CL = DT − Huỷ − TT (chưa nhập DT thì KH thay DT), % = CL ÷ DT (chưa nhập DT thì ÷ KH).
 * Thứ / tuần: CL = TT − KH, % = CL ÷ KH. Mẫu số 0 → null.
 */
import { describe, expect, it } from 'vitest';
import type { FarmThuHoach } from './types';
import { traiPhangNgay } from './ngay-thu-hoach';
import { chenhLech, khoaKeHoachThang, phanTramLech, pivotThongKe } from './stats-pivot';

function banGhi(p: Partial<FarmThuHoach>): FarmThuHoach {
  return { nam: 2026, tuan: 18, id_chi_nhanh: '1', ten_chi_nhanh: 'NSC fp1', ...p } as FarmThuHoach;
}

// Tuần 18/2026: T2–T5 thuộc tháng 4, T6–CN thuộc tháng 5.
const dong = traiPhangNgay([
  banGhi({ ke_hoach_t2: 10, thuc_te_t2: 12, ke_hoach_t5: 20, thuc_te_t5: 15, ke_hoach_cn: 5, thuc_te_cn: 5 }),
  banGhi({ tuan: 19, id_chi_nhanh: '2', ten_chi_nhanh: 'NSC fp2', ke_hoach_t3: 7, thuc_te_t3: 9 }),
]);

const duThuThang = new Map([[khoaKeHoachThang('1', 2026, 4), 100]]);

describe('pivotThongKe — huỷ ngoài đồng tháng', () => {
  it('ô tháng có DT + huỷ: CL = DT − Huỷ − TT', () => {
    const huyThang = new Map([[khoaKeHoachThang('1', 2026, 4), 8]]);
    const o4 = pivotThongKe(dong, 'thang', duThuThang, huyThang).matrix.get('1')!.get('2026-04')!;
    expect(o4.huy).toBe(8);
    // 100 − 8 − 27
    expect(chenhLech(o4, 'thang')).toBe(65);
  });

  it('ô tháng chưa nhập DT nhưng có huỷ: CL = KH − Huỷ − TT', () => {
    const huyThang = new Map([[khoaKeHoachThang('1', 2026, 5), 2]]);
    const o5 = pivotThongKe(dong, 'thang', duThuThang, huyThang).matrix.get('1')!.get('2026-05')!;
    expect(o5.duThu).toBeNull();
    expect(o5.huy).toBe(2);
    // 5 − 2 − 5
    expect(chenhLech(o5, 'thang')).toBe(-2);
  });

  it('chưa nhập huỷ thì huy = null và CL như cũ; tổng huỷ = Σ ô đã nhập', () => {
    const huyThang = new Map([[khoaKeHoachThang('1', 2026, 4), 8]]);
    const p = pivotThongKe(dong, 'thang', duThuThang, huyThang);
    expect(p.matrix.get('2')!.get('2026-05')!.huy).toBeNull();
    expect(p.rowTotals.get('1')!.huy).toBe(8);
    expect(p.rowTotals.get('2')!.huy).toBeNull();
    expect(p.grandTotal.huy).toBe(8);
    const tongClO = [...p.matrix.values()].flatMap((l) => [...l.values()]).reduce((s, o) => s + chenhLech(o, 'thang'), 0);
    expect(chenhLech(p.grandTotal, 'thang')).toBe(tongClO);
  });

  it('chế độ thứ / tuần bỏ qua huỷ (huy = null, CL = TT − KH)', () => {
    const huyThang = new Map([[khoaKeHoachThang('1', 2026, 4), 8]]);
    const tuan = pivotThongKe(dong, 'tuan', duThuThang, huyThang).grandTotal;
    expect(tuan.huy).toBeNull();
    expect(chenhLech(tuan, 'tuan')).toBe(-1);
  });
});

describe('phanTramLech — % chênh lệch', () => {
  it('tháng có DT: % = CL ÷ DT × 100', () => {
    const huyThang = new Map([[khoaKeHoachThang('1', 2026, 4), 8]]);
    const o4 = pivotThongKe(dong, 'thang', duThuThang, huyThang).matrix.get('1')!.get('2026-04')!;
    expect(phanTramLech(o4, 'thang')).toBeCloseTo(65);
  });

  it('tháng chưa nhập DT: chia cho KH', () => {
    const o2 = pivotThongKe(dong, 'thang', duThuThang).matrix.get('2')!.get('2026-05')!;
    // KH 7, TT 9 → CL −2 → −28,57 %
    expect(phanTramLech(o2, 'thang')).toBeCloseTo((-2 / 7) * 100);
  });

  it('thứ / tuần: % = (TT − KH) ÷ KH × 100', () => {
    const g = pivotThongKe(dong, 'thu').grandTotal;
    expect(phanTramLech(g, 'thu')).toBeCloseTo((-1 / 42) * 100);
  });

  it('mẫu số 0 → null', () => {
    const rong = traiPhangNgay([banGhi({ thuc_te_t2: 4 })]);
    expect(phanTramLech(pivotThongKe(rong, 'thu').grandTotal, 'thu')).toBeNull();
    expect(phanTramLech(pivotThongKe(rong, 'thang').grandTotal, 'thang')).toBeNull();
  });
});
