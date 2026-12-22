import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Coins, Save } from 'lucide-react';
import Button from '../../../../../components/ui/Button';
import Input from '../../../../../components/ui/Input';
import NumberInput from '../../../../../components/ui/NumberInput';
import { useIsMobile } from '../../../../../lib/hooks/use-is-mobile';
import { cn, formatDate, formatNumberVN, getTodayISO } from '../../../../../lib/utils';
import { useConfirmStore } from '../../../../../store/useConfirmStore';
import {
  khoangMucThuong,
  laCotNguong,
  mocMucThuong,
  mocMucThuongTheoNgay,
  MUC_THUONG_COT,
  type MucThuongCot,
  type MucThuongSo,
} from '../../core/muc-thuong-cai-dat';
import { useLuuMucThuong, useMucThuongCaiDat } from '../../hooks/use-muc-thuong';
import { demPhieuTheoMucThuong } from '../../services/muc-thuong.service';

interface Props {
  /** Chỉ super admin (`is_super_admin`) mới sửa. */
  coQuyen: boolean;
}

/**
 * Mức thưởng KPI (đ/ngày) + ngưỡng có thưởng theo mốc ngày, chung mọi nhà sơ chế.
 * Lưu → ghi mốc + tính lại thưởng các phiếu đã lưu trong khoảng hiệu lực (hỏi xác nhận kèm số phiếu).
 */
const MucThuongSection: React.FC<Props> = ({ coQuyen }) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const k = (s: string, o?: Record<string, unknown>) => t(`baoCaoSoChe.caiDatThuong.${s}`, o);
  const { data: caiDat, isPending, isError, error } = useMucThuongCaiDat();
  const luu = useLuuMucThuong();
  const confirm = useConfirmStore((s) => s.confirm);

  const homNay = getTodayISO();
  const [tuNgay, setTuNgay] = useState(homNay);
  /** Ô đã gõ; ô chưa gõ hiện mức đang hiệu lực ở ngày đã chọn. */
  const [daGo, setDaGo] = useState<Partial<MucThuongSo>>({});
  const [dangDem, setDangDem] = useState(false);

  const idDangApDung = useMemo(() => mocMucThuongTheoNgay(caiDat, homNay)?.id, [caiDat, homNay]);
  const mocNen = useMemo(() => mocMucThuongTheoNgay(caiDat, tuNgay), [caiDat, tuNgay]);
  const lichSu = useMemo(() => mocMucThuong(caiDat).reverse(), [caiDat]);

  const giaTri = (cot: MucThuongCot): number | undefined =>
    daGo[cot] ?? (mocNen ? Number(mocNen[cot]) : undefined);
  const thieuSo = MUC_THUONG_COT.some((cot) => giaTri(cot) == null);

  const handleLuu = async () => {
    if (!coQuyen || !caiDat || !tuNgay || thieuSo) return;
    const muc = Object.fromEntries(MUC_THUONG_COT.map((cot) => [cot, giaTri(cot)])) as MucThuongSo;
    setDangDem(true);
    let soPhieu: number;
    try {
      soPhieu = await demPhieuTheoMucThuong(caiDat, tuNgay);
    } catch (e) {
      toast.error((e as Error).message);
      return;
    } finally {
      setDangDem(false);
    }
    const { denTruoc } = khoangMucThuong(caiDat, tuNgay);
    confirm({
      title: k('xacNhanTitle'),
      variant: 'warning',
      message: k(denTruoc ? 'xacNhanMessageDen' : 'xacNhanMessage', {
        ngay: formatDate(tuNgay),
        den: denTruoc ? formatDate(denTruoc) : '',
        soPhieu,
      }),
      confirmText: k('xacNhanNut'),
      onConfirm: async () => {
        await luu.mutateAsync({ caiDat, tuNgay, muc });
        setDaGo({});
      },
    });
  };

  const hienO = (cot: MucThuongCot, v: number | string) =>
    `${formatNumberVN(Number(v))}${laCotNguong(cot) ? '%' : ''}`;

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex items-center gap-2">
        <Coins size={16} className="text-primary" aria-hidden />
        <h3 className="m-0 text-sm font-semibold">{k('title')}</h3>
      </div>
      <p className="m-0 text-xs text-muted-foreground">{k('goiY')}</p>
      {!coQuyen ? <p className="m-0 text-xs text-muted-foreground">{k('chiSuperAdmin')}</p> : null}

      {isPending ? (
        <p className="text-sm text-muted-foreground">{t('baoCaoSoChe.loading')}</p>
      ) : isError ? (
        <p className="text-sm text-rose-600">{error.message}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MUC_THUONG_COT.map((cot) => (
              <NumberInput
                key={cot}
                label={`${k(`cot.${cot}`)} (${laCotNguong(cot) ? '%' : k('donVi')})`}
                value={giaTri(cot)}
                onChange={(v) => {
                  // NumberInput gọi onChange cả khi chỉ rời ô — số không đổi thì ô vẫn theo mốc của ngày đã chọn.
                  if (v !== giaTri(cot)) setDaGo((s) => ({ ...s, [cot]: v }));
                }}
                max={laCotNguong(cot) ? 100 : undefined}
                maxFractionDigits={laCotNguong(cot) ? 2 : 0}
                showZeroFormatted
                disabled={!coQuyen}
                className="text-right"
              />
            ))}
            <Input
              type="date"
              label={k('tuNgay')}
              value={tuNgay}
              onChange={(e) => setTuNgay(e.target.value)}
              disabled={!coQuyen}
            />
          </div>

          {coQuyen ? (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                disabled={!tuNgay || thieuSo || luu.isPending || dangDem}
                onClick={() => void handleLuu()}
              >
                <Save size={14} className="mr-1.5" />
                {k('luu')}
              </Button>
            </div>
          ) : null}

          {isMobile ? (
            <div className="space-y-2.5">
              {lichSu.map((r) => (
                <div
                  key={String(r.id)}
                  className={cn(
                    'rounded-xl border border-border bg-card p-3.5 space-y-2.5',
                    r.id === idDangApDung && 'border-primary/40 bg-primary/5'
                  )}
                >
                  <div className="text-sm font-semibold">
                    {k('tuNgay')}: {formatDate(r.tu_ngay)}
                    {r.id === idDangApDung ? <span className="ml-1.5 text-primary">· {k('dangApDung')}</span> : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {MUC_THUONG_COT.map((cot) => (
                      <div key={cot} className="min-w-0 rounded-lg bg-muted/40 px-2.5 py-1.5">
                        <div className="text-caption text-muted-foreground">{k(`cot.${cot}`)}</div>
                        <div className="text-sm font-medium tabular-nums">{hienO(cot, r[cot])}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[52rem] border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-caption text-muted-foreground">
                    <th className="px-3 py-1.5 text-left font-medium">{k('tuNgay')}</th>
                    {MUC_THUONG_COT.map((cot) => (
                      <th key={cot} className="px-2 py-1.5 text-right font-medium">{k(`cot.${cot}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {lichSu.map((r) => (
                    <tr key={String(r.id)} className={cn(r.id === idDangApDung && 'bg-primary/5 font-medium')}>
                      <td className="px-3 py-1.5">
                        {formatDate(r.tu_ngay)}
                        {r.id === idDangApDung ? <span className="ml-1.5 text-primary">· {k('dangApDung')}</span> : null}
                      </td>
                      {MUC_THUONG_COT.map((cot) => (
                        <td key={cot} className="px-2 py-1.5 text-right">{hienO(cot, r[cot])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MucThuongSection;
