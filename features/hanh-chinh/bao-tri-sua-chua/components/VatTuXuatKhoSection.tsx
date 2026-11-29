import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import { PackageMinus, Eye, Edit, Trash2 } from 'lucide-react';
import GenericSubTableSection from '../../../../components/shared/GenericSubTableSection';
import Tooltip from '../../../../components/ui/Tooltip';
import { cn, formatCurrency, formatDate, formatNumberVN } from '../../../../lib/utils';
import { CONFIRM_DELETE } from '../../../../lib/button-labels';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { useModulePermission } from '../../../he-thong/phan-quyen/hooks/use-module-permission';
import { useKhoList } from '../../../kho-van/danh-sach-kho/hooks/use-kho';
import {
  usePhieuKhoByChiPhiTaiSan,
  usePhieuKhoById,
  useDeletePhieuKho,
} from '../../../kho-van/phieu-kho/hooks/use-phieu-kho';
import { PHIEU_KHO_MODULE_ID } from '../../../kho-van/phieu-kho/hooks/use-phieu-kho-view-scope';
import {
  canMutatePhieuKhoByTrangThai,
  getTrangThaiPhieuBadgeClass,
  trangThaiToI18nKey,
} from '../../../kho-van/phieu-kho/core/constants';
import type { PhieuKho } from '../../../kho-van/phieu-kho/core/types';
import type { PhieuKhoFormValues } from '../../../kho-van/phieu-kho/core/schema';
import PhieuKhoForm from '../../../kho-van/phieu-kho/components/PhieuKhoForm';
import PhieuKhoDetail from '../../../kho-van/phieu-kho/components/PhieuKhoDetail';
import { chiPhiTaiSanToPhieuXuatPrefill } from '../core/chi-phi-to-phieu-xuat';
import type { PhieuBaoTriSuaChua } from '../core/types';

interface Props {
  phieu: PhieuBaoTriSuaChua;
  /** Chi nhánh suy từ tài sản — dự phòng khi phiếu cũ chưa lưu chi nhánh. */
  idChiNhanhTaiSan?: string | null;
  /** Tầng drawer cho form/chi tiết phiếu kho mở từ section (drawer chi phí ở tầng stackLevel - 1). */
  stackLevel?: number;
}

/** Ngày hôm nay theo giờ máy (yyyy-mm-dd), không qua UTC. */
const homNay = () => new Date().toLocaleDateString('sv-SE');

/**
 * Section «Vật tư xuất kho» trong drawer phiếu chi phí tài sản: các phiếu xuất Kho vận có
 * `id_chi_phi_tai_san` = phiếu này, nút tạo phiếu xuất mới (Chờ duyệt, thủ kho duyệt như thường).
 *
 * Quyền theo module Phiếu kho (cùng lý do với PhieuNhapTheoDonSection / ThuChiLienQuanSection):
 * người xem được phiếu chi phí chưa chắc xem/tạo được phiếu kho. Giá trị vật tư chỉ để tham khảo,
 * KHÔNG cộng vào số tiền phiếu chi phí.
 */
