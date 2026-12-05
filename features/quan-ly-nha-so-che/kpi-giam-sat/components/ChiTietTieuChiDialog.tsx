import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import type { MaTieuChi } from '../core/kpi-giam-sat';
import type { BangKpi } from '../hooks/use-kpi-giam-sat';
import { chiTietTieuChi, fmtGiaTri } from '../utils/dinh-dang';

/** Số gốc của 1 tiêu chí theo từng farm. Qua portal vì có thể mở trong vùng có transform. */
const ChiTietTieuChiDialog: React.FC<{ ma: MaTieuChi; bang: BangKpi; onClose: () => void }> = ({ ma, bang, onClose }) => {
  const { t } = useTranslation();
  const kq = bang.ketQua;
  const dong = kq?.dong.find((d) => d.ma === ma);
  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t(`kpiGiamSat.tieuChi.${ma}`)}
      subtitle={
        dong
          ? `${t('kpiGiamSat.bang.colChung')}: ${fmtGiaTri(ma, dong.chung)} · ${t('kpiGiamSat.bang.colChiTieu')}: ${fmtGiaTri(ma, dong.chiTieu)}`
          : undefined
      }
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-4">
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
    </GenericDrawer>,
    document.body
  );
};

export default ChiTietTieuChiDialog;
