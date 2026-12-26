import React from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Plus, Tags } from 'lucide-react';
import { useStoreSavedViews } from '@/hooks/use-saved-views-controller';
import Button from '../../../../components/ui/Button';
import GenericToolbar from '../../../../components/shared/GenericToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import FilterChipSingleSelect from '../../../../components/shared/FilterChipSingleSelect';
import { useGenericToolbarSearch } from '../../../../lib/hooks/use-generic-toolbar-search';
import { cn } from '../../../../lib/utils';
import { useLichBaoDuongStore } from '../store/useLichBaoDuongStore';

export type LocTinhTrang = 'tat_ca' | 'qua_han' | 'sap_toi' | 'ngung_dung';

interface Props {
  counts: Record<LocTinhTrang, number>;
  tinhTrang: LocTinhTrang;
  onTinhTrangChange: (v: LocTinhTrang) => void;
  chiNhanhOptions: { value: string; label: string; count?: number }[];
  chiNhanh: string | null;
  onChiNhanhChange: (v: string | null) => void;
  onAdd?: () => void;
}

const LichBaoDuongToolbar: React.FC<Props> = ({
  counts,
  tinhTrang,
  onTinhTrangChange,
  chiNhanhOptions,
  chiNhanh,
  onChiNhanhChange,
  onAdd,
}) => {
  const { t } = useTranslation();
  const savedViewProps = useStoreSavedViews(useLichBaoDuongStore, 'table-lich-bao-duong-tai-san');
  const { searchInput, setSearchInput } = useGenericToolbarSearch(useLichBaoDuongStore);
  const { selectedIds, clearSelection, columns, toggleColumn, reorderColumns, resetColumns, resetColumnWidths } =
    useLichBaoDuongStore();

  const mucLoc: { value: LocTinhTrang; label: string }[] = [
    { value: 'tat_ca', label: t('baoTriSuaChua.lich.filter.tatCa') },
    { value: 'qua_han', label: t('baoTriSuaChua.lich.filter.quaHan') },
    { value: 'sap_toi', label: t('baoTriSuaChua.lich.filter.sapToi') },
    { value: 'ngung_dung', label: t('baoTriSuaChua.lich.filter.ngungDung') },
  ];

  const filterItems: FilterChipItem[] = [
    {
      kind: 'custom',
      key: 'tinh_trang',
      node: (
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
          {mucLoc.map((it) => {
            const active = tinhTrang === it.value;
            return (
              <button
                key={it.value}
                type="button"
                onClick={() => onTinhTrangChange(it.value)}
                className={cn(
                  'inline-flex h-9 sm:h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all active:scale-95',
                  active
                    ? 'bg-card text-primary shadow-sm border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {it.label}
                <span className="tabular-nums">{counts[it.value]}</span>
              </button>
            );
          })}
        </div>
      ),
    },
    {
      kind: 'custom',
      key: 'chi_nhanh',
      node: (
        <FilterChipSingleSelect
          options={chiNhanhOptions}
          value={chiNhanh}
          onChange={onChiNhanhChange}
          placeholder={t('baoTriSuaChua.lich.filter.tatCaChiNhanh')}
          icon={Building2}
          className="w-full sm:w-[170px]"
        />
      ),
    },
  ];

  const filterGroups = [
    {
      key: 'tinh_trang',
      label: t('baoTriSuaChua.lich.col.tinh_trang'),
      icon: Tags,
      options: mucLoc.filter((x) => x.value !== 'tat_ca').map((x) => ({ ...x, count: counts[x.value] })),
      value: tinhTrang === 'tat_ca' ? [] : [tinhTrang],
      onChange: (v: string[]) => onTinhTrangChange((v[v.length - 1] as LocTinhTrang | undefined) ?? 'tat_ca'),
    },
    {
      key: 'chi_nhanh',
      label: t('baoTriSuaChua.store.chiNhanhCol'),
      icon: Building2,
      options: chiNhanhOptions,
      value: chiNhanh ? [chiNhanh] : [],
      onChange: (v: string[]) => onChiNhanhChange(v[v.length - 1] ?? null),
    },
  ];

  return (
    <GenericToolbar
      {...savedViewProps}
      selectedCount={selectedIds.size}
      searchTerm={searchInput}
      onSearchChange={setSearchInput}
      onClearSelection={clearSelection}
      actions={
        onAdd ? (
          <Button
            onClick={onAdd}
            size="sm"
            className="bg-primary text-white hover:bg-primary/90 shadow-md shadow-primary/20 h-9 px-3 sm:px-4"
          >
            <Plus className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
            <span className="hidden sm:inline">{t('baoTriSuaChua.lich.them')}</span>
          </Button>
        ) : undefined
      }
      onAdd={onAdd}
      filters={<ResponsiveFilterChips items={filterItems} />}
      filterGroups={filterGroups}
      activeFilterCount={(tinhTrang !== 'tat_ca' ? 1 : 0) + (chiNhanh ? 1 : 0)}
      onClearAllFilters={() => {
        onTinhTrangChange('tat_ca');
        onChiNhanhChange(null);
      }}
      columns={columns}
      onToggleColumn={toggleColumn}
      onReorderColumns={reorderColumns}
      onResetColumns={resetColumns}
      onResetColumnWidths={resetColumnWidths}
      showBack
    />
  );
};

export default LichBaoDuongToolbar;
