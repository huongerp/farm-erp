import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { BCSC_MUC_THUONG_GOC, computeBcscThuongTheoCongThuc } from './kpi-thuong-cong-thuc';
import {
  khoangMucThuong,
  MUC_THUONG_COT,
  mucThuongTheoNgay,
  tinhLaiThuongTheoMuc,
  type MucThuongCaiDatRow,
} from './muc-thuong-cai-dat';

/** Mốc gieo đọc thẳng từ migration 152 → lệch hằng số trong code là test đỏ. */
function mocGieo(): MucThuongCaiDatRow {
  const sql = readFileSync(
    new URL('../../../../docs/migrations/152-bcsc-muc-thuong.sql', import.meta.url),
    'utf8'
  );
  const m = /INSERT INTO public\.fp_var_bcsc_muc_thuong\s*\(([^)]+)\)\s*VALUES \(([^)]+)\)/.exec(sql)!;
  const cot = m[1].split(',').map((s) => s.trim());
  const so = m[2].split(',').map((s) => s.trim().replace(/'/g, ''));
  return Object.fromEntries(cot.map((c, i) => [c, so[i]])) as unknown as MucThuongCaiDatRow;
}

const goc = mocGieo();
const moc = (tu_ngay: string, doi: Partial<MucThuongCaiDatRow>): MucThuongCaiDatRow => ({ ...goc, ...doi, tu_ngay });
// Cố ý không theo thứ tự ngày.
const rows = [moc('2027-02-01', { ql_nang_suat: '50000.00' }), goc, moc('2027-01-01', { ql_nang_suat: '40000.00', nguong_nang_suat: '85.00' })];

describe('mốc gieo của migration 152', () => {
  it('đúng số cũ: 7 mức tiền, ngưỡng 90 / 85', () => {
    expect(goc.tu_ngay).toBe('2000-01-01');
    expect(MUC_THUONG_COT.map((c) => Number(goc[c]))).toEqual([36429, 12143, 12143, 10714, 21429, 10714, 21429, 90, 85]);
    expect(mucThuongTheoNgay([goc], '2026-11-16')).toEqual(BCSC_MUC_THUONG_GOC);
  });
});

describe('mucThuongTheoNgay', () => {
  it('lấy mốc lớn nhất ≤ ngày phiếu, tính cả đúng ngày mốc', () => {
    expect(mucThuongTheoNgay(rows, '2026-12-31').ql.nangSuat).toBe(36429);
    expect(mucThuongTheoNgay(rows, '2027-01-01').ql.nangSuat).toBe(40000);
    expect(mucThuongTheoNgay(rows, '2027-01-31').nguong.nangSuat).toBe(85);
    expect(mucThuongTheoNgay(rows, '2027-02-01T00:00:00').ql.nangSuat).toBe(50000);
  });
  it('không có mốc / thiếu ngày → mức gốc', () => {
    expect(mucThuongTheoNgay([], '2026-12-01')).toBe(BCSC_MUC_THUONG_GOC);
    expect(mucThuongTheoNgay(undefined, '2026-12-01')).toBe(BCSC_MUC_THUONG_GOC);
    expect(mucThuongTheoNgay(rows, null)).toBe(BCSC_MUC_THUONG_GOC);
  });
  it('đổi ngưỡng + mức theo mốc làm đổi thưởng', () => {
    expect(computeBcscThuongTheoCongThuc(0, 86, mucThuongTheoNgay(rows, '2026-12-31')).thuong_ql).toBe(0);
    expect(computeBcscThuongTheoCongThuc(0, 86, mucThuongTheoNgay(rows, '2027-01-15')).thuong_ql).toBe(34400);
  });
});

describe('khoangMucThuong', () => {
  it('tới trước mốc kế tiếp; mốc cuối → không giới hạn', () => {
    expect(khoangMucThuong(rows, '2026-12-15')).toEqual({ tu: '2026-12-15', denTruoc: '2027-01-01' });
    expect(khoangMucThuong(rows, '2027-01-01')).toEqual({ tu: '2027-01-01', denTruoc: '2027-02-01' });
    expect(khoangMucThuong(rows, '2027-02-01')).toEqual({ tu: '2027-02-01', denTruoc: null });
  });
});

describe('tinhLaiThuongTheoMuc', () => {
  const muc = mucThuongTheoNgay(rows, '2027-02-10');
  it('tính từ thực tế + mục tiêu đã lưu', () => {
    const ns = { ten_hang_muc: 'Năng suất sơ chế', thuc_te: '3.4', muc_tieu: '3,4' };
    expect(tinhLaiThuongTheoMuc(ns, 0, muc)).toEqual({ thuong_ql: 50000, thuong_nhom_tia: 10714, thuong_nhom_cp: 10714 });
    const loi = { ten_hang_muc: 'Tỷ lệ nải chuỗi lỗi', thuc_te: '2', muc_tieu: '1' };
    expect(tinhLaiThuongTheoMuc(loi, 1, muc)).toEqual({ thuong_ql: 0, thuong_nhom_tia: 0, thuong_nhom_cp: 0 });
  });
  it('dòng xuất khẩu dùng ngưỡng của farm', () => {
    const xk = { ten_hang_muc: 'Số lượng thùng xuất khẩu', thuc_te: '68', muc_tieu: '70' };
    expect(tinhLaiThuongTheoMuc(xk, 2, muc, 80)!.thuong_ql).toBe(0);
    expect(tinhLaiThuongTheoMuc(xk, 2, muc, 65)!.thuong_ql).toBe(Math.round((68 / 70) * 12143));
  });
  it('không đụng dòng thu hồi, dòng thêm tay, phiếu quy chế cũ khác tên', () => {
    const r = { ten_hang_muc: 'Tỷ lệ thu hồi', thuc_te: '100', muc_tieu: '100' };
    expect(tinhLaiThuongTheoMuc(r, 2, muc)).toBeNull();
    expect(tinhLaiThuongTheoMuc(r, 3, muc)).toBeNull();
  });
});
