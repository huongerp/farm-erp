import React, { useState } from 'react';
import { cn } from '../../../../lib/utils';
import { docSo } from '../core/nhap-lieu';
import { soVaoO } from '../utils/dinh-dang';

interface Props {
  value: number | null;
  /** null = xoá số gõ tay. Ném lỗi → ô trở về số cũ. */
  onLuu: (v: number | null) => Promise<unknown>;
  label: string;
  placeholder?: string;
  className?: string;
}

/** Ô số lưu khi rời ô / Enter. Trống khác 0: trống là «không gõ tay». */
const ONhapSo: React.FC<Props> = ({ value, onLuu, label, placeholder, className }) => {
  const [chuoi, setChuoi] = useState(() => soVaoO(value));
  const [cu, setCu] = useState(value);
  const [dangLuu, setDangLuu] = useState(false);
  if (value !== cu) {
    setCu(value);
    setChuoi(soVaoO(value));
  }
  const so = docSo(chuoi);
  const sai = Number.isNaN(so);

  const chot = () => {
    if (sai || so === value) {
      if (!sai) setChuoi(soVaoO(value));
      return;
    }
    setDangLuu(true);
    onLuu(so)
      .catch(() => setChuoi(soVaoO(value)))
      .finally(() => setDangLuu(false));
  };

  return (
    <input
      inputMode="decimal"
      value={chuoi}
      disabled={dangLuu}
      placeholder={placeholder}
      aria-label={label}
      aria-invalid={sai || undefined}
      onChange={(e) => setChuoi(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={chot}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className={cn(
        'h-8 w-24 rounded-md border bg-sky-50 px-2 text-right text-body-sm tabular-nums font-semibold text-foreground placeholder:font-normal placeholder:text-foreground/75 focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60 dark:bg-sky-950/40',
        sai ? 'border-destructive' : 'border-border',
        className
      )}
    />
  );
};

export default ONhapSo;
