import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../../lib/utils';
import type { DanhGia } from '../core/tinh-dinh-bien';

const MAU: Record<Exclude<DanhGia, 'chua_du'>, string> = {
  dat: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  vuot: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  thap: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const NhanDanhGia: React.FC<{ ketQua: DanhGia }> = ({ ketQua }) => {
  const { t } = useTranslation();
  if (ketQua === 'chua_du') return <span className="text-muted-foreground" title={t('dinhBienVatTu.danhGia.chuaDuHint')}>—</span>;
  return (
    <span
      className={cn('inline-flex whitespace-nowrap rounded-md px-1.5 py-0.5 text-caption font-semibold', MAU[ketQua])}
      title={ketQua === 'thap' ? t('dinhBienVatTu.danhGia.thapHint') : undefined}
    >
      {t(`dinhBienVatTu.danhGia.${ketQua}`)}
    </span>
  );
};

export default NhanDanhGia;
