import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, Controller, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Power, Trash2, Tractor } from 'lucide-react';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import StatusToggle from '../../../../components/ui/StatusToggle';
import ToggleSwitch from '../../../../components/ui/ToggleSwitch';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { DIALOG_SIZE } from '../../../../lib/dialog-sizes';
import { TRANG_THAI } from '../../../../lib/constants';
import { cn } from '../../../../lib/utils';
import { CONFIRM_DELETE } from '../../../../lib/button-labels';
import type { Branch } from '../../../he-thong/chi-nhanh/core/types';
import { farmSchema, type FarmFormValues } from '../../../he-thong/chi-nhanh/core/farm-schema';
import {
  useCreateFarm,
  useDeleteFarm,
  useUpdateFarm,
} from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';

interface Props {
  /** Farm trong phạm vi người dùng được xem. */
  farms: readonly Branch[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
}

const FORM_ID = 'farm-nhanh-form';

/** CRUD farm (chi nhánh) ngay trong tab Kế hoạch nhân sự — chỉ các cột cơ bản + cờ có sơ chế. */
const QuanLyFarmDrawer: React.FC<Props> = ({ farms, canCreate, canUpdate, canDelete, onClose }) => {
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const [dangSua, setDangSua] = useState<Branch | 'new' | null>(null);

  const createMutation = useCreateFarm(() => setDangSua(null));
  const updateMutation = useUpdateFarm(() => setDangSua(null));
  const deleteMutation = useDeleteFarm();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<FarmFormValues>({
    resolver: zodResolver(farmSchema),
    defaultValues: {
      ma_chi_nhanh: '',
      ten_chi_nhanh: '',
      co_so_che: true,
      trang_thai: TRANG_THAI.DANG_DUNG,
    },
  });

  useEffect(() => {
    if (dangSua === 'new') {
      reset({
        ma_chi_nhanh: '',
        ten_chi_nhanh: '',
        co_so_che: true,
        trang_thai: TRANG_THAI.DANG_DUNG,
      });
    } else if (dangSua) {
      reset({
        ma_chi_nhanh: dangSua.ma_chi_nhanh,
        ten_chi_nhanh: dangSua.ten_chi_nhanh,
        co_so_che: dangSua.co_so_che,
        trang_thai: dangSua.trang_thai,
      });
    }
  }, [dangSua, reset]);

  const dangSuaFarm = dangSua && dangSua !== 'new' ? dangSua : null;
  const laSua = dangSuaFarm !== null;
  const dangLuu = createMutation.isPending || updateMutation.isPending;

  const onSubmit: SubmitHandler<FarmFormValues> = (data) => {
    const payload: FarmFormValues = {
      ...data,
      ma_chi_nhanh: data.ma_chi_nhanh.trim().toUpperCase(),
      ten_chi_nhanh: data.ten_chi_nhanh.trim(),
    };
    if (dangSuaFarm) updateMutation.mutate({ id: dangSuaFarm.id, data: payload });
    else createMutation.mutate(payload);
  };

  const huyForm = () => {
    if (!isDirty) {
      setDangSua(null);
      return;
    }
    confirm({
      title: t('common.unsavedChangesTitle'),
      message: t('common.unsavedChangesMessage'),
      variant: 'warning',
      confirmText: t('common.discard'),
      cancelText: t('common.keepEditing'),
      onConfirm: () => setDangSua(null),
    });
  };

  const xoa = (farm: Branch) => {
    confirm({
      title: t('thuHoach.keHoachNhanSu.farm.deleteTitle'),
      message: t('thuHoach.keHoachNhanSu.farm.deleteMessage', { ten: farm.ten_chi_nhanh }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      cancelText: t('common.cancel'),
      onConfirm: () => deleteMutation.mutate([farm.id]),
    });
  };

  const footer = dangSua ? (
    <div className="flex items-center justify-end gap-2 w-full">
      <Button variant="outline" onClick={huyForm} disabled={dangLuu}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" form={FORM_ID} isLoading={dangLuu}>
        {laSua ? t('thuHoach.keHoachNhanSu.farm.save') : t('thuHoach.keHoachNhanSu.farm.create')}
      </Button>
    </div>
  ) : (
    <div className="flex items-center justify-end w-full">
      <Button variant="outline" onClick={onClose}>
        {t('common.close')}
      </Button>
    </div>
  );

  return (
    <GenericDrawer
      title={t('thuHoach.keHoachNhanSu.farm.title')}
      subtitle={t('thuHoach.keHoachNhanSu.farm.subtitle')}
      icon={<Tractor size={20} />}
      variant="modal"
      maxWidthClass={DIALOG_SIZE.MEDIUM}
      isDirty={!!dangSua && isDirty}
      onClose={onClose}
      footer={footer}
    >
      {dangSua ? (
        <form id={FORM_ID} onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Input
            label={t('thuHoach.keHoachNhanSu.farm.ten')}
            placeholder={t('thuHoach.keHoachNhanSu.farm.tenPlaceholder')}
            required
            {...register('ten_chi_nhanh')}
            error={errors.ten_chi_nhanh?.message}
          />
          <Input
            label={t('thuHoach.keHoachNhanSu.farm.ma')}
            placeholder={t('thuHoach.keHoachNhanSu.farm.maPlaceholder')}
            required
            {...register('ma_chi_nhanh')}
            error={errors.ma_chi_nhanh?.message}
            onChange={(e) => {
              e.target.value = e.target.value.toUpperCase();
              register('ma_chi_nhanh').onChange(e);
            }}
          />
          <Controller
            name="co_so_che"
            control={control}
            render={({ field }) => (
              <ToggleSwitch
                label={t('thuHoach.keHoachNhanSu.farm.coSoChe')}
                description={t('thuHoach.keHoachNhanSu.farm.coSoCheHint')}
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            name="trang_thai"
            control={control}
            render={({ field }) => (
              <StatusToggle
                label={t('thuHoach.keHoachNhanSu.farm.trangThai')}
                value={field.value}
                onChange={field.onChange}
                icon={<Power size={12} />}
                required
              />
            )}
          />
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          {canCreate && (
            <div>
              <Button size="sm" onClick={() => setDangSua('new')}>
                <Plus size={16} />
                <span className="ml-1">{t('thuHoach.keHoachNhanSu.farm.them')}</span>
              </Button>
            </div>
          )}

          {farms.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              {t('thuHoach.keHoachNhanSu.farm.empty')}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {farms.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{f.ten_chi_nhanh}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-xs text-muted-foreground">{f.ma_chi_nhanh}</span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium',
                          f.co_so_che
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {f.co_so_che
                          ? t('thuHoach.keHoachNhanSu.farm.coSoChe')
                          : t('thuHoach.keHoachNhanSu.farm.khongCoSoChe')}
                      </span>
                      {f.trang_thai !== TRANG_THAI.DANG_DUNG && (
                        <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400">
                          {t('thuHoach.keHoachNhanSu.farm.ngungDung')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {canUpdate && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDangSua(f)}
                        aria-label={`${t('common.edit')} ${f.ten_chi_nhanh}`}
                      >
                        <Pencil size={16} />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => xoa(f)}
                        disabled={deleteMutation.isPending}
                        aria-label={`${t('common.delete')} ${f.ten_chi_nhanh}`}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 size={16} />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </GenericDrawer>
  );
};

export default QuanLyFarmDrawer;
