import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import React, { useMemo } from 'react';
import type { BaoCaoNhanCongTomTat } from '../services/bao-cao-nhan-cong-service';
import { useTranslation } from 'react-i18next';
import { Plus, Building2, Calendar, Hash, ToggleLeft, Download, Upload, Users, Settings } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Tooltip from '../../../../components/ui/Tooltip';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { useKyNgayChip } from '../../shared/use-ky-ngay-chip';
import { useBaoCaoNhanCongStore, type BaoCaoNhanCongFilters } from '../store/useBaoCaoNhanCongStore';
import type { Branch } from '../../../he-thong/chi-nhanh/core/types';

interface Props {
  /**
   * Danh sách TÓM TẮT toàn bộ phiếu (không phải trang đang xem) — chip lọc phải
   * đếm trên toàn bộ dữ liệu, xem `getBaoCaoNhanCongTomTat`.
   */
  data: BaoCaoNhanCongTomTat[];
  branches: Branch[];
  selectedCount: number;
  onAdd: () => void;
  onDeleteMany?: () => void;
  onExport: () => void;
  onImport?: () => void;
  canCreate?: boolean;
  canDelete?: boolean;
  /** Nút bulk riêng của module (khóa/mở khóa hàng loạt), hiện cạnh nút Xóa khi có dòng được chọn. */
  bulkActions?: React.ReactNode;
  /** Mở drawer «Danh sách nhân viên» (danh mục tên theo chi nhánh). */
  onDanhSachNv?: () => void;
  /** Mở «Cài đặt báo cáo nhân công» (danh mục vị trí công việc…). */
  onCaiDat?: () => void;
}

function ngayToYear(ngay: string): string {
  return ngay.slice(0, 4);
}

/** yyyy-mm */
function ngayToThang(ngay: string): string {
  return ngay.slice(0, 7);
}

