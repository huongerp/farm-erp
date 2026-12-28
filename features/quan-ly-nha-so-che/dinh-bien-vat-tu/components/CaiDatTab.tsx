import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../../../components/ui/Button';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { CONFIRM_DELETE } from '../../../../lib/button-labels';
import { cn } from '../../../../lib/utils';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { dinhMucHieuLuc, vatTuDungLoai } from '../core/tinh-dinh-bien';
import type { LoaiSanLuong, VatTu } from '../core/types';
import { thangHienTai, useLoaiSanLuong, useVatTu, useXoaLoaiSanLuong } from '../hooks/use-dinh-bien';
import { fmtDinhMuc } from '../utils/dinh-dang';
import LoaiSanLuongDialog from './LoaiSanLuongDialog';
import VatTuFormDialog from './VatTuFormDialog';

const Khoi: React.FC<{ tieuDe: string; nutThem: string; onThem: () => void; children: React.ReactNode }> = ({ tieuDe, nutThem, onThem, children }) => (
  <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
    <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
      <h3 className="text-sm font-semibold text-foreground">{tieuDe}</h3>
      <Button type="button" size="sm" onClick={onThem}>
        <Plus size={14} className="mr-1.5" />
        {nutThem}
      </Button>
    </div>
    {children}
  </section>
);

interface DongProps {
  ten: string;
  phu: string[];
  ngung: boolean;
  nhanNgung: string;
  onClick: () => void;
  xoa?: { nhan: string; dangXoa: boolean; onXoa: () => void };
}

const Dong: React.FC<DongProps> = ({ ten, phu, ngung, nhanNgung, onClick, xoa }) => (
  <div className="flex items-center border-b border-border last:border-0 hover:bg-muted/40">
    <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left">
      <span className={cn('min-w-0 flex-1', ngung && 'opacity-60')}>
        <span className="block text-body-sm font-medium text-foreground">
          {ten}
          {ngung && <span className="ml-2 inline-block whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-caption font-normal text-muted-foreground">{nhanNgung}</span>}
        </span>
        {phu.map((s) => (
          <span key={s} className="block text-caption text-muted-foreground">
            {s}
          </span>
        ))}
      </span>
      <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
    </button>
    {xoa && (
      <button
        type="button"
        onClick={xoa.onXoa}
        disabled={xoa.dangXoa}
        title={xoa.nhan}
        aria-label={xoa.nhan}
        className="mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
      >
        <Trash2 size={16} />
      </button>
    )}
  </div>
);

/** Tab Cài đặt (quyền quản trị module): vật tư theo dõi và loại sản lượng. */
const CaiDatTab: React.FC = () => {
  const { t } = useTranslation();
  const vatTuQ = useVatTu();
  const loaiQ = useLoaiSanLuong();
  const xoaM = useXoaLoaiSanLuong();
  const confirm = useConfirmStore((s) => s.confirm);
  const [vatTuMo, setVatTuMo] = useState<VatTu | 'moi' | null>(null);
  const [loaiMo, setLoaiMo] = useState<LoaiSanLuong | 'moi' | null>(null);

  if (vatTuQ.isError || loaiQ.isError) return <ErrorState onRetry={() => { void vatTuQ.refetch(); void loaiQ.refetch(); }} />;
  if (!vatTuQ.data || !loaiQ.data) return <LoadingSpinnerWithText text={t('common.loading')} className="py-10" />;
  const vatTu = vatTuQ.data;
  const loai = loaiQ.data;
  const loaiTheoId = new Map(loai.map((l) => [l.id, l]));
  const ngung = t('dinhBienVatTu.caiDat.ngung');

  const phuVatTu = (v: VatTu): string[] => {
    const dm = dinhMucHieuLuc(v.dinhMuc, thangHienTai())
      .filter((d) => d.dinhMuc > 0)
      .map((d) => `${fmtDinhMuc(d.dinhMuc)} ${v.dvtSuDung}/${loaiTheoId.get(d.idSanLuong)?.ten ?? '?'}`);
    return [
      [t('dinhBienVatTu.caiDat.quyDoi', { kho: v.dvtKho, heSo: fmtDinhMuc(v.heSoQuyDoi), sd: v.dvtSuDung }), dm.length > 0 ? dm.join(' + ') : t('dinhBienVatTu.caiDat.chuaDinhMuc')].join(' · '),
      v.hangHoa.length > 0
        ? t('dinhBienVatTu.caiDat.maGan', { ma: v.hangHoa.map((h) => `${h.ma} (${t(`dinhBienVatTu.nguonHang.${h.nguon}`)})`).join(', ') })
        : t('dinhBienVatTu.caiDat.chuaGanMa'),
    ];
  };
  const xoaLoai = (l: LoaiSanLuong) => {
    const dangDung = vatTuDungLoai(vatTu, l.id);
    if (dangDung.length > 0) {
      toast.error(t('dinhBienVatTu.loai.xoaDangDung', { ten: l.ten, vatTu: dangDung.join(', ') }));
      return;
    }
    confirm({
      title: t('dinhBienVatTu.loai.xoa'),
      message: t('dinhBienVatTu.loai.xoaHoi', { ten: l.ten }),
      variant: 'danger',
      confirmText: CONFIRM_DELETE(),
      onConfirm: () => xoaM.mutate(l.id),
    });
  };
  const phuLoai = (l: LoaiSanLuong): string[] => [
    [
      l.dvt,
      t(`dinhBienVatTu.nguon.${l.nguon}`),
      ...(l.nguon === 'bcsc_thung' ? [l.phamCap.length > 0 ? l.phamCap.join(', ') : t('dinhBienVatTu.loai.moiPhamCap')] : []),
      ...(l.coThung ? [t(`dinhBienVatTu.loai.co${l.coThung}`)] : []),
    ].join(' · '),
  ];

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
      <Khoi tieuDe={t('dinhBienVatTu.caiDat.vatTu')} nutThem={t('dinhBienVatTu.form.themVatTu')} onThem={() => setVatTuMo('moi')}>
        {vatTu.length === 0 ? (
          <EmptyState title={t('dinhBienVatTu.caiDat.chuaCoVatTu')} />
        ) : (
          vatTu.map((v) => <Dong key={v.id} ten={v.ten} phu={phuVatTu(v)} ngung={!v.dangDung} nhanNgung={ngung} onClick={() => setVatTuMo(v)} />)
        )}
      </Khoi>
      <Khoi tieuDe={t('dinhBienVatTu.caiDat.loaiSanLuong')} nutThem={t('dinhBienVatTu.loai.them')} onThem={() => setLoaiMo('moi')}>
        {loai.map((l) => (
          <Dong
            key={l.id}
            ten={l.ten}
            phu={phuLoai(l)}
            ngung={!l.dangDung}
            nhanNgung={ngung}
            onClick={() => setLoaiMo(l)}
            xoa={{ nhan: t('dinhBienVatTu.loai.xoaTen', { ten: l.ten }), dangXoa: xoaM.isPending, onXoa: () => xoaLoai(l) }}
          />
        ))}
      </Khoi>
      {vatTuMo && <VatTuFormDialog vatTu={vatTuMo === 'moi' ? null : vatTuMo} tatCaVatTu={vatTu} loaiSanLuong={loai} onClose={() => setVatTuMo(null)} />}
      {loaiMo && <LoaiSanLuongDialog loai={loaiMo === 'moi' ? null : loaiMo} tatCa={loai} onClose={() => setLoaiMo(null)} />}
    </div>
  );
};

export default CaiDatTab;
