import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../../components/shared/Modal';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import MultiSelect from '../../../../components/ui/MultiSelect';
import Select from '../../../../components/ui/Select';
import ToggleSwitch from '../../../../components/ui/ToggleSwitch';
import { docSo } from '../core/nhap-lieu';
import { NGUON_SAN_LUONG, PHAM_CAP_GOI_Y, type LoaiSanLuong, type NguonSanLuong } from '../core/types';
import { useLuuCaiDat } from '../hooks/use-dinh-bien';
import { soVaoO } from '../utils/dinh-dang';

interface Props {
  /** null = thêm mới. */
  loai: LoaiSanLuong | null;
  tatCa: readonly LoaiSanLuong[];
  onClose: () => void;
}

const LoaiSanLuongDialog: React.FC<Props> = ({ loai, tatCa, onClose }) => {
  const { t } = useTranslation();
  const k = (s: string) => t(`dinhBienVatTu.loai.${s}`);
  const luuM = useLuuCaiDat(onClose).loaiSanLuong;
  const [f, setF] = useState(() => ({
    ten: loai?.ten ?? '',
    dvt: loai?.dvt ?? '',
    nguon: loai?.nguon ?? ('nhap_tay' as NguonSanLuong),
    phamCap: loai?.phamCap ?? [],
    coThung: loai?.coThung == null ? '' : String(loai.coThung),
    thuTu: soVaoO(loai?.thuTu ?? Math.max(0, ...tatCa.map((l) => l.thuTu)) + 1),
    dangDung: loai?.dangDung ?? true,
  }));
  const [daSua, setDaSua] = useState(false);
  const [thu, setThu] = useState(false);
  const dat = (p: Partial<typeof f>) => {
    setF((cu) => ({ ...cu, ...p }));
    setDaSua(true);
  };
  const optPhamCap = useMemo(
    () => [...new Set([...PHAM_CAP_GOI_Y, ...tatCa.flatMap((l) => l.phamCap)])].map((v) => ({ value: v, label: v })),
    [tatCa]
  );
  const thuTu = docSo(f.thuTu);
  const loi = { ten: f.ten.trim() === '', dvt: f.dvt.trim() === '', thuTu: thuTu != null && !Number.isInteger(thuTu) };
  const bao = (sai: boolean) => (thu && sai ? t('dinhBienVatTu.form.sai') : undefined);

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    setThu(true);
    if (loi.ten || loi.dvt || loi.thuTu) return;
    luuM.mutate({
      id: loai?.id ?? null,
      ten: f.ten,
      dvt: f.dvt,
      nguon: f.nguon,
      phamCap: f.phamCap,
      coThung: f.coThung === '13' ? 13 : f.coThung === '18' ? 18 : null,
      thuTu: thuTu ?? 0,
      dangDung: f.dangDung,
    });
  };

  return (
    <Modal
      onClose={onClose}
      title={loai ? k('sua') : k('them')}
      isDirty={daSua}
      closeDisabled={luuM.isPending}
      onSubmit={gui}
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={luuM.isPending} className="border border-border">
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={luuM.isPending}>
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Input label={k('ten')} required value={f.ten} onChange={(e) => dat({ ten: e.target.value })} error={bao(loi.ten)} />
        </div>
        <Input label={k('dvt')} required value={f.dvt} onChange={(e) => dat({ dvt: e.target.value })} error={bao(loi.dvt)} />
        <Input label={t('dinhBienVatTu.form.thuTu')} inputMode="numeric" value={f.thuTu} onChange={(e) => dat({ thuTu: e.target.value })} error={bao(loi.thuTu)} />
        <div className="col-span-2">
          <Select
            label={k('nguon')}
            options={NGUON_SAN_LUONG.map((n) => ({ value: n, label: t(`dinhBienVatTu.nguon.${n}`) }))}
            value={f.nguon}
            onChange={(e) => dat({ nguon: e.target.value as NguonSanLuong })}
          />
        </div>
        {f.nguon === 'bcsc_thung' && (
          <>
            <div className="col-span-2">
              <MultiSelect label={k('phamCap')} labelAbove size="lg" options={optPhamCap} value={f.phamCap} onChange={(v) => dat({ phamCap: v })} placeholder={k('moiPhamCap')} />
            </div>
            <div className="col-span-2">
              <Select
                label={k('coThung')}
                options={[
                  { value: '', label: k('moiCo') },
                  { value: '13', label: k('co13') },
                  { value: '18', label: k('co18') },
                ]}
                value={f.coThung}
                onChange={(e) => dat({ coThung: e.target.value })}
              />
            </div>
          </>
        )}
      </div>
      <ToggleSwitch checked={f.dangDung} onChange={(v) => dat({ dangDung: v })} label={k('dangDung')} />
    </Modal>
  );
};

export default LoaiSanLuongDialog;
