import { describe, expect, it } from 'vitest';
import { dangQuyDoi, khoangQuyDoiMoi } from './quy-doi-buong-nho';

const NAY = '2026-12-22';
const k = (quy_doi_tu_ngay: string | null, quy_doi_den_ngay: string | null = null) => ({ quy_doi_tu_ngay, quy_doi_den_ngay });

describe('khoangQuyDoiMoi', () => {
  it('bật lần đầu → từ ngày đã chọn', () => {
    expect(khoangQuyDoiMoi(null, true, '2026-12-25', NAY)).toEqual(k('2026-12-25'));
  });
  it('bỏ dấu → đóng ở hôm qua, phiếu cũ vẫn quy đổi', () => {
    expect(khoangQuyDoiMoi(k('2000-01-01'), false, NAY, NAY)).toEqual(k('2000-01-01', '2026-12-21'));
  });
  it('bật rồi bỏ trong ngày → như chưa bật', () => {
    expect(khoangQuyDoiMoi(k(NAY), false, NAY, NAY)).toEqual(k(null));
  });
  it('bật lại sau khi đã bỏ → giữ mốc đầu; không đổi dấu thì giữ nguyên', () => {
    expect(khoangQuyDoiMoi(k('2000-01-01', '2026-12-01'), true, NAY, NAY)).toEqual(k('2000-01-01'));
    expect(khoangQuyDoiMoi(k('2000-01-01'), true, NAY, NAY)).toEqual(k('2000-01-01'));
    expect(khoangQuyDoiMoi(k('2000-01-01', '2026-12-01'), false, NAY, NAY)).toEqual(k('2000-01-01', '2026-12-01'));
  });
});

it('dangQuyDoi: hết hạn từ hôm qua thì không còn', () => {
  expect(dangQuyDoi(k('2000-01-01'), NAY)).toBe(true);
  expect(dangQuyDoi(k('2000-01-01', '2026-12-21'), NAY)).toBe(false);
  expect(dangQuyDoi(k(null), NAY)).toBe(false);
});
