import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useCallback, useMemo } from 'react';
import type { HangHoaTomTat } from '../services/hang-hoa-service';
import { useTranslation } from 'react-i18next';
import { Plus, Download, Upload, Tag, Folder, FolderTree, Ruler, QrCode, BookText } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { useHangHoaStore } from '../store/useHangHoaStore';
import { useDanhMucHangHoaList } from '../../danh-muc-hang-hoa/hooks/use-danh-muc-hang-hoa';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useXemGiaNhap } from '../../../he-thong/phan-quyen/hooks/use-xem-gia-nhap';
import { locCotTheoQuyenXemGia } from '../utils/an-gia';
import { useDanhMucKeToanRef } from '../../danh-muc-ke-toan/hooks/use-danh-muc-ke-toan';
import { HANG_HOA_CHUA_GAN_DM_KT } from '../services/hang-hoa-list-query';

interface Props {
  /**
   * Danh sách TÓM TẮT toàn bộ hàng hoá (không phải trang đang xem) — chip lọc
   * phải đếm trên toàn bộ dữ liệu, xem `getHangHoaTomTat`.
   */
  data: HangHoaTomTat[];
  selectedCount: number;
  onAdd: () => void;
  onExport?: () => void;
  onImport?: () => void;
  onDeleteMany: () => void;
  onStatusChangeMany?: (status: 0 | 1) => void;
  /** In tem QR cho các hàng đang chọn. */
  onPrintQrMany?: () => void;
  /** Gán DM kế toán hàng loạt cho các hàng đang chọn (cần quyền sửa). */
  onGanDmKeToanMany?: () => void;
  canCreate?: boolean;
  canUpdate?: boolean;
  canDelete?: boolean;
}

