import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Info, MapPin } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import FilterChipMultiSelect from '../../../../components/shared/FilterChipMultiSelect';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { cn, getTodayISO } from '../../../../lib/utils';
import { khoangTheoKyNgay } from '../../shared/ky-ngay';
import { useKyNgayChip } from '../../shared/use-ky-ngay-chip';
import { demKetQua } from '../core/tinh-dinh-bien';
import { useBangDinhBien, useDinhBienQuyen, useLuuSoThang, useNoiOptions } from '../hooks/use-dinh-bien';
import { exportDinhBienToXLSX } from '../utils/export-dinh-bien';
import BangDinhBien, { type LuuDong } from './BangDinhBien';
import ChiTietDialog from './ChiTietDialog';
import KhoiSanLuong from './KhoiSanLuong';

/** Trước tháng này nhà sơ chế còn dùng phiếu kho Mua hàng, kho Sơ chế chưa có số. */
const THANG_BAT_DAU_KHO_SO_CHE = '2026-10';

const TheoDoiTab: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const quyen = useDinhBienQuyen();
  const noi = useNoiOptions();
  // Kỳ xem: mặc định tháng này (chip thời gian chuẩn hệ thống), lưu vào URL để giữ khi tải lại.
  const macDinh = useMemo(() => khoangTheoKyNgay('thisMonth', getTodayISO()), []);
  const docNgay = (v: string | null, mac: string) =>
    v == null || v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v) ? (v ?? mac) : mac;
  const tu = docNgay(searchParams.get('tu'), macDinh.tu);
  const den = docNgay(searchParams.get('den'), macDinh.den);
  const datParam = (k: string, v: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set(k, v);
        return p;
      },
      { replace: true }
    );
  const datKhoang = (a: string, b: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('tu', a);
        p.set('den', b);
        return p;
      },
      { replace: true }
    );
  const kyNgay = useKyNgayChip(tu, den, datKhoang);

  // Chưa chọn → nơi đầu tiên (gõ số được ngay). Bỏ hết lựa chọn (`noi=`) → gộp mọi nơi trong phạm vi.
  const noiParam = searchParams.get('noi');
  const chon = useMemo(() => {
    if (noiParam == null) return noi.ds.slice(0, 1).map((b) => b.id);
    const ids = new Set(noiParam.split(','));
    return noi.ds.filter((b) => ids.has(b.id)).map((b) => b.id);
  }, [noiParam, noi.ds]);
  const chiNhanhIds = useMemo(() => (chon.length > 0 ? chon : noi.ds.map((b) => b.id)), [chon, noi.ds]);
  const tenNoi = useMemo(() => new Map(noi.ds.map((b) => [b.id, b.ten_chi_nhanh])), [noi.ds]);

  const bang = useBangDinhBien(tu, den, chiNhanhIds);
  const { ketQua } = bang;
  const luuM = useLuuSoThang();
  const [moId, setMoId] = useState<string | null>(null);
  const dongMo = ketQua?.dong.find((d) => d.vatTu.id === moId) ?? null;

  // Số gõ tay lưu theo tháng → chỉ cho nhập khi kỳ nằm trong đúng một tháng và một nơi.
  const thangNhap = tu && den && tu.slice(0, 7) === den.slice(0, 7) ? tu.slice(0, 7) : null;
  const idNoi = quyen.canNhap && chiNhanhIds.length === 1 && thangNhap ? chiNhanhIds[0] : null;
  const luu: LuuDong | null =
    idNoi && thangNhap
      ? {
          tonDem: (idVatTu, tonDem) => luuM.tonDem.mutateAsync({ thang: thangNhap, idChiNhanh: idNoi, idVatTu, tonDem }),
          ghiChu: (idVatTu, ghiChu) => luuM.tonDem.mutateAsync({ thang: thangNhap, idChiNhanh: idNoi, idVatTu, ghiChu }),
        }
      : null;

  const chuaCoKhoSoChe =
    (!tu || tu.slice(0, 7) < THANG_BAT_DAU_KHO_SO_CHE) && noi.ds.some((b) => b.co_so_che && chiNhanhIds.includes(b.id));
  const nhac = [
    ...(quyen.canNhap && chiNhanhIds.length > 1 ? [t('dinhBienVatTu.nhac.chonMotNoi')] : []),
    ...(quyen.canNhap && chiNhanhIds.length === 1 && !thangNhap ? [t('dinhBienVatTu.nhac.chonMotThang')] : []),
    ...(chuaCoKhoSoChe ? [t('dinhBienVatTu.nhac.chuaCoKhoSoChe')] : []),
  ];

  const renderBody = () => {
    if (noi.isError || bang.isError) return <ErrorState onRetry={() => { void noi.refetch(); bang.refetch(); }} />;
    if (noi.isPending) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    if (noi.ds.length === 0) return <EmptyState title={t('dinhBienVatTu.khongCoNoi')} />;
    if (!ketQua) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
    const dem = demKetQua(ketQua.dong);
    const the = [
      { nhan: t('dinhBienVatTu.tong.tatCa'), so: ketQua.dong.length, phu: dem.chua_du > 0 ? t('dinhBienVatTu.tong.chuaDu', { n: dem.chua_du }) : '' },
      { nhan: t('dinhBienVatTu.tong.dat'), so: dem.dat, phu: dem.thap > 0 ? t('dinhBienVatTu.tong.thap', { n: dem.thap }) : '', mau: 'text-emerald-600 dark:text-emerald-400' },
      { nhan: t('dinhBienVatTu.tong.vuot'), so: dem.vuot, phu: '', mau: dem.vuot > 0 ? 'text-rose-600 dark:text-rose-400' : undefined },
    ];
    return (
      <div className={cn('space-y-4 transition-opacity', bang.isFetching && 'opacity-70')}>
        <KhoiSanLuong
          key={`${tu}-${den}-${idNoi ?? ''}`}
          sanLuong={ketQua.sanLuong}
          onLuu={
            idNoi && thangNhap
              ? (idSanLuong, soLuong) => luuM.sanLuong.mutateAsync({ thang: thangNhap, idChiNhanh: idNoi, idSanLuong, soLuong })
              : null
          }
        />
        <div className="grid grid-cols-3 gap-2">
          {the.map((o) => (
            <div key={o.nhan} className="rounded-lg border border-border bg-background px-3 py-2">
              <p className="text-caption text-muted-foreground">{o.nhan}</p>
              <p className={cn('text-xl font-bold tabular-nums text-foreground', o.mau)}>{o.so}</p>
              {o.phu && <p className="text-caption text-muted-foreground">{o.phu}</p>}
            </div>
          ))}
        </div>
        {ketQua.dong.length === 0 ? (
          <EmptyState title={t('dinhBienVatTu.khongPhatSinh')} />
        ) : (
          <BangDinhBien key={`bang-${tu}-${den}-${idNoi ?? ''}`} dong={ketQua.dong} luu={luu} onChon={setMoId} />
        )}
        {ketQua.soDongAn > 0 && ketQua.dong.length > 0 && (
          <p className="text-caption text-muted-foreground">{t('dinhBienVatTu.daAn', { n: ketQua.soDongAn })}</p>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex shrink-0 flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {kyNgay.chipItem.kind === 'custom' && kyNgay.chipItem.node}
          <FilterChipMultiSelect
            options={noi.ds.map((b) => ({ value: b.id, label: b.ten_chi_nhanh }))}
            value={chon}
            onChange={(v) => datParam('noi', v.join(','))}
            placeholder={t('dinhBienVatTu.tatCaNoi')}
            icon={MapPin}
            hideZeroCount={false}
            className="w-full sm:w-64"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!ketQua || ketQua.dong.length === 0}
          onClick={() => ketQua && void exportDinhBienToXLSX({ tu, den, tenNoi: chiNhanhIds.map((id) => tenNoi.get(id) ?? id), ...ketQua })}
        >
          <FileSpreadsheet size={14} className="mr-1.5" />
          {t('dinhBienVatTu.xuatExcel')}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
        {nhac.map((s) => (
          <p key={s} className="mb-3 flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-body-sm text-muted-foreground">
            <Info size={14} className="mt-0.5 shrink-0" />
            {s}
          </p>
        ))}
        {renderBody()}
      </div>
      {dongMo && <ChiTietDialog dong={dongMo} tenNoi={tenNoi} luu={luu} onClose={() => setMoId(null)} />}
    </div>
  );
};

export default TheoDoiTab;
