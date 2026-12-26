import React from 'react';
import { useTranslation } from 'react-i18next';
import { getStatusBadgeClass } from '../../../../lib/status-badge';
import { cn } from '../../../../lib/utils';
import { MUC_HAN_SEMANTIC, nhanTinhTrang, type LichBaoDuong } from '../core/lich-bao-duong';

type TFunc = ReturnType<typeof useTranslation>['t'];

/** Số nguyên kiểu vi-VN: 105.000 */
export const soVN = (n: number) => n.toLocaleString('vi-VN');

/** Dùng chung cho badge và ô tìm kiếm (gõ "quá hạn" vẫn ra). */
export function tinhTrangLichLabel(l: LichBaoDuong, t: TFunc): string {
  const { khoa, n } = nhanTinhTrang(l);
  return t(`baoTriSuaChua.lich.tinhTrang.${khoa}`, { n: n != null ? soVN(n) : undefined });
}

/** "90 ngày / 5.000 km" */
export function chuKyLabel(l: Pick<LichBaoDuong, 'chu_ky_ngay' | 'chu_ky_km'>, t: TFunc): string {
  return [
    l.chu_ky_ngay != null && t('baoTriSuaChua.lich.moiNgay', { n: soVN(l.chu_ky_ngay) }),
    l.chu_ky_km != null && t('baoTriSuaChua.lich.moiKm', { n: soVN(l.chu_ky_km) }),
  ]
    .filter(Boolean)
    .join(' / ');
}

const TinhTrangLichBadge: React.FC<{ lich: LichBaoDuong }> = ({ lich }) => {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border whitespace-nowrap tabular-nums',
        getStatusBadgeClass(lich.dang_dung ? MUC_HAN_SEMANTIC[lich.muc] : 'neutral')
      )}
    >
      {tinhTrangLichLabel(lich, t)}
    </span>
  );
};

export default TinhTrangLichBadge;
