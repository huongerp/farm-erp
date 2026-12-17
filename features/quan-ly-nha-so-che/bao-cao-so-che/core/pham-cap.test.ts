import { describe, expect, it } from 'vitest';
import { khoaPhamCap, phamCapPhieuNhapChuaCoDong, phamCapTrungTen } from './pham-cap';

const dong = (...ten: string[]) => ten.map((t) => ({ ten_pham_cap: t }));

describe('khoaPhamCap', () => {
  it('chuẩn hoá hoa thường / khoảng trắng; «18KG» cũ = «CP 18kg»', () => {
    expect(khoaPhamCap(' CP ')).toBe('cp');
    expect(khoaPhamCap('18KG')).toBe('cp 18kg');
    expect(khoaPhamCap('cp 18KG')).toBe('cp 18kg');
    expect(khoaPhamCap(null)).toBe('');
  });
});

describe('phamCapTrungTen', () => {
  it('báo dòng trùng tên với dòng phía trên (ca fp3 16/12: hai dòng «CP»)', () => {
    const trung = phamCapTrungTen(dong('Nải', 'CP', 'CL', 'Nội địa', 'Nội địa 8kg', 'cp '));
    expect([...trung]).toEqual([[5, 1]]);
  });
  it('«18KG» và «CP 18kg» là một; dòng trống không tính', () => {
    expect([...phamCapTrungTen(dong('CP 18kg', '', '', '18KG'))]).toEqual([[3, 0]]);
    expect(phamCapTrungTen(dong('CP', 'CP 18kg', '')).size).toBe(0);
  });
});

describe('phamCapPhieuNhapChuaCoDong', () => {
  const map = { nải: 434, cp: 220, 'cp 18kg': 45, cl: 0, 'nội địa': 120, 'nội địa 8kg': 22 };
  it('gõ sai tên «CP13kg» → báo CP 220 thùng chưa có dòng; phẩm cấp SL 0 không báo', () => {
    const rows = dong('Nải', 'CP13kg', 'CP 18kg', 'Nội địa', 'Nội địa 8kg');
    expect(phamCapPhieuNhapChuaCoDong(map, rows)).toEqual([{ ten: 'CP', soLuong: 220 }]);
  });
  it('dòng cũ «18KG» vẫn nhận CP 18kg; đủ dòng → rỗng; chưa có phiếu nhập → rỗng', () => {
    expect(phamCapPhieuNhapChuaCoDong(map, dong('Nải', 'CP', '18KG', 'Nội địa', 'Nội địa 8kg'))).toEqual([]);
    expect(phamCapPhieuNhapChuaCoDong(undefined, dong('CP'))).toEqual([]);
  });
});
