import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn, formatYmdToDisplay } from '../../lib/utils';

interface Props {
  /** yyyy-mm-dd */
  value: string;
  onChange: (ymd: string) => void;
  /** yyyy-mm-dd của hôm nay — bật nút «Hôm nay» khi đang xem ngày khác. */
  homNay: string;
  label: string;
  className?: string;
}

const NUT =
  'h-10 w-10 sm:h-8 sm:w-8 shrink-0 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors';

function congNgay(ymd: string, so: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + so)).toISOString().slice(0, 10);
}

/**
 * Chọn MỘT ngày trên toolbar: ‹ dd/mm/yyyy › + Hôm nay, cao h-8 khớp filter chip.
 * Ô date gốc phủ trong suốt lên nhãn: vẫn dùng lịch của máy, nhưng ngày luôn hiện dd/mm/yyyy
 * (ô date gốc hiện theo ngôn ngữ trình duyệt, máy tiếng Anh ra mm/dd/yyyy).
 */
const ChonNgay: React.FC<Props> = ({ value, onChange, homNay, label, className }) => {
  const { t } = useTranslation();
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <div className="flex flex-1 sm:flex-none items-center rounded-lg border border-border bg-background overflow-hidden">
        <button type="button" className={NUT} onClick={() => onChange(congNgay(value, -1))} aria-label={t('common.ngayTruoc')}>
          <ChevronLeft size={16} />
        </button>
        <div className="relative flex-1 h-10 sm:h-8 px-2.5 flex items-center justify-center gap-1.5 border-x border-border text-sm sm:text-xs font-medium text-foreground focus-within:bg-primary/5 focus-within:text-primary hover:bg-muted/40">
          <Calendar size={14} className="text-muted-foreground" />
          <span className="tabular-nums">{formatYmdToDisplay(value)}</span>
          <input
            type="date"
            value={value}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                /* trình duyệt cũ: bấm vào biểu tượng lịch của ô gốc */
              }
            }}
            aria-label={label}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
        <button type="button" className={NUT} onClick={() => onChange(congNgay(value, 1))} aria-label={t('common.ngaySau')}>
          <ChevronRight size={16} />
        </button>
      </div>
      <button
        type="button"
        onClick={() => onChange(homNay)}
        disabled={value === homNay}
        className="h-10 sm:h-8 shrink-0 px-3 sm:px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-50 disabled:pointer-events-none transition-colors"
      >
        {t('common.homNay')}
      </button>
    </div>
  );
};

export default ChonNgay;
