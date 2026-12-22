import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Pencil, Plus, Settings, Trash2 } from 'lucide-react';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import { TRANG_THAI } from '../../../../lib/constants';
import { formatNumberVN, formatYmdToDisplay, getTodayISO } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import type { Branch } from '../../../he-thong/chi-nhanh/core/types';
import { caiDatDuBaoTheoNgay, type DuBaoCaiDat } from '../core/cai-dat';
import { duBaoCaiDatFormSchema, type DuBaoCaiDatFormValues } from '../core/schema';
import { useDuBaoCaiDat, useLuuDuBaoCaiDat, useXoaDuBaoCaiDat } from '../hooks/use-du-bao-cai-dat';

type FormInput = z.input<typeof duBaoCaiDatFormSchema>;
type NhaOption = { value: string; label: string };

/** Form thêm / sửa một mốc. Sửa thì khoá ngày + nhà: đổi hai ô này là thành mốc khác. */
const MocForm: React.FC<{ moc: DuBaoCaiDat | null; mocs: DuBaoCaiDat[]; nhaOptions: NhaOption[]; onXong: () => void }> = ({
  moc,
  mocs,
  nhaOptions,
  onXong,
}) => {
  const { t } = useTranslation();
  const luu = useLuuDuBaoCaiDat(onXong);
  const homNay = getTodayISO();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, DuBaoCaiDatFormValues>({
    // preprocess làm input của các ô thành unknown → ép kiểu resolver cho khớp output
    resolver: zodResolver(duBaoCaiDatFormSchema) as unknown as Resolver<FormInput, unknown, DuBaoCaiDatFormValues>,
    defaultValues: moc ?? { tu_ngay: homNay, id_chi_nhanh: '', ...caiDatDuBaoTheoNgay(mocs, homNay, null) },
  });
  return (
    <form
      onSubmit={handleSubmit((data) => luu.mutate({ id: moc?.id ?? null, data }))}
      className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-2"
    >
      <Input
        type="date"
        label={t('duBaoSlDongThung.caiDat.tuNgay')}
        required
        disabled={moc != null}
        error={errors.tu_ngay?.message}
        {...register('tu_ngay')}
      />
      <Controller
        name="id_chi_nhanh"
        control={control}
        render={({ field }) => (
          <Combobox
            label={t('duBaoSlDongThung.caiDat.nha')}
            options={nhaOptions}
            value={field.value == null ? '' : String(field.value)}
            onChange={(v) => field.onChange(v ? String(v) : '')}
            placeholder={t('duBaoSlDongThung.caiDat.chung')}
            disabled={moc != null}
          />
        )}
      />
      <Input
        type="text"
        inputMode="decimal"
        label={t('duBaoSlDongThung.caiDat.thuHoi')}
        error={errors.ty_le_thu_hoi_pct?.message}
        {...register('ty_le_thu_hoi_pct')}
      />
      <Input
        type="text"
        inputMode="decimal"
        label={t('duBaoSlDongThung.caiDat.quyCach')}
        error={errors.quy_cach_dong_thung?.message}
        {...register('quy_cach_dong_thung')}
      />
      <Input
        type="text"
        inputMode="decimal"
        label={t('duBaoSlDongThung.caiDat.quyDoi')}
        error={errors.ty_le_quy_doi_4_5_nai_pct?.message}
        {...register('ty_le_quy_doi_4_5_nai_pct')}
      />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onXong}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" isLoading={luu.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
};

