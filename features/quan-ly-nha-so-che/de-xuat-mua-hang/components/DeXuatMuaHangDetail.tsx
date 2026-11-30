import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, Calendar, Warehouse, User, UserCheck, Package, CheckCircle, Printer, X, Copy, PackagePlus, Hourglass, ShoppingCart } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import DetailDrawerFooter from '../../../../components/shared/DetailDrawerFooter';
import Textarea from '../../../../components/ui/Textarea';
import type { DeXuatMuaHang, DeXuatMuaHangChiTiet } from '../core/types';
import type { TrangThaiDeXuatMuaHang } from '../core/constants';
import { useDaNhapTheoDeXuat } from '../../phieu-kho-phan-thuoc/hooks/use-phieu-kho-pt';
import PhieuKhoTheoDeXuatSection from '../../phieu-kho-phan-thuoc/components/shared/PhieuKhoTheoDeXuatSection';
import DonDatHangTheoDeXuatSection from '../../../mua-hang/don-dat-hang/components/shared/DonDatHangTheoDeXuatSection';
import { conHangChuaDu, tinhConLai } from '../../../../lib/thuc-hien-tung-phan';
import {
  TRANG_THAI_DA_DUYET,
  TRANG_THAI_DOI_DUYET,
  TRANG_THAI_KHONG_DUYET,
  getTrangThaiPhieuBadgeClass,
  isTrangThaiChoPheDuyet,
  trangThaiToI18nKey,
} from '../core/constants';
import TienDoMhBadge from './TienDoMhBadge';
import { cn, formatDateTimeShort, formatNumberVN } from '../../../../lib/utils';
import GenericDrawer, { DRAWER_WIDTH_DE_XUAT } from '../../../../components/shared/GenericDrawer';
import DetailToolbar, { type DetailToolbarAction } from '../../../../components/shared/DetailToolbar';
import DetailSection from '../../../../components/shared/DetailSection';
import DetailField from '../../../../components/shared/DetailField';
import DetailFieldGrid from '../../../../components/shared/DetailFieldGrid';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import SubTable, { type SubTableColumn } from '../../../../components/shared/sub-table/SubTable';
import ThuChiLienQuanSection from '../../../tai-chinh/thu-chi-quy/components/shared/ThuChiLienQuanSection';
import TraoDoiCell from '../../../../components/shared/trao-doi/TraoDoiCell';
import TraoDoiDialog from '../../../../components/shared/trao-doi/TraoDoiDialog';
import { useSuaTraoDoiChiTiet } from '../hooks/use-de-xuat-mua-hang';
import { useKhoBienThe } from '../../kho-bien-the/KhoBienTheProvider';
import { khoPreviewUrl } from '../../kho-bien-the/bien-the';


interface ApproveOptionProps {
  label: string;
  icon: React.ReactNode;
  iconWrapClass: string;
  buttonClass: string;
  onClick: () => void;
  className?: string;
}

const ApproveOption: React.FC<ApproveOptionProps> = ({
  label,
  icon,
  iconWrapClass,
  buttonClass,
  onClick,
  className,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'group flex flex-col items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-all',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'hover:shadow-sm active:scale-[0.98]',
      buttonClass,
      className,
    )}
  >
    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full', iconWrapClass)}>
      {icon}
    </span>
    <span className="text-xs font-medium leading-tight">{label}</span>
  </button>
);

export interface DeXuatMuaHangApprovePayload {
  trangThai: TrangThaiDeXuatMuaHang;
  ghiChu?: string;
}

interface Props {
  data: DeXuatMuaHang;
  onClose: () => void;
  onEdit?: (item: DeXuatMuaHang) => void;
  onDelete?: (id: string) => void;
  onCopy?: (item: DeXuatMuaHang) => void;
  onApprove?: (item: DeXuatMuaHang, payload: DeXuatMuaHangApprovePayload) => void;
  onPrint?: (item: DeXuatMuaHang) => void;
  /** Tạo phiếu kho nhập phân thuốc từ phiếu đã duyệt (chỉ truyền khi user có quyền tạo phiếu kho). */
  onCreatePhieuKho?: (item: DeXuatMuaHang) => void;
  /** Lập Đơn đặt hàng (PO) từ đề xuất — chỉ biến thể bật `taoPoTuDeXuat`. */
  onCreateDonDatHang?: (item: DeXuatMuaHang) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  showOverdueBadge?: boolean;
  /** Chi nhánh của kho nơi đề xuất — prefill khi tạo phiếu thu chi quỹ liên quan. */
  idChiNhanhNoiDeXuat?: string | null;
  /** Quản trị module / cấp bậc 1: sửa trao đổi từng dòng hàng; người khác chỉ xem. */
  coTheSuaTraoDoi?: boolean;
}

