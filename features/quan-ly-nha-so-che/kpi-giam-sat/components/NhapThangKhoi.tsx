import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Save } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import type { KpiGsNhapThang } from '../core/types';
import { useLuuNhapThang } from '../hooks/use-kpi-giam-sat';
import { docPhanTram, hienPhanTram } from '../utils/dinh-dang';

const Dong: React.FC<{ thang: string; idChiNhanh: string; ten: string; goc: KpiGsNhapThang | undefined; sua: boolean }> = ({ thang, idChiNhanh, ten, goc, sua }) => {
  const { t } = useTranslation();
  const luuM = useLuuNhapThang();
  const [hu, setHu] = useState(hienPhanTram(goc?.pctThungHuKho));
  const [vuot, setVuot] = useState(hienPhanTram(goc?.pctVuotVatTu));
  const huSo = docPhanTram(hu);
  const vuotSo = docPhanTram(vuot);
  const sai = huSo === undefined || vuotSo === undefined;
  const doi = hu !== hienPhanTram(goc?.pctThungHuKho) || vuot !== hienPhanTram(goc?.pctVuotVatTu);
  return (
    <div className="grid grid-cols-1 items-end gap-2 border-t border-border/60 px-3 py-2.5 sm:grid-cols-[1fr_9rem_9rem_auto]">
      <p className="m-0 text-sm font-medium">{ten}</p>
      <Input aria-label={t('kpiGiamSat.loi.pctThungHu')} placeholder={t('kpiGiamSat.loi.pctThungHu')} inputMode="decimal" value={hu} disabled={!sua} onChange={(e) => setHu(e.target.value)} error={huSo === undefined ? t('kpiGiamSat.loi.mucTruSai') : undefined} />
      <Input aria-label={t('kpiGiamSat.loi.pctVuotVatTu')} placeholder={t('kpiGiamSat.loi.pctVuotVatTu')} inputMode="decimal" value={vuot} disabled={!sua} onChange={(e) => setVuot(e.target.value)} error={vuotSo === undefined ? t('kpiGiamSat.loi.mucTruSai') : undefined} />
      {sua && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={sai || !doi}
          isLoading={luuM.isPending}
          onClick={() => luuM.mutate({ thang, dong: { idChiNhanh, pctThungHuKho: huSo ?? null, pctVuotVatTu: vuotSo ?? null } })}
        >
          <Save size={14} className="mr-1.5" />
          {t('common.save')}
        </Button>
      )}
    </div>
  );
};

/** Khối «Số nhập tháng»: % thùng hư/mất kho TP và % vượt định mức vật tư của từng farm. */
const NhapThangKhoi: React.FC<{
  thang: string;
  farms: { id: string; ten: string }[];
  du: KpiGsNhapThang[];
  sua: boolean;
}> = ({ thang, farms, du, sua }) => {
  const { t } = useTranslation();
  if (farms.length === 0) return null;
  return (
    <section className="overflow-hidden rounded-lg border border-border">
      <div className="bg-muted/40 px-3 py-2">
        <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiGiamSat.loi.nhapThangTieuDe')}</h4>
        <p className="m-0 text-caption text-muted-foreground">{t('kpiGiamSat.loi.nhapThangGhiChu')}</p>
      </div>
      {farms.map((f) => {
        const goc = du.find((d) => d.idChiNhanh === f.id);
        return <Dong key={`${thang}-${f.id}-${goc?.pctThungHuKho ?? ''}-${goc?.pctVuotVatTu ?? ''}`} thang={thang} idChiNhanh={f.id} ten={f.ten} goc={goc} sua={sua} />;
      })}
    </section>
  );
};

export default NhapThangKhoi;
