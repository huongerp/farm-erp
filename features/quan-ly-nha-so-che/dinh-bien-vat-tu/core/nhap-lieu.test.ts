import { describe, expect, it } from 'vitest';
import { dinhMucGhi, docSo } from './nhap-lieu';

it('docSo: nhóm nghìn, số lẻ dấu phẩy và dấu chấm', () => {
  expect(docSo('1.500')).toBe(1500);
  expect(docSo('1.234.567,5')).toBe(1234567.5);
  expect(docSo('0,0105')).toBe(0.0105);
  expect(docSo('0.8')).toBe(0.8);
  expect(docSo('0.105')).toBe(0.105);
  expect(docSo('12.5')).toBe(12.5);
  expect(docSo('0')).toBe(0);
});
it('docSo: trống là null (khác 0), chữ / số âm / sai nhóm là NaN', () => {
  expect(docSo('  ')).toBeNull();
  for (const s of ['abc', '-5', '1.50,2', '1,2,3', '1.2.3']) expect(docSo(s)).toBeNaN();
});

describe('dinhMucGhi', () => {
  const cu = [{ hieuLucTu: '2026-01-01', idSanLuong: '1', dinhMuc: 1 }, { hieuLucTu: '2026-01-01', idSanLuong: '2', dinhMuc: 2 }];
  it('không đổi → giữ mốc cũ', () => {
    expect(dinhMucGhi(cu, '2026-12', [{ idSanLuong: '2', dinhMuc: 2 }, { idSanLuong: '1', dinhMuc: 1 }]).hieuLucTu).toBe('2026-01-01');
  });
  it('đổi số → mốc mới từ tháng chọn', () => {
    expect(dinhMucGhi(cu, '2026-12', [{ idSanLuong: '1', dinhMuc: 1.1 }])).toEqual({ hieuLucTu: '2026-12-01', dinhMuc: [{ idSanLuong: '1', dinhMuc: 1.1 }] });
  });
  it('bỏ hết → ghi số 0 để bộ cũ không sống lại; vật tư mới chưa có gì thì bộ rỗng', () => {
    expect(dinhMucGhi(cu, '2026-12', []).dinhMuc).toEqual([{ idSanLuong: '1', dinhMuc: 0 }, { idSanLuong: '2', dinhMuc: 0 }]);
    expect(dinhMucGhi([], '2026-12', [])).toEqual({ hieuLucTu: '2026-12-01', dinhMuc: [] });
  });
});