const DanhSachHangHoaToolbar: React.FC<Props> = ({
  data,
  selectedCount,
  onAdd,
  onExport,
  onImport,
  onDeleteMany,
  onStatusChangeMany,
  onPrintQrMany,
  onGanDmKeToanMany,
  canCreate = true,
  canUpdate = true,
  canDelete = true,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useHangHoaStore, 'table-danh-sach-hang-hoa');
  const { data: danhMucList = [] } = useDanhMucHangHoaList();
  const { searchInput, setSearchInput, commitSearchTerm } = useGenericToolbarSearch(useHangHoaStore);
  const filters = useHangHoaStore((s) => s.filters);
  const setFilter = useHangHoaStore((s) => s.setFilter);
  const clearSelection = useHangHoaStore((s) => s.clearSelection);
  const allColumns = useHangHoaStore((s) => s.columns);
  // Không xem được giá → cột giá không xuất hiện trong bộ chọn ẩn/hiện/sắp xếp cột.
  const xemGia = useXemGiaNhap();
  const columns = useMemo(() => locCotTheoQuyenXemGia(allColumns, xemGia, (c) => c.id), [allColumns, xemGia]);
  // Bộ chọn cột kéo thả theo chỉ số trong danh sách ĐÃ lọc; store lại tính theo danh sách đầy đủ
  // → đổi chỉ số lọc sang chỉ số đầy đủ (cột giá bị ẩn nằm giữa sẽ làm lệch).
  const reorderColumnsStore = useHangHoaStore((s) => s.reorderColumns);
  const reorderColumns = useCallback(
    (from: number, to: number) => {
      if (xemGia) return reorderColumnsStore(from, to);
      const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;
      const full = [...allColumns].sort(byOrder);
      const shown = [...columns].sort(byOrder);
      const fromId = shown[from]?.id;
      const toId = shown[to]?.id;
      if (!fromId || !toId) return;
      reorderColumnsStore(
        full.findIndex((c) => c.id === fromId),
        full.findIndex((c) => c.id === toId)
      );
    },
    [xemGia, allColumns, columns, reorderColumnsStore]
  );
  const toggleColumn = useHangHoaStore((s) => s.toggleColumn);
  const resetColumns = useHangHoaStore((s) => s.resetColumns);
  const resetColumnWidths = useHangHoaStore((s) => s.resetColumnWidths);

  const danhMucChaList = useMemo(
    () => danhMucList.filter((d) => !d.id_cha || d.id_cha.trim() === ''),
    [danhMucList]
  );
  const danhMucConList = useMemo(
    () => danhMucList.filter((d) => d.id_cha && d.id_cha.trim() !== ''),
    [danhMucList]
  );
  const chaById = useMemo(() => {
    const m: Record<string, { ten_danh_muc: string }> = {};
    danhMucChaList.forEach((d) => { m[d.id] = d; });
    return m;
  }, [danhMucChaList]);

  const danhMucChaOptions = useMemo(
    () =>
      danhMucChaList.map((p) => ({
        label: p.ten_danh_muc,
        value: p.id,
        count: data.filter((h) => h.danh_muc_cha_id === p.id).length,
      })),
    [danhMucChaList, data]
  );

  const danhMucConOptions = useMemo(
    () =>
      danhMucConList.map((c) => {
        const tenCha = c.id_cha ? chaById[c.id_cha]?.ten_danh_muc : '';
        const label = tenCha ? `${tenCha} / ${c.ten_danh_muc}` : c.ten_danh_muc;
        return {
          label,
          value: c.id,
          count: data.filter((h) => h.danh_muc_id === c.id).length,
        };
      }),
    [danhMucConList, chaById, data]
  );

  const dvtOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach((h) => {
      const d = h.dvt?.trim();
      if (d) counts[d] = (counts[d] ?? 0) + 1;
    });
    return Object.entries(counts)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value]) => ({ label: value, value, count: counts[value] }));
  }, [data]);

  const { data: dmKtList = [] } = useDanhMucKeToanRef();
  const dmKtOptions = useMemo(
    () => [
      {
        label: t('hangHoa.filters.chuaGanDmKeToan'),
        value: HANG_HOA_CHUA_GAN_DM_KT,
        count: data.filter((h) => !h.id_danh_muc_ke_toan).length,
      },
      ...dmKtList
        .filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG)
        .map((d) => ({
          label: d.ten,
          value: d.id,
          count: data.filter((h) => h.id_danh_muc_ke_toan === d.id).length,
        })),
    ],
    [dmKtList, data, t]
  );

  const statusOptions = useMemo(
    () => [
      {
        label: t('common.activeStatus'),
        value: 'Active',
        count: data.filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG).length,
      },
      {
        label: t('common.inactiveStatus'),
        value: 'Inactive',
        count: data.filter((d) => d.trang_thai === TRANG_THAI_HOAT_DONG.NGUNG_HOAT_DONG).length,
      },
    ],
    [data, t]
  );

  const activeFilterCount = useMemo(
    () =>
      (searchInput.trim() ? 1 : 0) +
      (filters.status.length > 0 ? 1 : 0) +
      (filters.id_danh_muc_cha.length > 0 ? 1 : 0) +
      (filters.id_danh_muc.length > 0 ? 1 : 0) +
      (filters.dvt.length > 0 ? 1 : 0) +
      (filters.dmKeToanIds.length > 0 ? 1 : 0),
    [
      searchInput,
      filters.status.length,
      filters.id_danh_muc_cha.length,
      filters.id_danh_muc.length,
      filters.dvt.length,
      filters.dmKeToanIds.length,
    ]
  );

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('status', []);
    setFilter('id_danh_muc_cha', []);
    setFilter('id_danh_muc', []);
    setFilter('dvt', []);
    setFilter('dmKeToanIds', []);
  };

  const filterGroups = useMemo(
    () => [
      {
        key: 'id_danh_muc_cha',
        label: t('hangHoa.filters.danhMucCha'),
        icon: Folder,
        options: danhMucChaOptions,
        value: filters.id_danh_muc_cha,
        onChange: (val: string[]) => setFilter('id_danh_muc_cha', val),
      },
      {
        key: 'id_danh_muc',
        label: t('hangHoa.filters.danhMucCon'),
        icon: FolderTree,
        options: danhMucConOptions,
        value: filters.id_danh_muc,
        onChange: (val: string[]) => setFilter('id_danh_muc', val),
      },
      {
        key: 'dvt',
        label: t('hangHoa.filters.dvt'),
        icon: Ruler,
        options: dvtOptions,
        value: filters.dvt,
        onChange: (val: string[]) => setFilter('dvt', val),
      },
      {
        key: 'dmKeToanIds',
        label: t('hangHoa.filters.dmKeToan'),
        icon: BookText,
        options: dmKtOptions,
        value: filters.dmKeToanIds,
        onChange: (val: string[]) => setFilter('dmKeToanIds', val),
      },
      {
        key: 'status',
        label: t('common.status'),
        icon: Tag,
        options: statusOptions,
        value: filters.status,
        onChange: (val: string[]) => setFilter('status', val),
      },
    ],
    [
      filters.id_danh_muc_cha,
      filters.id_danh_muc,
      filters.dvt,
      filters.dmKeToanIds,
      filters.status,
      setFilter,
      t,
      danhMucChaOptions,
      danhMucConOptions,
      dvtOptions,
      dmKtOptions,
      statusOptions,
    ]
  );

  const filterItems: FilterChipItem[] = [
    { kind: 'group', group: filterGroups[0], className: 'w-full sm:w-[180px]' },
    { kind: 'group', group: filterGroups[1], className: 'w-full sm:w-[200px]' },
    { kind: 'group', group: filterGroups[2], className: 'w-full sm:w-[140px]' },
    { kind: 'group', group: filterGroups[3], className: 'w-full sm:w-[180px]' },
    { kind: 'group', group: filterGroups[4], className: 'w-full sm:w-[140px]' },
  ];

  const mobileActions = useMemo(
    () => [
      ...(onImport
        ? [
            {
              key: 'import',
              label: t('hangHoa.toolbar.importData'),
              icon: Upload,
              onClick: onImport,
              description: t('hangHoa.toolbar.importDesc'),
            },
          ]
        : []),
      ...(onExport
        ? [
            {
              key: 'export',
              label: t('hangHoa.toolbar.exportData'),
              icon: Download,
              onClick: onExport,
              description: t('hangHoa.toolbar.exportDesc'),
            },
          ]
        : []),
    ],
    [onImport, onExport, t]
  );

  const renderActions = (
    <>
      {onImport && (
        <Tooltip content={t('hangHoa.toolbar.importData')} placement="bottom">
          <Button
            variant="outline"
            size="sm"
            onClick={onImport}
            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-8 w-8 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted"
          >
            <Upload className="w-4 h-4" />
          </Button>
        </Tooltip>
      )}
      {onExport && (
        <Tooltip content={t('hangHoa.toolbar.exportData')} placement="bottom">
          <Button
            variant="outline"
            size="sm"
            onClick={onExport}
            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-8 w-8 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted"
          >
            <Download className="w-4 h-4" />
          </Button>
        </Tooltip>
      )}
      {canCreate && (
        <Button
          onClick={onAdd}
          size="sm"
          className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
          <span className="hidden sm:inline">{t('common.addNew')}</span>
        </Button>
      )}
    </>
  );

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      bulkActions={
        onPrintQrMany || (canUpdate && onGanDmKeToanMany) ? (
          <>
            {canUpdate && onGanDmKeToanMany && (
              <button
                type="button"
                onClick={onGanDmKeToanMany}
                aria-label={t('hangHoa.ganDmKeToan.action')}
                className="min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-8 px-2 md:px-3 flex items-center gap-1.5 text-primary bg-primary/10 hover:bg-primary/20 rounded-lg border border-primary/20 transition-all active:scale-95"
              >
                <BookText size={14} className="stroke-[2.5px] shrink-0" />
                <span className="hidden md:inline text-xs font-medium">{t('hangHoa.ganDmKeToan.action')}</span>
              </button>
            )}
            {onPrintQrMany && (
              <button
                type="button"
                onClick={onPrintQrMany}
                aria-label={t('hangHoa.qr.inTem')}
                className="min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-8 px-2 md:px-3 flex items-center gap-1.5 text-primary bg-primary/10 hover:bg-primary/20 rounded-lg border border-primary/20 transition-all active:scale-95"
              >
                <QrCode size={14} className="stroke-[2.5px] shrink-0" />
                <span className="hidden md:inline text-xs font-medium">{t('hangHoa.qr.inTem')}</span>
              </button>
            )}
          </>
        ) : undefined
      }
      onDeleteMany={canDelete ? onDeleteMany : undefined}
      onStatusChangeMany={canUpdate ? onStatusChangeMany : undefined}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={renderActions}
      filters={<ResponsiveFilterChips items={filterItems} />}
      filterGroups={filterGroups}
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

export default DanhSachHangHoaToolbar;
