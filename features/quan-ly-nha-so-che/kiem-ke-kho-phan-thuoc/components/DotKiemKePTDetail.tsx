import React, { useMemo, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ClipboardCheck,
  List,
  CheckCircle,
  Printer,
  Power,
  RefreshCw,
  FileText,
  Calendar,
  User,
  Warehouse,
  BarChart3,
  Package,
  CalendarClock,
} from 'lucide-react';
import GenericDrawer, { DRAWER_WIDTH_KIEM_KE_KHO } from '../../../../components/shared/GenericDrawer';
import DetailSection from '../../../../components/shared/DetailSection';
import DetailField from '../../../../components/shared/DetailField';
import DetailFieldGrid from '../../../../components/shared/DetailFieldGrid';
import DetailToolbar, { type DetailToolbarAction } from '../../../../components/shared/DetailToolbar';
import DetailDrawerFooter from '../../../../components/shared/DetailDrawerFooter';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import SubTableSearchBox from '../../../../components/shared/sub-table/SubTableSearchBox';
import Button from '../../../../components/ui/Button';
import { locChiTietKiemKe, timDongChuaKiemTiepTheo } from '../../../../lib/kiem-ke-chi-tiet';
import { formatDate, formatDateTimeShort, cn } from '../../../../lib/utils';
import { getStatusBadgeClass } from '../../../../lib/status-badge';
import { useAuthStore } from '../../../../store/useStore';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import {
  getTrangThaiDotLabelPT,
  TRANG_THAI_DOT_SEMANTIC_PT,
  KET_QUA_SEMANTIC_PT,
} from '../core/constants';
import { getPhieuKiemKePTPreviewUrl } from '../core/preview-url';
import { countPendingDieuChinhPT, getChiTietKiemKePTStats } from '../core/ket-qua';
import { coTheSuaChiTietPT, coTheChuyenTrangThaiDotPT, coTheSuaSoLuongSoPT } from '../core/quyen-sua-dot';
import { useKiemKeCapCaoPT } from '../hooks/use-kiem-ke-cap-cao';
import {
  useUpdateChiTietKetQuaPT,
  useCreateChiTietKiemKePT,
  useDeleteChiTietKiemKePT,
  useDieuChinhTonTheoKetQuaPT,
  useDieuChinhTonTheoDotPT,
  useCapNhatSoLuongSoTheoNgayPT,
} from '../hooks/use-kiem-ke-pt';
import NhapKetQuaKiemKePTDialog from './NhapKetQuaKiemKePTDialog';
import ThemDongKiemKePTDialog from './ThemDongKiemKePTDialog';
import ChiTietKiemKePTSubTable from './ChiTietKiemKePTSubTable';
import type { DotKiemKePT, ChiTietKiemKePT, ChiTietKiemKePTUpdate, KetQuaKiemKePT } from '../core/types';
import { useKhoBienThe } from '../../kho-bien-the/KhoBienTheProvider';

const KET_QUA_CHIPS: KetQuaKiemKePT[] = ['khop', 'thieu', 'thua', 'chua_kiem'];

interface Props {
  data: DotKiemKePT;
  chiTiet: ChiTietKiemKePT[];
  chiTietLoading: boolean;
  onClose: () => void;
  onEdit?: (item: DotKiemKePT) => void;
  onTaoDanhSach?: (id: string) => void;
  onHoanThanh?: (id: string) => void;
  onStatusChange?: (item: DotKiemKePT) => void;
  taoDanhSachLoading?: boolean;
  hoanThanhLoading?: boolean;
  /** Quyền module — thêm dòng / nhập kết quả / điều chỉnh tồn. */
  canUpdate?: boolean;
  /** Quyền module — xoá dòng. */
  canDelete?: boolean;
}

