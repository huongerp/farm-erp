/**
 * Lưới «Mẫu từng buồng» trong khối Cân mẫu buồng của form phiếu: mỗi dòng một buồng — lô · màu dây · số ký ·
 * nải/buồng · size nải đầu · size cuối, nhập thẳng trên form. «Thêm buồng» chép lô + màu của dòng trên; Enter
 * sang ô số kế tiếp, ở ô cuối thì thêm buồng mới. Điện thoại: mỗi buồng một thẻ.
 */
import React, { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useFieldArray, useWatch, type Control } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import Button from '../../../../../components/ui/Button';
import Combobox from '../../../../../components/ui/Combobox';
import NumberInput from '../../../../../components/ui/NumberInput';
import { cn } from '../../../../../lib/utils';
import type { DgdvFormValues, DgdvMauBuongFormValues } from '../../core/schema';
import type { VarMauDay } from '../../core/types';
import { nhanCotDay } from '../../core/bang-tinh';
import { docKhoaMauBuong, khoaMauBuong, sizeNguoc } from '../../core/mau-buong';
import { ChamMau } from '../ChipDay';

interface Props {
  control: Control<DgdvFormValues>;
  /** Tên lô chọn được: lô đã khai trong phiếu (chưa khai lô nào → lô của chi nhánh). */
  tenLo: string[];
  mauTheoId: ReadonlyMap<string, VarMauDay>;
}

type CotSo = 'so_ky' | 'so_nai' | 'size_dau' | 'size_cuoi';
const COT_SO: { id: CotSo; nhan: string; max: number; le: number }[] = [
  { id: 'so_ky', nhan: 'danhGiaDauVao.mauBuong.soKy', max: 200, le: 2 },
  { id: 'so_nai', nhan: 'danhGiaDauVao.mauBuong.soNai', max: 30, le: 0 },
  { id: 'size_dau', nhan: 'danhGiaDauVao.mauBuong.sizeDau', max: 99.9, le: 1 },
  { id: 'size_cuoi', nhan: 'danhGiaDauVao.mauBuong.sizeCuoi', max: 99.9, le: 1 },
];

const LUOI = 'grid grid-cols-4 gap-2 md:grid-cols-[1.75rem_minmax(0,1.2fr)_minmax(0,1.6fr)_repeat(4,minmax(0,1fr))_2.25rem] md:items-start';
const Nhan: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="md:hidden block mb-1 text-2xs text-muted-foreground">{children}</span>
);

