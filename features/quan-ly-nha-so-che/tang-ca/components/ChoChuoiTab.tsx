import React, { useMemo, useState } from 'react';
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
import { TRANG_THAI_OT, type TrangThaiOt } from '../core/types';
import { trangThaiAnhCho, type FarmChoChuoi } from '../core/cho-chuoi';
import { useTangCaPermissions, useTangCaViewScope } from '../hooks/use-phieu-ot';
import { useFarmTangCa } from '../hooks/use-tong-hop-tang-ca';
import { useChoChuoiPage } from '../hooks/use-cho-chuoi';
import ChoChuoiDrawer from './ChoChuoiDrawer';
import ChoChuoiTongHop from './ChoChuoiTongHop';

const COT: ColumnConfig[] = [
  { id: 'ngay', label: 'tangCa.phieu.col.ngay', minWidth: 100 },
  { id: 'farm', label: 'tangCa.phieu.col.farm', minWidth: 130 },
  { id: 'khau', label: 'tangCa.choChuoi.f.khau', minWidth: 130 },
  { id: 'soNguoi', label: 'tangCa.choChuoi.f.soNguoi', minWidth: 90 },
  { id: 'thoiGian', label: 'tangCa.choChuoi.col.thoiGian', minWidth: 120 },
  { id: 'gioCho', label: 'tangCa.choChuoi.f.gioCho', minWidth: 90 },
  { id: 'lyDo', label: 'tangCa.choChuoi.f.lyDo', minWidth: 180 },
  { id: 'tyLe', label: 'tangCa.choChuoi.f.tyLeTru', minWidth: 90 },
  { id: 'gioTru', label: 'tangCa.choChuoi.f.gioTru', minWidth: 90 },
  { id: 'anh', label: 'tangCa.phieu.col.anh', minWidth: 130 },
  { id: 'trangThai', label: 'tangCa.phieu.col.trangThai', minWidth: 110 },
  { id: 'nguoiDuyet', label: 'tangCa.phieu.col.nguoiDuyet', minWidth: 130 },
].map((c, order) => ({ ...c, visible: true, order }));

const XANH = 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100';
const VANG = 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100';
const MAU_TRANG_THAI: Record<TrangThaiOt, string> = {
  nhap: 'bg-muted text-muted-foreground',
  cho_duyet: VANG,
  da_duyet: XANH,
  khong_duyet: 'bg-rose-100 text-rose-900 dark:bg-rose-950/50 dark:text-rose-100',
};
const badge = 'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap';
const so2 = (n: number) => formatNumberVN(n, { maxFractionDigits: 2 });

