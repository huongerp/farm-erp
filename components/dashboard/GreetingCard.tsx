import React from 'react';
import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface GreetingCardProps {
  /** Lời chào theo buổi, vd «Chào buổi chiều». */
  greeting: string;
  name: string;
  /** «Thứ Bảy, 19/12/2026» */
  dateLabel: string;
  week: number;
  /** Thứ Hai đầu tuần dạng dd/mm/yy. */
  fromDate: string;
  /** Chủ nhật cuối tuần dạng dd/mm/yy. */
  toDate: string;
}

/**
 * Thẻ chào đầu Trang chủ (chỉ hiện trên điện thoại; desktop giữ dòng chào gọn cũ):
 * lời chào, ngày hôm nay và tuần farm hiện tại.
 * Nền lấy màu chủ đạo người dùng chọn; lớp tối + hoạ tiết đồng ruộng giữ chữ trắng đủ tương phản.
 */
const GreetingCard: React.FC<GreetingCardProps> = ({
  greeting,
  name,
  dateLabel,
  week,
  fromDate,
  toDate,
}) => {
  const { t } = useTranslation();

  return (
    <div className="relative overflow-hidden rounded-2xl bg-primary text-primary-foreground shadow-sm">
      {/* Hoạ tiết đồng ruộng cách điệu */}
      <svg
        aria-hidden="true"
        viewBox="0 0 480 180"
        preserveAspectRatio="xMaxYMid slice"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-3/4 text-white/10"
        fill="none"
      >
        <circle cx="386" cy="34" r="78" fill="currentColor" opacity="0.6" />
        <path
          d="M-20 132 C 80 82, 180 126, 290 86 S 452 72, 520 38"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M-20 156 C 90 108, 190 150, 310 110 S 466 100, 520 70"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M-20 180 C 100 136, 204 174, 330 134 S 478 128, 520 102"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M-20 206 C 112 164, 220 200, 350 162 S 490 158, 520 138"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Lớp tối giúp chữ trắng đủ tương phản với mọi màu chủ đạo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/45 via-slate-950/25 to-slate-950/5"
      />

      <div className="relative px-5 py-5">
        <h1>
          <span className="block text-xs font-medium tracking-wide text-primary-foreground/80">
            {greeting},
          </span>
          <span className="mt-0.5 block break-words text-xl font-bold leading-tight tracking-tight">
            {name}
          </span>
        </h1>

        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <p className="inline-flex items-center gap-1.5 text-primary-foreground/90">
            <CalendarDays size={15} className="shrink-0 opacity-80" aria-hidden="true" />
            <span>{t('page.home.todayIs', { date: dateLabel })}</span>
          </p>
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-xs font-semibold">
            {t('page.home.weekRange', { week, from: fromDate, to: toDate })}
          </span>
        </div>
      </div>
    </div>
  );
};

export default GreetingCard;
