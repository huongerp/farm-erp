import React from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, ClipboardCheck, History } from 'lucide-react';
import GenericDrawer, { DRAWER_WIDTH_DETAIL } from '../../../../components/shared/GenericDrawer';
import DetailSection from '../../../../components/shared/DetailSection';
import DetailField from '../../../../components/shared/DetailField';
import DetailDrawerFooter from '../../../../components/shared/DetailDrawerFooter';
import DetailToolbar from '../../../../components/shared/DetailToolbar';
import { formatCurrency, formatDate, formatYmdToDisplay } from '../../../../lib/utils';
import { getTrangThaiLabel } from '../core/constants';
import type { LichBaoDuong } from '../core/lich-bao-duong';
import { usePhieuTheoLich } from '../hooks/use-lich-bao-duong';
import TinhTrangLichBadge, { chuKyLabel, soVN } from './TinhTrangLichBadge';

interface Props {
  lich: LichBaoDuong;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onGhiNhan?: () => void;
}

const LichBaoDuongDrawer: React.FC<Props> = ({ lich, onClose, onEdit, onDelete, onGhiNhan }) => {
  const { t } = useTranslation();
  const { data: phieu = [], isPending } = usePhieuTheoLich(lich.id);
  const km = (n: number | null) => (n != null ? t('baoTriSuaChua.lich.moiKm', { n: soVN(n) }) : null);
  const ghep = (ngay: string | null, soKm: number | null) =>
    [ngay && formatYmdToDisplay(ngay), km(soKm)].filter(Boolean).join(' / ') || '—';
  const theoKm = lich.chu_ky_km != null;

  return (
    <GenericDrawer
      title={lich.noi_dung}
      subtitle={[lich.ma_tai_san, lich.ten_tai_san, lich.ten_chi_nhanh].filter(Boolean).join(' · ')}
      icon={<CalendarClock size={20} />}
      onClose={onClose}
      maxWidthClass={DRAWER_WIDTH_DETAIL}
      footer={<DetailDrawerFooter onClose={onClose} onEdit={onEdit} onDelete={onDelete} />}
    >
      <div className="space-y-5">
        {onGhiNhan && (
          <DetailToolbar
            className="bg-card rounded-xl border border-border"
            actions={[
              {
                label: t('baoTriSuaChua.lich.ghiNhan'),
                icon: <ClipboardCheck size={16} />,
                onClick: onGhiNhan,
                variant: 'info',
              },
            ]}
          />
        )}

        <DetailSection title={t('baoTriSuaChua.lich.detail.title')} icon={<CalendarClock size={18} />} variant="primary">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DetailField label={t('baoTriSuaChua.lich.col.tinh_trang')} value={<TinhTrangLichBadge lich={lich} />} />
            <DetailField label={t('baoTriSuaChua.lich.col.han')} value={ghep(lich.han_ngay, lich.han_km)} />
            <DetailField label={t('baoTriSuaChua.lich.col.chu_ky')} value={chuKyLabel(lich, t)} />
            <DetailField
              label={t('baoTriSuaChua.lich.col.lan_gan_nhat')}
              value={ghep(lich.lan_gan_nhat, theoKm ? lich.km_gan_nhat : null)}
            />
            {theoKm && <DetailField label={t('baoTriSuaChua.lich.detail.kmHienTai')} value={km(lich.km_hien_tai) ?? '—'} />}
            <DetailField label={t('baoTriSuaChua.lich.col.nguoi_nhac')} value={lich.ten_nguoi_nhac ?? '—'} />
            <DetailField
              label={t('baoTriSuaChua.lich.detail.nhacTruoc')}
              value={chuKyLabel(
                {
                  chu_ky_ngay: lich.chu_ky_ngay != null ? lich.nhac_truoc_ngay : null,
                  chu_ky_km: theoKm ? lich.nhac_truoc_km : null,
                },
                t
              )}
            />
            <DetailField label={t('baoTriSuaChua.store.ghiChuCol')} value={lich.ghi_chu || '—'} />
          </div>
        </DetailSection>

        <DetailSection title={t('baoTriSuaChua.lich.detail.lichSu')} icon={<History size={18} />}>
          {isPending ? (
            <p className="text-sm text-muted-foreground m-0">{t('baoTriSuaChua.loading')}</p>
          ) : phieu.length === 0 ? (
            <p className="text-sm text-muted-foreground m-0">{t('baoTriSuaChua.lich.detail.chuaCoPhieu')}</p>
          ) : (
            <ul className="m-0 p-0 list-none space-y-2.5">
              {phieu.map((p) => (
                <li key={p.id} className="rounded-xl border border-border bg-muted/20 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium m-0">
                      {p.ngay_bao_duong_xong
                        ? t('baoTriSuaChua.lich.detail.xongNgay', { ngay: formatDate(p.ngay_bao_duong_xong) })
                        : t('baoTriSuaChua.lich.detail.chuaXong')}
                    </p>
                    <span className="text-sm font-semibold tabular-nums whitespace-nowrap">{formatCurrency(p.so_tien)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 mb-0 tabular-nums">
                    {[p.ma_phieu, getTrangThaiLabel(p.trang_thai, t), km(p.so_km ?? null), p.ten_nguoi_tao]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="text-sm mt-1.5 mb-0 break-words">{p.mo_ta}</p>
                </li>
              ))}
            </ul>
          )}
        </DetailSection>
      </div>
    </GenericDrawer>
  );
};

export default LichBaoDuongDrawer;