/** Tab «Chờ chuối»: Nhật ký (từng lần chờ, phân trang ở server) và Tổng hợp theo ngày × nhà. */
const ChoChuoiTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const perm = useTangCaPermissions();
  const scope = useTangCaViewScope();
  const { farms } = useFarmTangCa();

  const [farmIds, setFarmIds] = useState<string[]>([]);
  const [trangThai, setTrangThai] = useState<string[]>([]);
  const [tuNgay, setTuNgay] = useState(() => dayjs().subtract(30, 'day').format('YYYY-MM-DD'));
  const [denNgay, setDenNgay] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const tongHop = searchParams.get('cxem') === 'tong-hop';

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
  const list = useChoChuoiPage(query, !tongHop && !scope.isLoading && perm.canView);

  const idMo = searchParams.get('id');
  const drawerMo = !!idMo || searchParams.get('moi') === '1';
  /** Đặt tham số URL; null = bỏ. */
  const datUrl = (params: Record<string, string | null>) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(params)) {
          if (v == null) p.delete(k);
          else p.set(k, v);
        }
        return p;
      },
      { replace: true }
    );
  const moPhieu = (id: string) => datUrl({ id, moi: null });

  const columns = useMemo(() => COT.map((c) => ({ ...c, label: t(c.label) })), [t]);
  const renderTrangThai = (r: FarmChoChuoi) => (
    <span className={cn(badge, MAU_TRANG_THAI[r.trang_thai])}>{t(`tangCa.trangThai.${r.trang_thai}`)}</span>
  );
  const renderAnh = (r: FarmChoChuoi) => {
    const a = trangThaiAnhCho(r);
    return <span className={cn(badge, a === 'du' ? XANH : a === 'thieu_ca_hai' ? 'bg-muted text-muted-foreground' : VANG)}>{t(`tangCa.choChuoi.anh.${a}`)}</span>;
  };
  /** Giờ trừ chỉ có hiệu lực khi đã duyệt → chưa duyệt thì hiện mờ. */
  const renderGioTru = (r: FarmChoChuoi) => (
    <span
      className={cn('tabular-nums', r.trang_thai === 'da_duyet' ? 'font-semibold text-primary' : 'text-muted-foreground')}
      title={r.trang_thai === 'da_duyet' ? undefined : t('tangCa.choChuoi.chuaTruHint')}
    >
      {so2(r.gio_tru)}
    </span>
  );
  const thoiGian = (r: FarmChoChuoi) => `${r.gio_bat_dau}–${r.gio_ket_thuc}`;

  const renderCell = (col: string, r: FarmChoChuoi) => {
    switch (col) {
      case 'ngay':
        return <span className="text-sm font-medium tabular-nums">{formatYmdToDisplay(r.ngay)}</span>;
      case 'farm':
        return <span className="text-sm">{r.ten_chi_nhanh ?? '—'}</span>;
      case 'khau':
        return <span className="text-sm">{t(`tangCa.choChuoi.khau.${r.khau}`)}</span>;
      case 'soNguoi':
        return <span className="text-sm tabular-nums">{r.so_nguoi}</span>;
      case 'thoiGian':
        return <span className="text-sm tabular-nums">{thoiGian(r)}</span>;
      case 'gioCho':
        return <span className="text-sm tabular-nums">{so2(r.tong_gio_cho)}</span>;
      case 'lyDo':
        return (
          <span className="text-sm" title={r.ghi_chu ?? undefined}>
            {r.ly_do === 'khac' && r.ghi_chu ? r.ghi_chu : t(`tangCa.choChuoi.lyDo.${r.ly_do}`)}
          </span>
        );
      case 'tyLe':
        return <span className="text-sm tabular-nums">{so2(r.ty_le_tru)}%</span>;
      case 'gioTru':
        return <span className="text-sm">{renderGioTru(r)}</span>;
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

  const renderMobileCard = (r: FarmChoChuoi) => (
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
          <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
            {formatYmdToDisplay(r.ngay)} · {thoiGian(r)}
          </p>
        </div>
        <div className="shrink-0">{renderTrangThai(r)}</div>
      </div>
      <p className="mt-2 text-sm">
        {t(`tangCa.choChuoi.khau.${r.khau}`)} · {t(`tangCa.choChuoi.lyDo.${r.ly_do}`)}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 text-sm tabular-nums">
        {(
          [
            ['soNguoi', r.so_nguoi],
            ['gioCho', so2(r.tong_gio_cho)],
            ['gioTru', renderGioTru(r)],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <div className="text-xs text-muted-foreground">{t(`tangCa.choChuoi.f.${k}`)}</div>
            <div className="font-semibold">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-2">{renderAnh(r)}</div>
    </div>
  );

  const doiLoc = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="shrink-0 flex flex-col gap-2 px-4 py-3 border-b border-border lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex shrink-0 self-start rounded-lg bg-muted p-0.5" role="group" aria-label={t('tangCa.choChuoi.cheDoXem')}>
          {([false, true] as const).map((th) => (
            <button
              key={String(th)}
              type="button"
              aria-pressed={tongHop === th}
              onClick={() => datUrl({ cxem: th ? 'tong-hop' : null })}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                tongHop === th ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t(th ? 'tangCa.choChuoi.tongHop' : 'tangCa.choChuoi.nhatKy')}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="w-[180px]">
            <MultiSelect
              options={farms.map((f) => ({ value: f.id, label: f.ten }))}
              value={farmIds}
              onChange={doiLoc(setFarmIds)}
              placeholder={t('tangCa.phieu.loc.farm')}
            />
          </div>
          {!tongHop && (
            <div className="w-[150px]">
              <MultiSelect
                options={TRANG_THAI_OT.map((s) => ({ value: s, label: t(`tangCa.trangThai.${s}`) }))}
                value={trangThai}
                onChange={doiLoc(setTrangThai)}
                placeholder={t('tangCa.phieu.loc.trangThai')}
              />
            </div>
          )}
          <div className="w-[140px]">
            <Input type="date" aria-label={t('tangCa.phieu.loc.tuNgay')} value={tuNgay} onChange={(e) => doiLoc(setTuNgay)(e.target.value)} />
          </div>
          <div className="w-[140px]">
            <Input type="date" aria-label={t('tangCa.phieu.loc.denNgay')} value={denNgay} onChange={(e) => doiLoc(setDenNgay)(e.target.value)} />
          </div>
          {perm.canCreate && (
            <Button size="sm" onClick={() => datUrl({ moi: '1', id: null })}>
              <Plus size={16} />
              <span className="ml-1">{t('tangCa.phieu.them')}</span>
            </Button>
          )}
        </div>
      </div>
      <div className={cn('flex-1 min-h-0', tongHop ? 'overflow-y-auto p-4' : 'overflow-hidden')}>
        {tongHop ? (
          <ChoChuoiTongHop tuNgay={tuNgay} denNgay={denNgay} farmIds={farmIds} />
        ) : (
          <GenericTable<FarmChoChuoi>
            data={list.data?.data ?? []}
            columns={columns}
            isLoading={list.isPending && !list.data}
            isFetching={list.isFetching}
            isError={list.isError}
            onRetry={() => list.refetch()}
            totalRecordsOverride={list.data?.totalCount ?? 0}
            loadingText={t('tangCa.choChuoi.dangTai')}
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
            emptyTitle={t('tangCa.choChuoi.rong')}
            emptyDescription={t('tangCa.phieu.rongGoiY')}
          />
        )}
      </div>
      {drawerMo && <ChoChuoiDrawer key={idMo ?? 'moi'} id={idMo} onClose={() => datUrl({ id: null, moi: null })} />}
    </div>
  );
};

export default ChoChuoiTab;
