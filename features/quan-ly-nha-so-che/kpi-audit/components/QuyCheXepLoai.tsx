import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../../lib/utils';
import type { KpiAuditCauHinh } from '../core/kpi-audit';
import { dongQuyChe, fmtPct } from '../utils/dinh-dang';

/** Bảng quy chế xếp loại (ngưỡng / % thưởng lấy từ cấu hình). `in` = kiểu bản in (viền xám cố định). */
const QuyCheXepLoai: React.FC<{ cauHinh: KpiAuditCauHinh; kieuIn?: boolean; className?: string }> = ({ cauHinh, kieuIn, className }) => {
  const { t } = useTranslation();
  const th = kieuIn ? 'border border-gray-400 bg-gray-100 text-gray-900 font-semibold px-1.5 py-1 text-left' : 'px-3 py-2 text-left font-medium border-b border-border';
  const td = kieuIn ? 'border border-gray-300 px-1.5 py-1 align-top' : 'px-3 py-2 align-top border-b border-border/60';
  return (
    <div className={cn(!kieuIn && 'overflow-x-auto rounded-lg border border-border', className)}>
      <table className={cn('w-full border-collapse', kieuIn ? 'text-[0.9em]' : 'text-sm')}>
        <caption className={cn('text-left font-semibold', kieuIn ? 'pb-1' : 'bg-muted/40 px-3 py-2 text-primary')}>{t('kpiAudit.quyChe.tieuDe')}</caption>
        <thead>
          <tr className={kieuIn ? undefined : 'bg-muted text-muted-foreground'}>
            <th className={th}>{t('kpiAudit.quyChe.colHang')}</th>
            <th className={th}>{t('kpiAudit.quyChe.colDiem')}</th>
            <th className={th}>{t('kpiAudit.quyChe.colThuong')}</th>
            <th className={th}>{t('kpiAudit.quyChe.colDieuKien')}</th>
          </tr>
        </thead>
        <tbody>
          {dongQuyChe(cauHinh).map((d) => (
            <tr key={d.loai}>
              <td className={cn(td, 'font-semibold whitespace-nowrap')}>{t(`kpiAudit.quyChe.ten.${d.loai}`)}</td>
              <td className={cn(td, 'whitespace-nowrap')}>{t(`kpiAudit.quyChe.diem.${d.loai}`, { tu: d.tu, den: d.den })}</td>
              <td className={cn(td, 'whitespace-nowrap')}>{t(`kpiAudit.quyChe.thuong.${d.loai}`, { pct: d.pctThuong })}</td>
              <td className={td}>{t(`kpiAudit.quyChe.dieuKien.${d.loai}`, { capa: fmtPct(cauHinh.capaToiThieuHangB, 0) })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default QuyCheXepLoai;