const MauBuongSection: React.FC<Props> = ({ control, tenLo, mauTheoId }) => {
  const { t } = useTranslation();
  const khung = useRef<HTMLDivElement>(null);
  const { fields, append, remove } = useFieldArray({ control, name: 'mau_buong', keyName: 'khoa' });
  const dong = useWatch({ control, name: 'mau_buong' });
  const cot = useWatch({ control, name: 'cot' });

  const loOptions = useMemo(() => {
    const ten = new Set([...tenLo, ...(dong ?? []).map((r) => r?.ten_lo ?? '')].filter(Boolean));
    return [...ten].map((x) => ({ value: x, label: x }));
  }, [tenLo, dong]);

  /** Màu của các dây trong phiếu (chưa khai dây nào → mọi màu đang dùng) + màu dòng mẫu đang giữ. */
  const mauOptions = useMemo(() => {
    const cuaPhieu = (cot ?? []).map((c) => khoaMauBuong(c ?? {})).filter(Boolean);
    const nguon = cuaPhieu.length > 0 ? cuaPhieu : [...mauTheoId.values()].filter((m) => m.dang_dung).map((m) => khoaMauBuong({ id_mau_1: m.id }));
    const khoa = new Set([...nguon, ...(dong ?? []).map((r) => khoaMauBuong(r ?? {}))].filter(Boolean));
    return [...khoa].map((k) => {
      const m = docKhoaMauBuong(k);
      return { value: k, label: nhanCotDay({ id_mau_1: m.id_mau_1 ?? '', id_mau_2: m.id_mau_2, xe_doi: false }, mauTheoId, '') };
    });
  }, [cot, dong, mauTheoId]);

  const veMau = (o: { value: string | number; label: string }) => {
    const m = docKhoaMauBuong(String(o.value));
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5">
        {m.id_mau_1 && <ChamMau maMau={mauTheoId.get(m.id_mau_1)?.ma_mau} />}
        {m.id_mau_2 && <ChamMau maMau={mauTheoId.get(m.id_mau_2)?.ma_mau} />}
        <span className="truncate">{o.label}</span>
      </span>
    );
  };

  const them = () => {
    const tren = dong?.[dong.length - 1];
    const moi: DgdvMauBuongFormValues = {
      ten_lo: tren?.ten_lo ?? (tenLo.length === 1 ? tenLo[0] : null),
      id_mau_1: tren?.id_mau_1 ?? null,
      id_mau_2: tren?.id_mau_2 ?? null,
      so_ky: null,
      so_nai: null,
      size_dau: null,
      size_cuoi: null,
    };
    append(moi, { shouldFocus: false });
    // Con trỏ vào ô «Số ký» của dòng vừa thêm.
    setTimeout(() => {
      const o = oSo();
      o[o.length - COT_SO.length]?.focus();
    }, 0);
  };

  const oSo = () => [...(khung.current?.querySelectorAll<HTMLInputElement>('[data-o-so] input') ?? [])];
  const enterSangOKe = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    const o = oSo();
    const i = o.indexOf(e.target);
    if (i < 0) return;
    e.preventDefault(); // không để Enter lưu cả phiếu giữa chừng
    if (i === o.length - 1) them();
    else o[i + 1].focus();
  };

  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="m-0 mb-2 text-caption text-muted-foreground">
        <span className="font-medium text-foreground">{t('danhGiaDauVao.mauBuong.title')}</span> — {t('danhGiaDauVao.mauBuong.hint')}
      </p>

      {fields.length > 0 && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- chỉ bắt Enter nổi lên từ các ô số bên trong
        <div ref={khung} role="group" aria-label={t('danhGiaDauVao.mauBuong.title')} onKeyDown={enterSangOKe} className="space-y-2">
          <div className={cn(LUOI, 'hidden md:grid text-caption font-medium text-muted-foreground')}>
            <span className="text-center">#</span>
            <span>{t('danhGiaDauVao.form.lo')}</span>
            <span>{t('danhGiaDauVao.mauBuong.mauDay')}</span>
            {COT_SO.map((c) => (
              <span key={c.id}>{t(c.nhan)}</span>
            ))}
            <span />
          </div>
          {fields.map((f, i) => (
            <div key={f.khoa} className="rounded-lg border border-border bg-background p-2 md:border-0 md:bg-transparent md:p-0">
              <div className={LUOI}>
                <span className="col-span-3 self-center text-caption font-medium text-muted-foreground md:col-span-1 md:text-center">
                  <span className="md:hidden">{t('danhGiaDauVao.mauBuong.buong')} </span>
                  {i + 1}
                </span>
                <div className="col-span-2 row-start-2 min-w-0 md:col-span-1 md:row-start-auto">
                  <Nhan>{t('danhGiaDauVao.form.lo')}</Nhan>
                  <Controller
                    name={`mau_buong.${i}.ten_lo`}
                    control={control}
                    render={({ field }) => (
                      <Combobox
                        options={loOptions}
                        value={field.value ?? ''}
                        onChange={(x) => field.onChange(x ? String(x) : null)}
                        placeholder={t('danhGiaDauVao.form.chonLo')}
                        clearable={false}
                        dropdownInPortal
                      />
                    )}
                  />
                </div>
                <div className="col-span-2 row-start-2 min-w-0 md:col-span-1 md:row-start-auto">
                  <Nhan>{t('danhGiaDauVao.mauBuong.mauDay')}</Nhan>
                  <Controller
                    name={`mau_buong.${i}`}
                    control={control}
                    render={({ field }) => (
                      <Combobox
                        options={mauOptions}
                        value={khoaMauBuong(field.value ?? {})}
                        onChange={(x) => field.onChange({ ...field.value, ...docKhoaMauBuong(x ? String(x) : '') })}
                        placeholder={t('danhGiaDauVao.mauBuong.chonMau')}
                        renderOption={veMau}
                        renderValue={veMau}
                        clearable={false}
                        dropdownInPortal
                      />
                    )}
                  />
                </div>
                {COT_SO.map((c) => (
                  <div key={c.id} data-o-so className="min-w-0">
                    <Nhan>{t(c.nhan)}</Nhan>
                    <Controller
                      name={`mau_buong.${i}.${c.id}`}
                      control={control}
                      render={({ field, fieldState }) => (
                        <NumberInput
                          value={field.value ?? 0}
                          onChange={(n) => field.onChange((c.le === 0 ? Math.floor(n) : n) || null)}
                          max={c.max}
                          maxFractionDigits={c.le}
                          placeholder=""
                          className="px-2"
                          error={fieldState.error?.message}
                        />
                      )}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => remove(i)}
                  aria-label={t('danhGiaDauVao.mauBuong.xoa', { so: i + 1 })}
                  className="col-start-4 row-start-1 inline-flex h-10 w-9 items-center justify-center justify-self-end rounded-md text-rose-500 hover:bg-muted md:col-start-auto md:row-start-auto"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {sizeNguoc(dong?.[i] ?? {}) && (
                <p className="m-0 mt-1 text-caption text-amber-700 dark:text-amber-400 md:text-right">{t('danhGiaDauVao.mauBuong.sizeNguoc')}</p>
              )}
            </div>
          ))}
        </div>
      )}
      {/* Nút ở cuối danh sách: bàn phím số trên điện thoại không có Enter để tự thêm dòng. */}
      <Button type="button" size="sm" variant="outline" onClick={them} className="mt-2 min-h-[44px] w-full sm:min-h-0 sm:h-8 sm:w-auto px-3">
        <Plus size={14} className="mr-1.5" />
        {t('danhGiaDauVao.mauBuong.them')}
      </Button>
    </div>
  );
};

export default MauBuongSection;
