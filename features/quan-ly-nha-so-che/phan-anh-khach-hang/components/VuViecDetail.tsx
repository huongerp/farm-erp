import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Calendar, Container, History, Images, ListChecks, ShieldCheck, Truck, User } from 'lucide-react';
import { layKeHoachCuaPhanAnh } from '../../tien-do-xuat-cont/services/tien-do.service';
import GenericDrawer, { DRAWER_WIDTH_DETAIL } from '../../../../components/shared/GenericDrawer';
import DetailSection from '../../../../components/shared/DetailSection';
import DetailField from '../../../../components/shared/DetailField';
import DetailFieldGrid from '../../../../components/shared/DetailFieldGrid';
import DetailDrawerFooter from '../../../../components/shared/DetailDrawerFooter';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import Button from '../../../../components/ui/Button';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { formatDateTimeShort, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import { LOAI_DON_VI_LABEL_KEY, TRANG_THAI_META } from '../core/constants';
import { cacTrangThaiDich, suaDuocNoiDung, xoaDuoc, type QuyenNguoiDung } from '../core/trang-thai';
import type { TrangThaiPakh, VuViecPakh } from '../core/types';
import { useChuyenTrangThaiPakh, usePakhDongLoiCuaVu, usePakhLichSu } from '../hooks/use-phan-anh-khach-hang';
import ChuyenTrangThaiDialog from './ChuyenTrangThaiDialog';
import HinhAnhGallery from './HinhAnhGallery';
import TrangThaiBadge from './TrangThaiBadge';

interface Props {
  data: VuViecPakh;
  quyen: QuyenNguoiDung & { canDelete: boolean };
  onClose: () => void;
  onEdit: (item: VuViecPakh) => void;
  onDelete: (item: VuViecPakh) => void;
}

const tyLe = (v: number | null) => (v == null ? '—' : `${formatNumberVN(v * 100, { maxFractionDigits: 2 })}%`);

const VuViecDetail: React.FC<Props> = ({ data, quyen, onClose, onEdit, onDelete }) => {
  const { t } = useTranslation();
  const nav = useNavigate();
  const isMobile = useIsMobile();
  const { data: keHoachLienKet = [] } = useQuery({
    queryKey: ['tienDoXuatCont', 'ke-hoach-cua-pa', data.id],
    queryFn: () => layKeHoachCuaPhanAnh(data.id), retry: false, staleTime: 60_000,
  });
  const { data: dongLoi = [], isLoading: dongLoading } = usePakhDongLoiCuaVu(data.id);
  const { data: lichSu = [], isLoading: lichSuLoading } = usePakhLichSu(data.id);
  const [chuyenDen, setChuyenDen] = useState<TrangThaiPakh | null>(null);
  const chuyenMutation = useChuyenTrangThaiPakh(() => setChuyenDen(null));

  const dich = cacTrangThaiDich(data.trang_thai, quyen);
  // Vụ đã chốt: nội dung khoá nhưng phần Khắc phục vẫn sửa được (form tự khoá phần còn lại).
  const coSua = suaDuocNoiDung(data.trang_thai, quyen) || quyen.canUpdate || quyen.canApprove;
  const coXoa = xoaDuoc(data.trang_thai, quyen.canDelete, quyen.canAdmin);

  const tongXuat = data.tong_thung_xuat;
  const tongLoi = dongLoi.reduce((a, d) => a + d.sl_thung_loi, 0);
  const tongUsd = dongLoi.reduce((a, d) => a + d.boi_thuong_usd, 0);

  const tenDonVi = (d: (typeof dongLoi)[number]) =>
    d.loai_don_vi === 'farm' ? (d.ten_chi_nhanh ?? '—') : t(LOAI_DON_VI_LABEL_KEY[d.loai_don_vi]);

  const extraActions = [
    ...keHoachLienKet.map((kh) => (
      <Button key={kh.id} variant="outline" size="sm" onClick={() => nav(`/quan-ly-nha-so-che/tien-do-xuat-cont?tab=tien-do&mo=${encodeURIComponent(kh.id)}`)}>
        <Container size={16} className="mr-2" />
        {t('tienDoXuatCont.quayLaiTuPhanAnh', { id: kh.id })}
      </Button>
    )),
    ...dich.map((den) => (
      <Button key={den} variant="outline" size="sm" onClick={() => setChuyenDen(den)}>
        <ArrowRight size={16} className="mr-2" />
        {t('phanAnhKhachHang.chuyen.sang', { trangThai: t(TRANG_THAI_META[den].labelKey) })}
      </Button>
    )),
  ];

  return (
    <>
      <GenericDrawer
        title={t('phanAnhKhachHang.detail.title')}
        subtitle={`${data.ma_vu_viec} · ${data.so_cont}`}
        icon={<AlertTriangle className="text-primary" size={22} />}
        onClose={onClose}
        maxWidthClass={DRAWER_WIDTH_DETAIL}
        footer={
          <DetailDrawerFooter
            onClose={onClose}
            canUpdate={coSua}
            canDelete={coXoa}
            onEdit={() => onEdit(data)}
            onDelete={() => onDelete(data)}
            extraActions={<div className="flex flex-wrap items-center gap-2">{extraActions}</div>}
          />
        }
      >
        <div className="space-y-5">
          <div className="bg-card p-4 rounded-xl border border-border/50 shadow-sm flex flex-wrap items-center gap-3">
            <TrangThaiBadge value={data.trang_thai} />
            <span className="text-sm text-muted-foreground tabular-nums">
              {t('phanAnhKhachHang.detail.tongKet', {
                loi: formatNumberVN(tongLoi, { maxFractionDigits: 0 }),
                xuat: formatNumberVN(tongXuat, { maxFractionDigits: 0 }),
                usd: formatNumberVN(tongUsd, { maxFractionDigits: 2 }),
              })}
            </span>
          </div>

          <DetailSection title={t('phanAnhKhachHang.detail.thongTinCont')} icon={<Container size={14} />} variant="primary">
            <DetailFieldGrid>
              <DetailField label={t('phanAnhKhachHang.col.soCont')} value={data.so_cont} icon={<Container size={12} />} />
              <DetailField label={t('phanAnhKhachHang.col.soXe')} value={data.so_xe ?? ''} emptyText="—" icon={<Truck size={12} />} />
              <DetailField label={t('phanAnhKhachHang.col.khachHang')} value={data.khach_hang ?? ''} emptyText="—" icon={<User size={12} />} />
              <DetailField label={t('phanAnhKhachHang.col.ngayXuatCont')} value={data.ngay_xuat_cont ? formatYmdToDisplay(data.ngay_xuat_cont) : ''} emptyText="—" icon={<Calendar size={12} />} />
              <DetailField label={t('phanAnhKhachHang.col.tuan')} value={data.tuan != null ? `T${data.tuan}${data.nam_tuan ? `/${data.nam_tuan}` : ''}` : ''} emptyText="—" icon={<Calendar size={12} />} />
              <DetailField label={t('phanAnhKhachHang.col.phamCap')} value={data.pham_cap ?? ''} emptyText="—" />
              <DetailField label={t('phanAnhKhachHang.col.port')} value={data.port ?? ''} emptyText="—" />
              <DetailField label={t('phanAnhKhachHang.col.soNgayNeo')} value={data.so_ngay_neo != null ? String(data.so_ngay_neo) : ''} emptyText="—" />
              <DetailField label={t('phanAnhKhachHang.col.farmDong')} value={data.farm_dong ?? ''} emptyText="—" />
              <DetailField label={t('phanAnhKhachHang.col.ngayNhan')} value={formatYmdToDisplay(data.ngay_nhan)} icon={<Calendar size={12} />} />
              <DetailField
                label={t('phanAnhKhachHang.col.moTa')}
                value={data.mo_ta ?? ''}
                emptyText="—"
                className="col-span-1 sm:col-span-2 whitespace-pre-line"
              />
            </DetailFieldGrid>
          </DetailSection>

          <DetailSection title={t('phanAnhKhachHang.detail.dongLoi')} icon={<ListChecks size={14} />} variant="secondary">
            {dongLoading ? (
              <LoadingSpinnerWithText text={t('common.loading')} centered />
            ) : dongLoi.length === 0 ? (
              <p className="text-sm text-muted-foreground/70 italic m-0">{t('phanAnhKhachHang.detail.chuaCoDongLoi')}</p>
            ) : isMobile ? (
              <div className="space-y-2">
                {dongLoi.map((d) => (
                  <div key={d.id} className="rounded-xl border bg-card p-3.5">
                    <p className="m-0 truncate text-sm font-semibold">{tenDonVi(d)}</p>
                    <p className="m-0 mt-0.5 text-caption text-muted-foreground">
                      {[d.ten_nhom_nguyen_nhan, d.ten_loai_loi].filter(Boolean).join(' · ') || '—'}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                      {[
                        [t('phanAnhKhachHang.col.thungXuat'), formatNumberVN(d.sl_thung_xuat, { maxFractionDigits: 0 })],
                        [t('phanAnhKhachHang.col.thungLoi'), formatNumberVN(d.sl_thung_loi, { maxFractionDigits: 0 })],
                        [t('phanAnhKhachHang.col.tyLeLoi'), tyLe(d.ty_le_loi)],
                        [t('phanAnhKhachHang.col.boiThuongUsd'), formatNumberVN(d.boi_thuong_usd, { maxFractionDigits: 2 })],
                      ].map(([nhan, giaTri]) => (
                        <div key={nhan} className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                          <div className="text-caption text-muted-foreground">{nhan}</div>
                          <div className="font-semibold tabular-nums">{giaTri}</div>
                        </div>
                      ))}
                    </div>
                    {d.ghi_chu && <p className="m-0 mt-2 whitespace-pre-line text-caption text-muted-foreground">{d.ghi_chu}</p>}
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 px-3.5 py-2.5 text-sm font-semibold">
                  <span>{t('phanAnhKhachHang.detail.tong')}</span>
                  <span className="tabular-nums">
                    {formatNumberVN(tongLoi, { maxFractionDigits: 0 })}/{formatNumberVN(tongXuat, { maxFractionDigits: 0 })} · {tyLe(data.ty_le_loi)} · {formatNumberVN(tongUsd, { maxFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b border-border">
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.col.donViChiuTn')}</th>
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.col.nhomNguyenNhan')}</th>
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.col.loaiLoi')}</th>
                      <th className="px-2 py-1.5 font-medium text-right">{t('phanAnhKhachHang.col.thungXuat')}</th>
                      <th className="px-2 py-1.5 font-medium text-right">{t('phanAnhKhachHang.col.thungLoi')}</th>
                      <th className="px-2 py-1.5 font-medium text-right">{t('phanAnhKhachHang.col.tyLeLoi')}</th>
                      <th className="px-2 py-1.5 font-medium text-right">{t('phanAnhKhachHang.col.boiThuongUsd')}</th>
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.col.ghiChu')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dongLoi.map((d) => (
                      <tr key={d.id} className="border-b border-border/50 align-top">
                        <td className="px-2 py-1.5 whitespace-nowrap">{tenDonVi(d)}</td>
                        <td className="px-2 py-1.5">{d.ten_nhom_nguyen_nhan ?? '—'}</td>
                        <td className="px-2 py-1.5">{d.ten_loai_loi ?? '—'}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{formatNumberVN(d.sl_thung_xuat, { maxFractionDigits: 0 })}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{formatNumberVN(d.sl_thung_loi, { maxFractionDigits: 0 })}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{tyLe(d.ty_le_loi)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{formatNumberVN(d.boi_thuong_usd, { maxFractionDigits: 2 })}</td>
                        <td className="px-2 py-1.5 text-muted-foreground">{d.ghi_chu ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-semibold">
                      <td className="px-2 py-1.5" colSpan={3}>{t('phanAnhKhachHang.detail.tong')}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{formatNumberVN(tongXuat, { maxFractionDigits: 0 })}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{formatNumberVN(tongLoi, { maxFractionDigits: 0 })}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{tyLe(data.ty_le_loi)}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{formatNumberVN(tongUsd, { maxFractionDigits: 2 })}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </DetailSection>

          <DetailSection title={t('phanAnhKhachHang.detail.khacPhuc')} icon={<ShieldCheck size={14} />} variant="secondary">
            <DetailFieldGrid>
              <DetailField label={t('phanAnhKhachHang.form.nguyenNhanGoc')} value={data.nguyen_nhan_goc ?? ''} emptyText="—" className="col-span-1 sm:col-span-2 whitespace-pre-line" />
              <DetailField label={t('phanAnhKhachHang.form.bienPhap')} value={data.bien_phap_khac_phuc ?? ''} emptyText="—" className="col-span-1 sm:col-span-2 whitespace-pre-line" />
              <DetailField label={t('phanAnhKhachHang.form.hanKhacPhuc')} value={data.han_khac_phuc ? formatYmdToDisplay(data.han_khac_phuc) : ''} emptyText="—" icon={<Calendar size={12} />} />
              <DetailField label={t('phanAnhKhachHang.form.nguoiPhuTrach')} value={data.ten_nguoi_phu_trach ?? ''} emptyText="—" icon={<User size={12} />} />
            </DetailFieldGrid>
            <div className="mt-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2">
                <Images size={12} /> {t('phanAnhKhachHang.anh.title')} ({data.hinh_anh_urls.length})
              </div>
              {data.hinh_anh_urls.length > 0 ? (
                <HinhAnhGallery urls={data.hinh_anh_urls} />
              ) : (
                <p className="text-sm text-muted-foreground/70 italic m-0">{t('phanAnhKhachHang.anh.empty')}</p>
              )}
            </div>
          </DetailSection>

          <DetailSection title={t('phanAnhKhachHang.detail.lichSu')} icon={<History size={14} />} variant="muted">
            {lichSuLoading ? (
              <LoadingSpinnerWithText text={t('common.loading')} centered />
            ) : lichSu.length === 0 ? (
              <p className="text-sm text-muted-foreground/70 italic m-0">{t('phanAnhKhachHang.detail.chuaCoLichSu')}</p>
            ) : isMobile ? (
              <div className="space-y-2">
                {lichSu.map((l) => (
                  <div key={l.id} className="rounded-xl border bg-card p-3.5 text-sm">
                    <p className="m-0 font-medium">
                      {l.tu_trang_thai ? `${t(TRANG_THAI_META[l.tu_trang_thai].labelKey)} → ` : ''}
                      {t(TRANG_THAI_META[l.den_trang_thai].labelKey)}
                    </p>
                    <p className="m-0 mt-0.5 text-caption text-muted-foreground">
                      {formatDateTimeShort(l.tg)} · {l.ten_nguoi ?? '—'}
                    </p>
                    {l.ghi_chu && <p className="m-0 mt-1.5 whitespace-pre-line text-caption">{l.ghi_chu}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b border-border">
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.detail.thoiGian')}</th>
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.detail.chuyen')}</th>
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.detail.nguoiThucHien')}</th>
                      <th className="px-2 py-1.5 font-medium">{t('phanAnhKhachHang.chuyen.ghiChu')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lichSu.map((l) => (
                      <tr key={l.id} className="border-b border-border/50 align-top">
                        <td className="px-2 py-1.5 whitespace-nowrap tabular-nums">{formatDateTimeShort(l.tg)}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap">
                          {l.tu_trang_thai ? `${t(TRANG_THAI_META[l.tu_trang_thai].labelKey)} → ` : ''}
                          {t(TRANG_THAI_META[l.den_trang_thai].labelKey)}
                        </td>
                        <td className="px-2 py-1.5">{l.ten_nguoi ?? '—'}</td>
                        <td className="px-2 py-1.5 text-muted-foreground">{l.ghi_chu ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DetailSection>
        </div>
      </GenericDrawer>

      {chuyenDen && (
        <ChuyenTrangThaiDialog
          maVuViec={data.ma_vu_viec}
          tu={data.trang_thai}
          den={chuyenDen}
          isPending={chuyenMutation.isPending}
          onClose={() => setChuyenDen(null)}
          onConfirm={(ghiChu) => chuyenMutation.mutate({ id: data.id, den: chuyenDen, ghiChu })}
        />
      )}
    </>
  );
};

export default VuViecDetail;
