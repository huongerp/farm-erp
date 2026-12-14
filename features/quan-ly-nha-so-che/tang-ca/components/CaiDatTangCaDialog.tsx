import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Pencil, Plus, Settings, Trash2 } from 'lucide-react';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import { formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { homNayYmd } from '../../bao-cao-nhan-cong/core/tong-hop-ngay';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { caiDatFormSchema, type CaiDatFormValues } from '../core/schema';
import { CAI_DAT_MAC_DINH, type TangCaCaiDat } from '../core/types';
import { useCaiDatTangCa, useLuuCaiDatTangCa, useXoaCaiDatTangCa } from '../hooks/use-phieu-ot';

type FormInput = z.input<typeof caiDatFormSchema>;

/** Form thêm / sửa một mốc. Sửa mốc cũ thì khoá ngày áp dụng (ghi theo ngày — đổi ngày sẽ thành mốc mới). */
const MocForm: React.FC<{ moc: TangCaCaiDat | null; onXong: () => void }> = ({ moc, onXong }) => {
  const { t } = useTranslation();
  const luu = useLuuCaiDatTangCa(onXong);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, CaiDatFormValues>({
    // preprocess làm input của 3 ô số thành unknown → ép kiểu resolver cho khớp output
    resolver: zodResolver(caiDatFormSchema) as unknown as Resolver<FormInput, unknown, CaiDatFormValues>,
    defaultValues: moc
      ? {
          tu_ngay: moc.tu_ngay,
          nguong_gio_com: moc.nguong_gio_com,
          don_gia_suat_com: moc.don_gia_suat_com,
          ns_chuan: moc.ns_chuan,
        }
      : { tu_ngay: homNayYmd(), ...CAI_DAT_MAC_DINH },
  });
  return (
    <form
      onSubmit={handleSubmit((v) => luu.mutate(v))}
      className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-2"
    >
      <Input
        type="date"
        label={t('tangCa.caiDat.tuNgay')}
        required
        disabled={moc != null}
        error={errors.tu_ngay?.message}
        {...register('tu_ngay')}
      />
      <Input
        type="text"
        inputMode="decimal"
        label={t('tangCa.caiDat.nguongGio')}
        error={errors.nguong_gio_com?.message}
        {...register('nguong_gio_com')}
      />
      <Input
        type="text"
        inputMode="numeric"
        label={t('tangCa.caiDat.donGia')}
        error={errors.don_gia_suat_com?.message}
        {...register('don_gia_suat_com')}
      />
      <Input
        type="text"
        inputMode="decimal"
        label={t('tangCa.caiDat.nsChuan')}
        error={errors.ns_chuan?.message}
        {...register('ns_chuan')}
      />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onXong}>
          {t('tangCa.caiDat.huy')}
        </Button>
        <Button type="submit" isLoading={luu.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
};

/** Cài đặt tăng ca theo mốc «áp dụng từ ngày»: ngưỡng giờ có suất cơm, đơn giá, năng suất chuẩn. */
const CaiDatTangCaDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useTranslation();
  const { data: mocs = [] } = useCaiDatTangCa();
  const xoa = useXoaCaiDatTangCa();
  const confirm = useConfirmStore((s) => s.confirm);
  /** 'moi' = đang thêm; TangCaCaiDat = đang sửa; null = không mở form. */
  const [dangSua, setDangSua] = useState<TangCaCaiDat | 'moi' | null>(null);
  const so = (n: number) => formatNumberVN(n, { maxFractionDigits: 2 });

  const hoiXoa = (m: TangCaCaiDat) =>
    confirm({
      title: t('tangCa.caiDat.xoaTieuDe'),
      message: t('tangCa.caiDat.xoaNoiDung', { ngay: formatYmdToDisplay(m.tu_ngay) }),
      variant: 'danger',
      confirmText: t('tangCa.caiDat.xoa'),
      onConfirm: () => xoa.mutateAsync(m.id).then(() => undefined),
    });

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t('tangCa.caiDat.tieuDe')}
      icon={<Settings size={18} />}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end">
          <Button type="button" variant="ghost" onClick={onClose} className="h-10 border border-border sm:h-auto">
            {t('common.close')}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">{t('tangCa.caiDat.ghiChu')}</p>
        {mocs.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
            {t('tangCa.caiDat.chuaCoMoc')}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted text-muted-foreground">
                  <th className="px-3 py-2 text-left font-medium whitespace-nowrap">{t('tangCa.caiDat.tuNgay')}</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap">{t('tangCa.caiDat.nguongGio')}</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap">{t('tangCa.caiDat.donGia')}</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap">{t('tangCa.caiDat.nsChuan')}</th>
                  <th className="w-20" />
                </tr>
              </thead>
              <tbody>
                {mocs.map((m) => (
                  <tr key={m.id} className="border-t border-border/60">
                    <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatYmdToDisplay(m.tu_ngay)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{so(m.nguong_gio_com)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{so(m.don_gia_suat_com)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{so(m.ns_chuan)}</td>
                    <td className="px-2 py-1 text-right whitespace-nowrap">
                      <Button variant="ghost" size="sm" onClick={() => setDangSua(m)} aria-label={t('tangCa.caiDat.sua')}>
                        <Pencil size={14} />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => hoiXoa(m)} aria-label={t('tangCa.caiDat.xoa')}>
                        <Trash2 size={14} className="text-rose-600" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {dangSua == null ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setDangSua('moi')}>
            <Plus size={14} className="mr-1.5" />
            {t('tangCa.caiDat.themMoc')}
          </Button>
        ) : (
          <MocForm
            key={dangSua === 'moi' ? 'moi' : dangSua.id}
            moc={dangSua === 'moi' ? null : dangSua}
            onXong={() => setDangSua(null)}
          />
        )}
      </div>
    </GenericDrawer>,
    document.body
  );
};

export default CaiDatTangCaDialog;