/** Cài đặt số mặc định của phiếu dự báo mới, theo mốc «áp dụng từ ngày» × nhà. */
const CaiDatDuBaoDialog: React.FC<{ branches: Branch[]; onClose: () => void }> = ({ branches, onClose }) => {
  const { t } = useTranslation();
  const { data: mocs = [], isPending, error } = useDuBaoCaiDat();
  const xoa = useXoaDuBaoCaiDat();
  const confirm = useConfirmStore((s) => s.confirm);
  /** 'moi' = đang thêm; DuBaoCaiDat = đang sửa; null = không mở form. */
  const [dangSua, setDangSua] = useState<DuBaoCaiDat | 'moi' | null>(null);
  const so = (n: number) => formatNumberVN(n, { maxFractionDigits: 4 });

  const tenNha = (id: string | null) => {
    if (id == null) return t('duBaoSlDongThung.caiDat.chung');
    const b = branches.find((x) => String(x.id) === id);
    return b ? `${b.ma_chi_nhanh} — ${b.ten_chi_nhanh}` : `#${id}`;
  };
  // Nhà của mốc đang sửa có thể đã ngừng dùng → vẫn phải có trong danh sách để hiện tên.
  const nhaDangSua = dangSua && dangSua !== 'moi' ? dangSua.id_chi_nhanh : null;
  const nhaOptions = useMemo(
    () =>
      branches
        .filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG || String(b.id) === nhaDangSua)
        .map((b) => ({ value: String(b.id), label: `${b.ma_chi_nhanh} — ${b.ten_chi_nhanh}` })),
    [branches, nhaDangSua]
  );
  /** Mốc chung sớm nhất là chỗ dựa cuối cùng của mọi nhà → chỉ cho sửa, không cho xoá. */
  const idMocGoc = mocs
    .filter((m) => m.id_chi_nhanh == null)
    .reduce<DuBaoCaiDat | null>((a, m) => (a == null || m.tu_ngay < a.tu_ngay ? m : a), null)?.id;

  const hoiXoa = (m: DuBaoCaiDat) =>
    confirm({
      title: t('duBaoSlDongThung.caiDat.xoaTieuDe'),
      message: t('duBaoSlDongThung.caiDat.xoaNoiDung', { nha: tenNha(m.id_chi_nhanh), ngay: formatYmdToDisplay(m.tu_ngay) }),
      variant: 'danger',
      confirmText: t('duBaoSlDongThung.caiDat.xoa'),
      onConfirm: () =>
        xoa.mutateAsync(m.id).then(() => setDangSua((cu) => (cu && cu !== 'moi' && cu.id === m.id ? null : cu))),
    });

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t('duBaoSlDongThung.caiDat.tieuDe')}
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
        <p className="text-xs text-muted-foreground">{t('duBaoSlDongThung.caiDat.ghiChu')}</p>
        {error ? (
          <p className="text-sm text-destructive">{error.message}</p>
        ) : isPending ? (
          <p className="text-sm text-muted-foreground">{t('duBaoSlDongThung.loading')}</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-muted text-muted-foreground">
                    <th className="px-3 py-2 text-left font-medium whitespace-nowrap">{t('duBaoSlDongThung.caiDat.tuNgay')}</th>
                    <th className="px-3 py-2 text-left font-medium whitespace-nowrap">{t('duBaoSlDongThung.caiDat.nha')}</th>
                    <th className="px-3 py-2 text-right font-medium">{t('duBaoSlDongThung.caiDat.thuHoi')}</th>
                    <th className="px-3 py-2 text-right font-medium">{t('duBaoSlDongThung.caiDat.quyCach')}</th>
                    <th className="px-3 py-2 text-right font-medium">{t('duBaoSlDongThung.caiDat.quyDoi')}</th>
                    <th className="w-20" />
                  </tr>
                </thead>
                <tbody>
                  {mocs.map((m) => (
                    <tr key={m.id} className="border-t border-border/60">
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatYmdToDisplay(m.tu_ngay)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{tenNha(m.id_chi_nhanh)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{so(m.ty_le_thu_hoi_pct)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{so(m.quy_cach_dong_thung)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{so(m.ty_le_quy_doi_4_5_nai_pct)}</td>
                      <td className="px-2 py-1 text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" onClick={() => setDangSua(m)} aria-label={t('duBaoSlDongThung.caiDat.sua')}>
                          <Pencil size={14} />
                        </Button>
                        {m.id !== idMocGoc && (
                          <Button variant="ghost" size="sm" onClick={() => hoiXoa(m)} aria-label={t('duBaoSlDongThung.caiDat.xoa')}>
                            <Trash2 size={14} className="text-rose-600" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {dangSua == null ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setDangSua('moi')}>
                <Plus size={14} className="mr-1.5" />
                {t('duBaoSlDongThung.caiDat.themMoc')}
              </Button>
            ) : (
              <MocForm
                key={dangSua === 'moi' ? 'moi' : dangSua.id}
                moc={dangSua === 'moi' ? null : dangSua}
                mocs={mocs}
                nhaOptions={nhaOptions}
                onXong={() => setDangSua(null)}
              />
            )}
          </>
        )}
      </div>
    </GenericDrawer>,
    document.body
  );
};

export default CaiDatDuBaoDialog;
