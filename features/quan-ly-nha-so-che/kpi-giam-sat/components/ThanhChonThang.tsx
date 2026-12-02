import React from 'react';
import { Calendar } from 'lucide-react';

/** Ô chọn tháng (input month) dùng chung các tab. */
const ThanhChonThang: React.FC<{ value: string; onChange: (thang: string) => void; label: string }> = ({ value, onChange, label }) => (
  <div className="relative w-full sm:w-[160px]">
    <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
    <input
      type="month"
      value={value}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      aria-label={label}
      className="w-full h-9 pl-8 pr-2 bg-muted/40 border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
    />
  </div>
);

export default ThanhChonThang;
