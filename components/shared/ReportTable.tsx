import React from 'react';
import { cn } from '../../lib/utils';
import { useIsMobile } from '../../lib/hooks/use-is-mobile';

/**
 * Bảng báo cáo / thống kê đọc được trên điện thoại.
 *
 * - Desktop (≥ 768px): bảng `<table>` như cũ.
 * - Điện thoại, `mobileMode="scroll"` (mặc định): vẫn là bảng, cuộn ngang TRONG khung,
 *   cột đầu tiên dính bên trái để không mất tên dòng khi cuộn.
 * - Điện thoại, `mobileMode="cards"`: mỗi dòng một thẻ — tiêu đề là cột đầu (hoặc
 *   `cardTitle`), các cột còn lại thành cặp nhãn–giá trị; dòng tổng (footer) là thẻ nổi bật.
 *
 * Bảng cấu trúc phức tạp (rowSpan/colSpan, header nhiều tầng) không hợp cấu hình cột →
 * giữ markup `<table>` và bọc bằng `ReportTableScroll` để có cột đầu dính trên điện thoại.
 * Không dùng cho trang in (`*Preview*`, `phieu-in/`).
 */

export type ReportAlign = 'left' | 'right' | 'center';

export interface ReportColumn<T> {
  id: string;
  header: React.ReactNode;
  cell: (row: T, index: number) => React.ReactNode;
  align?: ReportAlign;
  /** Class thêm cho `<th>`. */
  headerClassName?: string;
  /** Class thêm cho `<td>` (có thể là hàm theo dòng). */
  className?: string | ((row: T, index: number) => string | undefined);
  /** Ô dòng tổng (tfoot). Có ít nhất một cột khai `footer` thì mới vẽ tfoot. */
  footer?: React.ReactNode;
  footerClassName?: string;
  /** Ẩn trên điện thoại (cả hai chế độ) — vd cột STT, cột phụ. */
  hideOnMobile?: boolean;
  /** Nhãn trong chế độ thẻ khi `header` không phải chữ (icon, trống…). */
  cardLabel?: React.ReactNode;
  /** Không lặp trong lưới nhãn–giá trị của thẻ (vì đã nằm ở `cardTitle`/`cardSubtitle`). */
  hideInCard?: boolean;
}

export interface ReportTableProps<T> {
  columns: ReportColumn<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => React.Key;
  /** Nội dung khi không có dòng nào. */
  empty?: React.ReactNode;
  mobileMode?: 'scroll' | 'cards';
  /** Tiêu đề thẻ ở chế độ thẻ; mặc định là ô của cột hiển thị đầu tiên. */
  cardTitle?: (row: T, index: number) => React.ReactNode;
  /** Dòng phụ dưới tiêu đề thẻ (vd mã hàng). */
  cardSubtitle?: (row: T, index: number) => React.ReactNode;
  /** Nhãn thẻ dòng tổng ở chế độ thẻ; mặc định là ô footer của cột đầu. */
  footerCardTitle?: React.ReactNode;
  /** Class `<table>` — mặc định `w-full text-xs`. */
  className?: string;
  /** Class khung cuộn quanh `<table>` (vd `max-h-[260px] overflow-y-auto`). */
  scrollClassName?: string;
  theadClassName?: string;
  headerRowClassName?: string;
  tbodyClassName?: string;
  rowClassName?: (row: T, index: number) => string | undefined;
  tfootClassName?: string;
  footerRowClassName?: string;
  onRowClick?: (row: T, index: number) => void;
  /** Class mặc định cho mọi `<th>` / `<td>` (mặc định `px-4 py-2`). */
  cellPadding?: string;
}

const ALIGN: Record<ReportAlign, string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

/** Cột đầu dính khi cuộn ngang trên điện thoại. Nền đặc để chữ cột sau không lộ qua. */
const STICKY_TD = 'sticky left-0 z-[1] bg-card shadow-[inset_-1px_0_0_var(--color-border)]';
const STICKY_TH = 'sticky left-0 z-[2] bg-muted shadow-[inset_-1px_0_0_var(--color-border)]';

