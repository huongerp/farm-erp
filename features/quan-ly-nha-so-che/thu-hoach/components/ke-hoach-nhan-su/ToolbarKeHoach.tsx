import React from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Columns3, Lock, Save, SlidersHorizontal, Tractor } from 'lucide-react';
import DashboardToolbar from '../../../../../components/shared/DashboardToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../../components/shared/ResponsiveFilterChips';
import { useSubTableWidthsStore } from '../../../../../components/shared/sub-table/use-sub-table-widths';
import Button from '../../../../../components/ui/Button';
import ChonNgay from '../../../../../components/ui/ChonNgay';
import type { FilterGroup } from '../../../../../components/ui/MobileFilterSheet';
import Tooltip from '../../../../../components/ui/Tooltip';
import { homNayYmd, type FarmSoCheNguon } from '../../core/ke-hoach-nhan-su';
import { WIDTHS_TABLE_KEY } from './cot';

const NUT_ICON =
  'h-8 w-8 shrink-0 flex items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition-all';

export interface NutLuuChotProps {
  canNhap: boolean;
  canChot: boolean;
  coThayDoi: boolean;
  dangLuu: boolean;
  dangChot: boolean;
  /** Số farm đã nhập, chưa chốt. */
  soChotDuoc: number;
  onLuu: () => void;
  onChotTatCa: () => void;
}

/** Lưu + Chốt tất cả: trên toolbar ở desktop, thanh đáy ở điện thoại. */
export const NutLuuChot: React.FC<NutLuuChotProps & { className?: string }> = ({
  canNhap,
  canChot,
  coThayDoi,
  dangLuu,
  dangChot,
  soChotDuoc,
  onLuu,
  onChotTatCa,
  className,
}) => {
  const { t } = useTranslation();
  return (
    <>
      {canChot && (
        <Button
          variant="outline"
          size="sm"
          className={className}
          onClick={onChotTatCa}
          isLoading={dangChot}
          disabled={coThayDoi || soChotDuoc === 0}
          title={coThayDoi ? t('thuHoach.keHoachNhanSu.chot.luuTruoc') : undefined}
        >
          <Lock size={14} />
          <span className="ml-1.5">{t('thuHoach.keHoachNhanSu.chot.tatCa', { count: soChotDuoc })}</span>
        </Button>
      )}
      {canNhap && (
        <Button size="sm" className={className} onClick={onLuu} isLoading={dangLuu} disabled={!coThayDoi}>
          <Save size={14} />
          <span className="ml-1.5">{t('common.save')}</span>
        </Button>
      )}
    </>
  );
};

interface Props {
  ngay: string;
  onDoiNgay: (ymd: string) => void;
  farms: readonly FarmSoCheNguon[];
  /** Farm đang bị ẩn khỏi bảng; rỗng = hiện tất cả. */
  farmAn: readonly string[];
  onDoiFarmAn: (ids: string[]) => void;
  /** Không truyền = không có quyền quản lý farm. */
  onQuanLyFarm?: () => void;
  /** Không truyền = không có quyền cài công thức NS kỳ vọng. */
  onCongThuc?: () => void;
  nutLuuChot: NutLuuChotProps;
}

const ToolbarKeHoach: React.FC<Props> = ({ ngay, onDoiNgay, farms, farmAn, onDoiFarmAn, onQuanLyFarm, onCongThuc, nutLuuChot }) => {
  const { t } = useTranslation();
  const ids = farms.map((f) => String(f.id));
  const dangAn = ids.filter((id) => farmAn.includes(id));
  const nhomFarm: FilterGroup = {
    key: 'nha-so-che',
    label: t('thuHoach.keHoachNhanSu.col.nhaSoChe'),
    icon: Building2,
    options: farms.map((f) => ({ value: String(f.id), label: f.ten })),
    value: dangAn.length > 0 ? ids.filter((id) => !farmAn.includes(id)) : [],
    // Lưu farm bị ẨN: farm mới mở sau này tự hiện. Bỏ chọn hết = xem tất cả, như mọi chip lọc khác.
    onChange: (v) => onDoiFarmAn(v.length === 0 ? [] : ids.filter((id) => !v.includes(id))),
  };
  const chonNgay = (
    <ChonNgay value={ngay} onChange={onDoiNgay} homNay={homNayYmd()} label={t('thuHoach.keHoachNhanSu.ngayLamViec')} />
  );
  const items: FilterChipItem[] = [
    { kind: 'custom', key: 'ngay', node: chonNgay },
    { kind: 'group', group: nhomFarm, className: 'w-full sm:w-[180px]' },
  ];
  const nutCongThuc = onCongThuc && (
    <Tooltip content={t('thuHoach.keHoachNhanSu.congThuc.nut')} placement="bottom">
      <button type="button" className={NUT_ICON} onClick={onCongThuc} aria-label={t('thuHoach.keHoachNhanSu.congThuc.nut')}>
        <SlidersHorizontal size={15} />
      </button>
    </Tooltip>
  );
  const nutFarm = onQuanLyFarm && (
    <Tooltip content={t('thuHoach.keHoachNhanSu.farm.manageButton')} placement="bottom">
      <button type="button" className={NUT_ICON} onClick={onQuanLyFarm} aria-label={t('thuHoach.keHoachNhanSu.farm.manageButton')}>
        <Tractor size={15} />
      </button>
    </Tooltip>
  );

  return (
    <DashboardToolbar
      className="static z-auto"
      filters={<ResponsiveFilterChips items={items} />}
      filterGroups={[nhomFarm]}
      activeFilterCount={dangAn.length > 0 ? 1 : 0}
      onClearFilters={() => onDoiFarmAn([])}
      mobileRow2Content={chonNgay}
      mobileActions={
        <>
          {nutCongThuc}
          {nutFarm}
        </>
      }
      actions={
        <>
          <Tooltip content={t('common.resetColumnWidths')} placement="bottom">
            <button
              type="button"
              className={NUT_ICON}
              onClick={() => useSubTableWidthsStore.getState().resetTable(WIDTHS_TABLE_KEY)}
              aria-label={t('common.resetColumnWidths')}
            >
              <Columns3 size={15} />
            </button>
          </Tooltip>
          {nutCongThuc}
          {nutFarm}
          <NutLuuChot {...nutLuuChot} className="h-8 rounded-lg text-xs" />
        </>
      }
    />
  );
};

export default ToolbarKeHoach;
