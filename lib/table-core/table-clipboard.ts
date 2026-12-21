import type { ColumnConfig } from '../../store/createGenericStore';

/** Chuyển một hàng thành chuỗi TSV để dán được vào Excel/Sheets. */
export function rowToTsv<T>(
  columns: ColumnConfig[],
  item: T,
  getCellText: (colId: string, item: T) => string
): string {
  return columns
    .filter((c) => c.visible && c.id !== 'actions')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((c) => getCellText(c.id, item).replace(/\t/g, ' ').replace(/\n/g, ' '))
    .join('\t');
}