const BaoCaoNhanCongToolbar: React.FC<Props> = ({
  data,
  branches,
  selectedCount,
  onAdd,
  onDeleteMany,
  onExport,
  onImport,
  canCreate = true,
  canDelete = true,
  bulkActions,
  onDanhSachNv,
  onCaiDat,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useBaoCaoNhanCongStore, 'table-bao-cao-nhan-cong');
  const { searchInput, setSearchInput, commitSearchTerm } = useGenericToolbarSearch(useBaoCaoNhanCongStore);
  const filters = useBaoCaoNhanCongStore((s) => s.filters);
  const setFilter = useBaoCaoNhanCongStore((s) => s.setFilter);
  const datKhoang = (tu: string, den: string) => {
    setFilter('tu_ngay', tu);
    setFilter('den_ngay', den);
  };
  const kyNgay = useKyNgayChip(filters.tu_ngay ?? '', filters.den_ngay ?? '', datKhoang);
  const clearSelection = useBaoCaoNhanCongStore((s) => s.clearSelection);
  const columns = useBaoCaoNhanCongStore((s) => s.columns);
  const toggleColumn = useBaoCaoNhanCongStore((s) => s.toggleColumn);
  const reorderColumns = useBaoCaoNhanCongStore((s) => s.reorderColumns);
  const resetColumns = useBaoCaoNhanCongStore((s) => s.resetColumns);
  const resetColumnWidths = useBaoCaoNhanCongStore((s) => s.resetColumnWidths);

  const branchOptions = useMemo(
    () =>
      branches.map((b) => ({
        value: b.id,
        label: `${b.ma_chi_nhanh} — ${b.ten_chi_nhanh}`,
        count: data.filter((d) => d.id_chi_nhanh === b.id).length,
      })),
    [branches, data]
  );

  const namOptions = useMemo(() => {
    const set = new Set<string>();
    data.forEach((r) => {
      if (r.ngay && r.ngay.length >= 4) set.add(ngayToYear(r.ngay));
    });
    return [...set]
      .sort((a, b) => b.localeCompare(a))
      .map((y) => ({
        value: y,
        label: y,
        count: data.filter((d) => ngayToYear(d.ngay) === y).length,
      }));
  }, [data]);

  const trangThaiOptions = useMemo(
    () => [
      { value: 'mo', label: t('baoCaoNhanCong.trangThai.mo'), count: data.filter((d) => d.trang_thai === 'mo').length },
      { value: 'khoa', label: t('baoCaoNhanCong.trangThai.khoa'), count: data.filter((d) => d.trang_thai === 'khoa').length },
    ],
    [data, t]
  );

  const thangOptions = useMemo(() => {
    const set = new Set<string>();
    data.forEach((r) => {
      if (r.ngay && r.ngay.length >= 7) set.add(ngayToThang(r.ngay));
    });
    return [...set]
      .sort((a, b) => b.localeCompare(a))
      .map((ym) => {
        const [y, m] = ym.split('-');
        return {
          value: ym,
          label: `${m}/${y}`,
          count: data.filter((d) => ngayToThang(d.ngay) === ym).length,
        };
      });
  }, [data]);

  const activeFilterCount = useMemo(() => {
    const f = filters as BaoCaoNhanCongFilters;
    return (
      (searchInput.trim() ? 1 : 0) +
      (f.id_chi_nhanh?.length ?? 0) +
      (f.nam?.length ?? 0) +
      (f.thang?.length ?? 0) +
      (f.trang_thai?.length ?? 0) +
      (kyNgay.coKy ? 1 : 0)
    );
  }, [searchInput, filters, kyNgay.coKy]);

  const handleClearAllFilters = () => {
    commitSearchTerm('');
    setFilter('id_chi_nhanh', []);
    setFilter('nam', []);
    setFilter('thang', []);
    setFilter('trang_thai', []);
    datKhoang('', '');
  };

  const filterGroups = useMemo(
    () => [
      {
        key: 'nam',
        label: t('baoCaoNhanCong.toolbar.filterNam'),
        icon: Calendar,
        options: namOptions,
        value: filters.nam ?? [],
        onChange: (v: string[]) => setFilter('nam', v),
      },
      {
        key: 'thang',
        label: t('baoCaoNhanCong.toolbar.filterThang'),
        icon: Hash,
        options: thangOptions,
        value: filters.thang ?? [],
        onChange: (v: string[]) => setFilter('thang', v),
      },
      {
        key: 'trang_thai',
        label: t('baoCaoNhanCong.toolbar.filterTrangThai'),
        icon: ToggleLeft,
        options: trangThaiOptions,
        value: filters.trang_thai ?? [],
        onChange: (v: string[]) => setFilter('trang_thai', v),
      },
      {
        key: 'branch',
        label: t('baoCaoNhanCong.toolbar.filterBranch'),
        icon: Building2,
        options: branchOptions,
        value: filters.id_chi_nhanh ?? [],
        onChange: (v: string[]) => setFilter('id_chi_nhanh', v),
      },
    ],
    [t, namOptions, thangOptions, trangThaiOptions, branchOptions, filters.nam, filters.thang, filters.trang_thai, filters.id_chi_nhanh, setFilter]
  );

  /** Bề rộng chip desktop, cùng thứ tự với filterGroups. */
  const chipWidths = ['sm:w-[120px]', 'sm:w-[140px]', 'sm:w-[150px]', 'sm:w-[200px]'];
  const filterItems: FilterChipItem[] = [
    ...filterGroups.map((g, i): FilterChipItem => ({
      kind: 'group',
      group: g,
      className: `w-full ${chipWidths[i]}`,
    })),
    kyNgay.chipItem,
  ];

  const mobileActions = useMemo(
    () => [
      ...(canCreate && onImport ? [{ key: 'import', label: t('common.import'), icon: Upload, onClick: onImport, description: '' }] : []),
      {
        key: 'export',
        label: t('common.export'),
        icon: Download,
        onClick: onExport,
        description: '',
      },
      ...(onDanhSachNv
        ? [{ key: 'danh-sach-nv', label: t('baoCaoNhanCong.dmNv.title'), icon: Users, onClick: onDanhSachNv, description: '' }]
        : []),
      ...(onCaiDat
        ? [{ key: 'settings', label: t('baoCaoNhanCong.caiDat.title'), icon: Settings, onClick: onCaiDat, description: '' }]
        : []),
    ],
    [onExport, onImport, canCreate, onDanhSachNv, onCaiDat, t]
  );

  /** Nút bánh răng đặt trước cụm Import / Export (leadingActions nằm bên trái actions). */
  const iconBtn =
    'h-8 w-8 flex items-center justify-center border rounded-lg transition-all bg-background border-border text-muted-foreground hover:bg-muted hover:text-foreground';
  const leading = onCaiDat ? (
    <Tooltip content={t('baoCaoNhanCong.caiDat.title')} placement="bottom">
      <button type="button" onClick={onCaiDat} className={iconBtn} aria-label={t('baoCaoNhanCong.caiDat.title')}>
        <Settings size={15} />
      </button>
    </Tooltip>
  ) : null;

  const renderActions = (
    <>
      <div className="hidden sm:flex items-center gap-2">
        {canCreate && onImport && (
          <Tooltip content={t('common.import')} placement="bottom">
            <Button
              variant="outline"
              size="sm"
              onClick={onImport}
              aria-label={t('common.import')}
              className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
            >
              <Upload className="w-4 h-4" />
            </Button>
          </Tooltip>
        )}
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
        {onDanhSachNv && (
          <Tooltip content={t('baoCaoNhanCong.dmNv.title')} placement="bottom">
            <Button
              variant="outline"
              size="sm"
              onClick={onDanhSachNv}
              aria-label={t('baoCaoNhanCong.dmNv.title')}
              className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 h-9 w-9 p-0 items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
            >
              <Users className="w-4 h-4" />
            </Button>
          </Tooltip>
        )}
      </div>
      {canCreate ? (
        <Button
          onClick={onAdd}
          size="sm"
          className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
        >
          <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
          <span className="hidden sm:inline">{t('baoCaoNhanCong.toolbar.add')}</span>
        </Button>
      ) : null}
    </>
  );

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedCount}
      bulkActions={bulkActions}
      onDeleteMany={canDelete ? onDeleteMany : undefined}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      leadingActions={leading}
      actions={renderActions}
      filters={<ResponsiveFilterChips items={filterItems} />}
      filterGroups={filterGroups}
      mobileFilterExtra={kyNgay.mobileFilterExtra}
      mobileFilterExtraCount={kyNgay.coKy ? 1 : 0}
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

export default BaoCaoNhanCongToolbar;
