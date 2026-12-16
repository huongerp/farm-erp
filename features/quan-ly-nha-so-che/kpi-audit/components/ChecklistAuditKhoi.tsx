import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react';
import MultiImageInput from '../../../../components/ui/MultiImageInput';
import Textarea from '../../../../components/ui/Textarea';
import { uploadAnh } from '../../../../lib/media-upload';
import { cn } from '../../../../lib/utils';
import { tongHopChecklist, type ChecklistItem, type KetQuaTieuChi } from '../core/checklist';
import { fmtSo } from '../utils/dinh-dang';

const uploadAnhKpiAudit = (file: File) => uploadAnh(file, 'kpi-audit');

/** Giới hạn ảnh gốc (trước khi nén) — ảnh điện thoại thường 3–8 MB; khớp MEDIA_MAX_MB của server. */
const MAX_MB_ANH_GOC = 15;

interface Props {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  /** Lượt đã tái kiểm + người sửa không phải quản lý → chỉ xem. */
  khoa?: boolean;
  /** Lỗi theo idTieuChi (mô tả lỗi bắt buộc khi Không đạt). */
  loi?: Record<string, string>;
}

const LUA_CHON: { ma: Exclude<KetQuaTieuChi, null>; key: string; class: string }[] = [
  { ma: 'dat', key: 'kpiAudit.checklist.dat', class: 'data-[chon=true]:bg-emerald-600 data-[chon=true]:text-white data-[chon=true]:border-emerald-600' },
  { ma: 'khong_dat', key: 'kpiAudit.checklist.khongDat', class: 'data-[chon=true]:bg-rose-600 data-[chon=true]:text-white data-[chon=true]:border-rose-600' },
  { ma: 'na', key: 'kpiAudit.checklist.na', class: 'data-[chon=true]:bg-muted-foreground data-[chon=true]:text-white data-[chon=true]:border-muted-foreground' },
];

/** Khối checklist đánh giá farm trong form lượt audit: nhóm theo `nhom`, chấm Đạt / Không đạt / N/A. */
const ChecklistAuditKhoi: React.FC<Props> = ({ items, onChange, khoa = false, loi = {} }) => {
  const { t } = useTranslation();
  const tongHop = useMemo(() => tongHopChecklist(items), [items]);

  const nhom = useMemo(() => {
    const m = new Map<string, ChecklistItem[]>();
    for (const it of items) {
      const k = it.nhom || '';
      const ds = m.get(k);
      if (ds) ds.push(it);
      else m.set(k, [it]);
    }
    return [...m.entries()];
  }, [items]);

  const capNhat = (idTieuChi: string, patch: Partial<ChecklistItem>) =>
    onChange(items.map((x) => (x.idTieuChi === idTieuChi ? { ...x, ...patch } : x)));

  const daCham = tongHop.soDat + tongHop.soKhongDat + tongHop.soNa;
  const thieuAnh = tongHop.soKhongDat - tongHop.soLoiCoBangChung;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
        <span className="font-semibold">{t('kpiAudit.checklist.tongHop', { da: daCham, tong: items.length })}</span>
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-caption">
          <span className="text-emerald-700 dark:text-emerald-400">
            {t('kpiAudit.checklist.dat')}: {tongHop.soDat}
          </span>
          <span className="text-rose-700 dark:text-rose-400">
            {t('kpiAudit.checklist.khongDat')}: {tongHop.soKhongDat}
          </span>
          <span className="text-muted-foreground">
            {t('kpiAudit.checklist.na')}: {tongHop.soNa}
          </span>
          <span className="font-semibold text-foreground">{t('kpiAudit.checklist.diem', { diem: fmtSo(tongHop.diem, 2) })}</span>
        </span>
      </div>
      {thieuAnh > 0 && (
        <p className="m-0 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {t('kpiAudit.checklist.canhBaoThieuAnh', { n: thieuAnh })}
        </p>
      )}

      {nhom.map(([tenNhom, ds]) => (
        <div key={tenNhom || '__khong_nhom'} className="space-y-2">
          {tenNhom && <h5 className="m-0 text-sm font-semibold text-primary">{tenNhom}</h5>}
          {ds.map((it) => {
            const loiItem = loi[it.idTieuChi];
            return (
              <div key={it.idTieuChi} className="rounded-lg border border-border bg-card p-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-medium">
                      {it.trongYeu && <Star size={13} className="mr-1 inline fill-amber-400 text-amber-500 align-[-2px]" />}
                      {it.ten}
                    </p>
                    {it.cachKiem && <p className="m-0 mt-0.5 text-caption text-muted-foreground whitespace-pre-wrap break-words">{it.cachKiem}</p>}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {LUA_CHON.map((o) => (
                      <button
                        key={o.ma}
                        type="button"
                        data-chon={it.ketQua === o.ma}
                        disabled={khoa}
                        onClick={() => capNhat(it.idTieuChi, { ketQua: it.ketQua === o.ma ? null : o.ma })}
                        className={cn(
                          'h-8 rounded-md border border-border px-2.5 text-caption font-medium transition-colors disabled:opacity-60',
                          o.class
                        )}
                      >
                        {t(o.key)}
                      </button>
                    ))}
                  </div>
                </div>

                {it.ketQua === 'khong_dat' && (
                  <div className="mt-2 space-y-2 border-t border-border/60 pt-2">
                    <Textarea
                      label={t('kpiAudit.checklist.moTaLoi')}
                      required
                      rows={2}
                      value={it.ghiChu}
                      disabled={khoa}
                      error={loiItem}
                      onChange={(e) => capNhat(it.idTieuChi, { ghiChu: e.target.value })}
                    />
                    <MultiImageInput
                      label={t('kpiAudit.checklist.anhLoi')}
                      hint={t('kpiAudit.checklist.anhLoiHint')}
                      value={it.anh.map((src) => ({ id: src, src }))}
                      onChange={(imgs) => capNhat(it.idTieuChi, { anh: imgs.map((x) => x.src) })}
                      uploadFile={uploadAnhKpiAudit}
                      maxSizeMB={MAX_MB_ANH_GOC}
                      maxFiles={6}
                      columns={3}
                      disabled={khoa}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default ChecklistAuditKhoi;
