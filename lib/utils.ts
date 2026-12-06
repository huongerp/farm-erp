import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"
import dayjs from "dayjs"
import utc from "dayjs/plugin/utc"
import timezone from "dayjs/plugin/timezone"
import { useUIStore } from "../store/useStore"
import i18n from "./i18n"
import { toast } from "sonner"

dayjs.extend(utc)
dayjs.extend(timezone)

/**
 * tailwind-merge chỉ biết các cỡ chữ mặc định (text-xs, text-sm…). Ba token riêng
 * của dự án khai trong @theme (index.css) không nằm trong danh sách đó, nên nó xếp
 * nhầm `text-body-sm` vào nhóm MÀU chữ — gặp `text-foreground` đứng sau là loại bỏ
 * luôn cỡ chữ.
 *
 * Hậu quả trước khi khai báo: mọi <Input> dùng cn() đều mất `text-body-sm` và rơi
 * về cỡ chữ thừa kế, khiến ô nhập không theo thang chữ lẫn thiết lập cỡ chữ.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': ['text-2xs', 'text-caption', 'text-body-sm'],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Lấy timezone hiện tại từ store (fallback: Asia/Ho_Chi_Minh) */
export function getTimezone(): string {
  try {
    return useUIStore.getState().timezone || 'Asia/Ho_Chi_Minh'
  } catch {
    return 'Asia/Ho_Chi_Minh'
  }
}

/** Lấy locale hiện tại (app thuần tiếng Việt) */
export function getLocale(): string {
  return 'vi-VN'
}

/** Lấy language code ngắn */
export function getLanguage(): string {
  return 'vi'
}

const NGAY_THUAN = /^\d{4}-\d{2}-\d{2}$/

/**
 * Tạo dayjs instance đã áp timezone từ cài đặt.
 *
 * Ngày thuần `YYYY-MM-DD` (cột `date` của Postgres) hiểu là ngày đó THEO MÚI GIỜ CÀI ĐẶT:
 * `dayjs('2026-01-01')` parse theo múi giờ TRÌNH DUYỆT rồi mới đổi sang múi cài đặt — máy
 * để múi giờ khác VN (đi công tác, Windows cài sai) là hiện lệch sang ngày hôm trước.
 */
function toTz(value: string | Date | dayjs.Dayjs): dayjs.Dayjs {
  const tz = getTimezone()
  if (typeof value === 'string' && NGAY_THUAN.test(value)) return dayjs.tz(value, tz)
  return dayjs(value).tz(tz)
}

/** dayjs "bây giờ" theo timezone từ cài đặt */
export function nowTz(): dayjs.Dayjs {
  return dayjs().tz(getTimezone())
}

/** Định dạng ngày hiển thị (DD/MM/YYYY) */
function getDisplayDateFormat(): string {
  return 'DD/MM/YYYY'
}
function getDisplayDateTimeFormat(): string {
  return 'DD/MM/YYYY HH:mm'
}
function getDisplayDateTimeFormatShort(): string {
  return 'HH:mm - DD/MM/YYYY'
}
function getDisplayDateFormatShort(): string {
  return 'DD/MM'
}
function getDisplayTimeDateShortFormat(): string {
  return 'HH:mm DD/MM'
}
function getDisplayDateShortTimeFormat(): string {
  return 'DD/MM HH:mm'
}

/** Định dạng ngày hiển thị (vi: DD/MM/YYYY, en: MM/DD/YYYY) – fallback cho code cũ */
export const DATE_DISPLAY_FORMAT = 'DD/MM/YYYY'
export const DATETIME_DISPLAY_FORMAT = 'DD/MM/YYYY HH:mm'
export const DATETIME_DISPLAY_FORMAT_SHORT = 'HH:mm - DD/MM/YYYY'

/**
 * Đổi chuỗi ngày thuần `YYYY-MM-DD` sang `DD/MM/YYYY` bằng cắt chuỗi.
 *
 * KHÔNG dùng formatDate() cho loại dữ liệu này: hàm đó đưa giá trị qua dayjs rồi đổi
 * múi giờ, nên một ngày trần (không kèm giờ) có thể bị lệch sang ngày hôm trước/sau —
 * rất khó phát hiện trong các bảng báo cáo theo kỳ.
 *
 * Trước đây hàm này bị chép nguyên văn ở 4 file báo cáo khác nhau.
 */
export function formatYmdToDisplay(ymd: string | null | undefined): string {
  if (!ymd) return ''
  const [y, m, d] = ymd.split('-')
  if (!y || !m || !d) return ymd
  return `${d}/${m}/${y}`
}

export function formatDate(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format(getDisplayDateFormat())
}

export function formatDateTime(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format(getDisplayDateTimeFormat())
}

