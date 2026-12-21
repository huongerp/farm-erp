import { useKhoBienThe } from '@/features/quan-ly-nha-so-che/kho-bien-the/KhoBienTheProvider';
import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Warehouse, ArrowRightLeft, Tag, User, CheckCircle, Download, Calendar, Layers, FolderTree, Award } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { useSearchInputCommit } from '../../../../lib/hooks/use-search-input-commit';
import { useChiTietPhieuKhoPTStore, type DatePresetIdChiTietPT } from '../store/useChiTietPhieuKhoPTStore';
import { useHangMucDangDung } from '../hooks/use-phieu-kho-pt';
import { useFarmDanhMucCap2WithParent } from '../../hang-hoa-phan-thuoc/hooks/use-farm-danh-muc';
import { useFarmHangHoaList } from '../../hang-hoa-phan-thuoc/hooks/use-farm-hang-hoa';
import { useXemGiaNhap } from '../../../he-thong/phan-quyen/hooks/use-xem-gia-nhap';
import { anhXaChiSoSapXep, locCotTheoXemGia } from '../utils/loc-cot-gia';
import type { ChiTietPhieuKhoPTFlat } from '../core/types';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import { DATE_RANGE_PRESETS } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';
import type { DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';

interface Props {
  data: ChiTietPhieuKhoPTFlat[];
  khoList: Kho[];
  onExport: () => void;
  chipCountsMode?: 'fromRows' | 'unweighted';
  employeesForChips?: { id: string; ho_ten: string }[];
}

/** Desktop: nhóm lọc ít dùng luôn nằm trong nút Filter (MobileFilterSheet vẫn đủ nhóm). */
const LUON_VAO_FILTER = ['danhMuc', 'nguoiTao', 'nguoiDuyet'];

const PhieuStatus = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
} as const;

