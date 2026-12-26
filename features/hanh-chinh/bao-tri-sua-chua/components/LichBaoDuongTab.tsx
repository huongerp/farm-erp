import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Clock, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { CONFIRM_DELETE } from '../../../../lib/button-labels';
import { createListSearchMatcher } from '../../../../lib/list-search-matcher';
import { cn } from '../../../../lib/utils';
import { useAuthStore } from '../../../../store/useStore';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { soSanhLich, trongPhamViLich, type LichBaoDuong } from '../core/lich-bao-duong';
import { usePhieuBaoTriById } from '../hooks/use-bao-tri-sua-chua';
import { useBaoTriSuaChuaViewScope } from '../hooks/use-bao-tri-sua-chua-view-scope';
import { useDeleteLichBaoDuong, useLichBaoDuongList } from '../hooks/use-lich-bao-duong';
import { LICH_BAO_DUONG_COLUMNS, useLichBaoDuongStore } from '../store/useLichBaoDuongStore';
import LichBaoDuongDrawer from './LichBaoDuongDrawer';
import LichBaoDuongFormDrawer from './LichBaoDuongFormDrawer';
import LichBaoDuongList from './LichBaoDuongList';
import LichBaoDuongToolbar, { type LocTinhTrang } from './LichBaoDuongToolbar';
import TaoPhieuBaoTriForm from './TaoPhieuBaoTriForm';
import { chuKyLabel, tinhTrangLichLabel } from './TinhTrangLichBadge';

interface Props {
  /** Lịch đang mở chi tiết — nằm trên URL (?lich=) để bấm thông báo là vào thẳng. */
  lichId: string | null;
  onLichIdChange: (id: string | null) => void;
}

const KHONG_CO: LichBaoDuong[] = [];

const khopLoc = (l: LichBaoDuong, loc: LocTinhTrang) => {
  if (loc === 'ngung_dung') return !l.dang_dung;
  if (!l.dang_dung) return false;
  if (loc === 'qua_han') return l.muc === 'qua_han';
  if (loc === 'sap_toi') return l.muc === 'sap_toi' || l.muc === 'den_han';
  return true;
};

/**
 * Ghi nhận: lịch đang có phiếu dở thì mở đúng phiếu đó để điền ngày xong,
 * chưa có thì mở form tạo phiếu điền sẵn.
 */
const GhiNhanForm: React.FC<{ lich: LichBaoDuong; onClose: () => void }> = ({ lich, onClose }) => {
  const { t } = useTranslation();
  const { data: phieu, isPending, isError } = usePhieuBaoTriById(lich.id_phieu_dang_lam);
  const dangTai = !!lich.id_phieu_dang_lam && isPending;

  useEffect(() => {
    if (!isError) return;
    toast.error(t('baoTriSuaChua.print.loadError'));
    onClose();
  }, [isError, onClose, t]);

  if (dangTai || isError) return null;
  return <TaoPhieuBaoTriForm onClose={onClose} initialData={phieu ?? undefined} lichGhiNhan={lich} />;
};