export function formatDateTimeShort(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format(getDisplayDateTimeFormatShort())
}

/** Chỉ giờ (HH:mm) */
export function formatTime(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format('HH:mm')
}

/** Ngày tháng ngắn (vi: DD/MM, en: MM/DD) */
export function formatDateShort(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format(getDisplayDateFormatShort())
}

/** Tháng/năm (MM/YYYY) – giữ chung cho cả hai locale */
export function formatMonthYear(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format('MM/YYYY')
}

/** Tháng/năm 2 chữ số (MM/YY) */
export function formatMonthYearShort(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format('MM/YY')
}

/**
 * Ngày dạng phiếu in tiếng Việt: "Ngày dd tháng mm năm yyyy".
 * Ngày thuần `YYYY-MM-DD` cắt chuỗi trực tiếp (như formatYmdToDisplay) — đưa qua đổi múi giờ
 * có thể lệch sang ngày hôm trước / sau.
 */
export function formatDateVietnameseLong(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null || value === '') return ''
  const ymd = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  if (ymd) return `Ngày ${ymd[3]} tháng ${ymd[2]} năm ${ymd[1]}`
  const d = toTz(value)
  return `Ngày ${d.format('DD')} tháng ${d.format('MM')} năm ${d.format('YYYY')}`
}

/** HH:mm + ngày tháng ngắn (vi: HH:mm DD/MM, en: HH:mm MM/DD) */
export function formatTimeDateShort(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format(getDisplayTimeDateShortFormat())
}

/** Ngày tháng ngắn + HH:mm (vi: DD/MM HH:mm, en: MM/DD HH:mm) */
export function formatDateShortTime(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format(getDisplayDateShortTimeFormat())
}

/** Ngày hôm nay dạng ISO (YYYY-MM-DD) theo timezone cài đặt */
export function getTodayISO(): string {
  return nowTz().format('YYYY-MM-DD')
}

/** Ngày cuối tháng hiện tại (YYYY-MM-DD) – dùng cho ngày giao dự kiến mặc định */
export function getEndOfMonthISO(): string {
  return nowTz().endOf('month').format('YYYY-MM-DD')
}

/** Giá trị ngày cho input type="date" (YYYY-MM-DD) */
export function formatDateForInput(value: string | Date | dayjs.Dayjs | null | undefined): string {
  if (value == null) return ''
  return toTz(value).format('YYYY-MM-DD')
}

/** Phần ngày/tháng/năm cho dòng "Ngày DD tháng MM năm YYYY" (in ấn) */
export function getTodayParts(): { day: string; month: string; year: string } {
  const d = nowTz()
  return { day: d.format('DD'), month: d.format('MM'), year: d.format('YYYY') }
}

/** Ngày sau N ngày (vi: dd/mm/yyyy, en: mm/dd/yyyy) */
export function addDaysFormatted(days: number): string {
  return nowTz().add(days, 'day').format(getDisplayDateFormat())
}

/** Thâm niên từ ngày vào làm: "X năm Y tháng" / "X years Y months" */
export function getTenureText(startDate: string | Date | dayjs.Dayjs | null | undefined): string {
  if (startDate == null) return ''
  const now = nowTz()
  const start = toTz(startDate)
  const years = now.diff(start, 'year')
  const months = now.diff(start, 'month') % 12
  return `${years} ${i18n.t('tenure.year')} ${months} ${i18n.t('tenure.month')}`
}

/** Ngày hiện tại dạng YYYYMMDD theo timezone (dùng cho tên file export/backup) */
export function getTodayFileDate(): string {
  return nowTz().format('YYYYMMDD')
}

/** Ngày hiện tại dạng YYYY-MM-DD theo timezone (dùng cho tên file export) */
export function getTodayISODate(): string {
  return nowTz().format('YYYY-MM-DD')
}

/**
 * Trả về native Date object mà các phương thức .getFullYear(), .getMonth(), .getDate()
 * trả về giá trị theo timezone đã cài đặt (thay vì timezone trình duyệt).
 * Hữu ích khi cần tính toán date ranges theo timezone.
 */
export function getNowAsLocalDate(): Date {
  const d = nowTz()
  return new Date(d.year(), d.month(), d.date(), d.hour(), d.minute(), d.second())
}

// Định dạng số thành tiền tệ VND, sử dụng locale từ cài đặt
export function formatCurrency(value: number) {
  return new Intl.NumberFormat(getLocale(), {
    style: 'currency',
    currency: 'VND',
  }).format(value);
}

