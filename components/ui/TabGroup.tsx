import React, { useEffect, useRef } from 'react';
import { cn } from '../../lib/utils';

export interface Tab {
  id: string;
  label: string;
  icon?: React.ElementType;
}

interface TabGroupProps {
  tabs: Tab[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

/**
 * Thanh tab dạng segmented. Điện thoại: nhiều tab không vừa chiều ngang thì CUỘN NGANG (ẩn thanh cuộn),
 * tab đang chọn tự cuộn vào tầm nhìn — không ép chữ xuống dòng hay cắt mất tab cuối.
 */
const TabGroup: React.FC<TabGroupProps> = ({ tabs, activeTab, onChange, className }) => {
  const khungRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const khung = khungRef.current;
    const nut = khung?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!khung || !nut || khung.scrollWidth <= khung.clientWidth) return;
    // Cuộn trong khung thôi (không dùng scrollIntoView — nó cuộn cả trang).
    const trai = nut.offsetLeft - khung.offsetLeft;
    if (trai < khung.scrollLeft || trai + nut.offsetWidth > khung.scrollLeft + khung.clientWidth) {
      khung.scrollTo({ left: Math.max(0, trai - 16), behavior: 'smooth' });
    }
  }, [activeTab]);

  return (
    <div
      ref={khungRef}
      role="tablist"
      className={cn(
        "flex gap-0.5 p-0.5 bg-muted/50 rounded-lg border border-border/50 w-fit max-w-full overflow-x-auto no-scrollbar",
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-md text-xs font-semibold transition-all select-none",
              isActive
                ? "bg-card text-primary shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {Icon && <Icon size={14} />}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

export default TabGroup;