export function ReportTable<T>({
  columns,
  rows,
  getRowKey,
  empty,
  mobileMode = 'scroll',
  cardTitle,
  cardSubtitle,
  footerCardTitle,
  className,
  scrollClassName,
  theadClassName,
  headerRowClassName,
  tbodyClassName,
  rowClassName,
  tfootClassName,
  footerRowClassName,
  onRowClick,
  cellPadding = 'px-4 py-2',
}: ReportTableProps<T>) {
  const isMobile = useIsMobile();
  const visible = isMobile ? columns.filter((c) => !c.hideOnMobile) : columns;
  const hasFooter = rows.length > 0 && visible.some((c) => c.footer !== undefined);

  if (isMobile && mobileMode === 'cards') {
    return (
      <ReportCards
        columns={visible}
        rows={rows}
        getRowKey={getRowKey}
        empty={empty}
        cardTitle={cardTitle}
        cardSubtitle={cardSubtitle}
        footerCardTitle={footerCardTitle}
        hasFooter={hasFooter}
        onRowClick={onRowClick}
        scrollClassName={scrollClassName}
      />
    );
  }

  const sticky = isMobile;
  const tdClass = (c: ReportColumn<T>, row: T, i: number) =>
    typeof c.className === 'function' ? c.className(row, i) : c.className;

  return (
    <div className={cn('overflow-x-auto', scrollClassName)}>
      <table className={cn('w-full text-xs', className)}>
        <thead className={theadClassName}>
          <tr className={cn('bg-muted/30 border-b border-border', headerRowClassName)}>
            {visible.map((c, ci) => (
              <th
                key={c.id}
                className={cn(
                  cellPadding,
                  'font-medium text-muted-foreground',
                  ALIGN[c.align ?? 'left'],
                  c.headerClassName,
                  sticky && ci === 0 && STICKY_TH
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={cn('divide-y divide-border/50', tbodyClassName)}>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={visible.length} className="px-4 py-6 text-center text-muted-foreground">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row, ri) => (
              <tr
                key={getRowKey(row, ri)}
                className={cn('hover:bg-muted/20', onRowClick && 'cursor-pointer', rowClassName?.(row, ri))}
                onClick={onRowClick ? () => onRowClick(row, ri) : undefined}
              >
                {visible.map((c, ci) => (
                  <td
                    key={c.id}
                    className={cn(
                      cellPadding,
                      ALIGN[c.align ?? 'left'],
                      tdClass(c, row, ri),
                      sticky && ci === 0 && STICKY_TD
                    )}
                  >
                    {c.cell(row, ri)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
        {hasFooter && (
          <tfoot className={tfootClassName}>
            <tr className={cn('border-t border-border', footerRowClassName)}>
              {visible.map((c, ci) => (
                <td
                  key={c.id}
                  className={cn(
                    cellPadding,
                    'font-semibold',
                    ALIGN[c.align ?? 'left'],
                    c.footerClassName,
                    sticky && ci === 0 && STICKY_TH
                  )}
                >
                  {c.footer}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export interface ReportCardField {
  key?: React.Key;
  label: React.ReactNode;
  value: React.ReactNode;
  /** Chiếm cả hàng (ghi chú, mục đích sử dụng… chữ dài). */
  full?: boolean;
}

/**
 * Một thẻ nhãn–giá trị cho điện thoại: tiêu đề + lưới 2 cột + hàng nút thao tác.
 * Dùng trong chế độ thẻ của `ReportTable` và cho dòng chi tiết phiếu/đơn trên mobile.
 */
export function ReportCard({
  title,
  subtitle,
  fields,
  actions,
  onClick,
  highlight = false,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  fields: ReportCardField[];
  /** Nút sửa/xoá… đặt góc phải tiêu đề. */
  actions?: React.ReactNode;
  onClick?: () => void;
  /** Thẻ dòng tổng. */
  highlight?: boolean;
  className?: string;
}) {
  const clickable = onClick
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        },
      }
    : null;
  return (
    <div
      className={cn(
        'px-3 py-2.5 space-y-1.5',
        highlight && 'bg-primary/5',
        onClick && 'cursor-pointer active:bg-muted/30',
        className
      )}
      {...clickable}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className={cn('text-xs font-semibold break-words', highlight ? 'text-primary' : 'text-foreground')}>
            {title}
          </div>
          {subtitle != null && subtitle !== '' && (
            <div className="text-caption text-muted-foreground break-words">{subtitle}</div>
          )}
        </div>
        {actions && (
          // Bấm nút thao tác không được kích hoạt onClick của thẻ.
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {actions}
          </div>
        )}
      </div>
      {fields.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
          {fields.map((f, i) => (
            <div key={f.key ?? i} className={cn('min-w-0', f.full && 'col-span-2')}>
              <dt className="text-caption text-muted-foreground leading-tight">{f.label}</dt>
              <dd
                className={cn(
                  'text-xs tabular-nums text-foreground break-words',
                  highlight ? 'font-semibold' : 'font-medium'
                )}
              >
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function ReportCards<T>({
  columns,
  rows,
  getRowKey,
  empty,
  cardTitle,
  cardSubtitle,
  footerCardTitle,
  hasFooter,
  onRowClick,
  scrollClassName,
}: {
  columns: ReportColumn<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => React.Key;
  empty?: React.ReactNode;
  cardTitle?: (row: T, index: number) => React.ReactNode;
  cardSubtitle?: (row: T, index: number) => React.ReactNode;
  footerCardTitle?: React.ReactNode;
  hasFooter: boolean;
  onRowClick?: (row: T, index: number) => void;
  scrollClassName?: string;
}) {
  if (rows.length === 0) {
    return <p className="px-4 py-6 text-center text-xs text-muted-foreground">{empty}</p>;
  }
  // Không có cardTitle → cột đầu làm tiêu đề, các cột sau thành cặp nhãn–giá trị.
  const fields = (cardTitle ? columns : columns.slice(1)).filter((c) => !c.hideInCard);
  const titleCol = cardTitle ? undefined : columns[0];
  const label = (c: ReportColumn<T>) => c.cardLabel ?? c.header;

  return (
    <div className={cn('divide-y divide-border/50', scrollClassName)}>
      {rows.map((row, ri) => (
        <ReportCard
          key={getRowKey(row, ri)}
          title={cardTitle ? cardTitle(row, ri) : titleCol?.cell(row, ri)}
          subtitle={cardSubtitle?.(row, ri)}
          fields={fields.map((c) => ({ key: c.id, label: label(c), value: c.cell(row, ri) }))}
          onClick={onRowClick ? () => onRowClick(row, ri) : undefined}
        />
      ))}
      {hasFooter && (
        <ReportCard
          highlight
          title={footerCardTitle ?? titleCol?.footer}
          fields={fields
            .filter((c) => c.footer !== undefined && c.footer !== null && c.footer !== '')
            .map((c) => ({ key: c.id, label: label(c), value: c.footer }))}
        />
      )}
    </div>
  );
}

/**
 * Khung cuộn cho `<table>` viết tay (rowSpan/colSpan, header nhiều tầng): trên điện thoại
 * cột đầu của MỌI dòng dính bên trái. Chỉ dùng khi ô đầu mỗi `<tr>` đúng là cột đầu — bảng
 * có `rowSpan` ở cột đầu thì truyền `stickyFirstColumn={false}` (vẫn được khung cuộn).
 */
export function ReportTableScroll({
  children,
  className,
  stickyFirstColumn = true,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  stickyFirstColumn?: boolean;
  style?: React.CSSProperties;
}) {
  const isMobile = useIsMobile();
  return (
    <div
      className={cn(
        'overflow-x-auto',
        isMobile &&
          stickyFirstColumn &&
          [
            '[&_tbody_tr>td:first-child]:sticky [&_tbody_tr>td:first-child]:left-0 [&_tbody_tr>td:first-child]:z-[1]',
            '[&_tbody_tr>td:first-child]:bg-card [&_tbody_tr>td:first-child]:shadow-[inset_-1px_0_0_var(--color-border)]',
            '[&_thead_tr>th:first-child]:sticky [&_thead_tr>th:first-child]:left-0 [&_thead_tr>th:first-child]:z-[2]',
            '[&_thead_tr>th:first-child]:bg-muted [&_thead_tr>th:first-child]:shadow-[inset_-1px_0_0_var(--color-border)]',
            '[&_tfoot_tr>td:first-child]:sticky [&_tfoot_tr>td:first-child]:left-0 [&_tfoot_tr>td:first-child]:z-[1]',
            '[&_tfoot_tr>td:first-child]:bg-muted',
          ].join(' '),
        className
      )}
      style={style}
    >
      {children}
    </div>
  );
}
