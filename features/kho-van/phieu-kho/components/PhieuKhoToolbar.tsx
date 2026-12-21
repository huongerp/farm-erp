import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tag, Warehouse, ArrowRightLeft, User, CheckCircle, Truck, Download, Calendar } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import { usePhieuKhoStore } from '../store/usePhieuKhoStore';
import { useXemGiaNhap } from '../../../he-thong/phan-quyen/hooks/use-xem-gia-nhap';
import { COT_GIA_DANH_SACH, locCotGia } from '../utils/loc-cot-gia';
import { anhXaChiSoSapXep } from '../../../quan-ly-nha-so-che/phieu-kho-phan-thuoc/utils/loc-cot-gia';
import type { PhieuKho, LoaiPhieuKhoTab } from '../core/types';
import { TRANG_THAI_CHO_DUYET, TRANG_THAI_DA_DUYET, TRANG_THAI_DOI_DUYET, TRANG_THAI_KHONG_DUYET } from '../core/constants';
import type { Kho } from '../../danh-sach-kho/core/types';
import { DATE_RANGE_PRESETS } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import type { DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';

interface Props {
  /** Phiếu trong tab — dùng cho số đếm chip khi `chipCountsMode` = fromRows */
  data: PhieuKho[];
  loai: LoaiPhieuKhoTab;
  khoList: Kho[];
  selectedCount: number;
  onAdd: () => void;
  onDeleteMany: () => void;
  onExport: () => void;
  canCreate?: boolean;
  canDelete?: boolean;
  /** fromRows: đếm từ `data`. unweighted: chip luôn hiện (count=1), dùng khi danh sách chỉ một trang server. */
  chipCountsMode?: 'fromRows' | 'unweighted';
  /** Bắt buộc khi unweighted — nguồn chip người tạo/duyệt */
  employeesForChips?: { id: string; ho_ten: string }[];
  /** Bắt buộc khi unweighted + tab nhập/xuất — chip đối tác */
  doiTacForChips?: { id: string; ten_ncc: string }[];
  /** Nút bulk riêng của module (duyệt hàng loạt), hiện cạnh nút Xóa khi có dòng được chọn. */
  bulkActions?: React.ReactNode;
}

/** Tránh crash MultiSelect khi state/HMR để filter không phải mảng. */
function asStringArray(v: unknown): string[] {
  if (v == null) return [];
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string');
  return [];
}

/** Desktop: nhóm lọc ít dùng luôn nằm trong nút Filter (MobileFilterSheet vẫn đủ nhóm). */
const LUON_VAO_FILTER = ['nguoiDuyetIds'];

/** Bề rộng chip desktop theo key nhóm lọc. */
const CHIP_WIDTH: Record<string, string> = {
  status: 'w-full sm:w-[140px]',
  khoIds: 'w-full sm:w-[160px]',
  khoDenIds: 'w-full sm:w-[160px]',
  nguoiTaoIds: 'w-full sm:w-[150px]',
  doiTacIds: 'w-full sm:w-[170px]',
};

const PhieuKhoToolbar: React.FC<Props> = ({
  data: dataProp,
  loai,
  khoList: khoListProp,
  selectedCount,
  onAdd,
  onDeleteMany,
  onExport,
  canCreate = true,
  canDelete = true,
  chipCountsMode = 'fromRows',
  employeesForChips = [],
  doiTacForChips = [],
  bulkActions,
}) => {
  const data = useMemo(() => (Array.isArray(dataProp) ? dataProp : []), [dataProp]);
  const khoList = useMemo(() => (Array.isArray(khoListProp) ? khoListProp : []), [khoListProp]);
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(usePhieuKhoStore, 'table-phieu-kho');
  const searchTerm = usePhieuKhoStore((s) => s.searchTerm);
  const commitSearchTerm = usePhieuKhoStore((s) => s.commitSearchTerm);
  const filters = usePhieuKhoStore((s) => s.filters);
  const setFilter = usePhieuKhoStore((s) => s.setFilter);
  const clearSelection = usePhieuKhoStore((s) => s.clearSelection);
  const xemGia = useXemGiaNhap();
  const allColumns = usePhieuKhoStore((s) => s.columns);
  // Bộ chọn ẩn/hiện cột không liệt kê cột giá khi không xem được giá nhập.
  const columns = useMemo(() => locCotGia(allColumns, COT_GIA_DANH_SACH, xemGia), [allColumns, xemGia]);
  const toggleColumn = usePhieuKhoStore((s) => s.toggleColumn);
  const reorderColumnsAll = usePhieuKhoStore((s) => s.reorderColumns);
  // Bộ chọn cột báo chỉ số theo danh sách đã lọc giá → đổi sang chỉ số danh sách đầy đủ của store.
  const reorderColumns = (from: number, to: number) => {
    const idx = anhXaChiSoSapXep(allColumns, columns, from, to);
    if (idx) reorderColumnsAll(idx[0], idx[1]);
  };
  const resetColumns = usePhieuKhoStore((s) => s.resetColumns);
  const resetColumnWidths = usePhieuKhoStore((s) => s.resetColumnWidths);

  const { inputValue: searchInput, setInputValue: setSearchInput } = useSearchInputCommit({
    committedTerm: searchTerm,
    commit: commitSearchTerm,
  });

  const isChuyen = loai === 'chuyen';
  const isNhap = loai === 'nhap';
  const isXuat = loai === 'xuat';
  const labelKho = isNhap ? t('phieuKho.form.warehouseTo') : t('phieuKho.form.warehouseFrom');

  const datePreset = typeof filters.datePreset === 'string' ? filters.datePreset : 'all';
  const customFrom = typeof filters.customDateFrom === 'string' ? filters.customDateFrom : '';
  const customEnd = typeof filters.customDateEnd === 'string' ? filters.customDateEnd : '';

  const dateRangeLabel = useMemo(() => {
    const range = getDateRangeFromPreset(
      datePreset as DateRangePresetId,
      customFrom ? new Date(customFrom) : undefined,
      customEnd ? new Date(customEnd) : undefined
    );
    return range.label;
  }, [datePreset, customFrom, customEnd]);

  const dateFilterActive = useMemo(
    () =>
      (datePreset && datePreset !== 'all') ||
      !!customFrom.trim() ||
      !!customEnd.trim(),
    [datePreset, customFrom, customEnd]
  );

  const statusArr = asStringArray(filters.status);
  const khoIdsArr = asStringArray(filters.khoIds);
  const khoDenIdsArr = asStringArray(filters.khoDenIds);
  const nguoiTaoArr = asStringArray(filters.nguoiTaoIds);
  const nguoiDuyetArr = asStringArray(filters.nguoiDuyetIds);
  const doiTacArr = asStringArray(filters.doiTacIds);

  const statusLen = statusArr.length;
  const khoIdsLen = khoIdsArr.length;
  const khoDenIdsLen = khoDenIdsArr.length;
  const nguoiTaoLen = nguoiTaoArr.length;
  const nguoiDuyetLen = nguoiDuyetArr.length;
  const doiTacLen = doiTacArr.length;

  const activeFilterCount = useMemo(
    () =>
      (searchInput.trim() ? 1 : 0) +
      (statusLen > 0 ? 1 : 0) +
      (khoIdsLen > 0 ? 1 : 0) +
      (khoDenIdsLen > 0 ? 1 : 0) +
      (dateFilterActive ? 1 : 0) +
      (nguoiTaoLen > 0 ? 1 : 0) +
      (nguoiDuyetLen > 0 ? 1 : 0) +
      (doiTacLen > 0 ? 1 : 0),
    [searchInput, statusLen, khoIdsLen, khoDenIdsLen, dateFilterActive, nguoiTaoLen, nguoiDuyetLen, doiTacLen]
  );

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('status', []);
    setFilter('khoIds', []);
    setFilter('khoDenIds', []);
    setFilter('datePreset', 'all');
    setFilter('customDateFrom', '');
    setFilter('customDateEnd', '');
    setFilter('nguoiTaoIds', []);
    setFilter('nguoiDuyetIds', []);
    setFilter('doiTacIds', []);
  };

  const unweighted = chipCountsMode === 'unweighted';

  const statusOptions = useMemo(
    () => [
      {
        label: t('phieuKho.status.pending'),
        value: 'Pending',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_CHO_DUYET).length,
      },
      {
        label: t('phieuKho.status.waiting'),
        value: 'Waiting',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_DOI_DUYET).length,
      },
      {
        label: t('phieuKho.status.approved'),
        value: 'Approved',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_DA_DUYET).length,
      },
      {
        label: t('phieuKho.status.rejected'),
        value: 'Rejected',
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === TRANG_THAI_KHONG_DUYET).length,
      },
    ],
    [data, t, unweighted]
  );

  const khoOptions = useMemo(
    () =>
      khoList.map((k) => ({
        value: k.id,
        label: (k.ten_kho != null && String(k.ten_kho).trim() !== '' ? String(k.ten_kho) : null) ?? String(k.id),
        count: unweighted ? 1 : data.filter((d) => d.kho_id === k.id).length,
      })),
    [khoList, data, unweighted]
  );

  const khoDenOptions = useMemo(
    () =>
      khoList.map((k) => ({
        value: k.id,
        label: (k.ten_kho != null && String(k.ten_kho).trim() !== '' ? String(k.ten_kho) : null) ?? String(k.id),
        count: unweighted ? 1 : data.filter((d) => d.kho_den_id === k.id).length,
      })),
    [khoList, data, unweighted]
  );

  const nguoiTaoOptions = useMemo(() => {
    if (unweighted && employeesForChips.length) {
      return [...employeesForChips]
        .map((e) => ({ value: e.id, label: e.ho_ten.trim() || `#${e.id}`, count: 1 }))
        .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
    }
    const map = new Map<string, { label: string; count: number }>();
    for (const d of data) {
      if (d.nguoi_tao_id == null) continue;
      const k = String(d.nguoi_tao_id);
      const label = (typeof d.ten_nguoi_tao === 'string' ? d.ten_nguoi_tao.trim() : '') || `#${k}`;
      const prev = map.get(k);
      if (prev) prev.count += 1;
      else map.set(k, { label, count: 1 });
    }
    return [...map.entries()]
      .map(([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [data, unweighted, employeesForChips]);

  const nguoiDuyetOptions = useMemo(() => {
    if (unweighted && employeesForChips.length) {
      return [...employeesForChips]
        .map((e) => ({ value: e.id, label: e.ho_ten.trim() || `#${e.id}`, count: 1 }))
        .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
    }
    const map = new Map<string, { label: string; count: number }>();
    for (const d of data) {
      if (d.id_nguoi_duyet == null) continue;
      const k = String(d.id_nguoi_duyet);
      const label = (typeof d.ten_nguoi_duyet === 'string' ? d.ten_nguoi_duyet.trim() : '') || `#${k}`;
      const prev = map.get(k);
      if (prev) prev.count += 1;
      else map.set(k, { label, count: 1 });
    }
    return [...map.entries()]
      .map(([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [data, unweighted, employeesForChips]);

  const doiTacOptions = useMemo(() => {
    if (unweighted && doiTacForChips.length) {
      return [...doiTacForChips]
        .map((d) => ({ value: d.id, label: d.ten_ncc.trim() || d.id, count: 1 }))
        .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
    }
    const map = new Map<string, { label: string; count: number }>();
    if (isNhap) {
      for (const d of data) {
        if (!d.id_nha_cung_cap) continue;
        const k = d.id_nha_cung_cap;
        const label = (typeof d.ten_nha_cung_cap === 'string' ? d.ten_nha_cung_cap.trim() : '') || k;
        const prev = map.get(k);
        if (prev) prev.count += 1;
        else map.set(k, { label, count: 1 });
      }
    } else if (isXuat) {
      for (const d of data) {
        if (!d.id_khach_hang) continue;
        const k = d.id_khach_hang;
        const label = (typeof d.ten_khach_hang === 'string' ? d.ten_khach_hang.trim() : '') || k;
        const prev = map.get(k);
        if (prev) prev.count += 1;
        else map.set(k, { label, count: 1 });
      }
    }
    return [...map.entries()]
      .map(([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [data, isNhap, isXuat, unweighted, doiTacForChips]);

  const mobileActions = useMemo(
    () => [
      {
        key: 'export',
        label: t('common.export'),
        icon: Download,
        onClick: onExport,
        description: '',
      },
    ],
    [onExport, t]
  );

  const dateRangePickerPresets = useMemo(() => DATE_RANGE_PRESETS.map((p) => ({ id: p.id, label: p.label })), []);
  const dateValue: DateRangeValue = { preset: datePreset, customStart: customFrom, customEnd: customEnd };
  const onDateChange = (v: DateRangeValue) => {
    setFilter('datePreset', v.preset as DateRangePresetId);
    setFilter('customDateFrom', v.customStart);
    setFilter('customDateEnd', v.customEnd);
  };

  type FilterGroup = {
    key: string;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    options: { value: string; label: string; count: number }[];
    value: string[];
    onChange: (val: string[]) => void;
  };

  const filterGroups = useMemo(() => {
    const groups: FilterGroup[] = [
      {
        key: 'status',
        label: t('common.status'),
        icon: Tag,
        options: statusOptions,
        value: statusArr,
        onChange: (val: string[]) => setFilter('status', val),
      },
      {
        key: 'khoIds',
        label: labelKho,
        icon: Warehouse,
        options: khoOptions,
        value: khoIdsArr,
        onChange: (val: string[]) => setFilter('khoIds', val),
      },
    ];
    if (isChuyen) {
      groups.push({
        key: 'khoDenIds',
        label: t('phieuKho.form.warehouseTo'),
        icon: ArrowRightLeft,
        options: khoDenOptions,
        value: khoDenIdsArr,
        onChange: (val: string[]) => setFilter('khoDenIds', val),
      });
    }
    groups.push(
      {
        key: 'nguoiTaoIds',
        label: t('phieuKho.filters.creator'),
        icon: User,
        options: nguoiTaoOptions,
        value: nguoiTaoArr,
        onChange: (val: string[]) => setFilter('nguoiTaoIds', val),
      },
      {
        key: 'nguoiDuyetIds',
        label: t('phieuKho.filters.approver'),
        icon: CheckCircle,
        options: nguoiDuyetOptions,
        value: nguoiDuyetArr,
        onChange: (val: string[]) => setFilter('nguoiDuyetIds', val),
      }
    );
    if (isNhap || isXuat) {
      groups.push({
        key: 'doiTacIds',
        label: isNhap ? t('phieuKho.filters.supplier') : t('phieuKho.filters.customer'),
        icon: Truck,
        options: doiTacOptions,
        value: doiTacArr,
        onChange: (val: string[]) => setFilter('doiTacIds', val),
      });
    }
    return groups;
  }, [
    t,
    statusOptions,
    statusArr,
    khoIdsArr,
    khoDenIdsArr,
    nguoiTaoArr,
    nguoiDuyetArr,
    doiTacArr,
    setFilter,
    labelKho,
    khoOptions,
    khoDenOptions,
    nguoiTaoOptions,
    nguoiDuyetOptions,
    doiTacOptions,
    isChuyen,
    isNhap,
    isXuat,
  ]);

  const filterItems: FilterChipItem[] = filterGroups.map((g) => ({
    kind: 'group',
    group: g,
    className: CHIP_WIDTH[g.key] ?? 'w-full sm:w-[160px]',
  }));
  // Chọn thời gian đứng ngay sau chip trạng thái như trước.
  filterItems.splice(1, 0, {
    kind: 'custom',
    key: 'dateRange',
    node: (
      <DateRangePicker
        presets={dateRangePickerPresets}
        value={dateValue}
        onChange={onDateChange}
        displayLabel={dateRangeLabel}
        placeholder={t('phieuKho.filters.datePhieu')}
        className="w-full sm:w-auto"
      />
    ),
  });

  // Bảng lọc mobile chỉ có các nhóm chọn — bù khoảng ngày của desktop.
  const mobileFilterExtra = (
    <MobileFilterField label={t('phieuKho.filters.datePhieu')} icon={Calendar} active={!!dateFilterActive}>
      <DateRangePicker inline presets={dateRangePickerPresets} value={dateValue} onChange={onDateChange} />
    </MobileFilterField>
  );

  const renderActions = (
    <>
      <div className="hidden sm:flex items-center gap-2">
        <Tooltip content={t('common.export')} placement="bottom">
          <Button
            variant="outline"
            size="sm"
            onClick={onExport}
            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
          >
            <Download className="w-4 h-4" />
          </Button>
        </Tooltip>
      </div>
      {canCreate ? (
        <Button
          onClick={onAdd}
          size="sm"
          className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
          <span className="hidden sm:inline">{t('common.addNew')}</span>
        </Button>
      ) : null}
    </>
  );

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      onDeleteMany={canDelete ? onDeleteMany : undefined}
      bulkActions={bulkActions}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={renderActions}
      filters={<ResponsiveFilterChips items={filterItems} luonVaoFilter={LUON_VAO_FILTER} />}
      filterGroups={filterGroups}
      mobileFilterExtra={mobileFilterExtra}
      mobileFilterExtraCount={dateFilterActive ? 1 : 0}
      mobileActions={mobileActions}
      onAdd={canCreate ? onAdd : undefined}
      showBack
      activeFilterCount={activeFilterCount}
      onClearAllFilters={handleClearAllFilters}
      columns={columns}
      onToggleColumn={toggleColumn}
      onReorderColumns={reorderColumns}
      onResetColumns={resetColumns}
      onResetColumnWidths={resetColumnWidths}
    />
  );
};

export default PhieuKhoToolbar;
