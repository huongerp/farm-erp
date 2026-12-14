import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { Plus } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import MultiSelect from '../../../../components/ui/MultiSelect';
import GenericTable from '../../../../components/shared/GenericTable';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import type { ColumnConfig } from '../../../../store/createGenericStore';
import { TRANG_THAI_OT, type FarmTangCaDangKy, type TrangThaiOt } from '../core/types';
import { laNopTre, soGioOtDuKien, suatComTheoGio, trangThaiAnh } from '../core/phieu-ot';
import { caiDatTheoNgay } from '../core/suat-com';
import { useCaiDatTangCa, usePhieuOtPage, useTangCaPermissions, useTangCaViewScope } from '../hooks/use-phieu-ot';
import { useFarmTangCa } from '../hooks/use-tong-hop-tang-ca';
import PhieuOtDrawer from './PhieuOtDrawer';

const COT: ColumnConfig[] = [
  { id: 'ngay', label: 'tangCa.phieu.col.ngay', minWidth: 100 },
  { id: 'farm', label: 'tangCa.phieu.col.farm', minWidth: 140 },
  { id: 'tp15h', label: 'tangCa.phieu.col.tp15h', minWidth: 100 },
  { id: 'buongRot', label: 'tangCa.phieu.col.buongRot', minWidth: 130 },
  { id: 'thungDuKien', label: 'tangCa.phieu.col.thungDuKien', minWidth: 100 },
  { id: 'gioOt', label: 'tangCa.phieu.col.gioOt', minWidth: 100 },
  { id: 'quanSo', label: 'tangCa.phieu.col.quanSo', minWidth: 130 },
  { id: 'suatCom', label: 'tangCa.phieu.col.suatCom', minWidth: 100 },
  { id: 'anh', label: 'tangCa.phieu.col.anh', minWidth: 130 },
  { id: 'trangThai', label: 'tangCa.phieu.col.trangThai', minWidth: 140 },
  { id: 'nguoiDuyet', label: 'tangCa.phieu.col.nguoiDuyet', minWidth: 130 },
].map((c, order) => ({ ...c, visible: true, order }));

const MAU_TRANG_THAI: Record<TrangThaiOt, string> = {
  nhap: 'bg-muted text-muted-foreground',
  cho_duyet: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100',
  da_duyet: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100',
  khong_duyet: 'bg-rose-100 text-rose-900 dark:bg-rose-950/50 dark:text-rose-100',
};
const MAU_ANH: Record<string, string> = {
  du: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100',
  thieu_nghi: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100',
  thieu_vao: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100',
  thieu_ca_hai: 'bg-muted text-muted-foreground',
};
const badge = 'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap';

const PARAM_MO = ['id', 'moi', 'farm', 'ngay'] as const;

