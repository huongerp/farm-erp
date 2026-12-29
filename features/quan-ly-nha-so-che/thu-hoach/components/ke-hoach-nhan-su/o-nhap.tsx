import React from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, LockOpen } from 'lucide-react';
import Button from '../../../../../components/ui/Button';
import EnumBadge, { type BadgeConfig } from '../../../../../components/ui/EnumBadge';
import NumberInput from '../../../../../components/ui/NumberInput';
import Textarea from '../../../../../components/ui/Textarea';
import Tooltip from '../../../../../components/ui/Tooltip';
import { cn, formatDateTime, formatNumberVN } from '../../../../../lib/utils';
import {
  trangThaiDong,
  type KeHoachNhanSuDong,
  type KeHoachNhanSuTruongSo,
  type ONhap,
  type TrangThaiDong,
} from '../../core/ke-hoach-nhan-su';
import { MAU_COT, type MauCot } from './cot';

/** Prop chung của bảng (desktop) và thẻ (điện thoại). */
export interface HienThiKeHoachProps {
  dong: KeHoachNhanSuDong[];
  canNhap: boolean;
  canChot: boolean;
  /** Đang có thay đổi chưa lưu hoặc đang gửi — tạm khoá nút chốt / mở chốt. */
  khoaNutChot: boolean;
  onSua: (id: string, patch: ONhap) => void;
  onChot: (d: KeHoachNhanSuDong) => void;
  onMoChot: (d: KeHoachNhanSuDong) => void;
}

export function soTuDong(n: number | null): string {
  return n == null ? '—' : formatNumberVN(n, { maxFractionDigits: 4 });
}

export function mauChenhLech(n: number | null): string {
  if (n == null || n === 0) return '';
  return n > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive';
}

const NEN_NHAP = 'bg-amber-50/60 dark:bg-amber-950/20';
/** Ô chỉ đọc (đã chốt, không có quyền nhập) giữ khung, nền, chiều cao như ô nhập: chốt xong bảng không mất màu. */
const KHUNG_DOC = 'w-full rounded-lg border border-border text-body-sm text-foreground';

/** Ô số nhân sự; NS kỳ vọng SC có công thức thì chỉ hiện số tự tính, rê chuột xem phép tính. */
export const OSo: React.FC<{
  d: KeHoachNhanSuDong;
  truong: KeHoachNhanSuTruongSo;
  suaDuoc: boolean;
  onSua: HienThiKeHoachProps['onSua'];
  /** Cột tô nền riêng (NS kỳ vọng SC): ô nhập theo màu cột thay vì vàng. */
  mau?: MauCot;
}> = ({ d, truong, suaDuoc, onSua, mau }) => {
  const { t } = useTranslation();
  const laNsDu = truong === 'ns_du';
  const canhBao = laNsDu && d[truong] > 0;
  const nen = canhBao
    ? 'bg-red-50 dark:bg-red-950/30 text-destructive font-semibold'
    : mau
      ? MAU_COT[mau].o
      : laNsDu
        ? 'bg-muted/20'
        : NEN_NHAP;
  const chu = d[truong] ? formatNumberVN(d[truong], { maxFractionDigits: 0 }) : '—';
  const h = truong === 'ns_ky_vong_sc' ? d.he_so_ky_vong : null;
  if (h) {
    return (
      <span className="flex h-10 sm:h-9 items-center justify-end px-2 text-body-sm font-medium tabular-nums">
        <Tooltip
          content={t('thuHoach.keHoachNhanSu.congThuc.cachTinh', {
            duThu: soTuDong(d.du_thu),
            buong: soTuDong(h.kg_moi_buong),
            nguoi: soTuDong(h.kg_moi_nguoi),
          })}
        >
          <span>{chu}</span>
        </Tooltip>
      </span>
    );
  }
  if (!suaDuoc) {
    return (
      <span
        className={cn(
          KHUNG_DOC,
          'flex h-10 sm:h-9 items-center justify-end px-2 tabular-nums',
          nen,
          !d[truong] && 'text-muted-foreground'
        )}
      >
        {chu}
      </span>
    );
  }
  return (
    <NumberInput
      value={d[truong]}
      onChange={(v) => onSua(d.id_chi_nhanh, { [truong]: v })}
      min={0}
      max={999_999}
      maxFractionDigits={0}
      compact
      placeholder="—"
      className={cn('h-10 sm:h-9 text-right', nen)}
    />
  );
};