const VatTuXuatKhoSection: React.FC<Props> = ({ phieu, idChiNhanhTaiSan, stackLevel = 1 }) => {
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const perm = useModulePermission(PHIEU_KHO_MODULE_ID);

  const { data: items = [], isLoading } = usePhieuKhoByChiPhiTaiSan(perm.canView && phieu.id ? phieu.id : null);
  const deleteMutation = useDeletePhieuKho();

  /** Giá trị điền sẵn khi đang mở form tạo phiếu xuất; null = form đóng. */
  const [creating, setCreating] = useState<Partial<PhieuKhoFormValues> | null>(null);
  const [detailItem, setDetailItem] = useState<PhieuKho | null>(null);
  const [editingItem, setEditingItem] = useState<PhieuKho | null>(null);
  const { data: detailFull } = usePhieuKhoById(detailItem?.id);
  const { data: editingFull } = usePhieuKhoById(editingItem?.id);
  const { data: khoListData } = useKhoList();
  const khoList = useMemo(() => khoListData ?? [], [khoListData]);

  /** Tính một lần lúc bấm tạo — PhieuKhoForm reset theo identity của prefillValues. */
  const openCreate = () =>
    setCreating(
      chiPhiTaiSanToPhieuXuatPrefill(phieu, {
        khoList,
        trangThaiHoatDong: TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG,
        idChiNhanhDuPhong: idChiNhanhTaiSan,
        tienToMoTa: t('baoTriSuaChua.vatTuKho.moTaPrefix'),
        ngay: homNay(),
      })
    );

  const tongGiaTri = useMemo(
    () => items.filter((p) => p.trang_thai !== 'Không duyệt').reduce((s, p) => s + (Number(p.tong_tien) || 0), 0),
    [items]
  );

  if (!perm.canView) return null;

  const canEditRow = (item: PhieuKho) =>
    canMutatePhieuKhoByTrangThai(item.trang_thai, perm.canUpdate, perm.canApprove);
  const canDeleteRow = (item: PhieuKho) =>
    canMutatePhieuKhoByTrangThai(item.trang_thai, perm.canDelete, perm.canApprove);
  const qty = (v: number) => formatNumberVN(v, { maxFractionDigits: 3 });

  const handleDelete = (item: PhieuKho) => {
    confirm({
      title: t('phieuKho.deleteTitle'),
      message: t('phieuKho.deleteMessage'),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      onConfirm: () =>
        deleteMutation.mutate(item.id, {
          onSuccess: () => {
            if (detailItem?.id === item.id) setDetailItem(null);
          },
        }),
    });
  };

  const openEdit = (item: PhieuKho) => {
    setEditingItem(item);
    setDetailItem(null);
  };

  const thCls = 'px-4 py-2 font-semibold text-foreground/80 text-xs whitespace-nowrap';

  return (
    <>
      <GenericSubTableSection
        title={t('baoTriSuaChua.vatTuKho.title')}
        icon={<PackageMinus size={14} className="text-primary" />}
        count={items.length}
        addLabel={perm.canCreate ? t('baoTriSuaChua.vatTuKho.add') : undefined}
        onAdd={perm.canCreate ? openCreate : undefined}
        emptyTitle={t('baoTriSuaChua.vatTuKho.emptyTitle')}
        emptyDescription={t('baoTriSuaChua.vatTuKho.emptyHint')}
        emptyIcon={<PackageMinus className="w-10 h-10 text-muted-foreground" />}
        loading={isLoading}
        loadingText={t('common.loading')}
        maxTableHeight="320px"
      >
        {items.length > 0 ? (
          <>
            <thead className="sticky top-0 z-[1] bg-muted border-b border-border">
              <tr>
                <th className={cn(thCls, 'text-left')}>{t('phieuKho.store.soPhieuCol')}</th>
                <th className={cn(thCls, 'text-left')}>{t('phieuKho.store.ngayCol')}</th>
                <th className={cn(thCls, 'text-left')}>{t('baoTriSuaChua.vatTuKho.vatTuCol')}</th>
                <th className={cn(thCls, 'text-left')}>{t('phieuKho.store.khoCol')}</th>
                <th className={cn(thCls, 'text-left')}>{t('phieuKho.store.statusCol')}</th>
                <th className="sticky right-0 z-[2] bg-muted px-2 py-2 w-[104px] border-l border-border" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setDetailItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setDetailItem(item);
                    }
                  }}
                  className="border-b border-border/60 last:border-0 hover:bg-muted/60 transition-colors cursor-pointer align-top"
                >
                  <td className="px-4 py-2 text-xs font-mono whitespace-nowrap">{item.so_phieu}</td>
                  <td className="px-4 py-2 text-xs tabular-nums whitespace-nowrap">{formatDate(item.ngay)}</td>
                  <td className="px-4 py-2 text-xs min-w-[180px]">
                    {(item.chi_tiet ?? []).length === 0
                      ? '—'
                      : (item.chi_tiet ?? []).map((ct) => (
                          <div key={ct.id} className="leading-5">
                            {ct.ten_hang_hoa || ct.id_hang_hoa}{' '}
                            <span className="font-semibold tabular-nums">
                              × {qty(Number(ct.so_luong) || 0)}
                              {ct.don_vi_tinh ? ` ${ct.don_vi_tinh}` : ''}
                            </span>
                          </div>
                        ))}
                  </td>
                  <td className="px-4 py-2 text-xs whitespace-nowrap">{item.ten_kho || '—'}</td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border',
                        getTrangThaiPhieuBadgeClass(item.trang_thai)
                      )}
                    >
                      {t(`phieuKho.status.${trangThaiToI18nKey(item.trang_thai)}`)}
                    </span>
                  </td>
                  <td className="sticky right-0 z-[1] bg-card px-2 py-2 border-l border-border">
                    <div className="flex items-center justify-end gap-1">
                      <Tooltip content={t('common.view')} placement="left">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailItem(item);
                          }}
                          className="p-1.5 text-muted-foreground hover:bg-muted rounded-lg"
                          aria-label={t('common.view')}
                        >
                          <Eye size={14} />
                        </button>
                      </Tooltip>
                      {canEditRow(item) && (
                        <Tooltip content={t('common.edit')} placement="left">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEdit(item);
                            }}
                            className="p-1.5 text-primary hover:bg-primary/10 rounded-lg"
                            aria-label={t('common.edit')}
                          >
                            <Edit size={14} />
                          </button>
                        </Tooltip>
                      )}
                      {canDeleteRow(item) && (
                        <Tooltip content={t('common.delete')} placement="left">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(item);
                            }}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                            aria-label={t('common.delete')}
                          >
                            <Trash2 size={14} />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {tongGiaTri > 0 && (
                <tr className="bg-muted/40 font-semibold" title={t('baoTriSuaChua.vatTuKho.giaTriHint')}>
                  <td className="px-4 py-2 text-xs" colSpan={4}>
                    {t('baoTriSuaChua.vatTuKho.giaTri')}
                  </td>
                  <td className="px-4 py-2 text-xs tabular-nums whitespace-nowrap">{formatCurrency(tongGiaTri)}</td>
                  <td className="px-4 py-2" />
                </tr>
              )}
            </tbody>
          </>
        ) : null}
      </GenericSubTableSection>

      <AnimatePresence>
        {creating && (
          <PhieuKhoForm
            loai="xuat"
            khoList={khoList}
            prefillValues={creating}
            stackLevel={stackLevel}
            onClose={() => setCreating(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingItem && (
          <PhieuKhoForm
            loai="xuat"
            khoList={khoList}
            initialData={editingFull ?? editingItem}
            stackLevel={stackLevel}
            onClose={() => setEditingItem(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {detailItem && (
          <PhieuKhoDetail
            data={detailFull ?? detailItem}
            loai="xuat"
            stackLevel={stackLevel}
            onClose={() => setDetailItem(null)}
            onEdit={canEditRow(detailItem) ? openEdit : undefined}
            onDelete={
              canDeleteRow(detailItem)
                ? (id) => {
                    const item = items.find((p) => p.id === id) ?? detailItem;
                    handleDelete(item);
                  }
                : undefined
            }
            canApprove={perm.canApprove}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export default VatTuXuatKhoSection;
