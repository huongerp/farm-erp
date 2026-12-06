import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Package } from 'lucide-react';
import { usePhieuInPeriod } from '../hooks/use-bao-cao-nxt';
import { usePhieuKhoById } from '../../phieu-kho/hooks/use-phieu-kho';
import type { NXTReportFilters } from '../core/types';
import type { LoaiPhieuKho, TrangThaiPhieuKho } from '../../phieu-kho/core/types';
import { getTrangThaiPhieuBadgeClass, trangThaiToI18nKey } from '../../phieu-kho/core/constants';
import Button from '../../../../components/ui/Button';
import GenericDrawer, { DRAWER_WIDTH_DETAIL } from '../../../../components/shared/GenericDrawer';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import EmptyState from '../../../../components/shared/EmptyState';
import { BTN_CLOSE } from '../../../../lib/button-labels';
import { cn } from '../../../../lib/utils';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { ReportTable } from '../../../../components/shared/ReportTable';

type PhieuRow = NonNullable<ReturnType<typeof usePhieuInPeriod>['data']>[number];
const TH = 'font-semibold text-foreground/90 whitespace-nowrap';
type ChiTietRow = NonNullable<NonNullable<ReturnType<typeof usePhieuKhoById>['data']>['chi_tiet']>[number];

function LoaiBadge({ loai }: { loai: LoaiPhieuKho }) {
  const { t } = useTranslation();
  const label = loai === 'nhập' ? t('baoCaonhapXuatTon.loaiNhap') : loai === 'xuất' ? t('baoCaonhapXuatTon.loaiXuat') : t('baoCaonhapXuatTon.loaiChuyen');
  const cls =
    loai === 'nhập'
      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
      : loai === 'xuất'
        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
        : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
  return (
    <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-medium border', cls)}>
      {label}
    </span>
  );
}

function TrangThaiBadge({ status }: { status: TrangThaiPhieuKho }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex px-2 py-0.5 rounded-full text-xs font-medium border',
        getTrangThaiPhieuBadgeClass(status),
      )}
    >
      {t(`phieuKho.status.${trangThaiToI18nKey(status)}`)}
    </span>
  );
}

function PhieuDetailDrawer({
  phieuId,
  onClose,
}: {
  phieuId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data: phieu, isLoading } = usePhieuKhoById(phieuId);

  return (
    <GenericDrawer
      title={t('baoCaonhapXuatTon.viewDetail')}
      subtitle={phieu?.so_phieu ?? ''}
      icon={<FileText size={18} />}
      onClose={onClose}
      maxWidthClass={DRAWER_WIDTH_DETAIL}
      footer={
        <div className="flex justify-start w-full">
          <Button variant="outline" size="sm" onClick={onClose} className="border-border">
            {BTN_CLOSE()}
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <LoadingSpinnerWithText text={t('baoCaonhapXuatTon.loading')} />
      ) : !phieu ? (
        <p className="text-sm text-muted-foreground">{t('common.error')}</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">{t('baoCaonhapXuatTon.chiTiet.soPhieu')}</p>
              <p className="font-medium">{phieu.so_phieu}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('baoCaonhapXuatTon.chiTiet.ngay')}</p>
              <p className="font-medium">{phieu.ngay}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('baoCaonhapXuatTon.chiTiet.loai')}</p>
              <LoaiBadge loai={phieu.loai} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('baoCaonhapXuatTon.chiTiet.kho')}</p>
              <p className="font-medium">{phieu.ten_kho ?? '—'}</p>
            </div>
            {phieu.loai === 'chuyển' && (
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">{t('baoCaonhapXuatTon.chiTiet.khoDen')}</p>
                <p className="font-medium">{phieu.ten_kho_den ?? '—'}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground">{t('baoCaonhapXuatTon.chiTiet.trangThai')}</p>
              <TrangThaiBadge status={phieu.trang_thai} />
            </div>
            {phieu.mo_ta && (
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">{t('baoCaonhapXuatTon.chiTiet.moTa')}</p>
                <p className="font-medium">{phieu.mo_ta}</p>
              </div>
            )}
          </div>
          {(phieu.chi_tiet?.length ?? 0) > 0 && (
            <div className="rounded-xl border border-border overflow-hidden">
              <div className="px-3 py-2 bg-muted/50 border-b border-border flex items-center gap-2">
                <Package size={14} />
                <span className="text-sm font-medium">{t('baoCaonhapXuatTon.chiTiet.bangHangHoa')}</span>
              </div>
              <ReportTable
                columns={[
                  { id: 'ma', header: t('baoCaonhapXuatTon.byProduct.maHang'), headerClassName: 'font-semibold text-xs', className: 'font-mono text-xs', cell: (ct: ChiTietRow) => ct.ma_hang ?? '—', hideInCard: true },
                  { id: 'ten', header: t('baoCaonhapXuatTon.byProduct.tenHang'), headerClassName: 'font-semibold text-xs', cell: (ct: ChiTietRow) => ct.ten_hang ?? '—', hideInCard: true },
                  { id: 'sl', header: t('baoCaonhapXuatTon.tonThoiDiem.soLuong'), align: 'right', headerClassName: 'font-semibold text-xs', className: 'tabular-nums', cell: (ct: ChiTietRow) => ct.so_luong.toLocaleString('vi-VN') },
                  { id: 'dvt', header: t('baoCaonhapXuatTon.byProduct.donViTinh'), headerClassName: 'font-semibold text-xs', className: 'text-muted-foreground', cell: (ct: ChiTietRow) => ct.don_vi_tinh ?? '—' },
                ]}
                rows={phieu.chi_tiet!}
                getRowKey={(ct) => ct.id}
                mobileMode="cards"
                cardTitle={(ct) => ct.ten_hang ?? '—'}
                cardSubtitle={(ct) => ct.ma_hang}
                className="w-full text-sm"
                cellPadding="px-3 py-2"
                headerRowClassName="text-foreground"
                tbodyClassName="divide-y-0"
                rowClassName={() => 'border-b border-border/60 hover:bg-transparent'}
              />
            </div>
          )}
        </div>
      )}
    </GenericDrawer>
  );
}