/** Định dạng số theo locale (phân tách hàng nghìn, phần thập phân tùy chọn). Dùng cho số lượng, đơn giá, thành tiền. */
export function formatNumberVN(value: number | null | undefined, options?: { maxFractionDigits?: number; minFractionDigits?: number }): string {
  if (value == null || Number.isNaN(value)) return '—';
  const { maxFractionDigits = 4, minFractionDigits = 0 } = options ?? {};
  return new Intl.NumberFormat('vi-VN', { minimumFractionDigits: minFractionDigits, maximumFractionDigits: maxFractionDigits }).format(value);
}

const SO_RUT_GON = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });

/** Số rút gọn cho trục biểu đồ / thẻ chật: 850000 → "850 N", 3400000 → "3,4 Tr", 1.2e9 → "1,2 T". */
export function formatSoRutGon(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—';
  return SO_RUT_GON.format(value);
}

/** Parse chuỗi số đã format (phân tách hàng nghìn) về number. Hỗ trợ vi-VN (1.234,56) và en-US (1,234.56). */
export function parseFormattedNumber(str: string, locale?: string): number {
  if (!str || typeof str !== 'string') return 0;
  const s = str.trim();
  if (!s) return 0;
  const isVi = (locale ?? getLocale()).startsWith('vi');
  let cleaned: string;
  if (isVi) {
    cleaned = s.replace(/\./g, '').replace(',', '.');
  } else {
    cleaned = s.replace(/,/g, '');
  }
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? 0 : num;
}

export function exportToExcel<T extends object>(data: T[], filename: string) {
  if (!data || !data.length) {
    toast.warning(i18n.t('common.exportNoData'));
    return;
  }
  import('xlsx')
    .then(XLSX => {
      const ws = XLSX.utils.json_to_sheet(data);
      // Cột nào là số thật (nguyên giá, số lượng, ...) thì định dạng phân tách hàng nghìn,
      // vẫn giữ nguyên là số để SUM()/sort/filter hoạt động đúng trong Excel.
      const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
      for (let R = range.s.r + 1; R <= range.e.r; R++) {
        for (let C = range.s.c; C <= range.e.c; C++) {
          const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
          if (cell && typeof cell.v === 'number') cell.z = '#,##0';
        }
      }
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      XLSX.writeFile(wb, `${filename}_${getTodayISODate()}.xlsx`);
    })
    .catch(() => toast.error(i18n.t('common.exportError')));
}

export function exportToPDF<T extends object>(data: T[], filename: string, title?: string) {
  if (!data || !data.length) {
    toast.warning(i18n.t('common.exportNoData'));
    return;
  }
  Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    import('./jspdf-vietnamese-font'),
  ])
    .then(async ([jspdfModule, autoTableModule, viMod]) => {
      const jsPDF = (jspdfModule as unknown as { default: typeof import('jspdf').jsPDF }).default;
      if (!jsPDF) return;
      const headers = Object.keys(data[0]);
      const doc = new jsPDF({ orientation: headers.length > 5 ? 'l' : 'p', unit: 'mm', format: 'a4' });
      await viMod.ensureJsPDFVietnameseFont(doc);
      const font = viMod.JSPDF_VI_FONT_FAMILY;
      if (title) {
        doc.setFontSize(12);
        doc.text(title, 14, 15);
      }
      const autoTable = autoTableModule.default;
      autoTable(doc, {
        head: [headers],
        body: data.map((row) =>
          headers.map((h) => {
            const v = (row as Record<string, unknown>)[h];
            return typeof v === 'number' ? formatNumberVN(v) : String(v ?? '');
          })
        ),
        startY: title ? 22 : 10,
        styles: { font, fontSize: 7, cellPadding: 2 },
        headStyles: { font, fillColor: [59, 130, 246], fontStyle: 'bold' },
      });
      doc.save(`${filename}_${getTodayISODate()}.pdf`);
    })
    .catch(() => toast.error(i18n.t('common.exportError')));
}

export function exportToCSV<T extends object>(data: T[], filename: string) {
  if (!data || !data.length) {
    toast.warning(i18n.t('common.exportNoData'));
    return;
  }

  // Lấy header từ key của object đầu tiên
  const headers = Object.keys(data[0]);
  
  // Tạo nội dung CSV với BOM để hỗ trợ tiếng Việt trong Excel
  const csvContent = [
    headers.join(','),
    ...data.map(row => headers.map(fieldName => {
      const raw = (row as Record<string, unknown>)[fieldName];
      // Xử lý null/undefined, convert sang string và escape dấu ngoặc kép
      let cell = String(raw ?? '').replace(/"/g, '""');
      // Bọc trong ngoặc kép nếu có ký tự đặc biệt
      if (cell.search(/("|,|\n)/g) >= 0) cell = `"${cell}"`;
      return cell;
    }).join(','))
  ].join('\n');

  const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}_${getTodayISODate()}.csv`);
  document.body.appendChild(link);
  
  link.click();
  document.body.removeChild(link);
}
