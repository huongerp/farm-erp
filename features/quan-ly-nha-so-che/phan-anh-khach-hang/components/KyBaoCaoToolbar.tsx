import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar } from 'lucide-react';
import StatsToolbar from '../../../../components/shared/StatsToolbar';
import ResponsiveFilterChips, { type FilterChipItem } from '../../../../components/shared/ResponsiveFilterChips';
import DateRangePicker, { type DateRangeValue } from '../../../../components/ui/DateRangePicker';
import { MobileFilterField } from '../../../../components/ui/MobileFilterSheet';
import { DATE_RANGE_PRESETS, type DateRangePresetId } from '../../../he-thong/nhan-vien/core/stats-constants';
import { getDateRangeFromPreset } from '../../../he-thong/nhan-vien/utils/stats-date-range';

interface Props {
  preset: string;
  customFrom: string;
  customEnd: string;
  onChange: (preset: string, from: string, to: string) => void;
}

/** Chọn kỳ báo cáo (Tuần / Tháng / Quý / Năm / Khoảng ngày — theo ngày nhận) + menu In. */
const KyBaoCaoToolbar: React.FC<Props> = ({ preset, customFrom, customEnd, onChange }) => {
  const { t } = useTranslation();
  const presets = useMemo(() => DATE_RANGE_PRESETS.filter((p) => p.id !== 'all').map((p) => ({ id: p.id, label: p.label })), []);
  const label = useMemo(
    () =>
      getDateRangeFromPreset(
        preset as DateRangePresetId,
        customFrom ? new Date(customFrom) : undefined,
        customEnd ? new Date(customEnd) : undefined
      ).label,
    [preset, customFrom, customEnd]
  );
  const value: DateRangeValue = { preset, customStart: customFrom, customEnd };
  const handle = (v: DateRangeValue) => onChange(v.preset, v.customStart, v.customEnd);

  const items: FilterChipItem[] = [
    {
      kind: 'custom',
      key: 'ky',
      node: (
        <DateRangePicker
          presets={presets}
          value={value}
          onChange={handle}
          displayLabel={label}
          placeholder={t('phanAnhKhachHang.kyBaoCao.placeholder')}
          className="w-full sm:w-auto"
        />
      ),
    },
  ];

  return (
    <StatsToolbar
      className="static z-auto"
      filters={<ResponsiveFilterChips items={items} />}
      mobileFilterExtra={
        <MobileFilterField label={t('phanAnhKhachHang.kyBaoCao.placeholder')} icon={Calendar} active>
          <DateRangePicker inline presets={presets} value={value} onChange={handle} />
        </MobileFilterField>
      }
      mobileFilterExtraCount={0}
      actionsLabel={t('phanAnhKhachHang.kyBaoCao.actions')}
      exportLabel=""
      printLabel={t('phanAnhKhachHang.kyBaoCao.print')}
      onPrintReport={() => window.print()}
    />
  );
};

export default KyBaoCaoToolbar;
