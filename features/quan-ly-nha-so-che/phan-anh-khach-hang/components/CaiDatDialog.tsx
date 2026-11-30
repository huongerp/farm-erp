import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Settings, X } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import NumberInput from '../../../../components/ui/NumberInput';
import type { DanhMucPakh, LoaiDanhMuc } from '../core/types';
import {
  useLuuCaiDatPakh,
  usePakhCaiDat,
  usePakhDanhMuc,
  useSuaDanhMucPakh,
  useThemDanhMucPakh,
} from '../hooks/use-phan-anh-khach-hang';

/** Một dòng danh mục: sửa tên / thứ tự thì lưu khi rời ô; bật/tắt lưu ngay. */
const DanhMucRow: React.FC<{ item: DanhMucPakh }> = ({ item }) => {
  const { t } = useTranslation();
  const sua = useSuaDanhMucPakh();
  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        min={0}
        defaultValue={item.thu_tu}
        aria-label={t('phanAnhKhachHang.caiDat.thuTu')}
        className="h-9 w-16 shrink-0 rounded-lg border border-border bg-background px-2 text-sm tabular-nums"
        onBlur={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v) && v !== item.thu_tu) sua.mutate({ id: item.id, patch: { thu_tu: v } });
        }}
      />
      <input
        type="text"
        defaultValue={item.ten}
        aria-label={t('phanAnhKhachHang.caiDat.ten')}
        className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-sm"
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== item.ten) sua.mutate({ id: item.id, patch: { ten: v } });
          else e.target.value = item.ten;
        }}
      />
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0 cursor-pointer">
        <input
          type="checkbox"
          checked={item.dang_dung}
          onChange={(e) => sua.mutate({ id: item.id, patch: { dang_dung: e.target.checked } })}
        />
        {t('phanAnhKhachHang.caiDat.dangDung')}
      </label>
    </div>
  );
};

const DanhMucList: React.FC<{ loai: LoaiDanhMuc; title: string; items: DanhMucPakh[] }> = ({ loai, title, items }) => {
  const { t } = useTranslation();
  const them = useThemDanhMucPakh();
  const [ten, setTen] = useState('');
  const themMoi = () => {
    const v = ten.trim();
    if (!v) return;
    const thuTu = items.reduce((m, d) => Math.max(m, d.thu_tu), 0) + 1;
    them.mutate({ loai, ten: v, thuTu }, { onSuccess: () => setTen('') });
  };
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      <div className="space-y-2">
        {items.map((d) => (
          <DanhMucRow key={`${d.id}|${d.ten}|${d.thu_tu}`} item={d} />
        ))}
      </div>
      <div className="flex items-end gap-2 pt-1">
        <div className="flex-1 min-w-0">
          <Input
            value={ten}
            onChange={(e) => setTen(e.target.value)}
            placeholder={t('phanAnhKhachHang.caiDat.themPlaceholder')}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                themMoi();
              }
            }}
          />
        </div>
        <Button type="button" variant="outline" size="sm" onClick={themMoi} isLoading={them.isPending} className="h-10 shrink-0">
          <Plus size={14} className="mr-1.5" /> {t('phanAnhKhachHang.caiDat.them')}
        </Button>
      </div>
    </section>
  );
};

const NguongForm: React.FC<{ nguong: number }> = ({ nguong }) => {
  const { t } = useTranslation();
  const luu = useLuuCaiDatPakh();
  const [v, setV] = useState<number>(nguong);
  const submit = () => {
    if (!(v >= 0 && v <= 100)) {
      toast.error(t('phanAnhKhachHang.caiDat.nguongKhongHopLe'));
      return;
    }
    luu.mutate(v);
  };
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-semibold text-foreground">{t('phanAnhKhachHang.caiDat.nguong')}</h4>
      <p className="text-xs text-muted-foreground">{t('phanAnhKhachHang.caiDat.nguongHint')}</p>
      <div className="flex items-end gap-2">
        <div className="w-40">
          <NumberInput value={v} onChange={setV} min={0} max={100} maxFractionDigits={2} showZeroFormatted />
        </div>
        <Button type="button" size="sm" onClick={submit} isLoading={luu.isPending} className="h-10 bg-primary text-white">
          {t('common.save')}
        </Button>
      </div>
    </section>
  );
};

interface Props {
  onClose: () => void;
}

/** Cài đặt module (chỉ quản trị): danh mục nhóm nguyên nhân / loại lỗi + ngưỡng cảnh báo KPI. Portal vì có thể mở từ nơi có transform. */
const CaiDatDialog: React.FC<Props> = ({ onClose }) => {
  const { t } = useTranslation();
  const { data: danhMuc = [] } = usePakhDanhMuc();
  const { data: caiDat } = usePakhCaiDat();

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-6 pt-5 pb-4 border-b border-border bg-muted/30 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Settings size={18} />
            </div>
            <h3 className="text-lg font-semibold text-foreground">{t('phanAnhKhachHang.caiDat.title')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label={t('common.close')}
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 py-4 space-y-6">
          {caiDat && <NguongForm key={caiDat.nguong_canh_bao_pct} nguong={caiDat.nguong_canh_bao_pct} />}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <DanhMucList
              loai="nhom_nguyen_nhan"
              title={t('phanAnhKhachHang.caiDat.nhomNguyenNhan')}
              items={danhMuc.filter((d) => d.loai === 'nhom_nguyen_nhan')}
            />
            <DanhMucList loai="loai_loi" title={t('phanAnhKhachHang.caiDat.loaiLoi')} items={danhMuc.filter((d) => d.loai === 'loai_loi')} />
          </div>
          <p className="text-xs text-muted-foreground">{t('phanAnhKhachHang.caiDat.khongXoaHint')}</p>
        </div>
        <div className="px-6 py-3 border-t border-border flex justify-end shrink-0">
          <Button type="button" variant="ghost" onClick={onClose} className="border border-border">
            {t('common.close')}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CaiDatDialog;
