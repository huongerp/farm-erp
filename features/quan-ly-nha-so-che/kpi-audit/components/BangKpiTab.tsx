import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Lock, LockOpen, Printer } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Select from '../../../../components/ui/Select';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { formatDateTime } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import ThanhChonThang from '../../kpi-giam-sat/components/ThanhChonThang';
import { kpiAuditPreviewUrl } from '../core/preview-url';
import { thangHienTai, useBangKpiAudit, useChotKpiAudit, useKpiAuditPermissions, useMoChotKpiAudit, useNhanVienAuditList } from '../hooks/use-kpi-audit';
import { exportKpiAuditToXLSX } from '../utils/export-kpi-audit';
import { fmtPct } from '../utils/dinh-dang';
import BangKpiAuditBang from './BangKpiAuditBang';
import NhapThangAuditKhoi from './NhapThangAuditKhoi';

/** Một ô thông tin đầu bảng (nhãn nhỏ + giá trị). */
const OThongTin: React.FC<{ nhan: string; children: React.ReactNode }> = ({ nhan, children }) => (
  <div className="min-w-0">
    <p className="m-0 text-caption text-muted-foreground">{nhan}</p>
    <p className="m-0 text-sm font-medium break-words">{children}</p>
  </div>
);

/** Tab «Bảng KPI»: KPI 8 chỉ số của 1 nhân viên audit trong tháng (tính sống hoặc ảnh chụp đã chốt). */
const BangKpiTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const perm = useKpiAuditPermissions();
  const thangParam = searchParams.get('thang');
  const thang = thangParam && /^\d{4}-\d{2}$/.test(thangParam) ? thangParam : thangHienTai();
  const datParam = (k: string, v: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set(k, v);
        return p;
      },
      { replace: true }
    );

  const nvQ = useNhanVienAuditList();
  // Cấp cao chọn trong NV đang dùng; người khác chỉ thấy chính mình (nếu có trong danh sách audit).
  const options = useMemo(
    () =>
      nvQ.ds
        .filter((r) => r.dangDung && (perm.capCao || r.idNhanVien === perm.currentEmployeeId))
        .map((r) => ({ value: r.idNhanVien, label: r.hoTen })),
    [nvQ.ds, perm.capCao, perm.currentEmployeeId]
  );
  const nvParam = searchParams.get('nv') ?? '';
  const idNhanVien = options.some((o) => o.value === nvParam) ? nvParam : (options[0]?.value ?? '');
  const tenNv = options.find((o) => o.value === idNhanVien)?.label ?? '';

  const bang = useBangKpiAudit(thang, idNhanVien);
  const { chot, ketQua } = bang;
  const daChot = chot != null;
  const chotM = useChotKpiAudit();
  const moChotM = useMoChotKpiAudit();
  const confirm = useConfirmStore((s) => s.confirm);
  const thangHienThi = `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;
  const dangTai = nvQ.isPending || perm.isLoading || bang.isLoading;
  const thieuDeChot = ketQua?.thieuDeChot ?? [];
  const duLieuChot = bang.taoDuLieuChot();

  const hoiChot = () => {
    if (!ketQua || !duLieuChot) return;
    confirm({
      title: t('kpiAudit.bang.chotTieuDe', { thang: thangHienThi }),
      message: t('kpiAudit.bang.chotNoiDung', { ten: tenNv, diem: fmtPct(ketQua.tongDiem, 2), loai: ketQua.xepLoai }),
      variant: 'warning',
      confirmText: t('kpiAudit.bang.chotThang'),
      onConfirm: () =>
        chotM
          .mutateAsync({ thang, idNhanVien, tongDiem: ketQua.tongDiem, xepLoai: ketQua.xepLoai, duLieu: duLieuChot })
          .then(() => undefined),
    });
  };
  const hoiMoChot = () =>
    confirm({
      title: t('kpiAudit.bang.moChotTieuDe', { thang: thangHienThi }),
      message: t('kpiAudit.bang.moChotNoiDung'),
      variant: 'danger',
      confirmText: t('kpiAudit.bang.moChot'),
      onConfirm: () => moChotM.mutateAsync({ thang, idNhanVien }).then(() => undefined),
    });

  const renderBody = () => {
    if (dangTai) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (options.length === 0) return <EmptyState title={perm.capCao ? t('kpiAudit.bang.chuaCoNhanVien') : t('kpiAudit.bang.khongPhaiAudit')} />;
    if (bang.isError) return <ErrorState onRetry={bang.refetch} />;
    if (!ketQua || !bang.dauBang) return <EmptyState title={t('kpiAudit.bang.chuaCoNhanVien')} />;
    const d = bang.dauBang;
    return (
      <div className="space-y-4">
        <section className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3 lg:grid-cols-3">
          <OThongTin nhan={t('kpiAudit.bang.hoTen')}>{d.hoTen}</OThongTin>
          <OThongTin nhan={t('kpiAudit.bang.maNv')}>{d.maAudit || '—'}</OThongTin>
          <OThongTin nhan={t('kpiAudit.bang.kyDanhGia')}>{t('kpiAudit.bang.kyDanhGiaGiaTri', { thang: thangHienThi })}</OThongTin>
          <OThongTin nhan={t('kpiAudit.bang.phamVi')}>{d.phamVi.length ? d.phamVi.join(', ') : '—'}</OThongTin>
          <OThongTin nhan={t('kpiAudit.bang.quanLy')}>{d.quanLy ?? '—'}</OThongTin>
          <OThongTin nhan={t('kpiAudit.bang.ngayChot')}>{chot ? formatDateTime(chot.tgChot) : t('kpiAudit.chuaChot')}</OThongTin>
        </section>
        <BangKpiAuditBang bang={bang} />
        <NhapThangAuditKhoi
          key={`${thang}-${idNhanVien}-${daChot}-${JSON.stringify(bang.nhap)}`}
          thang={thang}
          idNhanVien={idNhanVien}
          nhap={bang.nhap}
          sua={perm.quanLy && !daChot}
        />
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <ThanhChonThang value={thang} onChange={(v) => datParam('thang', v)} label={t('kpiAudit.thang')} />
          {options.length > 0 && (
            <div className="w-full sm:w-64">
              <Select options={options} value={idNhanVien} onChange={(e) => datParam('nv', e.target.value)} aria-label={t('kpiAudit.nhanVien')} disabled={!perm.capCao} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {perm.canChot && ketQua && !daChot && (
            <Button
              type="button"
              size="sm"
              disabled={chotM.isPending || bang.isLoading || thieuDeChot.length > 0 || !duLieuChot}
              title={thieuDeChot.length > 0 ? t('kpiAudit.bang.thieuDeChotChuaKeHoach') : undefined}
              onClick={hoiChot}
            >
              <Lock size={14} className="mr-1.5" />
              {t('kpiAudit.bang.chotThang')}
            </Button>
          )}
          {perm.canMoChot && daChot && (
            <Button type="button" variant="outline" size="sm" disabled={moChotM.isPending} onClick={hoiMoChot}>
              <LockOpen size={14} className="mr-1.5" />
              {t('kpiAudit.bang.moChot')}
            </Button>
          )}
          {ketQua && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => navigate(kpiAuditPreviewUrl(thang, idNhanVien))}>
                <Printer size={14} className="mr-1.5" />
                {t('kpiAudit.bang.in')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void exportKpiAuditToXLSX({ thang, tenNv, bang })}>
                <FileSpreadsheet size={14} className="mr-1.5" />
                {t('kpiAudit.bang.xuatExcel')}
              </Button>
            </>
          )}
        </div>
      </div>
      {daChot && (
        <p className="shrink-0 m-0 mx-4 mt-3 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Lock size={14} className="shrink-0" />
          <span className="rounded bg-emerald-600 px-1.5 text-caption font-semibold text-white">{t('kpiAudit.bang.daChotBadge')}</span>
          {t('kpiAudit.bang.daChotBoi', { nguoi: chot.nguoiChot ?? '—', luc: formatDateTime(chot.tgChot) })}
        </p>
      )}
      {!daChot && thieuDeChot.length > 0 && perm.canChot && (
        <p className="shrink-0 m-0 mx-4 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {t('kpiAudit.bang.thieuDeChotChuaKeHoach')}
        </p>
      )}
      <p className="shrink-0 m-0 px-4 pt-2 text-caption text-muted-foreground">{t('kpiAudit.bang.ghiChu')}</p>
      <div className="flex-1 min-h-0 overflow-auto p-4">{renderBody()}</div>
    </div>
  );
};

export default BangKpiTab;
