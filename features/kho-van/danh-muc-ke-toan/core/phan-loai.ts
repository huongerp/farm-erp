import { PHAN_LOAI_CHUAN } from './constants';

/** Giá trị lọc cho DM KT chưa có phân loại. */
export const PHAN_LOAI_TRONG = '__none__';

/** Khoá lọc của một DM KT theo phân loại. */
export const khoaPhanLoai = (phanLoai?: string | null): string => phanLoai?.trim() || PHAN_LOAI_TRONG;

/** Phân loại chuẩn + các giá trị gõ thêm đang có trong dữ liệu (giữ thứ tự chuẩn trước). */
export function gopPhanLoai(items: { phan_loai?: string | null }[]): string[] {
  const extra = new Set<string>();
  for (const it of items) {
    const v = it.phan_loai?.trim();
    if (v && !(PHAN_LOAI_CHUAN as readonly string[]).includes(v)) extra.add(v);
  }
  return [...PHAN_LOAI_CHUAN, ...[...extra].sort((a, b) => a.localeCompare(b, 'vi'))];
}