/** Tab «Phiếu đăng ký OT»: danh sách phân trang ở server + drawer; trạng thái drawer nằm trên URL (deep-link). */
const PhieuOtTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const perm = useTangCaPermissions();
  const scope = useTangCaViewScope();
  const { farms } = useFarmTangCa();
  const caiDat = useCaiDatTangCa();

  const [farmIds, setFarmIds] = useState<string[]>([]);
  const [trangThai, setTrangThai] = useState<string[]>([]);
  const [tuNgay, setTuNgay] = useState(() => dayjs().subtract(30, 'day').format('YYYY-MM-DD'));
  const [denNgay, setDenNgay] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const query = useMemo(
    () => ({
      page: page - 1,
      pageSize,
      idChiNhanh: farmIds,
      trangThai: trangThai as TrangThaiOt[],
      ngayFrom: tuNgay || null,
      ngayTo: denNgay || null,
      viewAll: scope.viewAll,
      allowedBranchIds: scope.allowedBranchIds,
    }),
    [page, pageSize, farmIds, trangThai, tuNgay, denNgay, scope.viewAll, scope.allowedBranchIds]
  );
  const list = usePhieuOtPage(query, !scope.isLoading && perm.canView);

  const idMo = searchParams.get('id');
  const moi = searchParams.get('moi') === '1';
  const drawerMo = !!idMo || moi;

  const capNhatUrl = useCallback(
    (fn: (p: URLSearchParams) => void) =>
      setSearchParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          fn(p);
          return p;
        },
        { replace: true }
      ),
    [setSearchParams]
  );
  const dong = useCallback(() => capNhatUrl((p) => PARAM_MO.forEach((k) => p.delete(k))), [capNhatUrl]);
  const moPhieu = useCallback(
    (id: string) =>
      capNhatUrl((p) => {
        PARAM_MO.forEach((k) => p.delete(k));
        p.set('id', id);
      }),
    [capNhatUrl]
  );
  const themMoi = () =>
    capNhatUrl((p) => {
      PARAM_MO.forEach((k) => p.delete(k));
      p.set('moi', '1');
    });

  const suatCom = (r: FarmTangCaDangKy) =>
    suatComTheoGio(
      soGioOtDuKien(r.gio_bat_dau_du_kien, r.gio_ket_thuc_du_kien),
      r.qs_san_xuat + r.qs_ngoai_sx,
      caiDatTheoNgay(caiDat.data ?? [], r.ngay).nguong_gio_com
    );

  const columns = useMemo(() => COT.map((c) => ({ ...c, label: t(c.label) })), [t]);
  const so = (n: number) => formatNumberVN(n, { maxFractionDigits: 1 });

  const renderTrangThai = (r: FarmTangCaDangKy) => (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={cn(badge, MAU_TRANG_THAI[r.trang_thai])}>{t(`tangCa.trangThai.${r.trang_thai}`)}</span>
      {laNopTre(r.ngay, r.tg_gui_duyet) && (
        <span
          className={cn(badge, 'bg-rose-100 text-rose-900 dark:bg-rose-950/50 dark:text-rose-100')}
          title={t('tangCa.phieu.noTreHint')}
        >
          {t('tangCa.phieu.noTre')}
        </span>
      )}
    </span>
  );
  const renderAnh = (r: FarmTangCaDangKy) => {
    const a = trangThaiAnh(r);
    return <span className={cn(badge, MAU_ANH[a])}>{t(`tangCa.anh.${a}`)}</span>;
  };

  const renderCell = (col: string, r: FarmTangCaDangKy) => {
    switch (col) {
      case 'ngay':
        return <span className="text-sm font-medium tabular-nums">{formatYmdToDisplay(r.ngay)}</span>;
      case 'farm':
        return <span className="text-sm">{r.ten_chi_nhanh ?? '—'}</span>;
      case 'tp15h':
        return <span className="text-sm tabular-nums">{so(r.tp_thung_15h)}</span>;
      case 'buongRot':
        return (
          <span className="text-sm tabular-nums">
            {so(r.buong_ton_nha_cho)} + {so(r.buong_sap_ve)}
          </span>
        );
      case 'thungDuKien':
        return <span className="text-sm tabular-nums">{so(r.thung_du_kien_them)}</span>;
      case 'gioOt':
        return (
          <span className="text-sm tabular-nums">
            {so(soGioOtDuKien(r.gio_bat_dau_du_kien, r.gio_ket_thuc_du_kien))}
          </span>
        );
      case 'quanSo':
        return (
          <span className="text-sm tabular-nums">
            {so(r.qs_san_xuat)} + {so(r.qs_ngoai_sx)}
          </span>
        );
      case 'suatCom':
        return <span className="text-sm tabular-nums font-semibold text-primary">{so(suatCom(r))}</span>;
      case 'anh':
        return renderAnh(r);
      case 'trangThai':
        return renderTrangThai(r);
      case 'nguoiDuyet':
        return <span className="text-sm text-muted-foreground">{r.ten_nguoi_duyet?.trim() || '—'}</span>;
      default:
        return null;
    }
  };

  const renderMobileCard = (r: FarmTangCaDangKy) => (
    <div
      role="button"
      tabIndex={0}
      onClick={() => moPhieu(r.id)}
      onKeyDown={(e) => e.key === 'Enter' && moPhieu(r.id)}
      className="bg-card rounded-xl border border-border p-3.5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold text-sm truncate">{r.ten_chi_nhanh ?? '—'}</h4>
          <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">{formatYmdToDisplay(r.ngay)}</p>
        </div>
        <div className="shrink-0">{renderTrangThai(r)}</div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 text-sm tabular-nums">
        {(
          [
            ['tp15h', so(r.tp_thung_15h)],
            ['thungDuKien', so(r.thung_du_kien_them)],
            ['gioOt', so(soGioOtDuKien(r.gio_bat_dau_du_kien, r.gio_ket_thuc_du_kien))],
            ['quanSo', `${so(r.qs_san_xuat)} + ${so(r.qs_ngoai_sx)}`],
            ['suatCom', so(suatCom(r))],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <div className="text-xs text-muted-foreground">{t(`tangCa.phieu.col.${k}`)}</div>
            <div className="font-semibold">{v}</div>
          </div>
        ))}
        <div>
          <div className="text-xs text-muted-foreground">{t('tangCa.phieu.col.anh')}</div>
          <div className="mt-0.5">{renderAnh(r)}</div>
        </div>
      </div>
    </div>
  );

  const doiLoc = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
        <h2 className="text-sm font-semibold text-foreground">{t('tangCa.phieu.tieuDe')}</h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="w-[180px]">
            <MultiSelect
              options={farms.map((f) => ({ value: f.id, label: f.ten }))}
              value={farmIds}
              onChange={doiLoc(setFarmIds)}
              placeholder={t('tangCa.phieu.loc.farm')}
            />
          </div>
          <div className="w-[150px]">
            <MultiSelect
              options={TRANG_THAI_OT.map((s) => ({ value: s, label: t(`tangCa.trangThai.${s}`) }))}
              value={trangThai}
              onChange={doiLoc(setTrangThai)}
              placeholder={t('tangCa.phieu.loc.trangThai')}
            />
          </div>
          <div className="w-[140px]">
            <Input
              type="date"
              aria-label={t('tangCa.phieu.loc.tuNgay')}
              value={tuNgay}
              onChange={(e) => doiLoc(setTuNgay)(e.target.value)}
            />
          </div>
          <div className="w-[140px]">
            <Input
              type="date"
              aria-label={t('tangCa.phieu.loc.denNgay')}
              value={denNgay}
              onChange={(e) => doiLoc(setDenNgay)(e.target.value)}
            />
          </div>
          {perm.canCreate && (
            <Button size="sm" onClick={themMoi}>
              <Plus size={16} />
              <span className="ml-1">{t('tangCa.phieu.them')}</span>
            </Button>
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        <GenericTable<FarmTangCaDangKy>
          data={list.data?.data ?? []}
          columns={columns}
          isLoading={list.isPending && !list.data}
          isFetching={list.isFetching}
          isError={list.isError}
          onRetry={() => list.refetch()}
          totalRecordsOverride={list.data?.totalCount ?? 0}
          loadingText={t('tangCa.phieu.dangTai')}
          selectedIds={new Set<string>()}
          onToggleSelection={() => {}}
          onToggleAll={() => {}}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
          renderCell={renderCell}
          renderMobileCard={renderMobileCard}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => moPhieu(r.id)}
          emptyTitle={t('tangCa.phieu.rong')}
          emptyDescription={t('tangCa.phieu.rongGoiY')}
        />
      </div>
      {drawerMo && (
        <PhieuOtDrawer
          key={idMo ?? 'moi'}
          id={idMo}
          khoiTao={{ farm: searchParams.get('farm'), ngay: searchParams.get('ngay') }}
          onClose={dong}
          onMoPhieu={moPhieu}
        />
      )}
    </div>
  );
};

export default PhieuOtTab;
