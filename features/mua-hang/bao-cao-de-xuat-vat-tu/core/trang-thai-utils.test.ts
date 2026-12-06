import { describe, expect, it } from 'vitest';
import { getBaoCaoTrangThaiLabel } from './trang-thai-utils';

describe('getBaoCaoTrangThaiLabel', () => {
  const t = (k: string) => `T(${k})`;

  it('trạng thái biết → dịch theo khoá', () => {
    expect(getBaoCaoTrangThaiLabel('Đã duyệt', t)).toBe('T(baoCaodeXuatVatTu.trangThaiDaDuyet)');
    expect(getBaoCaoTrangThaiLabel('Chờ duyệt', t)).toBe('T(baoCaodeXuatVatTu.trangThaiChoDuyet)');
  });
  it('trạng thái lạ → trả nguyên chuỗi, không gọi t', () => {
    expect(getBaoCaoTrangThaiLabel('Trạng thái lạ', t)).toBe('Trạng thái lạ');
  });
  it('chuỗi rỗng → trả rỗng', () => {
    expect(getBaoCaoTrangThaiLabel('', t)).toBe('');
  });
});
