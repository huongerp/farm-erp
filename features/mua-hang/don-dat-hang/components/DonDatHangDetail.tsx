import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, Calendar, Building2, Warehouse, User, UserCheck, Package, CreditCard, Percent, CheckCircle, Printer, X, RefreshCw, PackageCheck, Undo2 } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import DetailDrawerFooter from '../../../../components/shared/DetailDrawerFooter';
import Textarea from '../../../../components/ui/Textarea';
import Combobox from '../../../../components/ui/Combobox';
import type { DonDatHang, DonDatHangTrangThai } from '../core/types';
import { TRANG_THAI_CHO_DUYET, TRANG_THAI_DA_XAC_NHAN, TRANG_THAI_HUY } from '../core/types';
import { TRANG_THAI_KEY, TRANG_THAI_DON_DAT_HANG, STATUS_VARIANTS, canNhanDuDonDatHang, canHoanTacNhanDu } from '../core/constants';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { formatDateTimeShort, formatNumberVN } from '../../../../lib/utils';
import { cn } from '../../../../lib/utils';
import GenericDrawer, { DRAWER_WIDTH_DETAIL } from '../../../../components/shared/GenericDrawer';
import DetailToolbar, { type DetailToolbarAction } from '../../../../components/shared/DetailToolbar';
import DetailSection from '../../../../components/shared/DetailSection';
import DetailField from '../../../../components/shared/DetailField';
import DetailFieldGrid from '../../../../components/shared/DetailFieldGrid';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import { ReportCard } from '../../../../components/shared/ReportTable';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import ThuChiLienQuanSection from '../../../tai-chinh/thu-chi-quy/components/shared/ThuChiLienQuanSection';
import PhieuNhapTheoDonSection from '../../../kho-van/phieu-kho/components/shared/PhieuNhapTheoDonSection';
import { useDaNhapTheoDonDatHang } from '../../../kho-van/phieu-kho/hooks/use-phieu-kho';
import { conHangChuaDu, tinhConLai } from '../../../../lib/thuc-hien-tung-phan';
import { coVat, nhanPhanTramVat, tinhVatDon } from '../core/vat';

const PREVIEW_BASE = '/mua-hang/don-dat-hang/preview';

/** Kết quả phê duyệt: text như DB (giống đề xuất vật tư). */
export interface DonDatHangApprovePayload {
  trangThai: typeof TRANG_THAI_DA_XAC_NHAN | typeof TRANG_THAI_HUY;
  ghiChu?: string;
}

/** Payload khi chuyển trạng thái từ popup (chọn trạng thái bất kỳ + ghi chú). */
export interface DonDatHangChangeStatusPayload {
  trangThai: DonDatHangTrangThai;
  ghiChu?: string;
}

interface Props {
  data: DonDatHang;
  onClose: () => void;
  onEdit?: (item: DonDatHang) => void;
  onDelete?: (id: string) => void;
  onApprove?: (item: DonDatHang, payload: DonDatHangApprovePayload) => void;
  /** Gọi khi bấm Chuyển trạng thái và xác nhận trong popup */
  onChangeStatus?: (item: DonDatHang, payload: DonDatHangChangeStatusPayload) => void;
  /** Nhân viên nhận hàng bấm "Nhận đủ" (đã qua popup xác nhận) — chỉ truyền khi có quyền Tạo. */
  onNhanDu?: (item: DonDatHang) => void;
  /** Bấm nhầm "Nhận đủ" → đưa đơn về trạng thái trước đó (đã qua popup xác nhận). */
  onHoanTacNhanDu?: (item: DonDatHang) => void;
  onPrint?: (item: DonDatHang) => void;
  /** Mở form phiếu nhập kho với dữ liệu từ đơn (tab Mua hàng). */
  onCreatePhieuNhapKho?: (item: DonDatHang) => void;
  /** Chi nhánh của kho nhận — prefill khi tạo phiếu thu chi quỹ liên quan. */
  idChiNhanhKhoNhan?: string | null;
  /** > 0 khi mở chồng lên drawer khác (vd. section đơn hàng trong drawer phiếu đề xuất vật tư). */
  stackLevel?: number;
}