const ChiTietToolbar: React.FC<Props> = ({
  data,
  khoList,
  onExport,
  chipCountsMode = 'fromRows',
  employeesForChips = [],
}) => {
  const unweighted = chipCountsMode === 'unweighted';
  const { t } = useTranslation();
  const { key: bienTheKey } = useKhoBienThe();
  const savedViewProps = useStoreSavedViews(useChiTietPhieuKhoPTStore, `table-phieu-kho-phan-thuoc-chi-tiet-phieu-kho-p-t-${bienTheKey}`);
  const { data: hangMucDangDung = [] } = useHangMucDangDung();
  const { data: danhMucCap2 = [] } = useFarmDanhMucCap2WithParent();
  const { data: hangHoaList = [] } = useFarmHangHoaList();
  const searchTerm = useChiTietPhieuKhoPTStore((s) => s.searchTerm);
  const commitSearchTerm = useChiTietPhieuKhoPTStore((s) => s.commitSearchTerm);
  const filters = useChiTietPhieuKhoPTStore((s) => s.filters);
  const setFilter = useChiTietPhieuKhoPTStore((s) => s.setFilter);
  const columnsAll = useChiTietPhieuKhoPTStore((s) => s.columns);
  // Bộ chọn ẩn/hiện/kéo cột không được liệt kê cột giá với người không xem được giá nhập.
  const xemGia = useXemGiaNhap();
  const columns = useMemo(() => locCotTheoXemGia(columnsAll, xemGia), [columnsAll, xemGia]);
  const toggleColumn = useChiTietPhieuKhoPTStore((s) => s.toggleColumn);
  const reorderColumnsAll = useChiTietPhieuKhoPTStore((s) => s.reorderColumns);
  const reorderColumns = (from: number, to: number) => {
    const idx = anhXaChiSoSapXep(columnsAll, columns, from, to);
    if (idx) reorderColumnsAll(idx[0], idx[1]);
  };
  const resetColumns = useChiTietPhieuKhoPTStore((s) => s.resetColumns);
  const resetColumnWidths = useChiTietPhieuKhoPTStore((s) => s.resetColumnWidths);

  const { inputValue: searchInput, setInputValue: setSearchInput } = useSearchInputCommit({
    committedTerm: searchTerm,
    commit: commitSearchTerm,
  });

  const loaiOptions = useMemo(
    () => [
      { value: 'nhập', label: t('phieuKhoPhanThuoc.tabs.nhap'), count: unweighted ? 1 : data.filter((d) => d.loai === 'nhập').length },
      { value: 'xuất', label: t('phieuKhoPhanThuoc.tabs.xuat'), count: unweighted ? 1 : data.filter((d) => d.loai === 'xuất').length },
      { value: 'chuyển', label: t('phieuKhoPhanThuoc.tabs.chuyen'), count: unweighted ? 1 : data.filter((d) => d.loai === 'chuyển').length },
    ],
    [data, t, unweighted]
  );

  const trangThaiOptions = useMemo(
    () => [
      {
        label: t('phieuKhoPhanThuoc.status.pending'),
        value: PhieuStatus.pending,
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === 'Chờ duyệt').length,
      },
      {
        label: t('phieuKhoPhanThuoc.status.approved'),
        value: PhieuStatus.approved,
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === 'Đã duyệt').length,
      },
      {
        label: t('phieuKhoPhanThuoc.status.rejected'),
        value: PhieuStatus.rejected,
        count: unweighted ? 1 : data.filter((d) => d.trang_thai === 'Không duyệt').length,
      },
    ],
    [data, t, unweighted]
  );

  const khoOptions = useMemo(
    () =>
      khoList.map((k) => ({
        value: k.id,
        label: k.ten_kho,
        count: unweighted ? 1 : data.filter((d) => d.kho_id === k.id).length,
      })),
    [khoList, data, unweighted]
  );

  const khoDenOptions = useMemo(
    () =>
      khoList.map((k) => ({
        value: k.id,
        label: k.ten_kho,
        count: unweighted ? 1 : data.filter((d) => d.kho_den_id === k.id).length,
      })),
    [khoList, data, unweighted]
  );

  /** Hạng mục: gợi ý từ hệ thống + "Chưa phân hạng mục" (dòng trống). */
  const hangMucOptions = useMemo(() => {
    const countMap = new Map<string, number>();
    if (!unweighted) {
      for (const d of data) {
        const k = d.hang_muc?.trim() || '__none__';
        countMap.set(k, (countMap.get(k) ?? 0) + 1);
      }
    }
    const options = (hangMucDangDung ?? []).map((h) => ({
      value: h,
      label: h,
      count: unweighted ? 1 : (countMap.get(h) ?? 0),
    }));
    const noneCount = unweighted ? 1 : (countMap.get('__none__') ?? 0);
    if (unweighted || noneCount > 0) {
      options.push({ value: '__none__', label: t('phieuKhoPhanThuoc.filters.chuaPhanHangMuc'), count: noneCount });
    }
    return options;
  }, [hangMucDangDung, data, unweighted, t]);

  /** Danh mục cấp 2 của hàng hoá, nhãn kèm cấp 1. Không đếm số dòng vì dòng chi tiết không mang danh mục. */
  const danhMucOptions = useMemo(
    () =>
      [...danhMucCap2]
        .sort(
          (a, b) =>
            a.ten_danh_muc_cha.localeCompare(b.ten_danh_muc_cha, 'vi') || a.ten_danh_muc.localeCompare(b.ten_danh_muc, 'vi')
        )
        .map((d) => ({
          value: d.id,
          label: d.ten_danh_muc_cha ? `${d.ten_danh_muc_cha} › ${d.ten_danh_muc}` : d.ten_danh_muc,
          count: 1,
        })),
    [danhMucCap2]
  );

  /**
   * Phẩm cấp lấy theo danh mục hàng hoá (cùng nguồn tab «Theo phẩm cấp»), kèm «Chưa có phẩm cấp».
   * Không đếm số dòng: dòng chi tiết chỉ mang snapshot phẩm cấp, có thể lệch danh mục hiện tại.
   */
  const phamCapOptions = useMemo(() => {
    const ds = [...new Set(hangHoaList.map((h) => h.pham_cap?.trim() ?? '').filter((x) => x !== ''))].sort((a, b) =>
      a.localeCompare(b, 'vi')
    );
    return [
      ...ds.map((pc) => ({ value: pc, label: pc, count: 1 })),
      { value: '__none__', label: t('phieuKhoPhanThuoc.filters.chuaCoPhamCap'), count: 1 },
    ];
  }, [hangHoaList, t]);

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
      const label = d.ten_nguoi_tao?.trim() || `#${k}`;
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
      const label = d.ten_nguoi_duyet?.trim() || `#${k}`;
      const prev = map.get(k);
      if (prev) prev.count += 1;
      else map.set(k, { label, count: 1 });
    }
    return [...map.entries()]
      .map(([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [data, unweighted, employeesForChips]);

  const dateRangeLabel = useMemo(() => {
    const range = getDateRangeFromPreset(
      (filters.datePreset ?? 'all') as DateRangePresetId,
      filters.customDateFrom ? new Date(filters.customDateFrom) : undefined,
      filters.customDateEnd ? new Date(filters.customDateEnd) : undefined
    );
    return range.label;
  }, [filters.datePreset, filters.customDateFrom, filters.customDateEnd]);

  const dateFilterActive = useMemo(
    () =>
      (filters.datePreset && filters.datePreset !== 'all') ||
      !!(filters.customDateFrom ?? '').trim() ||
      !!(filters.customDateEnd ?? '').trim(),
    [filters.datePreset, filters.customDateFrom, filters.customDateEnd]
  );

  const activeFilterCount = useMemo(
    () =>
      (searchInput.trim() ? 1 : 0) +
      (filters.loai?.length ?? 0 ? 1 : 0) +
      (dateFilterActive ? 1 : 0) +
      (filters.khoIds?.length ?? 0 ? 1 : 0) +
      (filters.khoDenIds?.length ?? 0 ? 1 : 0) +
      (filters.trangThaiKeys?.length ?? 0 ? 1 : 0) +
      (filters.nguoiTaoIds?.length ?? 0 ? 1 : 0) +
      (filters.nguoiDuyetIds?.length ?? 0 ? 1 : 0) +
      (filters.hangMuc?.length ?? 0 ? 1 : 0) +
      (filters.phamCap?.length ?? 0 ? 1 : 0) +
      (filters.danhMucIds?.length ?? 0 ? 1 : 0),
    [
      searchInput,
      filters.loai?.length,
      dateFilterActive,
      filters.khoIds?.length,
      filters.khoDenIds?.length,
      filters.trangThaiKeys?.length,
      filters.nguoiTaoIds?.length,
      filters.nguoiDuyetIds?.length,
      filters.hangMuc?.length,
      filters.phamCap?.length,
      filters.danhMucIds?.length,
    ]
  );

  const filterGroupsComputed = useMemo(
    () => [
      {
        key: 'loai',
        label: t('phieuKhoPhanThuoc.chiTietTab.loaiPhieuCol'),
        icon: FileText,
        options: loaiOptions,
        value: filters.loai ?? [],
        onChange: (val: string[]) => setFilter('loai', val),
      },
      {
        key: 'trangThai',
        label: t('common.status'),
        icon: Tag,
        options: trangThaiOptions,
        value: filters.trangThaiKeys ?? [],
        onChange: (val: string[]) => setFilter('trangThaiKeys', val),
      },
      {
        key: 'khoIds',
        label: t('phieuKhoPhanThuoc.store.khoCol'),
        icon: Warehouse,
        options: khoOptions,
        value: filters.khoIds ?? [],
        onChange: (val: string[]) => setFilter('khoIds', val),
      },
      {
        key: 'khoDenIds',
        label: t('phieuKhoPhanThuoc.form.warehouseTo'),
        icon: ArrowRightLeft,
        options: khoDenOptions,
        value: filters.khoDenIds ?? [],
        onChange: (val: string[]) => setFilter('khoDenIds', val),
      },
      {
        key: 'hangMuc',
        label: t('phieuKhoPhanThuoc.store.hangMucCol'),
        icon: Layers,
        options: hangMucOptions,
        value: filters.hangMuc ?? [],
        onChange: (val: string[]) => setFilter('hangMuc', val),
      },
      {
        key: 'phamCap',
        label: t('phieuKhoPhanThuoc.store.phamCapCol'),
        icon: Award,
        options: phamCapOptions,
        value: filters.phamCap ?? [],
        onChange: (val: string[]) => setFilter('phamCap', val),
      },
      {
        key: 'danhMuc',
        label: t('phieuKhoPhanThuoc.filters.danhMuc'),
        icon: FolderTree,
        options: danhMucOptions,
        value: filters.danhMucIds ?? [],
        onChange: (val: string[]) => setFilter('danhMucIds', val),
      },
      {
        key: 'nguoiTao',
        label: t('phieuKhoPhanThuoc.filters.creator'),
        icon: User,
        options: nguoiTaoOptions,
        value: filters.nguoiTaoIds ?? [],
        onChange: (val: string[]) => setFilter('nguoiTaoIds', val),
      },
      {
        key: 'nguoiDuyet',
        label: t('phieuKhoPhanThuoc.filters.approver'),
        icon: CheckCircle,
        options: nguoiDuyetOptions,
        value: filters.nguoiDuyetIds ?? [],
        onChange: (val: string[]) => setFilter('nguoiDuyetIds', val),
      },
    ],
    [
      t,
      loaiOptions,
      trangThaiOptions,
      khoOptions,
      khoDenOptions,
      hangMucOptions,
      phamCapOptions,
      danhMucOptions,
      nguoiTaoOptions,
      nguoiDuyetOptions,
      filters.loai,
      filters.trangThaiKeys,
      filters.khoIds,
      filters.khoDenIds,
      filters.hangMuc,
      filters.phamCap,
      filters.danhMucIds,
      filters.nguoiTaoIds,
      filters.nguoiDuyetIds,
      setFilter,
    ]
  );

  const dateRangePickerPresets = useMemo(() => DATE_RANGE_PRESETS.map((p) => ({ id: p.id, label: p.label })), []);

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

  const renderActions = (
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
  );

  const dateRangeValue: DateRangeValue = {
    preset: (filters.datePreset ?? 'all') as DateRangePresetId,
    customStart: filters.customDateFrom ?? '',
    customEnd: filters.customDateEnd ?? '',
  };
  const handleDateRangeChange = (v: DateRangeValue) => {
    setFilter('datePreset', v.preset as DatePresetIdChiTietPT);
    setFilter('customDateFrom', v.customStart);
    setFilter('customDateEnd', v.customEnd);
  };

  const [
    loaiGroup,
    trangThaiGroup,
    khoGroup,
    khoDenGroup,
    hangMucGroup,
    phamCapGroup,
    danhMucGroup,
    nguoiTaoGroup,
    nguoiDuyetGroup,
  ] = filterGroupsComputed;
  const filterItems: FilterChipItem[] = [
    { kind: 'group', group: loaiGroup, className: 'w-full sm:w-[140px]' },
    { kind: 'group', group: trangThaiGroup, className: 'w-full sm:w-[130px]' },
    {
      kind: 'custom',
      key: 'dateRange',
      node: (
        <DateRangePicker
          presets={dateRangePickerPresets}
          value={dateRangeValue}
          onChange={handleDateRangeChange}
          displayLabel={dateRangeLabel}
          placeholder={t('phieuKhoPhanThuoc.chiTietTab.dateRangePlaceholder')}
          className="w-full sm:w-auto"
        />
      ),
    },
    { kind: 'group', group: khoGroup, className: 'w-full sm:w-[160px]' },
    { kind: 'group', group: khoDenGroup, className: 'w-full sm:w-[160px]' },
    { kind: 'group', group: phamCapGroup },
    { kind: 'group', group: danhMucGroup },
    { kind: 'group', group: hangMucGroup },
    { kind: 'group', group: nguoiTaoGroup },
    { kind: 'group', group: nguoiDuyetGroup },
  ];

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={0}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={() => {}}
      actions={renderActions}
      filters={<ResponsiveFilterChips items={filterItems} luonVaoFilter={LUON_VAO_FILTER} />}
      filterGroups={filterGroupsComputed}
      mobileFilterExtra={
        <MobileFilterField
          label={t('phieuKhoPhanThuoc.chiTietTab.dateRangePlaceholder')}
          icon={Calendar}
          active={!!dateFilterActive}
        >
          <DateRangePicker inline presets={dateRangePickerPresets} value={dateRangeValue} onChange={handleDateRangeChange} />
        </MobileFilterField>
      }
      mobileFilterExtraCount={dateFilterActive ? 1 : 0}
      mobileActions={mobileActions}
      showBack
      activeFilterCount={activeFilterCount}
      onClearAllFilters={() => {
        commitSearchTerm('');
        setFilter('loai', []);
        setFilter('trangThaiKeys', []);
        setFilter('datePreset', 'all');
        setFilter('customDateFrom', '');
        setFilter('customDateEnd', '');
        setFilter('khoIds', []);
        setFilter('khoDenIds', []);
        setFilter('nguoiTaoIds', []);
        setFilter('nguoiDuyetIds', []);
        setFilter('hangMuc', []);
        setFilter('phamCap', []);
        setFilter('danhMucIds', []);
      }}
      columns={columns}
      onToggleColumn={toggleColumn}
      onReorderColumns={reorderColumns}
      onResetColumns={resetColumns}
      onResetColumnWidths={resetColumnWidths}
    />
  );
};

export default ChiTietToolbar;