const DotKiemKePTDetail: React.FC<Props> = ({
  data,
  chiTiet,
  chiTietLoading,
  onClose,
  onEdit,
  onTaoDanhSach,
  onHoanThanh,
  onStatusChange,
  taoDanhSachLoading,
  hoanThanhLoading,
  canUpdate = false,
  canDelete = false,
}) => {
  const bt = useKhoBienThe();
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const currentUserId = useAuthStore((s) => s.user?.id ?? '');
  const [nhapKetQuaRow, setNhapKetQuaRow] = useState<ChiTietKiemKePT | null>(null);
  const [showThemDong, setShowThemDong] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [ketQuaFilter, setKetQuaFilter] = useState<KetQuaKiemKePT | null>(null);

  const updateKetQuaMutation = useUpdateChiTietKetQuaPT(() => setNhapKetQuaRow(null));
  const createChiTietMutation = useCreateChiTietKiemKePT(data.id, () => setShowThemDong(false));
  const deleteChiTietMutation = useDeleteChiTietKiemKePT();
  const dieuChinhRowMutation = useDieuChinhTonTheoKetQuaPT();
  const dieuChinhDotMutation = useDieuChinhTonTheoDotPT(data.id);
  const layLaiSoMutation = useCapNhatSoLuongSoTheoNgayPT(data.id);

  const isDangKiemKe = data.trang_thai === 'dang_kiem_ke';
  // Đợt đã chốt sổ chỉ cấp cao mới sửa được — cùng luật với service.
  const capCao = useKiemKeCapCaoPT();
  const coTheSuaDongTheoDot = coTheSuaChiTietPT(data.trang_thai, capCao);
  const canEditLines = canUpdate && coTheSuaDongTheoDot;
  const canChangeStatus = coTheChuyenTrangThaiDotPT(capCao);

  const stats = useMemo(() => getChiTietKiemKePTStats(chiTiet), [chiTiet]);
  const pendingDieuChinhCount = useMemo(
    () => countPendingDieuChinhPT(chiTiet, data.trang_thai),
    [chiTiet, data.trang_thai]
  );

  const visibleChiTiet = useMemo(
    () => locChiTietKiemKe(chiTiet, { q: searchQ, ketQua: ketQuaFilter }),
    [chiTiet, searchQ, ketQuaFilter]
  );
  // "Lưu & dòng tiếp" đi theo đúng thứ tự + bộ lọc đang hiển thị.
  const nextRow = useMemo(
    () => (nhapKetQuaRow ? timDongChuaKiemTiepTheo(visibleChiTiet, nhapKetQuaRow.id) : null),
    [visibleChiTiet, nhapKetQuaRow]
  );

  const handleNhapKetQuaSave = useCallback(
    (payload: ChiTietKiemKePTUpdate, next: boolean) => {
      if (!nhapKetQuaRow || !currentUserId) return;
      const nextTarget = next ? nextRow : null;
      updateKetQuaMutation.mutate(
        {
          id_chi_tiet: nhapKetQuaRow.id,
          data: payload,
          id_nguoi_kiem: currentUserId,
        },
        // Hook đã đóng dialog ở onSuccess của nó; mở lại ngay với dòng kế tiếp.
        { onSuccess: () => { if (nextTarget) setNhapKetQuaRow(nextTarget); } }
      );
    },
    [nhapKetQuaRow, currentUserId, updateKetQuaMutation, nextRow]
  );

  const handleDieuChinhDotClick = useCallback(() => {
    confirm({
      title: t('kiemKeKhoPT.confirm.dieuChinhDotTitle'),
      message: t('kiemKeKhoPT.confirm.dieuChinhDotMessage', { count: pendingDieuChinhCount }),
      variant: 'warning',
      onConfirm: () => {
        void dieuChinhDotMutation.mutateAsync();
      },
    });
  }, [confirm, t, pendingDieuChinhCount, dieuChinhDotMutation]);

  const handleDieuChinhRow = useCallback(
    (id: string) => {
      confirm({
        title: t('kiemKeKhoPT.confirm.dieuChinhRowTitle'),
        message: t('kiemKeKhoPT.confirm.dieuChinhRowMessage'),
        variant: 'warning',
        onConfirm: () => {
          void dieuChinhRowMutation.mutateAsync(id);
        },
      });
    },
    [confirm, t, dieuChinhRowMutation]
  );

  const handleLayLaiSoClick = useCallback(() => {
    confirm({
      title: t('kiemKeKhoPT.confirm.layLaiSoTitle'),
      message: t('kiemKeKhoPT.confirm.layLaiSoMessage', { ngay: formatDate(data.ngay_bat_dau) }),
      variant: 'warning',
      onConfirm: () => {
        void layLaiSoMutation.mutateAsync();
      },
    });
  }, [confirm, t, data.ngay_bat_dau, layLaiSoMutation]);

  // Hoàn thành = chốt sổ: sau đó người thường không sửa được nữa → hỏi trước, nhắc số dòng chưa kiểm.
  const handleHoanThanhClick = useCallback(() => {
    if (!onHoanThanh) return;
    confirm({
      title: t('kiemKeKhoPT.confirm.hoanThanhTitle'),
      message:
        stats.chuaKiem > 0
          ? t('kiemKeKhoPT.confirm.hoanThanhMessageConChuaKiem', { ma: data.ma_dot, count: stats.chuaKiem })
          : t('kiemKeKhoPT.confirm.hoanThanhMessage', { ma: data.ma_dot }),
      variant: 'warning',
      confirmText: t('kiemKeKhoPT.hoanThanh'),
      onConfirm: () => onHoanThanh(data.id),
    });
  }, [confirm, t, onHoanThanh, stats.chuaKiem, data.id, data.ma_dot]);

  const toolbarActions: DetailToolbarAction[] = useMemo(() => {
    const actions: DetailToolbarAction[] = [
      {
        label: t('kiemKeKhoPT.printPhieu'),
        icon: <Printer size={16} />,
        onClick: () => window.open(getPhieuKiemKePTPreviewUrl(bt, data.id), '_blank', 'noopener,noreferrer'),
        variant: 'primary',
      },
    ];
    if (canUpdate && isDangKiemKe && pendingDieuChinhCount > 0) {
      actions.push({
        label: t('kiemKeKhoPT.dieuChinhTonDot'),
        icon: <RefreshCw size={16} />,
        onClick: handleDieuChinhDotClick,
        variant: 'secondary',
        disabled: dieuChinhDotMutation.isPending,
      });
    }
    if (canEditLines && chiTiet.length > 0) {
      actions.push({
        label: t('kiemKeKhoPT.layLaiSo'),
        icon: <CalendarClock size={16} />,
        onClick: handleLayLaiSoClick,
        variant: 'secondary',
        disabled: layLaiSoMutation.isPending,
      });
    }
    if (canEditLines && onTaoDanhSach) {
      actions.push({
        label: t('kiemKeKhoPT.taoDanhSach'),
        icon: <List size={16} />,
        onClick: () => onTaoDanhSach(data.id),
        variant: 'success',
        disabled: taoDanhSachLoading,
      });
    }
    if (isDangKiemKe && onHoanThanh) {
      actions.push({
        label: t('kiemKeKhoPT.hoanThanh'),
        icon: <CheckCircle size={16} />,
        onClick: handleHoanThanhClick,
        variant: 'success',
        disabled: hoanThanhLoading,
      });
    }
    if (onStatusChange && canChangeStatus) {
      actions.push({
        label: t('kiemKeKhoPT.changeStatus'),
        icon: <Power size={16} />,
        onClick: () => onStatusChange(data),
        variant: 'info',
      });
    }
    return actions;
  }, [
    bt,
    data,
    canEditLines,
    canUpdate,
    canChangeStatus,
    isDangKiemKe,
    pendingDieuChinhCount,
    handleDieuChinhDotClick,
    chiTiet.length,
    handleLayLaiSoClick,
    layLaiSoMutation.isPending,
    onTaoDanhSach,
    onHoanThanh,
    handleHoanThanhClick,
    onStatusChange,
    taoDanhSachLoading,
    hoanThanhLoading,
    dieuChinhDotMutation,
    t,
  ]);

  return (
    <GenericDrawer
      title={t('kiemKeKhoPT.detail.title')}
      subtitle={data.ma_dot}
      icon={<ClipboardCheck size={18} />}
      onClose={onClose}
      maxWidthClass={DRAWER_WIDTH_KIEM_KE_KHO}
      footer={
        <DetailDrawerFooter
          onClose={onClose}
          canUpdate={canEditLines}
          onEdit={onEdit ? () => onEdit(data) : undefined}
        />
      }
    >
      <div className="space-y-5">
        <div className="bg-card p-4 rounded-xl border border-border/50 shadow-sm flex items-center gap-4">
          <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-white shadow-primary/20 shadow-lg shrink-0">
            <ClipboardCheck size={24} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-foreground leading-tight truncate">{data.ma_dot}</h2>
            <p className="text-body-sm text-muted-foreground mt-0.5 line-clamp-1">{data.ten_dot}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border',
                  getStatusBadgeClass(TRANG_THAI_DOT_SEMANTIC_PT[data.trang_thai])
                )}
              >
                {getTrangThaiDotLabelPT(data.trang_thai, t)}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border tabular-nums">
                {formatDate(data.ngay_bat_dau)} – {formatDate(data.ngay_ket_thuc)}
              </span>
            </div>
          </div>
        </div>

        {toolbarActions.length > 0 && (
          <DetailToolbar actions={toolbarActions} className="bg-card rounded-xl border border-border" />
        )}

        <DetailSection title={t('kiemKeKhoPT.detail.basicInfo')} icon={<ClipboardCheck size={14} />} variant="primary">
          <DetailFieldGrid>
            <DetailField label={t('kiemKeKhoPT.store.maDotCol')} value={data.ma_dot} icon={<FileText size={12} />} />
            <DetailField label={t('kiemKeKhoPT.store.tenDotCol')} value={data.ten_dot} icon={<FileText size={12} />} />
            <DetailField
              label={t('kiemKeKhoPT.store.trangThaiCol')}
              value={getTrangThaiDotLabelPT(data.trang_thai, t)}
              icon={<CheckCircle size={12} />}
            />
            <DetailField
              label={t('kiemKeKhoPT.store.ngayBatDauCol')}
              value={formatDate(data.ngay_bat_dau)}
              icon={<Calendar size={12} />}
            />
            <DetailField
              label={t('kiemKeKhoPT.store.ngayKetThucCol')}
              value={formatDate(data.ngay_ket_thuc)}
              icon={<Calendar size={12} />}
            />
            <DetailField
              label={t('kiemKeKhoPT.store.soKhoCol')}
              value={String(data.id_kho?.length ?? 0)}
              icon={<Warehouse size={12} />}
            />
            <DetailField
              label={t('kiemKeKhoPT.store.nguoiTaoCol')}
              value={data.ten_nguoi_tao || data.ma_nguoi_tao || '—'}
              icon={<User size={12} />}
            />
            <DetailField
              label={t('kiemKeKhoPT.store.nguoiPhuTrachCol')}
              value={data.ten_nguoi_phu_trach || data.ma_nguoi_phu_trach || '—'}
              icon={<User size={12} />}
            />
            <DetailField
              label={t('kiemKeKhoPT.store.ghiChuCol')}
              value={data.ghi_chu ?? '—'}
              icon={<FileText size={12} />}
              className="col-span-1 sm:col-span-2 lg:col-span-3"
            />
          </DetailFieldGrid>
        </DetailSection>

        {chiTiet.length > 0 && (
          <DetailSection title={t('kiemKeKhoPT.detail.progress')} icon={<BarChart3 size={14} />} variant="secondary">
            <div className="flex flex-wrap gap-2">
              {/* Chip bấm được = lọc bảng bên dưới; số đếm luôn tính trên toàn bộ dòng. */}
              <button
                type="button"
                onClick={() => setKetQuaFilter(null)}
                aria-pressed={ketQuaFilter == null}
                className={cn(
                  'inline-flex items-center min-h-[36px] sm:min-h-0 px-3 py-1 rounded-full text-xs font-medium border tabular-nums transition-all bg-primary/10 text-primary border-primary/20',
                  ketQuaFilter == null && 'ring-2 ring-primary/40 ring-offset-1 ring-offset-card'
                )}
              >
                {t('kiemKeKhoPT.detail.tongDong')}: {stats.total}
              </button>
              {KET_QUA_CHIPS.map((key) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setKetQuaFilter((cur) => (cur === key ? null : key))}
                  aria-pressed={ketQuaFilter === key}
                  className={cn(
                    'inline-flex items-center min-h-[36px] sm:min-h-0 px-3 py-1 rounded-full text-xs font-medium border tabular-nums transition-all',
                    getStatusBadgeClass(KET_QUA_SEMANTIC_PT[key]),
                    ketQuaFilter === key ? 'ring-2 ring-primary/40 ring-offset-1 ring-offset-card' : 'hover:opacity-80'
                  )}
                >
                  {t(`kiemKeKhoPT.ketQua.${key}`)}:{' '}
                  {key === 'khop' ? stats.khop : key === 'thieu' ? stats.thieu : key === 'thua' ? stats.thua : stats.chuaKiem}
                </button>
              ))}
            </div>
          </DetailSection>
        )}

        <GenericSubTableSection
          title={t('kiemKeKhoPT.detail.lines')}
          icon={<Package size={14} className="text-primary" />}
          count={chiTiet.length}
          addLabel={canEditLines ? t('kiemKeKhoPT.detail.addLine') : undefined}
          onAdd={canEditLines ? () => setShowThemDong(true) : undefined}
          loading={chiTietLoading}
          loadingText={t('kiemKeKhoPT.loading')}
          emptyTitle={t('kiemKeKhoPT.chiTietEmpty')}
          emptyDescription={t('kiemKeKhoPT.chiTietEmptyHint')}
          contentMode="raw"
        >
          {chiTiet.length > 0 && (
            <div className="space-y-2.5">
              <SubTableSearchBox
                value={searchQ}
                onChange={setSearchQ}
                shown={visibleChiTiet.length}
                total={chiTiet.length}
              />
              <ChiTietKiemKePTSubTable
                data={visibleChiTiet}
                trangThaiDot={data.trang_thai}
                capCao={capCao}
                canUpdate={canUpdate}
                canDelete={canDelete}
                onNhapKetQua={(item) => setNhapKetQuaRow(item)}
                onDieuChinh={handleDieuChinhRow}
                activeRowId={nhapKetQuaRow?.id}
                emptyContent={
                  <div className="py-8 px-4 text-center space-y-3">
                    <p className="text-sm text-muted-foreground">{t('shared.subTable.noMatch')}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearchQ('');
                        setKetQuaFilter(null);
                      }}
                    >
                      {t('common.clearFilter')}
                    </Button>
                  </div>
                }
                onDelete={(item) => {
                  confirm({
                    title: t('kiemKeKhoPT.table.xoaDong'),
                    message: item.id_phieu_kho_dieu_chinh
                      ? t('kiemKeKhoPT.detail.deleteAdjustedLineConfirm')
                      : t('kiemKeKhoPT.detail.deleteLineConfirm'),
                    variant: 'danger',
                    confirmText: t('common.delete'),
                    onConfirm: () => deleteChiTietMutation.mutateAsync(item.id),
                  });
                }}
                dieuChinhLoading={dieuChinhRowMutation.isPending}
                nhapKetQuaLoading={updateKetQuaMutation.isPending}
                deleteLoading={deleteChiTietMutation.isPending}
              />
            </div>
          )}
        </GenericSubTableSection>

        <DetailSection title={t('kiemKeKhoPT.detail.systemInfo')} icon={<Calendar size={14} />} variant="secondary">
          <DetailFieldGrid>
            <DetailField
              label={t('kiemKeKhoPT.store.createdAtCol')}
              value={formatDateTimeShort(data.tg_tao)}
              icon={<Calendar size={12} />}
            />
            <DetailField
              label={t('kiemKeKhoPT.store.updatedCol')}
              value={formatDateTimeShort(data.tg_cap_nhat)}
              icon={<Calendar size={12} />}
            />
          </DetailFieldGrid>
        </DetailSection>
      </div>

      <NhapKetQuaKiemKePTDialog
        open={nhapKetQuaRow != null}
        row={nhapKetQuaRow}
        onClose={() => setNhapKetQuaRow(null)}
        onSave={handleNhapKetQuaSave}
        hasNext={nextRow != null}
        isLoading={updateKetQuaMutation.isPending}
        canEditSo={nhapKetQuaRow != null && coTheSuaSoLuongSoPT(nhapKetQuaRow, data, currentUserId, capCao)}
        ngaySo={data.ngay_bat_dau}
      />

      <ThemDongKiemKePTDialog
        open={showThemDong}
        onClose={() => setShowThemDong(false)}
        onConfirm={(id_kho_list, id_hang_hoa) =>
          createChiTietMutation.mutate({ id_kho_list, id_hang_hoa })
        }
        isLoading={createChiTietMutation.isPending}
        idKhoOfDot={data.id_kho ?? []}
        chiTiet={chiTiet}
      />
    </GenericDrawer>
  );
};

export default DotKiemKePTDetail;
