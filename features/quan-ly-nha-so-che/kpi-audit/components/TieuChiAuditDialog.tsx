import React, { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import type { TieuChiAudit } from '../core/checklist';
import { useLuuTieuChi } from '../hooks/use-kpi-audit';

interface Props {
  /** Có `tieuChi` = sửa; không có = thêm mới. */
  tieuChi?: TieuChiAudit | null;
  /** Thứ tự gợi ý khi thêm (cuối danh sách). */
  thuTuGoiY: number;
  onClose: () => void;
}

const Tick: React.FC<{ label: string; checked: boolean; onChange: (v: boolean) => void }> = ({ label, checked, onChange }) => (
  <label className="flex items-start gap-2 text-sm">
    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}</span>
  </label>
);

/** Form thêm / sửa 1 tiêu chí đánh giá farm. Qua portal (mở được trong vùng có transform). */
const TieuChiAuditDialog: React.FC<Props> = ({ tieuChi, thuTuGoiY, onClose }) => {
  const { t } = useTranslation();
  const formId = useId();
  const luuM = useLuuTieuChi(onClose);
  const [nhom, setNhom] = useState(tieuChi?.nhom ?? '');
  const [ten, setTen] = useState(tieuChi?.ten ?? '');
  const [cachKiem, setCachKiem] = useState(tieuChi?.cachKiem ?? '');
  const [trongYeu, setTrongYeu] = useState(tieuChi?.trongYeu ?? false);
  const [dangDung, setDangDung] = useState(tieuChi?.dangDung ?? true);
  const [thu, setThu] = useState(false);

  const loiTen = ten.trim() === '';

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    setThu(true);
    if (loiTen) return;
    luuM.mutate({
      id: tieuChi?.id,
      nhom: nhom.trim(),
      ten: ten.trim(),
      cachKiem: cachKiem.trim() || null,
      trongYeu,
      thuTu: tieuChi?.thuTu ?? thuTuGoiY,
      dangDung,
    });
  };

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t(tieuChi ? 'kpiAudit.caiDat.suaTieuChi' : 'kpiAudit.caiDat.themTieuChi')}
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
        <div className="grid grid-cols-1 gap-4">
          <Input label={t('kpiAudit.caiDat.tieuChi.nhom')} value={nhom} placeholder={t('kpiAudit.caiDat.tieuChi.nhomGoiY')} onChange={(e) => setNhom(e.target.value)} />
          <Input
            label={t('kpiAudit.caiDat.tieuChi.ten')}
            required
            value={ten}
            onChange={(e) => setTen(e.target.value)}
            error={thu && loiTen ? t('kpiAudit.caiDat.tieuChi.tenBatBuoc') : undefined}
          />
          <Textarea label={t('kpiAudit.caiDat.tieuChi.cachKiem')} rows={3} value={cachKiem} onChange={(e) => setCachKiem(e.target.value)} />
          <div className="flex flex-col gap-2">
            <Tick label={t('kpiAudit.caiDat.tieuChi.trongYeu')} checked={trongYeu} onChange={setTrongYeu} />
            <Tick label={t('kpiAudit.caiDat.tieuChi.dangDung')} checked={dangDung} onChange={setDangDung} />
          </div>
        </div>
      </form>
    </GenericDrawer>,
    document.body
  );
};

export default TieuChiAuditDialog;
