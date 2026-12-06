import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, Controller, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import Button from '../../../../components/ui/Button';
import Modal from '../../../../components/shared/Modal';
import { hopDongChiTietLineSchema, type HopDongChiTietLineValues } from '../core/schema';
import type { HopDongChiTiet } from '../core/types';
import type { Branch } from '../../../he-thong/chi-nhanh/core/types';
import { LOAI_DOT } from '../core/constants';
import { tongHopCoc, truCocVuotConLai } from '../core/tinh-tien-dot';
import { TRANG_THAI } from '../../../../lib/constants';
import { getTodayISO } from '../../../../lib/utils';
import DotThanhToanFields from './DotThanhToanFields';

interface Props {
  open: boolean;
  onClose: () => void;
  initial?: HopDongChiTiet | null;
  chiNhanhList: Branch[];
  /** Đơn giá HĐ — tính giá trị hàng theo số cây */
  donGia: number | null;
  /** Các đợt hiện có của HĐ — tính cọc còn lại + loại đợt mặc định */
  chiTiet: HopDongChiTiet[];
  onSubmit: (values: HopDongChiTietLineValues) => void;
  isLoading?: boolean;
}

/** HĐ chưa có đợt nào → mặc định đợt cọc (0 cây), ngược lại thanh toán theo cây. */
const emptyValues = (coDotTruoc: boolean): Partial<HopDongChiTietLineValues> => ({
  ngay: getTodayISO(),
  ten_dot: '',
  loai_dot: coDotTruoc ? LOAI_DOT.THANH_TOAN : LOAI_DOT.COC,
  so_tien: undefined,
  so_cay_thuc_nhan: coDotTruoc ? undefined : 0,
  tien_tru_coc: 0,
  ghi_chu: '',
  id_chi_nhanh: '',
});

function toFormValues(
  ct: HopDongChiTiet | null | undefined,
  coDotTruoc: boolean
): Partial<HopDongChiTietLineValues> {
  if (!ct) return emptyValues(coDotTruoc);
  return {
    ngay: ct.ngay ?? '',
    ten_dot: ct.ten_dot ?? '',
    loai_dot: ct.loai_dot,
    so_tien: ct.so_tien ?? undefined,
    so_cay_thuc_nhan: ct.so_cay_thuc_nhan ?? undefined,
    tien_tru_coc: ct.tien_tru_coc ?? 0,
    ghi_chu: ct.ghi_chu ?? '',
    id_chi_nhanh: ct.id_chi_nhanh ?? '',
  };
}

const HopDongChiTietModal: React.FC<Props> = ({
  open,
  onClose,
  initial,
  chiNhanhList,
  donGia,
  chiTiet,
  onSubmit,
  isLoading,
}) => {
  const { t } = useTranslation();
  const form = useForm<HopDongChiTietLineValues>({
    resolver: zodResolver(hopDongChiTietLineSchema),
    defaultValues: emptyValues(false),
  });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = form;

  const coDotTruoc = chiTiet.length > 0;
  useEffect(() => {
    if (open) reset(toFormValues(initial ?? null, coDotTruoc));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ nạp lại khi mở / đổi dòng, không khi danh sách đợt refetch
  }, [open, initial, reset]);

  const { cocConLai } = useMemo(() => tongHopCoc(chiTiet, initial?.id), [chiTiet, initial?.id]);

  const submit = (v: HopDongChiTietLineValues) => {
    if (truCocVuotConLai(v.loai_dot, v.tien_tru_coc, cocConLai)) {
      setError('tien_tru_coc', { message: t('hopDong.validation.ctTruCocVuot') });
      return;
    }
    onSubmit(v);
  };

  const chiNhanhOptions = chiNhanhList
    .filter((b) => b.trang_thai === TRANG_THAI.DANG_DUNG)
    .map((b) => ({ value: b.id, label: b.ten_chi_nhanh }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={isLoading}
      title={initial?.id ? t('hopDong.chiTiet.editTitle') : t('hopDong.chiTiet.addTitle')}
      onSubmit={handleSubmit(submit)}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} className="border border-border">
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isLoading} className="bg-primary text-white">
            {t('common.save')}
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <div className="space-y-3">
          <Input
            label={t('hopDong.form.ctNgay')}
            type="date"
            required
            error={errors.ngay?.message}
            {...register('ngay')}
          />
          <Input
            label={t('hopDong.form.ctTenDot')}
            required
            error={errors.ten_dot?.message}
            {...register('ten_dot')}
          />
          <DotThanhToanFields donGia={donGia} cocConLai={cocConLai} />
          <Controller
            name="id_chi_nhanh"
            control={control}
            render={({ field }) => (
              <Combobox
                label={t('hopDong.form.ctChiNhanh')}
                placeholder={t('hopDong.form.ctChiNhanhPlaceholder')}
                options={chiNhanhOptions}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.id_chi_nhanh?.message}
                required
              />
            )}
          />
          <Textarea label={t('hopDong.form.ctGhiChu')} rows={2} {...register('ghi_chu')} />
        </div>
      </FormProvider>
    </Modal>
  );
};

export default HopDongChiTietModal;
