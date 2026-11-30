import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../../lib/utils';
import { TRANG_THAI_META } from '../core/constants';
import type { TrangThaiPakh } from '../core/types';

const TrangThaiBadge: React.FC<{ value: TrangThaiPakh; className?: string }> = ({ value, className }) => {
  const { t } = useTranslation();
  const meta = TRANG_THAI_META[value];
  if (!meta) return <span className="text-xs text-muted-foreground">{value}</span>;
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap', meta.badge, className)}>
      {t(meta.labelKey)}
    </span>
  );
};

export default TrangThaiBadge;