/** Ô "Đã nhập / Đặt" theo hàng (hàng lặp nhiều dòng thì là tổng theo hàng). */
const DaNhapCell: React.FC<{ r?: { da_thuc_hien: number; so_luong_nguon: number; con_lai: number } }> = ({ r }) => (
  <td
    className={cn(
      'px-4 py-2.5 tabular-nums text-right text-xs font-medium whitespace-nowrap',
      !r ? 'text-muted-foreground' : r.con_lai <= 0 ? 'text-emerald-600 dark:text-emerald-400' : r.da_thuc_hien > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'
    )}
  >
    {r ? `${formatNumberVN(r.da_thuc_hien)}/${formatNumberVN(r.so_luong_nguon)}` : '—'}
  </td>
);

/** Giá trị «Đã nhập / Đặt» cho thẻ mobile (cùng màu với DaNhapCell). */
const DaNhapValue: React.FC<{ r?: { da_thuc_hien: number; so_luong_nguon: number; con_lai: number } }> = ({ r }) => (
  <span
    className={cn(
      !r ? 'text-muted-foreground' : r.con_lai <= 0 ? 'text-emerald-600 dark:text-emerald-400' : r.da_thuc_hien > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'
    )}
  >
    {r ? `${formatNumberVN(r.da_thuc_hien)}/${formatNumberVN(r.so_luong_nguon)}` : '—'}
  </span>
);

