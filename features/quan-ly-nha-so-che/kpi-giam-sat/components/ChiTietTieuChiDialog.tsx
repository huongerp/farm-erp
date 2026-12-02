import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { MaTieuChi } from '../core/kpi-giam-sat';
import type { BangKpi } from '../hooks/use-kpi-giam-sat';
import { chiTietTieuChi, fmtGiaTri } from '../utils/dinh-dang';

/** Số gốc của 1 tiêu chí theo từng farm. Qua portal vì có thể mở trong vùng có transform. */
const ChiTietTieuChiDialog: React.FC<{ ma: MaTieuChi; bang: BangKpi; onClose: () => void }> = ({ ma, bang, onClose }) => {
  const { t } = useTranslation();
  const kq = bang.ketQua;
  const dong = kq?.dong.find((d) => d.ma === ma);
  return createPortal(
    <div
      role="presentation"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div role="dialog" aria-modal="true" className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold text-foreground">{t(`kpiGiamSat.tieuChi.${ma}`)}</h3>
            {dong && (
              <p className="text-sm text-muted-foreground">
                {t('kpiGiamSat.bang.colChung')}: {fmtGiaTri(ma, dong.chung)} · {t('kpiGiamSat.bang.colChiTieu')}: {fmtGiaTri(ma, dong.chiTieu)}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[70vh] space-y-4 overflow-auto px-5 py-4">
          {bang.soLieu.map((s) => (
            <section key={s.idChiNhanh}>
              <h4 className="mb-1.5 text-sm font-semibold text-primary">{bang.tenFarm[s.idChiNhanh] ?? s.idChiNhanh}</h4>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                {chiTietTieuChi(ma, s, bang.cauHinh).map((r) => (
                  <React.Fragment key={r.key}>
                    <dt className="text-muted-foreground">{t(`kpiGiamSat.chiTiet.${r.key}`)}</dt>
                    <dd className="m-0 text-right font-medium tabular-nums">{r.value}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ChiTietTieuChiDialog;