const LichBaoDuongTab: React.FC<Props> = ({ lichId, onLichIdChange }) => {
  const { t } = useTranslation();
  const { canCreate, canUpdate, canDelete } = useModulePermissionFromContext();
  const confirm = useConfirmStore((s) => s.confirm);
  const userId = useAuthStore((s) => (s.user?.id != null ? String(s.user.id) : null));
  const { viewAll, isLoading: dangTaiPhamVi } = useBaoTriSuaChuaViewScope();
  const query = useLichBaoDuongList();
  const xoa = useDeleteLichBaoDuong(() => onLichIdChange(null));

  const { searchTerm, pagination, setPage, resetState } = useLichBaoDuongStore();
  useEffect(() => resetState, [resetState]);

  const [tinhTrang, setTinhTrang] = useState<LocTinhTrang>('tat_ca');
  const [chiNhanh, setChiNhanh] = useState<string | null>(null);
  const [form, setForm] = useState<{ lich: LichBaoDuong | null } | null>(null);
  const [ghiNhan, setGhiNhan] = useState<LichBaoDuong | null>(null);

  const tatCa = query.data ?? KHONG_CO;
  const rows = useMemo(
    () => tatCa.filter((l) => trongPhamViLich(l, viewAll, userId)).sort(soSanhLich),
    [tatCa, viewAll, userId]
  );
  const counts = useMemo(() => {
    const dem = (loc: LocTinhTrang) => rows.filter((l) => khopLoc(l, loc)).length;
    return { tat_ca: dem('tat_ca'), qua_han: dem('qua_han'), sap_toi: dem('sap_toi'), ngung_dung: dem('ngung_dung') };
  }, [rows]);
  const chiNhanhOptions = useMemo(() => {
    const m = new Map<string, { value: string; label: string; count: number }>();
    for (const l of rows) {
      if (!l.id_chi_nhanh) continue;
      const cu = m.get(l.id_chi_nhanh);
      if (cu) cu.count += 1;
      else m.set(l.id_chi_nhanh, { value: l.id_chi_nhanh, label: l.ten_chi_nhanh ?? l.id_chi_nhanh, count: 1 });
    }
    return [...m.values()].sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [rows]);

  const khopTimKiem = useMemo(
    () =>
      createListSearchMatcher<LichBaoDuong>({
        columns: LICH_BAO_DUONG_COLUMNS,
        getCellText: (colId, l) => {
          switch (colId) {
            case 'tai_san':
              return [l.ten_tai_san, l.ma_tai_san, l.ten_chi_nhanh].filter(Boolean).join(' ');
            case 'chu_ky':
              return chuKyLabel(l, t);
            case 'tinh_trang':
              return [tinhTrangLichLabel(l, t), l.ma_phieu_dang_lam].filter(Boolean).join(' ');
            case 'nguoi_nhac':
              return l.ten_nguoi_nhac ?? '';
            default:
              return '';
          }
        },
      }),
    [t]
  );
  const loc = useMemo(
    () =>
      rows.filter(
        (l) => khopLoc(l, tinhTrang) && (!chiNhanh || l.id_chi_nhanh === chiNhanh) && khopTimKiem(l, searchTerm)
      ),
    [rows, tinhTrang, chiNhanh, khopTimKiem, searchTerm]
  );

  const maxPage = Math.max(1, Math.ceil(loc.length / pagination.pageSize));
  useEffect(() => {
    if (pagination.page > maxPage) setPage(maxPage);
  }, [pagination.page, maxPage, setPage]);
  const trang = loc.slice((pagination.page - 1) * pagination.pageSize, pagination.page * pagination.pageSize);

  const chiTiet = lichId ? (rows.find((l) => l.id === lichId) ?? null) : null;
  // Link thông báo trỏ tới lịch đã xoá / ngoài phạm vi: nói rõ thay vì mở trang mà không có gì.
  const khongThay = !!lichId && !!query.data && !query.isFetching && !dangTaiPhamVi && !chiTiet && !xoa.isPending;
  useEffect(() => {
    if (!khongThay) return;
    toast.warning(t('baoTriSuaChua.lich.detail.khongThay'));
    onLichIdChange(null);
  }, [khongThay, onLichIdChange, t]);

  // Có phiếu dở thì ghi nhận = sửa phiếu đó, chưa có = tạo phiếu mới.
  const coTheGhiNhan = (l: LichBaoDuong) => l.dang_dung && (l.id_phieu_dang_lam ? canUpdate : canCreate);

  const handleXoa = (l: LichBaoDuong) =>
    confirm({
      title: t('baoTriSuaChua.lich.deleteTitle'),
      message: t('baoTriSuaChua.lich.deleteMessage'),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      onConfirm: () => xoa.mutate(l.id),
    });

  const the = [
    { id: 'qua_han', label: t('baoTriSuaChua.lich.stats.quaHan'), value: counts.qua_han, icon: AlertTriangle, mau: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
    { id: 'sap_toi', label: t('baoTriSuaChua.lich.stats.sapToi'), value: counts.sap_toi, icon: Clock, mau: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
    { id: 'tong', label: t('baoTriSuaChua.lich.stats.tong'), value: counts.tat_ca, icon: Wrench, mau: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  ];

  return (
    <>
      <div className="grid grid-cols-3 gap-2 shrink-0 mb-1.5">
        {the.map((c) => (
          <div key={c.id} className="bg-card rounded-lg border border-border px-2 py-1.5 sm:p-3 flex items-center gap-2.5">
            <div className={cn('hidden sm:flex w-8 h-8 rounded-lg items-center justify-center shrink-0', c.mau)}>
              <c.icon size={15} />
            </div>
            <div className="min-w-0">
              <p className="text-2xs text-muted-foreground truncate m-0">{c.label}</p>
              <span className="text-base sm:text-lg font-bold text-foreground tabular-nums leading-tight">{c.value}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex flex-col md:rounded-xl md:border md:border-border md:bg-card md:shadow-sm overflow-hidden">
        <LichBaoDuongToolbar
          counts={counts}
          tinhTrang={tinhTrang}
          onTinhTrangChange={setTinhTrang}
          chiNhanhOptions={chiNhanhOptions}
          chiNhanh={chiNhanh}
          onChiNhanhChange={setChiNhanh}
          onAdd={canCreate ? () => setForm({ lich: null }) : undefined}
        />
        <div className="flex-1 min-h-0 flex flex-col md:px-4 md:pb-4 pt-1">
          <LichBaoDuongList
            data={trang}
            total={loc.length}
            isLoading={query.isPending || dangTaiPhamVi}
            isFetching={query.isFetching}
            isError={query.isError}
            onRetry={() => void query.refetch()}
            onView={(l) => onLichIdChange(l.id)}
            coTheGhiNhan={coTheGhiNhan}
            onGhiNhan={setGhiNhan}
            onEdit={canUpdate ? (l) => setForm({ lich: l }) : undefined}
            onDelete={canDelete ? handleXoa : undefined}
          />
        </div>
      </div>

      {chiTiet && !form && !ghiNhan && (
        <LichBaoDuongDrawer
          lich={chiTiet}
          onClose={() => onLichIdChange(null)}
          onEdit={canUpdate ? () => setForm({ lich: chiTiet }) : undefined}
          onDelete={canDelete ? () => handleXoa(chiTiet) : undefined}
          onGhiNhan={coTheGhiNhan(chiTiet) ? () => setGhiNhan(chiTiet) : undefined}
        />
      )}
      {form && <LichBaoDuongFormDrawer initialData={form.lich} onClose={() => setForm(null)} />}
      {ghiNhan && <GhiNhanForm lich={ghiNhan} onClose={() => setGhiNhan(null)} />}
    </>
  );
};

export default LichBaoDuongTab;