const DonDatHangDetail: React.FC<Props> = ({ data, onClose, onEdit, onDelete, onApprove, onChangeStatus, onNhanDu, onHoanTacNhanDu, onPrint, onCreatePhieuNhapKho, idChiNhanhKhoNhan, stackLevel = 0 }) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const confirm = useConfirmStore((s) => s.confirm);
  const canApprove = data.trang_thai === TRANG_THAI_CHO_DUYET && !!onApprove;
  const [showApprovePopup, setShowApprovePopup] = useState(false);
  const [approveGhiChu, setApproveGhiChu] = useState('');
  const [showChangeStatusPopup, setShowChangeStatusPopup] = useState(false);
  const [changeStatusTrangThai, setChangeStatusTrangThai] = useState<DonDatHangTrangThai>(data.trang_thai);
  const [changeStatusGhiChu, setChangeStatusGhiChu] = useState('');

  const statusOptions = useMemo(
    () =>
      TRANG_THAI_DON_DAT_HANG.map((s) => ({
        value: s,
        label: t(`donDatHang.status.${TRANG_THAI_KEY[s] ?? 'pending'}`),
      })),
    [t]
  );

  const submitApprove = (trangThai: typeof TRANG_THAI_DA_XAC_NHAN | typeof TRANG_THAI_HUY) => {
    onApprove?.(data, { trangThai, ghiChu: approveGhiChu.trim() || undefined });
    setShowApprovePopup(false);
    setApproveGhiChu('');
  };

  const handleChangeStatusConfirm = () => {
    onChangeStatus?.(data, {
      trangThai: changeStatusTrangThai,
      ghiChu: changeStatusGhiChu.trim() || undefined,
    });
    setShowChangeStatusPopup(false);
  };

  const showChangeStatusButton = !!onChangeStatus;

  // Nhập kho từng đợt: chỉ khoá nút khi mọi hàng của đơn đã nhập đủ.
  const daNhapQuery = useDaNhapTheoDonDatHang(onCreatePhieuNhapKho ? data.id : null);
  const conLaiTheoHang = useMemo(
    () => (daNhapQuery.data ? new Map(tinhConLai(data.chi_tiet, daNhapQuery.data).map((r) => [r.id_hang_hoa, r])) : null),
    [data.chi_tiet, daNhapQuery.data]
  );
  const daNhapDu = !!conLaiTheoHang && conLaiTheoHang.size > 0 && !conHangChuaDu([...conLaiTheoHang.values()]);
  // Tính từ dòng chi tiết (bản đầy đủ đọc bảng, không có tien_vat của view summary).
  const vatDon = tinhVatDon(
    (data.chi_tiet ?? []).reduce((sum, ct) => sum + (ct.thanh_tien ?? 0), 0),
    data.vat_phan_tram
  );

  const showNhanDu = !!onNhanDu && canNhanDuDonDatHang(data.trang_thai, true);
  const showHoanTacNhanDu = !!onHoanTacNhanDu && canHoanTacNhanDu(data.trang_thai, true);

  const handleNhanDu = useCallback(() => {
    // Phiếu nhập kho chưa đủ số lượng đặt: chỉ nhắc (hàng có thể nhận trước, nhập kho sau), không chặn.
    const nhapKhoChuaDu = !!conLaiTheoHang && !daNhapDu;
    confirm({
      title: t('donDatHang.nhanDu.confirmTitle'),
      message: (
        <>
          {t('donDatHang.nhanDu.confirmMessage', { soPo: data.so_po })}
          {nhapKhoChuaDu && (
            <span className="block mt-2 text-amber-600 dark:text-amber-400">{t('donDatHang.nhanDu.canhBaoNhapKhoChuaDu')}</span>
          )}
        </>
      ),
      variant: nhapKhoChuaDu ? 'warning' : 'info',
      confirmText: t('donDatHang.detail.toolbar.nhanDu'),
      onConfirm: () => onNhanDu?.(data),
    });
  }, [confirm, conLaiTheoHang, daNhapDu, data, onNhanDu, t]);

  const handleHoanTacNhanDu = useCallback(() => {
    confirm({
      title: t('donDatHang.nhanDu.hoanTacTitle'),
      message: t('donDatHang.nhanDu.hoanTacMessage', { soPo: data.so_po }),
      variant: 'warning',
      confirmText: t('donDatHang.detail.toolbar.hoanTacNhanDu'),
      onConfirm: () => onHoanTacNhanDu?.(data),
    });
  }, [confirm, data, onHoanTacNhanDu, t]);

  const toolbarActions: DetailToolbarAction[] = useMemo(
    () => [
      ...(showChangeStatusButton
        ? [
            {
              label: t('donDatHang.detail.toolbar.changeStatus'),
              icon: <RefreshCw size={16} />,
              onClick: () => {
                setChangeStatusTrangThai(data.trang_thai);
                setChangeStatusGhiChu('');
                setShowChangeStatusPopup(true);
              },
              variant: 'primary' as const,
            },
          ]
        : []),
      ...(canApprove
        ? [
            {
              label: t('donDatHang.detail.toolbar.approve'),
              icon: <CheckCircle size={16} />,
              onClick: () => setShowApprovePopup(true),
              variant: 'success' as const,
            },
          ]
        : []),
      ...(showNhanDu
        ? [
            {
              label: t('donDatHang.detail.toolbar.nhanDu'),
              icon: <PackageCheck size={16} />,
              onClick: handleNhanDu,
              variant: 'success' as const,
            },
          ]
        : []),
      ...(showHoanTacNhanDu
        ? [
            {
              label: t('donDatHang.detail.toolbar.hoanTacNhanDu'),
              icon: <Undo2 size={16} />,
              onClick: handleHoanTacNhanDu,
              variant: 'warning' as const,
            },
          ]
        : []),
      ...(onCreatePhieuNhapKho
        ? [
            {
              label: daNhapDu ? t('common.tungPhan.daNhapDu') : t('donDatHang.detail.toolbar.createPhieuNhapKho'),
              icon: <Warehouse size={16} />,
              onClick: () => onCreatePhieuNhapKho(data),
              disabled: daNhapDu || !conLaiTheoHang,
            },
          ]
        : []),
      {
        label: t('donDatHang.detail.toolbar.print'),
        icon: <Printer size={16} />,
        onClick: () => {
          if (onPrint) onPrint(data);
          else window.open(`${PREVIEW_BASE}/${data.id}`, '_blank', 'noopener,noreferrer');
        },
        variant: 'primary' as const,
      },
    ],
    [showChangeStatusButton, canApprove, showNhanDu, handleNhanDu, showHoanTacNhanDu, handleHoanTacNhanDu, conLaiTheoHang, daNhapDu, data, onPrint, onCreatePhieuNhapKho, t]
  );

  const statusLabel = t(`donDatHang.status.${TRANG_THAI_KEY[data.trang_thai as keyof typeof TRANG_THAI_KEY] ?? 'pending'}`);
  const statusClass = STATUS_VARIANTS[data.trang_thai] ?? 'bg-muted text-muted-foreground border-border';

  const renderFooter = (
    <DetailDrawerFooter
      onClose={onClose}
      onEdit={onEdit ? () => { onEdit(data); onClose(); } : undefined}
      onDelete={onDelete ? () => { onDelete(data.id); onClose(); } : undefined}
    />
  );

  return (
    <>
    <GenericDrawer
      title={t('donDatHang.detail.title')}
      subtitle={data.so_po}
      icon={<FileText size={18} />}
      onClose={onClose}
      footer={renderFooter}
      maxWidthClass={DRAWER_WIDTH_DETAIL}
      stackLevel={stackLevel}
    >
      <div className="space-y-5">
        <div className="bg-card p-4 rounded-xl border border-border/50 shadow-sm flex items-center gap-4">
          <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-white shadow-primary/20 shadow-lg shrink-0">
            <FileText size={24} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-foreground leading-tight truncate">{data.so_po}</h2>
            <p className="text-body-sm text-muted-foreground mt-0.5">{data.ten_nha_cung_cap ?? '—'}</p>
            <div className="mt-1.5">
              <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border', statusClass)}>
                {statusLabel}
              </span>
            </div>
          </div>
        </div>

        <DetailToolbar actions={toolbarActions} className="bg-card rounded-xl border border-border" />

        <DetailSection title={t('donDatHang.detail.basicInfo')} icon={<FileText size={14} />} variant="primary">
          <DetailFieldGrid>
            <DetailField label={t('donDatHang.form.code')} value={data.so_po} icon={<FileText size={12} />} />
            <DetailField label={t('donDatHang.form.orderDate')} value={data.ngay_dat} icon={<Calendar size={12} />} />
            <DetailField label={t('donDatHang.form.deliveryDate')} value={data.ngay_giao_dk} icon={<Calendar size={12} />} />
            <DetailField label={t('donDatHang.form.supplier')} value={data.ten_nha_cung_cap ?? '—'} icon={<Building2 size={12} />} />
            <DetailField label={t('donDatHang.form.warehouse')} value={data.ten_kho_nhan ?? '—'} icon={<Warehouse size={12} />} />
            <DetailField
              label={t(data.id_farm_de_xuat_mua_hang ? 'donDatHang.form.linkRequestNsc' : 'donDatHang.form.linkRequest')}
              value={data.so_phieu_de_xuat ?? '—'}
              icon={<FileText size={12} />}
            />
            <DetailField label={t('donDatHang.form.buyer')} value={data.ten_nguoi_dat ?? '—'} icon={<User size={12} />} />
            <DetailField label={t('donDatHang.form.approver')} value={data.ten_nguoi_duyet ?? '—'} icon={<UserCheck size={12} />} />
            <DetailField label={t('donDatHang.form.paymentTerms')} value={data.dieu_khoan_thanh_toan ?? '—'} icon={<CreditCard size={12} />} />
            <DetailField
              label={t('donDatHang.form.vat')}
              value={coVat(data.vat_phan_tram) ? `${nhanPhanTramVat(data.vat_phan_tram)}%` : t('donDatHang.vat.khongVat')}
              icon={<Percent size={12} />}
            />
            {coVat(data.vat_phan_tram) && (
              <>
                <DetailField label={t('donDatHang.vat.tienVat')} value={formatNumberVN(vatDon.tienVat)} icon={<Percent size={12} />} />
                <DetailField label={t('donDatHang.vat.tongSauVat')} value={formatNumberVN(vatDon.tongSauVat)} icon={<CreditCard size={12} />} />
              </>
            )}
            <DetailField label={t('donDatHang.form.notes')} value={data.ghi_chu ?? '—'} icon={<FileText size={12} />} className="col-span-1 sm:col-span-2" />
          </DetailFieldGrid>
        </DetailSection>

        <GenericSubTableSection
          title={t('donDatHang.form.itemsSection')}
          icon={<Package size={14} className="text-primary" />}
          count={data.chi_tiet?.length ?? 0}
          emptyTitle={t('donDatHang.form.noItems')}
          emptyDescription={t('donDatHang.form.noItemsHint')}
          maxTableHeight="320px"
          contentMode={isMobile ? 'raw' : 'table'}
        >
          {data.chi_tiet && data.chi_tiet.length > 0 && isMobile && (
            <div className="rounded-xl border border-border overflow-hidden bg-card divide-y divide-border/50">
              {data.chi_tiet.map((ct) => (
                <ReportCard
                  key={ct.id}
                  title={ct.ten_hang ?? '—'}
                  subtitle={ct.ma_hang ?? '—'}
                  fields={[
                    { label: t('donDatHang.chiTietTab.dmKeToanCol'), value: ct.ten_danh_muc_ke_toan || '—' },
                    { label: t('donDatHang.chiTietTab.categoryLevel1Col'), value: ct.ten_danh_muc_cap1 ?? '—' },
                    { label: t('donDatHang.chiTietTab.categoryLevel2Col'), value: ct.ten_danh_muc_cap2 ?? '—' },
                    { label: t('donDatHang.chiTietTab.classificationCol'), value: ct.phan_loai ?? '—' },
                    { label: t('donDatHang.form.unit'), value: ct.don_vi_tinh ?? '—' },
                    { label: t('donDatHang.form.quantity'), value: ct.so_luong },
                    ...(conLaiTheoHang
                      ? [{ label: t('common.tungPhan.daNhap'), value: <DaNhapValue r={conLaiTheoHang.get(String(ct.id_hang_hoa))} /> }]
                      : []),
                    { label: t('donDatHang.form.unitPrice'), value: ct.don_gia != null ? ct.don_gia.toLocaleString('vi-VN') : '—' },
                    { label: 'Thành tiền', value: ct.thanh_tien != null ? ct.thanh_tien.toLocaleString('vi-VN') : '—' },
                    { label: t('donDatHang.chiTietTab.purposeOfUseCol'), value: ct.muc_dich_su_dung?.trim() || '—', full: true },
                    { label: t('donDatHang.form.note'), value: ct.ghi_chu ?? '—', full: true },
                  ]}
                />
              ))}
            </div>
          )}
          {data.chi_tiet && data.chi_tiet.length > 0 && !isMobile && (
            <>
              <thead className="sticky top-0 z-[1] bg-muted border-b border-border">
                <tr>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap w-10">#</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[150px]">{t('donDatHang.chiTietTab.dmKeToanCol')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[140px]">{t('donDatHang.chiTietTab.categoryLevel1Col')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[140px]">{t('donDatHang.chiTietTab.categoryLevel2Col')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[150px]">{t('donDatHang.chiTietTab.classificationCol')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[96px]">{t('donDatHang.form.item')} (mã)</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[260px]">{t('donDatHang.form.item')} (tên)</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[88px]">{t('donDatHang.form.unit')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[100px]">{t('donDatHang.form.quantity')}</th>
                  {conLaiTheoHang && (
                    <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[96px] text-right">{t('common.tungPhan.daNhap')}</th>
                  )}
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[104px]">{t('donDatHang.form.unitPrice')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[116px]">Thành tiền</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">{t('donDatHang.chiTietTab.purposeOfUseCol')}</th>
                  <th className="px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap min-w-[200px]">{t('donDatHang.form.note')}</th>
                </tr>
              </thead>
              <tbody className="[&>tr>td]:border-b [&>tr>td]:border-border">
                {data.chi_tiet.map((ct, idx) => (
                  <tr key={ct.id} className="hover:bg-muted/60 transition-colors">
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{ct.ten_danh_muc_ke_toan || '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{ct.ten_danh_muc_cap1 ?? '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{ct.ten_danh_muc_cap2 ?? '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[200px] truncate" title={ct.phan_loai ?? ''}>{ct.phan_loai ?? '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{ct.ma_hang ?? '—'}</td>
                    <td className="px-4 py-2.5 text-sm min-w-[12rem] max-w-md truncate" title={ct.ten_hang ?? ''}>{ct.ten_hang ?? '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{ct.don_vi_tinh ?? '—'}</td>
                    <td className="px-4 py-2.5 tabular-nums text-sm">{ct.so_luong}</td>
                    {conLaiTheoHang && <DaNhapCell r={conLaiTheoHang.get(String(ct.id_hang_hoa))} />}
                    <td className="px-4 py-2.5 tabular-nums text-right text-sm">{ct.don_gia != null ? ct.don_gia.toLocaleString('vi-VN') : '—'}</td>
                    <td className="px-4 py-2.5 tabular-nums text-right font-medium text-sm">{ct.thanh_tien != null ? ct.thanh_tien.toLocaleString('vi-VN') : '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-xs truncate" title={ct.muc_dich_su_dung ?? ''}>
                      {ct.muc_dich_su_dung?.trim() || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-sm truncate" title={ct.ghi_chu ?? ''}>{ct.ghi_chu ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </>
          )}
        </GenericSubTableSection>

        <PhieuNhapTheoDonSection
          idDonDatHang={data.id}
          chiTietDon={data.chi_tiet}
          onAdd={onCreatePhieuNhapKho && !daNhapDu ? () => onCreatePhieuNhapKho(data) : undefined}
          stackLevel={stackLevel + 1}
        />

        <ThuChiLienQuanSection
          stackLevel={stackLevel + 1}
          loaiChungTu="don_dat_hang"
          idChungTu={data.id}
          soChungTu={data.so_po}
          idChiNhanhMacDinh={idChiNhanhKhoNhan ?? null}
          ngayMacDinh={data.ngay_dat}
          dienGiaiMacDinh={`${t('donDatHang.detail.thuChiPrefix')} ${data.so_po}`}
          soTienGoiY={vatDon.tongSauVat || null}
        />

        <DetailSection title={t('donDatHang.detail.systemInfo')} icon={<Calendar size={14} />} variant="muted">
          <DetailFieldGrid>
            <DetailField label={t('donDatHang.detail.createdAt')} value={formatDateTimeShort(data.tg_tao)} icon={<Calendar size={12} />} />
            <DetailField label={t('donDatHang.detail.updatedAt')} value={formatDateTimeShort(data.tg_cap_nhat)} icon={<Calendar size={12} />} />
          </DetailFieldGrid>
        </DetailSection>
      </div>
    </GenericDrawer>

      {/* Popup phê duyệt: hai nút Duyệt / Không duyệt + ghi chú (giống module đề xuất vật tư) */}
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
              className="bg-card rounded-2xl border border-border shadow-2xl max-w-md w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 pt-5 pb-4 border-b border-border bg-muted/30">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-foreground">
                    {t('donDatHang.detail.approveDialogTitle')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowApprovePopup(false)}
                    className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    aria-label={t('common.close')}
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="text-sm text-muted-foreground mt-1">{data.so_po}</p>
              </div>
              <div className="px-6 py-4 flex items-center justify-center gap-3">
                <Button
                  onClick={() => submitApprove(TRANG_THAI_HUY)}
                  className="bg-rose-600 text-white hover:bg-rose-700 border border-rose-600 shadow-sm"
                >
                  <X size={16} className="mr-2" />
                  {t('donDatHang.detail.approveReject')}
                </Button>
                <Button
                  onClick={() => submitApprove(TRANG_THAI_DA_XAC_NHAN)}
                  className="bg-emerald-600 text-white hover:bg-emerald-700 border border-emerald-600 shadow-sm"
                >
                  <CheckCircle size={16} className="mr-2" />
                  {t('donDatHang.detail.approveApprove')}
                </Button>
              </div>
              <div className="px-6 pb-4">
                <Textarea
                  label={t('donDatHang.detail.approveDialogNote')}
                  placeholder={t('donDatHang.detail.approveDialogNotePlaceholder')}
                  value={approveGhiChu}
                  onChange={(e) => setApproveGhiChu(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
              </div>
              <div className="px-6 pb-6 flex justify-end">
                <Button
                  variant="ghost"
                  onClick={() => setShowApprovePopup(false)}
                  className="border border-border text-muted-foreground"
                >
                  {t('common.cancel')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* Popup Chuyển trạng thái */}
        {showChangeStatusPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50"
            onClick={() => setShowChangeStatusPopup(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-xl border border-border shadow-xl max-w-md w-full p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-foreground">
                  {t('donDatHang.detail.changeStatusTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowChangeStatusPopup(false)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={t('common.close')}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-4">
                <Combobox
                  label={t('donDatHang.form.status')}
                  options={statusOptions}
                  value={changeStatusTrangThai}
                  onChange={(v) => setChangeStatusTrangThai(v as DonDatHangTrangThai)}
                  placeholder={t('donDatHang.detail.changeStatusSelectStatus')}
                />
                <Textarea
                  label={t('donDatHang.detail.changeStatusDialogNote')}
                  placeholder={t('donDatHang.detail.approveDialogNotePlaceholder')}
                  value={changeStatusGhiChu}
                  onChange={(e) => setChangeStatusGhiChu(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 mt-5">
                <Button variant="ghost" onClick={() => setShowChangeStatusPopup(false)} className="border border-border">
                  {t('common.cancel')}
                </Button>
                <Button onClick={handleChangeStatusConfirm} className="bg-primary text-white">
                  {t('common.confirm')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default DonDatHangDetail;
