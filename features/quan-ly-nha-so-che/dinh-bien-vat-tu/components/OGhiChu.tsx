import React, { useState } from 'react';
import { cn } from '../../../../lib/utils';

interface Props {
  value: string;
  onLuu: (v: string) => Promise<unknown>;
  label: string;
  placeholder?: string;
  className?: string;
}

/** Ô ghi chú 1 dòng, lưu khi rời ô / Enter. */
const OGhiChu: React.FC<Props> = ({ value, onLuu, label, placeholder, className }) => {
  const [chuoi, setChuoi] = useState(value);
  const [cu, setCu] = useState(value);
  if (value !== cu) {
    setCu(value);
    setChuoi(value);
  }
  return (
    <input
      value={chuoi}
      placeholder={placeholder}
      title={chuoi || placeholder}
      aria-label={label}
      onChange={(e) => setChuoi(e.target.value)}
      onBlur={() => {
        if (chuoi.trim() !== value) onLuu(chuoi.trim()).catch(() => setChuoi(value));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className={cn(
        'h-8 w-56 rounded-md border border-border bg-background px-2 text-body-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/20',
        className
      )}
    />
  );
};

export default OGhiChu;
