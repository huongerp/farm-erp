import i18n from '../../../../lib/i18n';
import { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../../../../components/shared/Modal';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import { cn, formatDate } from '../../../../lib/utils';
import type { TdxcData } from '../core/tien-do';
import { loiTdxc, useLuuNhap } from '../services/tien-do.service';
import { docFileKeHoach, goiNhap, kiemTraNhap, type DongNhap, type KeHoachNhap } from '../utils/xlsx';

interface Props { data: TdxcData; onClose: () => void }

export default function NhapExcel({ data, onClose }: Props) {
  const [ds, setDs] = useState<KeHoachNhap[]>([]); const [loiFile, setLoiFile] = useState<string[]>([]); const [tenFile, setTenFile] = useState('');
  const [dangDoc, setDangDoc] = useState(false); const fileRef = useRef<HTMLInputElement>(null);
  const luu = useLuuNhap();
  const chiNhanh = data.chi_nhanh.filter((c) => c.co_so_che && c.sua_duoc);
  const hangOpts = data.hang_hoa.map((h) => ({ value: h.id, label: `${h.ma} — ${h.ten}${h.pham_cap ? ` (${h.pham_cap})` : ''}` }));
  const loi = useMemo(() => kiemTraNhap(ds, data, (id) => chiNhanh.some((c) => c.id === id)), [ds, data, chiNhanh]);

  const doc = async (f: File | null) => {
    if (!f) return;
    setTenFile(f.name); setDangDoc(true); setLoiFile([]); setDs([]);
    try { const kq = await docFileKeHoach(f, data); setDs(kq.ds); setLoiFile(kq.loiFile); }
    catch (e) { setLoiFile([e instanceof Error ? e.message : 'Không đọc được file Excel.']); }
    finally { setDangDoc(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const doiDong = (kKey: string, dKey: string, patch: Partial<DongNhap>) => {
    setDs((cur) => cur.map((k) => {
      if (k.key !== kKey) return k;
      const nhom = k.dong.find((x) => x.key === dKey)?.nhom;
      return {
        ...k,
        dong: k.dong.map((d) => {
          if (d.key === dKey) return { ...d, ...patch };
          if (patch.id_hang_hoa && d.nhom === nhom) return { ...d, id_hang_hoa: patch.id_hang_hoa };
          return d;
        }),
      };
    }));
  };
  const chiaDong = (kKey: string, dKey: string) => setDs((cur) => cur.map((k) => {
    if (k.key !== kKey) return k; const goc = k.dong.find((d) => d.key === dKey); if (!goc) return k;
    const moi: DongNhap = { ...goc, key: `${goc.key}-t${Date.now()}`, so_luong: 0 };
    const i = k.dong.findIndex((d) => d.key === dKey);
    return { ...k, dong: [...k.dong.slice(0, i + 1), moi, ...k.dong.slice(i + 1)] };
  }));
  const boDong = (kKey: string, dKey: string) => setDs((cur) => cur.map((k) => k.key === kKey && k.dong.length > 1 ? { ...k, dong: k.dong.filter((d) => d.key !== dKey) } : k));

  const nhap = async () => {
    if (loi.length || ds.length === 0) return;
    try { await luu.mutateAsync(goiNhap(ds)); toast.success(`Đã nhập ${ds.length} kế hoạch. Chưa tạo phiếu kho hay phiếu xuất cont nào.`); onClose(); }
    catch (e) { toast.error(loiTdxc(e)); }
  };

  return (
    <Modal open onClose={onClose} title="Nhập kế hoạch từ Excel" subtitle="Xem trước, bổ sung farm và kho, chia đủ số thùng mới lưu" size="XLARGE" mobile="fullscreen" closeDisabled={luu.isPending}
      footer={<div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{ds.length} {i18n.t('tienDoXuatCont.copy.051')}{ds.reduce((s, k) => s + k.dong.length, 0)} {i18n.t('tienDoXuatCont.copy.052')}</span><div className="flex gap-2"><Button variant="outline" onClick={onClose} disabled={luu.isPending}>{i18n.t('tienDoXuatCont.copy.053')}</Button><Button onClick={() => void nhap()} disabled={loi.length > 0 || ds.length === 0 || luu.isPending} loading={luu.isPending}><Upload size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.054')}{ds.length || ''} {i18n.t('tienDoXuatCont.copy.055')}</Button></div></div>}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-sky-300 bg-sky-50 p-3">
          <FileSpreadsheet size={18} className="text-sky-700" />
          <div className="min-w-[180px] flex-1 text-xs"><div className="font-medium">{i18n.t('tienDoXuatCont.copy.056')}</div><div className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.057')}</div></div>
          <input ref={fileRef} id="tdxc-file" type="file" accept=".xlsx,.xls" className="sr-only" onChange={(e) => void doc(e.target.files?.[0] ?? null)} />
          <Button size="sm" variant="outline" disabled={dangDoc} onClick={() => fileRef.current?.click()}>{dangDoc ? 'Đang đọc…' : tenFile ? 'Chọn file khác' : 'Chọn file Excel'}</Button>
        </div>
        {tenFile && <p className="text-caption text-muted-foreground">File: {tenFile}</p>}
        {loiFile.length > 0 && <ul className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 space-y-1" role="alert">{loiFile.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        {loi.length > 0 && <details open className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"><summary className="font-semibold cursor-pointer">{loi.length} {i18n.t('tienDoXuatCont.copy.058')}</summary><ul className="mt-2 max-h-32 overflow-y-auto space-y-1">{loi.map((x, i) => <li key={i}>{x}</li>)}</ul></details>}
        {ds.map((k) => {
          const tongMucTieu = k.dong.reduce((s, d) => s + d.muc_tieu, 0);
          const tongChia = k.dong.reduce((s, d) => s + d.so_luong, 0);
          return <section key={k.key} className="rounded-xl border border-border overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100 px-3 py-2 text-xs">
              <div><b>{formatDate(k.ngay_xuat_du_kien)} · {k.khach_hang}{k.port ? ` → ${k.port}` : ''}</b><span className="text-muted-foreground"> · T{k.tuan}/{k.nam_tuan} {i18n.t('tienDoXuatCont.copy.059')}{k.so_cont} cont</span></div>
              <span className={cn('font-semibold', tongChia === tongMucTieu ? 'text-emerald-700' : 'text-amber-700')}>{i18n.t('tienDoXuatCont.copy.060')}{tongMucTieu.toLocaleString('vi-VN')} {i18n.t('tienDoXuatCont.copy.061')}{tongChia.toLocaleString('vi-VN')} {i18n.t('tienDoXuatCont.copy.062')}</span>
            </div>
            {k.canh_bao.map((x, i) => <p key={i} className="border-t border-amber-200 bg-amber-50 px-3 py-1 text-caption text-amber-800">{x}</p>)}
            <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-body-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">{i18n.t('tienDoXuatCont.copy.063')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.064')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.065')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.066')}</th><th className="p-2 w-32">{i18n.t('tienDoXuatCont.copy.067')}</th><th className="p-2 w-16" /></tr></thead>
              <tbody>{k.dong.map((d) => {
                const khoOpts = data.kho.filter((x) => x.chi_nhanh_id === d.id_chi_nhanh).map((x) => ({ value: x.id, label: x.ten }));
                return <tr key={d.key} className="border-t border-border align-top">
                  <td className="p-2 text-xs"><div className="text-muted-foreground">{d.nhan}</div>{k.dong.filter((x) => x.nhom === d.nhom).length > 1 && <div className="text-caption text-amber-700">Chia {d.muc_tieu.toLocaleString('vi-VN')} {i18n.t('tienDoXuatCont.copy.068')}</div>}</td>
                  <td className="p-2 min-w-[210px]"><Select value={d.id_hang_hoa} onChange={(e) => doiDong(k.key, d.key, { id_hang_hoa: e.target.value })} options={hangOpts} placeholder="Chọn mã thành phẩm" /></td>
                  <td className="p-2 min-w-[155px]"><Select value={d.id_chi_nhanh} onChange={(e) => doiDong(k.key, d.key, { id_chi_nhanh: e.target.value, id_kho: '' })} options={chiNhanh.map((c) => ({ value: c.id, label: `${c.ma} — ${c.ten}` }))} placeholder="Chọn farm" /></td>
                  <td className="p-2 min-w-[145px]"><Select value={d.id_kho} onChange={(e) => doiDong(k.key, d.key, { id_kho: e.target.value })} options={khoOpts} placeholder="Chọn kho" disabled={!d.id_chi_nhanh} /></td>
                  <td className="p-2"><Input type="number" min={1} value={String(d.so_luong)} onChange={(e) => doiDong(k.key, d.key, { so_luong: Number(e.target.value) || 0 })} aria-label="Số thùng chia" /></td>
                  <td className="p-2 whitespace-nowrap"><button type="button" title="Chia thêm farm/kho cho mã này" aria-label="Chia thêm farm/kho" className="p-1 text-sky-700 hover:bg-sky-50 rounded" onClick={() => chiaDong(k.key, d.key)}><Plus size={15} /></button>{k.dong.filter((x) => x.nhom === d.nhom).length > 1 && <button type="button" title="Bỏ dòng chia thêm" aria-label="Bỏ dòng chia thêm" className="p-1 text-muted-foreground hover:text-destructive" onClick={() => boDong(k.key, d.key)}><Trash2 size={15} /></button>}</td>
                </tr>;
              })}</tbody>
            </table></div>
            <div className="border-t border-border px-3 py-1.5 text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.copy.069')}{k.huong_dan || '—'} {i18n.t('tienDoXuatCont.copy.070')}</div>
          </section>;
        })}
      </div>
    </Modal>
  );
}