interface ChiTietPhieuTabProps {
  filters: NXTReportFilters | null;
}

const ChiTietPhieuTab: React.FC<ChiTietPhieuTabProps> = ({ filters }) => {
  const { t } = useTranslation();
  const [viewingId, setViewingId] = useState<string | null>(null);
  const { data: phieuList = [], isLoading, isError } = usePhieuInPeriod(filters);
  const isMobile = useIsMobile();

  if (isError) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <p className="text-sm text-destructive">{t('common.error') || 'Có lỗi khi tải dữ liệu.'}</p>
      </div>
    );
  }

  if (!filters?.dateFrom || !filters?.dateTo) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <EmptyState
          title={t('baoCaonhapXuatTon.selectPeriod')}
          description={t('baoCaonhapXuatTon.emptyHint')}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <LoadingSpinnerWithText text={t('baoCaonhapXuatTon.loading')} centered />
      </div>
    );
  }

  if (phieuList.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <EmptyState
          title={t('baoCaonhapXuatTon.empty')}
          description={t('baoCaonhapXuatTon.emptyHint')}
          icon={<FileText size={48} className="text-muted-foreground/30" />}
        />
      </div>
    );
  }

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        <div className="p-3 sm:p-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            {t('baoCaonhapXuatTon.summary.soPhieu')}: <span className="font-semibold text-foreground">{phieuList.length}</span>
          </p>
          <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
          <ReportTable
            columns={[
              { id: 'so', header: t('baoCaonhapXuatTon.chiTiet.soPhieu'), headerClassName: TH, className: 'font-mono text-xs', cell: (p: PhieuRow) => p.so_phieu, hideInCard: true },
              { id: 'ngay', header: t('baoCaonhapXuatTon.chiTiet.ngay'), headerClassName: TH, cell: (p: PhieuRow) => p.ngay },
              { id: 'loai', header: t('baoCaonhapXuatTon.chiTiet.loai'), headerClassName: TH, cell: (p: PhieuRow) => <LoaiBadge loai={p.loai} /> },
              { id: 'kho', header: t('baoCaonhapXuatTon.chiTiet.kho'), headerClassName: TH, className: 'text-muted-foreground', cell: (p: PhieuRow) => p.ten_kho ?? '—' },
              { id: 'khoDen', header: t('baoCaonhapXuatTon.chiTiet.khoDen'), headerClassName: TH, className: 'text-muted-foreground', cell: (p: PhieuRow) => (p.loai === 'chuyển' ? (p.ten_kho_den ?? '—') : '—') },
              { id: 'tt', header: t('baoCaonhapXuatTon.chiTiet.trangThai'), headerClassName: TH, cell: (p: PhieuRow) => <TrangThaiBadge status={p.trang_thai} /> },
              { id: 'moTa', header: t('baoCaonhapXuatTon.chiTiet.moTa'), headerClassName: TH, className: 'text-muted-foreground max-w-[180px] truncate', cell: (p: PhieuRow) => p.mo_ta ?? '—' },
              {
                id: 'xem',
                header: t('baoCaonhapXuatTon.viewDetail'),
                headerClassName: TH,
                hideInCard: true,
                cell: (p: PhieuRow) => (
                  <button
                    type="button"
                    onClick={() => setViewingId(p.id)}
                    className="text-primary hover:underline text-xs font-medium"
                  >
                    {t('baoCaonhapXuatTon.viewDetail')}
                  </button>
                ),
              },
            ]}
            rows={phieuList}
            getRowKey={(p) => p.id}
            mobileMode="cards"
            cardTitle={(p) => <span className="font-mono">{p.so_phieu}</span>}
            onRowClick={isMobile ? (p) => setViewingId(p.id) : undefined}
            className="w-full text-sm"
            cellPadding="px-4 py-3"
            headerRowClassName="bg-muted/50"
            tbodyClassName="divide-y-0"
            rowClassName={() => 'border-b border-border/60 hover:bg-muted/40 transition-colors'}
          />
          </div>
        </div>
      </div>
      {viewingId && (
        <PhieuDetailDrawer phieuId={viewingId} onClose={() => setViewingId(null)} />
      )}
    </>
  );
};

export default ChiTietPhieuTab;
