import React, { useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import MultiSelect from '../../../../components/ui/MultiSelect';
import { useGiamSatOptions, useNhaSoCheOptions } from '../../kpi-giam-sat/hooks/use-kpi-giam-sat';
import { useLuuNhanVienAudit, type NhanVienAuditView } from '../hooks/use-kpi-audit';

interface Props {
  /** Có `nv` = sửa; không có = thêm mới. */
  nv?: NhanVienAuditView | null;
  /** Mã gợi ý khi thêm (AUD-xx kế tiếp). */
  maGoiY: string;
  onClose: () => void;
}

/** Form thêm / sửa 1 nhân viên audit. Qua portal. */
const NhanVienAuditDialog: React.FC<Props> = ({ nv, maGoiY, onClose }) => {
  const { t } = useTranslation();
  const formId = useId();
  const emp = useGiamSatOptions();
  const cn = useNhaSoCheOptions(true);
  const luuM = useLuuNhanVienAudit(onClose);
  const [idNhanVien, setIdNhanVien] = useState(nv?.idNhanVien ?? '');
  const [maAudit, setMaAudit] = useState(nv?.maAudit ?? maGoiY);
  const [phamVi, setPhamVi] = useState<string[]>(nv?.idChiNhanhIds ?? []);
  const [idQuanLy, setIdQuanLy] = useState(nv?.idQuanLy ?? '');
  const [dangDung, setDangDung] = useState(nv?.dangDung ?? true);
  const [thu, setThu] = useState(false);

  const optQuanLy = useMemo(() => [{ label: '—', value: '' }, ...emp.ds], [emp.ds]);
  const optCoSo = useMemo(() => cn.ds.map((b) => ({ value: b.id, label: `${b.ma_chi_nhanh} — ${b.ten_chi_nhanh}` })), [cn.ds]);
  const loiNv = idNhanVien === '';
  const loiMa = maAudit.trim() === '';

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    setThu(true);
    if (loiNv || loiMa) return;
    luuM.mutate({ id: nv?.id, idNhanVien, maAudit: maAudit.trim(), idChiNhanhIds: phamVi, idQuanLy: idQuanLy || null, dangDung });
  };

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t(nv ? 'kpiAudit.caiDat.suaNhanVien' : 'kpiAudit.caiDat.themNhanVien')}
      maxWidthClass="max-w-xl"
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={luuM.isPending} className="h-10 border border-border sm:h-auto">
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} isLoading={luuM.isPending} className="h-10 sm:h-auto">
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={gui} noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Combobox
            label={t('kpiAudit.caiDat.colHoTen')}
            required
            options={emp.ds}
            value={idNhanVien}
            disabled={nv != null}
            placeholder={t('kpiAudit.caiDat.chonNhanVien')}
            searchPlaceholder={t('common.search')}
            onChange={(v: string) => setIdNhanVien(v)}
            error={thu && loiNv ? t('kpiAudit.caiDat.nhanVienBatBuoc') : undefined}
          />
          <Input label={t('kpiAudit.caiDat.maAudit')} required value={maAudit} onChange={(e) => setMaAudit(e.target.value)} error={thu && loiMa ? t('kpiAudit.caiDat.maBatBuoc') : undefined} />
          <div className="sm:col-span-2">
            <MultiSelect label={t('kpiAudit.caiDat.phamVi')} labelAbove options={optCoSo} value={phamVi} onChange={setPhamVi} size="md" />
          </div>
          <Combobox label={t('kpiAudit.caiDat.quanLy')} options={optQuanLy} value={idQuanLy} searchPlaceholder={t('common.search')} onChange={(v: string) => setIdQuanLy(v)} />
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={dangDung} onChange={(e) => setDangDung(e.target.checked)} />
            <span>{t('kpiAudit.caiDat.dangDung')}</span>
          </label>
        </div>
      </form>
    </GenericDrawer>,
    document.body
  );
};

export default NhanVienAuditDialog;
