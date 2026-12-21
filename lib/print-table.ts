/**
 * In bảng danh sách đang hiển thị: mở cửa sổ in riêng với HTML bảng đã clone,
 * bỏ class sticky/scroll để bản in không bị cắt cột.
 */
export function inBangHienTai(): void {
  if (typeof document === 'undefined') return;
  const tables = Array.from(
    document.querySelectorAll<HTMLTableElement>('table[data-list-table="true"]')
  ).filter((el) => el.offsetParent !== null);
  const table = tables[tables.length - 1];
  if (!table) {
    window.print();
    return;
  }
  const clone = table.cloneNode(true) as HTMLTableElement;
  clone.querySelectorAll<HTMLElement>('[data-print-hide="true"]').forEach((el) => el.remove());
  // Ẩn cột thao tác/checkbox trên bản in, giữ nguyên dữ liệu.
  clone.querySelectorAll<HTMLElement>('.sticky').forEach((el) => {
    el.style.position = 'static';
  });
  clone.style.width = '100%';
  clone.style.minWidth = '0';
  clone.style.tableLayout = 'fixed';
  clone.querySelectorAll<HTMLElement>('th, td').forEach((el) => {
    el.style.minWidth = '0';
    el.style.maxWidth = 'none';
    el.style.whiteSpace = 'normal';
  });
  clone.querySelectorAll<HTMLElement>('textarea, input').forEach((el) => {
    const field = el as HTMLTextAreaElement | HTMLInputElement;
    const span = document.createElement('span');
    span.textContent = field.value;
    span.style.whiteSpace = 'pre-wrap';
    field.replaceWith(span);
  });

  const win = window.open('', '_blank', 'width=1100,height=800');
  if (!win) {
    window.print();
    return;
  }
  const title = document.title || 'In danh sách';
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
    <style>
      body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:16px;color:#111}
      table{width:100%;border-collapse:collapse;font-size:11px}
      th,td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top;word-break:break-word}
      th{background:#eee}
      tfoot tr{font-weight:600;background:#f3f3f3}
      .sticky{position:static!important}
    </style></head><body>${clone.outerHTML}</body></html>`);
  win.document.close();
  win.focus();
  win.setTimeout(() => {
    win.print();
  }, 100);
}
