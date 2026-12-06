/** Phân trang phía client cho `SubTable` — hàm thuần, trang đánh số từ 1. */

/** Số trang (tối thiểu 1, kể cả khi không có dòng nào). */
export function tongSoTrang(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Kẹp trang về khoảng hợp lệ — dùng khi `rows` co lại sau lọc/tìm. */
export function kepTrang(page: number, total: number, pageSize: number): number {
  return Math.min(Math.max(1, page), tongSoTrang(total, pageSize));
}

/** Trang chứa dòng ở vị trí `index` (0-based) trong toàn bộ `rows`. */
export function trangChuaDong(index: number, pageSize: number): number {
  return Math.floor(index / pageSize) + 1;
}
