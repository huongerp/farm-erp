import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import type { TieuChiAudit } from '../core/checklist';
import { useLuuThuTuTieuChi, useTieuChiAudit, useXoaTieuChi } from '../hooks/use-kpi-audit';
import TieuChiAuditDialog from './TieuChiAuditDialog';

const th = 'px-3 py-2 font-medium text-left whitespace-nowrap border-b border-border';

/** Khối «Tiêu chí đánh giá farm» ở tab Cài đặt: bảng danh mục + thêm / sửa / xoá / đổi thứ tự. */
const TieuChiAuditKhoi: React.FC<{ sua: boolean }> = ({ sua }) => {
  const { t } = useTranslation();
  const q = useTieuChiAudit();
  const xoaM = useXoaTieuChi();
  const thuTuM = useLuuThuTuTieuChi();
  const confirm = useConfirmStore((s) => s.confirm);
  const [form, setForm] = useState<{ tc: TieuChiAudit | null } | null>(null);

  const ds = useMemo(() => q.data ?? [], [q.data]);
  const soDangDung = ds.filter((x) => x.dangDung).length;
  const thuTuGoiY = ds.reduce((m, x) => Math.max(m, x.thuTu), 0) + 1;

  const hoiXoa = (tc: TieuChiAudit) =>
    confirm({
      title: t('kpiAudit.caiDat.tieuChi.xoaTieuDe'),
      message: t('kpiAudit.caiDat.tieuChi.xoaNoiDung', { ten: tc.ten }),
      variant: 'danger',
      confirmText: t('common.delete'),
      onConfirm: () => xoaM.mutateAsync(tc.id).then(() => undefined),
    });

  /** Đổi chỗ với dòng liền trước / liền sau rồi ghi lại toàn bộ thứ tự. */
  const doiCho = (i: number, huong: -1 | 1) => {
    const j = i + huong;
    if (j < 0 || j >= ds.length) return;
    const moi = ds.slice();
    [moi[i], moi[j]] = [moi[j], moi[i]];
    thuTuM.mutate(moi.map((x) => x.id));
  };

  const thaoTac = (tc: TieuChiAudit, i: number) => (
    <>
      <button
        type="button"
        aria-label={t('kpiAudit.caiDat.tieuChi.len')}
        disabled={i === 0 || thuTuM.isPending}
        onClick={() => doiCho(i, -1)}
        className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
      >
        <ArrowUp size={14} />
      </button>
      <button
        type="button"
        aria-label={t('kpiAudit.caiDat.tieuChi.xuong')}
        disabled={i === ds.length - 1 || thuTuM.isPending}
        onClick={() => doiCho(i, 1)}
        className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
      >
        <ArrowDown size={14} />
      </button>
      <button type="button" aria-label={t('common.edit')} onClick={() => setForm({ tc })} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
        <Pencil size={14} />
      </button>
      <button type="button" aria-label={t('common.delete')} onClick={() => hoiXoa(tc)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-rose-600">
        <Trash2 size={14} />
      </button>
    </>
  );

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiAudit.caiDat.tieuChi.tieuDe')}</h4>
          <p className="m-0 text-caption text-muted-foreground">{t('kpiAudit.caiDat.tieuChi.ghiChu', { n: soDangDung })}</p>
        </div>
        {sua && (
          <Button type="button" size="sm" onClick={() => setForm({ tc: null })}>
            <Plus size={14} className="mr-1.5" />
            {t('kpiAudit.caiDat.tieuChi.them')}
          </Button>
        )}
      </div>

      {q.isPending ? (
        <LoadingSpinnerWithText text={t('common.loading')} className="py-6" />
      ) : q.isError ? (
        <ErrorState onRetry={() => void q.refetch()} />
      ) : ds.length === 0 ? (
        <EmptyState title={t('kpiAudit.caiDat.tieuChi.trong')} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground">
                <th className={th}>{t('kpiAudit.nhatKy.colStt')}</th>
                <th className={th}>{t('kpiAudit.caiDat.tieuChi.nhom')}</th>
                <th className={th}>{t('kpiAudit.caiDat.tieuChi.ten')}</th>
                <th className={th}>{t('kpiAudit.caiDat.tieuChi.cachKiem')}</th>
                <th className={th}>{t('kpiAudit.caiDat.tieuChi.trongYeuCot')}</th>
                <th className={th}>{t('kpiAudit.caiDat.tieuChi.dangDungCot')}</th>
                {sua && <th className={th} />}
              </tr>
            </thead>
            <tbody>
              {ds.map((tc, i) => (
                <tr key={tc.id} className="border-t border-border/60 align-top">
                  <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{tc.nhom || '—'}</td>
                  <td className="px-3 py-2 min-w-[12rem] font-medium">{tc.ten}</td>
                  <td className="px-3 py-2 min-w-[12rem] text-muted-foreground">{tc.cachKiem ?? '—'}</td>
                  <td className="px-3 py-2 text-center">
                    {tc.trongYeu ? <Star size={14} className="inline fill-amber-400 text-amber-500" /> : '—'}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{tc.dangDung ? t('kpiAudit.caiDat.dangDung') : t('kpiAudit.caiDat.ngungDung')}</td>
                  {sua && <td className="px-3 py-2 whitespace-nowrap">{thaoTac(tc, i)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && <TieuChiAuditDialog tieuChi={form.tc} thuTuGoiY={thuTuGoiY} onClose={() => setForm(null)} />}
    </section>
  );
};

export default TieuChiAuditKhoi;