const DeXuatMuaHangDetail: React.FC<Props> = ({
  data,
  onClose,
  onEdit,
  onDelete,
  onCopy,
  onApprove,
  onPrint,
  onCreatePhieuKho,
  onCreateDonDatHang,
  canEdit = true,
  canDelete = true,
  showOverdueBadge = false,
  coTheSuaTraoDoi = false,
  idChiNhanhNoiDeXuat,
}) => {
  const bt = useKhoBienThe();
  const { t } = useTranslation();
  const canApprove = isTrangThaiChoPheDuyet(data.trang_thai) && !!onApprove;
  const daDuyet = data.trang_thai === TRANG_THAI_DA_DUYET;
  const canCreatePhieuKho = daDuyet && !!onCreatePhieuKho;
  const canCreateDonDatHang = daDuyet && bt.taoPoTuDeXuat && !!onCreateDonDatHang;
  // Nhập kho từng phần: được tạo nhiều phiếu, chỉ khoá nút khi mọi hàng đã nhập đủ số lượng.
  const daNhapQuery = useDaNhapTheoDeXuat(daDuyet ? data.id : undefined);
  const conLaiTheoHang = useMemo(
    () => (daNhapQuery.data ? new Map(tinhConLai(data.chi_tiet, daNhapQuery.data).map((r) => [r.id_hang_hoa, r])) : null),
    [data.chi_tiet, daNhapQuery.data]
  );
  const daNhapDu = !!conLaiTheoHang && conLaiTheoHang.size > 0 && !conHangChuaDu([...conLaiTheoHang.values()]);
  const [showApprovePopup, setShowApprovePopup] = useState(false);
  const [traoDoiDong, setTraoDoiDong] = useState<DeXuatMuaHangChiTiet | null>(null);
  const suaTraoDoi = useSuaTraoDoiChiTiet(() => setTraoDoiDong(null));
  const [approveGhiChu, setApproveGhiChu] = useState('');

  const submitApprove = (trangThai: TrangThaiDeXuatMuaHang) => {
    onApprove?.(data, { trangThai, ghiChu: approveGhiChu.trim() || undefined });
    setShowApprovePopup(false);
    setApproveGhiChu('');
  };

  const toolbarActions: DetailToolbarAction[] = useMemo(
    () => [
      ...(canApprove
        ? [
            {
              label: t('deXuatMuaHang.detail.toolbar.approve'),
              icon: <CheckCircle size={16} />,
              onClick: () => setShowApprovePopup(true),
              variant: 'success' as const,
            },
          ]
        : []),
      ...(onCopy
        ? [
            {
              label: t('deXuatMuaHang.detail.toolbar.copy'),
              icon: <Copy size={16} />,
              onClick: () => { onCopy(data); onClose(); },
            },
          ]
        : []),
      ...(canCreatePhieuKho
        ? [
            {
              label: daNhapDu ? t('common.tungPhan.daNhapDu') : t('deXuatMuaHang.detail.toolbar.createPhieuKho'),
              icon: <PackagePlus size={16} />,
              onClick: () => onCreatePhieuKho?.(data),
              disabled: daNhapDu || !conLaiTheoHang,
            },
          ]
        : []),
      ...(canCreateDonDatHang
        ? [
            {
              label: t('deXuatMuaHang.detail.toolbar.createDonDatHang'),
              icon: <ShoppingCart size={16} />,
              onClick: () => onCreateDonDatHang?.(data),
            },
          ]
        : []),
      {
        label: t('deXuatMuaHang.detail.toolbar.print'),
        icon: <Printer size={16} />,
        onClick: () => {
          if (onPrint) onPrint(data);
          else window.open(khoPreviewUrl(bt, 'de-xuat-mua-hang', data.id), '_blank', 'noopener,noreferrer');
        },
        variant: 'primary' as const,
      },
    ],
    [bt, canApprove, canCreatePhieuKho, canCreateDonDatHang, conLaiTheoHang, daNhapDu, data, onCopy, onClose, onPrint, onCreatePhieuKho, onCreateDonDatHang, t, setShowApprovePopup]
  );

  const statusLabel = t(`deXuatMuaHang.status.${trangThaiToI18nKey(data.trang_thai)}`);

  const renderFooter = (
    <DetailDrawerFooter
      onClose={onClose}
      canUpdate={canEdit}
      canDelete={canDelete}
      onEdit={() => { onEdit?.(data); onClose(); }}
      onDelete={() => { onDelete?.(data.id); onClose(); }}
    />
  );

  const chiTietColumns: SubTableColumn[] = [
    { id: 'ten_hang', label: t('deXuatMuaHang.form.itemName'), width: 260, minWidth: 160, sticky: true, mobile: 'title' },
    { id: 'ma_hang', label: t('deXuatMuaHang.form.itemCode'), width: 130, minWidth: 90, mobile: 'hidden' },
    { id: 'so_luong', label: t('deXuatMuaHang.form.quantity'), width: 120, minWidth: 80, align: 'right' },
    { id: 'don_vi_tinh', label: t('deXuatMuaHang.form.unit'), width: 90, minWidth: 56 },
    ...(conLaiTheoHang
      ? [{ id: 'da_nhap', label: t('common.tungPhan.daNhap'), width: 110, minWidth: 80, align: 'right' as const }]
      : []),
    { id: 'tien_do', label: t('deXuatMuaHang.form.tienDoMh'), width: 150, minWidth: 100, mobile: 'badge' },
    { id: 'thong_so', label: t('deXuatMuaHang.form.specs'), width: 220, minWidth: 120, mobile: 'full' },
    { id: 'trao_doi', label: t('common.traoDoi.col'), width: 280, minWidth: 160, mobile: 'full' },
    { id: 'ghi_chu', label: t('deXuatMuaHang.form.note'), width: 220, minWidth: 120, mobile: 'full' },
  ];

  const renderChiTietCell = (colId: string, ct: DeXuatMuaHangChiTiet) => {
    switch (colId) {
      case 'ten_hang':
        return (
          <>
            <span className="text-body-sm font-medium text-foreground">{ct.ten_hang ?? '—'}</span>
            {/* Mobile ẩn cột Mã → hiện mã ngay dưới tên. */}
            {ct.ma_hang && <span className="md:hidden block text-caption text-muted-foreground font-mono">{ct.ma_hang}</span>}
          </>
        );
      case 'ma_hang':
        return <span className="font-mono text-xs">{ct.ma_hang ?? '—'}</span>;
      case 'so_luong':
        return <span className="tabular-nums font-medium">{formatNumberVN(ct.so_luong)}</span>;
      case 'don_vi_tinh':
        return <span className="text-xs text-muted-foreground">{ct.don_vi_tinh ?? '—'}</span>;
      case 'da_nhap': {
        // Hàng lặp nhiều dòng thì số đã nhập / SL là tổng theo hàng.
        const r = conLaiTheoHang?.get(String(ct.id_hang_hoa));
        if (!r) return <span className="text-xs text-muted-foreground">—</span>;
        return (
          <span
            className={cn(
              'tabular-nums text-xs font-medium',
              r.con_lai <= 0 ? 'text-emerald-600 dark:text-emerald-400' : r.da_thuc_hien > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'
            )}
          >
            {formatNumberVN(r.da_thuc_hien)}/{formatNumberVN(r.so_luong_nguon)}
          </span>
        );
      }
      case 'tien_do':
        return ct.ten_tien_do_mh ? (
          <TienDoMhBadge ten={ct.ten_tien_do_mh} id={ct.id_tien_do_mh} />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        );
      case 'thong_so':
        return <span className="text-xs text-muted-foreground whitespace-pre-line">{ct.thong_so || '—'}</span>;
      case 'trao_doi':
        return <TraoDoiCell traoDoi={ct.trao_doi} coTheSua={coTheSuaTraoDoi} onMo={() => setTraoDoiDong(ct)} />;
      case 'ghi_chu':
        return <span className="text-xs text-muted-foreground whitespace-pre-line">{ct.ghi_chu || '—'}</span>;
      default:
        return null;
    }
  };

  return (
    <>
    <GenericDrawer
      title={t('deXuatMuaHang.detail.title')}
      subtitle={[data.so_phieu, data.ten_nguoi_de_xuat].filter(Boolean).join(' · ')}
      icon={<FileText size={18} />}
      onClose={onClose}
      footer={renderFooter}
      maxWidthClass={DRAWER_WIDTH_DE_XUAT}
    >
      <div className="space-y-5">
        <div className="bg-card p-4 rounded-xl border border-border/50 shadow-sm flex items-center gap-4">
          <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-white shadow-primary/20 shadow-lg shrink-0">
            <FileText size={24} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-foreground leading-tight truncate">{data.so_phieu}</h2>
            <p className="text-body-sm text-muted-foreground mt-0.5">{data.ngay}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border',
                  getTrangThaiPhieuBadgeClass(data.trang_thai),
                )}
              >
                {statusLabel}
              </span>
              {showOverdueBadge && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                  {t('deXuatMuaHang.overdueWarning')}
                </span>
              )}
            </div>
          </div>
        </div>

        <DetailToolbar actions={toolbarActions} className="bg-card rounded-xl border border-border" />

        <DetailSection title={t('deXuatMuaHang.detail.basicInfo')} icon={<FileText size={14} />} variant="primary">
          <DetailFieldGrid>
            <DetailField label={t('deXuatMuaHang.form.code')} value={data.so_phieu} icon={<FileText size={12} />} />
            <DetailField label={t('deXuatMuaHang.form.date')} value={data.ngay} icon={<Calendar size={12} />} />
            <DetailField
              label={t('deXuatMuaHang.form.requiredDate')}
              value={data.ngay_can}
              icon={<Calendar size={12} />}
            />
            <DetailField
              label={t('deXuatMuaHang.form.place')}
              value={data.ten_noi_de_xuat ?? '—'}
              icon={<Warehouse size={12} />}
            />
            <DetailField
              label={t('deXuatMuaHang.form.requester')}
              value={data.ten_nguoi_de_xuat ?? '—'}
              icon={<User size={12} />}
            />
            <DetailField
              label={t('deXuatMuaHang.form.approver')}
              value={data.ten_nguoi_duyet ?? '—'}
              icon={<UserCheck size={12} />}
            />
            <DetailField
              label={t('deXuatMuaHang.form.notes')}
              value={data.ghi_chu ?? '—'}
              icon={<FileText size={12} />}
              className="col-span-1 sm:col-span-2"
            />
          </DetailFieldGrid>
        </DetailSection>

        <GenericSubTableSection
          title={t('deXuatMuaHang.form.itemsSection')}
          icon={<Package size={14} className="text-primary" />}
          count={data.chi_tiet?.length ?? 0}
          emptyTitle={t('deXuatMuaHang.form.noItems')}
          emptyDescription={t('deXuatMuaHang.form.noItemsHint')}
          contentMode="raw"
        >
          {data.chi_tiet && data.chi_tiet.length > 0 && (
            <SubTable
              tableKey="de-xuat-mua-hang.detail"
              columns={chiTietColumns}
              rows={data.chi_tiet}
              keyExtractor={(ct) => ct.id}
              renderCell={renderChiTietCell}
            />
          )}
        </GenericSubTableSection>

        <PhieuKhoTheoDeXuatSection idDeXuat={data.id} />

        {bt.taoPoTuDeXuat && (
          <DonDatHangTheoDeXuatSection
            idPhieuDeXuat={data.id}
            nguon="nsc"
            onAdd={canCreateDonDatHang ? () => onCreateDonDatHang?.(data) : undefined}
          />
        )}

        <ThuChiLienQuanSection
          loaiChungTu={bt.nguonThuChi}
          idChungTu={data.id}
          soChungTu={data.so_phieu}
          idChiNhanhMacDinh={idChiNhanhNoiDeXuat ?? null}
          ngayMacDinh={data.ngay}
          dienGiaiMacDinh={`${t('deXuatMuaHang.detail.thuChiPrefix')} ${data.so_phieu}`}
        />

        <DetailSection title={t('deXuatMuaHang.detail.systemInfo')} icon={<Calendar size={14} />} variant="secondary">
          <DetailFieldGrid>
            <DetailField
              label={t('deXuatMuaHang.detail.createdAt')}
              value={formatDateTimeShort(data.tg_tao)}
              icon={<Calendar size={12} />}
            />
            <DetailField
              label={t('deXuatMuaHang.detail.updatedAt')}
              value={formatDateTimeShort(data.tg_cap_nhat)}
              icon={<Calendar size={12} />}
            />
          </DetailFieldGrid>
        </DetailSection>
      </div>
    </GenericDrawer>

      {/* Popup phê duyệt: Không duyệt / Đợi duyệt / Đã duyệt + ghi chú */}
      <AnimatePresence>
        {showApprovePopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowApprovePopup(false)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="bg-card rounded-2xl border border-border shadow-2xl max-w-lg w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 pt-5 pb-4 border-b border-border bg-muted/30">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold text-foreground">
                      {t('deXuatMuaHang.detail.approveDialogTitle')}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-0.5 truncate">{data.so_phieu}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowApprovePopup(false)}
                    className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0"
                    aria-label={t('common.close')}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="px-6 py-5 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                    {t('deXuatMuaHang.detail.approveDialogResult')}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <ApproveOption
                      label={t('deXuatMuaHang.status.approved')}
                      icon={<CheckCircle size={14} />}
                      iconWrapClass="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      buttonClass="border-emerald-500/25 bg-emerald-500/[0.04] text-emerald-800 dark:text-emerald-200 hover:border-emerald-500/45 hover:bg-emerald-500/10"
                      onClick={() => submitApprove(TRANG_THAI_DA_DUYET)}
                    />
                    <ApproveOption
                      label={t('deXuatMuaHang.status.waiting')}
                      icon={<Hourglass size={14} />}
                      iconWrapClass="bg-sky-500/15 text-sky-600 dark:text-sky-400"
                      buttonClass="border-sky-500/25 bg-sky-500/[0.04] text-sky-800 dark:text-sky-200 hover:border-sky-500/45 hover:bg-sky-500/10"
                      onClick={() => submitApprove(TRANG_THAI_DOI_DUYET)}
                    />
                    <ApproveOption
                      label={t('deXuatMuaHang.status.rejected')}
                      icon={<X size={14} />}
                      iconWrapClass="bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      buttonClass="border-rose-500/25 bg-rose-500/[0.04] text-rose-800 dark:text-rose-200 hover:border-rose-500/45 hover:bg-rose-500/10"
                      onClick={() => submitApprove(TRANG_THAI_KHONG_DUYET)}
                    />
                  </div>
                </div>

                <Textarea
                  label={t('deXuatMuaHang.detail.approveDialogNote')}
                  placeholder={t('deXuatMuaHang.detail.approveDialogNotePlaceholder')}
                  value={approveGhiChu}
                  onChange={(e) => setApproveGhiChu(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end">
                <Button
                  variant="ghost"
                  onClick={() => setShowApprovePopup(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {t('common.cancel')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {traoDoiDong && (
          <TraoDoiDialog
            tenDong={traoDoiDong.ten_hang ?? ''}
            traoDoi={traoDoiDong.trao_doi}
            readOnly={!coTheSuaTraoDoi}
            dangLuu={suaTraoDoi.isPending}
            onSave={(traoDoi, traoDoiCu) =>
              suaTraoDoi.mutate({ idPhieu: data.id, idChiTiet: traoDoiDong.id, traoDoi, traoDoiCu })
            }
            onClose={() => setTraoDoiDong(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export default DeXuatMuaHangDetail;