export const OGhiChu: React.FC<{ d: KeHoachNhanSuDong; suaDuoc: boolean; onSua: HienThiKeHoachProps['onSua'] }> = ({
  d,
  suaDuoc,
  onSua,
}) => {
  const { t } = useTranslation();
  if (!suaDuoc) {
    return (
      <div
        className={cn(
          KHUNG_DOC,
          'min-h-9 px-3 py-1.5 leading-5 whitespace-pre-wrap break-words',
          NEN_NHAP,
          !d.ghi_chu && 'text-muted-foreground'
        )}
      >
        {d.ghi_chu || '—'}
      </div>
    );
  }
  return (
    <Textarea
      value={d.ghi_chu}
      onChange={(e) => onSua(d.id_chi_nhanh, { ghi_chu: e.target.value })}
      placeholder="—"
      rows={1}
      autoResize
      aria-label={`${t('thuHoach.keHoachNhanSu.col.ghiChu')} ${d.ten_nha_so_che}`}
      className={cn('min-h-9 w-full min-w-0 py-1.5 leading-5 text-body-sm', NEN_NHAP)}
    />
  );
};

/** Badge trạng thái; rê chuột xem ai nhập / ai chốt, lúc nào. */
export const NhanTrangThai: React.FC<{ d: KeHoachNhanSuDong }> = ({ d }) => {
  const { t } = useTranslation();
  const tt = trangThaiDong(d);
  const config: BadgeConfig<TrangThaiDong> = {
    chua_nhap: { label: t('thuHoach.keHoachNhanSu.trangThai.chuaNhap'), color: 'slate' },
    da_nhap: { label: t('thuHoach.keHoachNhanSu.trangThai.daNhap'), color: 'amber' },
    da_chot: { label: t('thuHoach.keHoachNhanSu.trangThai.daChot'), color: 'emerald', icon: <Lock size={11} /> },
  };
  const badge = <EnumBadge value={tt} config={config} className="whitespace-nowrap" />;
  if (tt === 'chua_nhap') return badge;
  return (
    <Tooltip
      content={
        <span className="block text-left">
          {t('thuHoach.keHoachNhanSu.trangThai.nhapBoi', { ten: d.nguoi_nhap ?? '—', luc: formatDateTime(d.tg_nhap) })}
          {d.tg_chot && (
            <>
              <br />
              {t('thuHoach.keHoachNhanSu.trangThai.chotBoi', { ten: d.nguoi_chot ?? '—', luc: formatDateTime(d.tg_chot) })}
            </>
          )}
        </span>
      }
    >
      <span className="inline-flex">{badge}</span>
    </Tooltip>
  );
};

/** Nút Chốt / Mở chốt một dòng — chỉ người có quyền chốt thấy; farm chưa nhập thì không có gì để chốt. */
export const NutChotDong: React.FC<
  { d: KeHoachNhanSuDong } & Pick<HienThiKeHoachProps, 'canChot' | 'khoaNutChot' | 'onChot' | 'onMoChot'>
> = ({ d, canChot, khoaNutChot, onChot, onMoChot }) => {
  const { t } = useTranslation();
  const tt = trangThaiDong(d);
  if (!canChot || tt === 'chua_nhap') return null;
  const daChot = tt === 'da_chot';
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-9 sm:h-7 px-2 text-xs"
      disabled={khoaNutChot}
      onClick={() => (daChot ? onMoChot(d) : onChot(d))}
      aria-label={`${t(daChot ? 'thuHoach.keHoachNhanSu.chot.mo' : 'thuHoach.keHoachNhanSu.chot.mot')} ${d.ten_nha_so_che}`}
    >
      {daChot ? <LockOpen size={13} /> : <Lock size={13} />}
      <span className="ml-1">{t(daChot ? 'thuHoach.keHoachNhanSu.chot.mo' : 'thuHoach.keHoachNhanSu.chot.mot')}</span>
    </Button>
  );
};
