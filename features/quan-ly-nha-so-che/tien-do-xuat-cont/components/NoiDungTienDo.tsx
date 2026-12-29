import i18n from '../../../../lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import { useModulePermissionFromContext } from '../../../../components/shared/ModulePermissionGuard';
import { cn as cx, formatDate, formatDateTime, getTodayISO } from '../../../../lib/utils';
import { dungBangTienDo, nhanTrangThai, type TdKeHoachView } from '../core/tien-do';
import { getTdxcBangAll, QUERY_TDXC_MAC_DINH, useTdxcBang } from '../services/tien-do.service';
import { xuatExcel } from '../utils/xlsx';
import KeHoachForm from './KeHoachForm';
import KeHoachDetail from './KeHoachDetail';
import NhapExcel from './NhapExcel';
import TonHeThongTab from './TonHeThongTab';

const so = (n: number) => n.toLocaleString('vi-VN');
const congNgay = (ymd: string, them: number) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + them)).toISOString().slice(0, 10); };
const MAU_KHACH = ['bg-amber-100 text-amber-900 border-amber-300', 'bg-cyan-100 text-cyan-900 border-cyan-300', 'bg-rose-100 text-rose-900 border-rose-300', 'bg-lime-100 text-lime-900 border-lime-300', 'bg-violet-100 text-violet-900 border-violet-300', 'bg-orange-100 text-orange-900 border-orange-300'];
const mauKhach = (s: string) => MAU_KHACH[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % MAU_KHACH.length];

export default function NoiDungTienDo() {
  const { canCreate, canAdmin } = useModulePermissionFromContext();
  const [params] = useSearchParams();
  const tab = params.get('tab') === 'ton-kho' ? 'ton-kho' : 'tien-do';
  const moId = params.get('mo');
  const homNay = getTodayISO(); const moc7 = congNgay(homNay, 6);
  const [ten, setTen] = useState(''); const [search, setSearch] = useState(''); const [cn, setCn] = useState(''); const [tu, setTu] = useState(''); const [den, setDen] = useState('');
  const [tt, setTt] = useState(''); const [thieu, setThieu] = useState(false);
  const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(25);
  const [tonTu, setTonTu] = useState(`${homNay.slice(0, 7)}-01`); const [tonDen, setTonDen] = useState(homNay);
  const [moForm, setMoForm] = useState(false); const [moNhap, setMoNhap] = useState(false);
  const [dangXuat, setDangXuat] = useState(false); const [sua, setSua] = useState<TdKeHoachView | null>(null);
  const [chiTietId, setChiTietId] = useState<string | null>(moId);

  useEffect(() => {
    const t = window.setTimeout(() => setSearch(ten.trim()), 300);
    return () => window.clearTimeout(t);
  }, [ten]);
  useEffect(() => { setPage(1); }, [search, cn, tu, den, tt, thieu, pageSize]);
  useEffect(() => { if (moId) setChiTietId(moId); }, [moId]);

  const query = useMemo(() => ({ ...QUERY_TDXC_MAC_DINH, page, pageSize, search, chi_nhanh_id: cn, tu, den, trang_thai: tt, chi_thieu: thieu }), [page, pageSize, search, cn, tu, den, tt, thieu]);
  const q = useTdxcBang(query, tonTu, tonDen);
  const data = q.data;
  const chiTietQ = useTdxcBang({ ...QUERY_TDXC_MAC_DINH, id: moId ?? '', pageSize: 1 }, tonTu, tonDen, !!moId);
  const ds = useMemo(() => data ? dungBangTienDo(data) : [], [data]);
  const chiTietPage = chiTietId ? ds.find((x) => x.id === chiTietId) ?? null : null;
  const chiTietNgoai = !chiTietPage && chiTietId && chiTietQ.data ? dungBangTienDo(chiTietQ.data)[0] ?? null : null;
  const chiTiet = chiTietPage ?? chiTietNgoai;
  const duLieuChiTiet = chiTietPage ? data : chiTietQ.data;
  const coQuyenTao = (canCreate || canAdmin) && !!data?.chi_nhanh.some((x) => x.co_so_che && x.sua_duoc);
  const th = data?.tong_hop;
  const datLai = () => { setTen(''); setSearch(''); setCn(''); setTu(''); setDen(''); setTt(''); setThieu(false); };
  const xuat = async () => {
    if (!data) return; setDangXuat(true);
    try {
      const all = await getTdxcBangAll({ ...query, page: 1, pageSize: 1 }, tonTu, tonDen);
      await xuatExcel(dungBangTienDo(all), all, `Tien_Do_Xuat_Cont_${homNay}.xlsx`);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Không xuất được Excel.'); }
    finally { setDangXuat(false); }
  };

  if (q.isPending) return <div className="flex flex-1 items-center justify-center p-10 text-sm text-muted-foreground"><RefreshCw size={16} className="mr-2 animate-spin" />{i18n.t('tienDoXuatCont.copy.071')}</div>;
  if (q.isError || !data) return <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{i18n.t('tienDoXuatCont.copy.072')}<Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>{i18n.t('tienDoXuatCont.copy.073')}</Button></div>;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 pt-1.5">
      <div className="grid grid-cols-2 gap-2 px-1 lg:grid-cols-4">
        <button type="button" onClick={() => setTt('')} className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-left">
          <div className="text-caption font-semibold uppercase tracking-wide text-sky-700">{i18n.t('tienDoXuatCont.copy.074')}</div><div className="mt-1 text-lg font-bold text-sky-900">{th?.tong_cont ?? 0} cont</div><div className="text-caption text-sky-800">{i18n.t('tienDoXuatCont.copy.075')}{so(th?.tong_nhu_cau ?? 0)} {i18n.t('tienDoXuatCont.copy.076')}</div>
        </button>
        <button type="button" onClick={() => { setTu(homNay); setDen(moc7); setTt(''); }} className="rounded-xl border border-cyan-200 bg-cyan-50 p-3 text-left">
          <div className="text-caption font-semibold uppercase tracking-wide text-cyan-700">{i18n.t('tienDoXuatCont.copy.077')}</div><div className="mt-1 text-lg font-bold text-cyan-900">{th?.sap_xuat_cont ?? 0} cont</div><div className="text-caption text-cyan-800">{i18n.t('tienDoXuatCont.copy.078')}{formatDate(homNay)} {i18n.t('tienDoXuatCont.copy.079')}{formatDate(moc7)}</div>
        </button>
        <button type="button" onClick={() => { setTt('da_xuat'); setThieu(false); }} className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-left">
          <div className="text-caption font-semibold uppercase tracking-wide text-emerald-700">{i18n.t('tienDoXuatCont.copy.080')}</div><div className="mt-1 text-lg font-bold text-emerald-900">{th?.da_xuat_cont ?? 0} cont</div><div className="text-caption text-emerald-800">{so(th?.da_xuat_kho ?? 0)} {i18n.t('tienDoXuatCont.copy.081')}</div>
        </button>
        <button type="button" onClick={() => setThieu(true)} className="rounded-xl border border-red-200 bg-red-50 p-3 text-left">
          <div className="text-caption font-semibold uppercase tracking-wide text-red-700">{i18n.t('tienDoXuatCont.copy.082')}</div><div className="mt-1 text-lg font-bold text-red-900">{th?.canh_bao_cont ?? 0} {i18n.t('tienDoXuatCont.copy.083')}</div><div className="text-caption text-red-800">{so(th?.thieu ?? 0)} {i18n.t('tienDoXuatCont.copy.084')}</div>
        </button>
      </div>

      {tab === 'ton-kho' ? <TonHeThongTab data={data} tonTu={tonTu} tonDen={tonDen} setTonTu={setTonTu} setTonDen={setTonDen} /> : <>
        <div className="flex flex-wrap items-center gap-2 px-1">
          <div className="relative min-w-[190px] flex-1 sm:max-w-xs"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={ten} onChange={(e) => setTen(e.target.value)} placeholder="Tìm khách, port, cont, mã phản ánh…" aria-label="Tìm kế hoạch" /></div>
          <Button variant="outline" size="sm" onClick={() => void q.refetch()} aria-label="Làm mới dữ liệu"><RefreshCw size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.085')}</Button>
          {coQuyenTao && <><Button variant="outline" size="sm" onClick={() => setMoNhap(true)}><FileSpreadsheet size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.086')}</Button><Button size="sm" onClick={() => { setSua(null); setMoForm(true); }}><Plus size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.087')}</Button></>}
          <Button variant="outline" size="sm" onClick={() => void xuat()} loading={dangXuat}><Download size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.088')}</Button>
        </div>

        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-3 shadow-sm">
          <div className="w-full sm:w-44"><Select label="Farm đóng / xuất" value={cn} onChange={(e) => setCn(e.target.value)} options={data.chi_nhanh.filter((c) => c.co_so_che).map((c) => ({ value: c.id, label: `${c.ma} — ${c.ten}` }))} placeholder="Tất cả farm" /></div>
          <div className="w-[calc(50%-4px)] sm:w-36"><Input label="Từ ngày dự kiến" type="date" value={tu} onChange={(e) => setTu(e.target.value)} /></div>
          <div className="w-[calc(50%-4px)] sm:w-36"><Input label="Đến ngày dự kiến" type="date" value={den} onChange={(e) => setDen(e.target.value)} /></div>
          <div className="w-full sm:w-40"><Select label="Trạng thái" value={tt} onChange={(e) => setTt(e.target.value)} options={[{ value: 'cho_dong_hang', label: 'Chờ đóng hàng' }, { value: 'dang_luan_chuyen', label: 'Đang luân chuyển' }, { value: 'dang_dong_cont', label: 'Đang đóng cont' }, { value: 'da_xuat', label: 'Đã xuất cont' }]} placeholder="Tất cả trạng thái" /></div>
          <label className="flex h-10 items-center gap-1.5 text-xs font-medium"><input type="checkbox" checked={thieu} onChange={(e) => setThieu(e.target.checked)} />{i18n.t('tienDoXuatCont.copy.089')}</label>
          <Button variant="ghost" size="sm" onClick={datLai}><RotateCcw size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.090')}</Button>
          <span className="ml-auto text-xs text-muted-foreground">{ds.length}/{data.tong} {i18n.t('tienDoXuatCont.copy.091')}</span>
        </div>

        {ds.length === 0 ? <div className="m-1 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground"><p>{i18n.t('tienDoXuatCont.copy.092')}</p>{coQuyenTao && <Button variant="outline" size="sm" onClick={() => { setSua(null); setMoForm(true); }}><Plus size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.093')}</Button>}</div> : <>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-card shadow-sm md:block">
            <table className="w-full min-w-[1580px] border-separate border-spacing-0 text-body-sm">
              <thead><tr className="text-left text-xs text-white">
                {[['Tuần', 'bg-sky-800 min-w-[66px]'], ['Khách hàng', 'bg-sky-800 min-w-[90px]'], ['Phẩm cấp & quy cách', 'bg-sky-700 min-w-[260px]'], ['SL cont', 'bg-sky-700 text-center'], ['Port', 'bg-sky-800'], ['Farm đóng / kho xuất', 'bg-slate-700 min-w-[185px]'], ['Nội dung xuất / hướng dẫn', 'bg-violet-800 min-w-[210px]'], ['Ngày xuất', 'bg-rose-800 min-w-[110px]'], ['Cần / Đã xếp / Đã xuất kho', 'bg-orange-700 min-w-[205px]'], ['Kiểm tra tồn kho', 'bg-red-800 min-w-[150px]'], ['Trạng thái', 'bg-emerald-800 min-w-[130px]'], ['Phản ánh', 'bg-purple-800 min-w-[100px]'], ['', 'bg-slate-700 min-w-[80px]']].map(([label, cls]) => <th key={label} className={cx('sticky top-0 z-10 border-r border-white/10 p-2 font-semibold last:border-0', cls)}>{label}</th>)}
              </tr></thead>
              <tbody>
                {ds.map((k) => <tr key={k.id} onClick={() => setChiTietId(k.id)} className="cursor-pointer align-top hover:brightness-[0.985]">
                  <td className="border-b border-r border-border bg-violet-50 p-2 text-center font-bold text-violet-900">T{k.tuan}<div className="text-caption font-normal">/{k.nam_tuan}</div></td>
                  <td className="border-b border-r border-border bg-amber-50/70 p-2"><span className={cx('inline-block rounded-md border px-2 py-0.5 text-xs font-bold', mauKhach(k.khach_hang))}>{k.khach_hang}</span></td>
                  <td className="border-b border-r border-border bg-sky-50/70 p-2"><div className="space-y-1">{k.phan_bo.map((p) => { const h = data.hang_hoa.find((x) => x.id === p.id_hang_hoa); return <div key={p.id}><div className="font-semibold">{h?.ma} <span className="font-normal">{h?.ten}</span></div><span className="mt-0.5 inline-block rounded border border-sky-300 bg-sky-100 px-1.5 py-0.5 text-caption font-semibold text-sky-900">{h?.ma}: {so(p.so_luong)} {i18n.t('tienDoXuatCont.copy.094')}</span></div>; })}</div>{k.huong_dan && <div className="mt-1 text-caption text-muted-foreground">{k.huong_dan}</div>}</td>
                  <td className="border-b border-r border-border bg-sky-50/70 p-2 text-center font-bold tabular-nums">{k.so_cont}</td>
                  <td className="border-b border-r border-border bg-sky-100/70 p-2 text-center"><span className="inline-block rounded-md bg-sky-200 px-2 py-1 text-xs font-bold text-sky-950">{k.port || '—'}</span></td>
                  <td className="border-b border-r border-border bg-emerald-50/60 p-2"><div className="space-y-1.5">{k.phan_bo.map((p) => <div key={p.id} className="text-xs"><b>{data.chi_nhanh.find((x) => x.id === p.id_chi_nhanh)?.ma}</b> · {so(p.so_luong)} {i18n.t('tienDoXuatCont.copy.095')}<div className="text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.copy.096')}{data.kho.find((x) => x.id === p.id_kho)?.ten}</div>{p.giu.map((g) => <div key={g.id_kho} className="text-caption text-amber-800">{i18n.t('tienDoXuatCont.copy.097')}{so(g.so_luong)} {i18n.t('tienDoXuatCont.copy.098')}{data.kho.find((x) => x.id === g.id_kho)?.ten}</div>)}</div>)}</div></td>
                  <td className="border-b border-r border-border bg-violet-50/60 p-2 text-xs"><div className="font-medium">{k.phan_anh.length ? `Phản ánh: ${k.phan_anh.map((p) => p.ma_vu_viec).join(', ')}` : k.huong_dan || '—'}</div><div className="mt-1 text-caption text-muted-foreground">{k.phan_anh.length && k.huong_dan ? k.huong_dan : (k.ghi_chu || '')}</div></td>
                  <td className="border-b border-r border-border bg-rose-50/60 p-2 text-xs"><div className="font-semibold text-rose-900">{formatDate(k.ngay_xuat_du_kien)}</div>{k.da_xuat && <div className="mt-1 text-caption text-emerald-700">{i18n.t('tienDoXuatCont.copy.099')}{k.thuc_xuat_at ? formatDateTime(k.thuc_xuat_at) : '—'}</div>}</td>
                  <td className="border-b border-r border-border bg-orange-50/60 p-2 text-xs"><div className="flex justify-between gap-2"><span className="text-amber-900">{i18n.t('tienDoXuatCont.copy.100')}</span><b className="tabular-nums">{so(k.nhu_cau)}</b></div><div className="flex justify-between gap-2 text-emerald-800"><span>{i18n.t('tienDoXuatCont.copy.101')}</span><b className="tabular-nums">{k.xe.length ? so(k.thuc_xep) : '—'}</b></div><div className="flex justify-between gap-2 text-sky-800"><span>{i18n.t('tienDoXuatCont.copy.102')}</span><b className="tabular-nums">{so(k.da_xuat_kho)}</b></div><div className="mt-1 border-t border-orange-200 pt-1 text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.copy.103')}{so(k.con_lai)} {i18n.t('tienDoXuatCont.copy.104')}</div></td>
                  <td className={cx('border-b border-r border-border p-2 text-xs', k.thieu > 0 ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800')}>{k.thieu > 0 ? <div className="space-y-1">{k.phan_bo.filter((p) => p.thieu > 0).map((p) => <div key={p.id} className="font-medium">{i18n.t('tienDoXuatCont.copy.105')}{so(p.thieu)} {data.hang_hoa.find((h) => h.id === p.id_hang_hoa)?.ma}<div className="text-caption">{i18n.t('tienDoXuatCont.copy.106')}{data.kho.find((x) => x.id === p.id_kho)?.ten}</div></div>)}</div> : <div className="font-medium">{i18n.t('tienDoXuatCont.copy.107')}<div className="text-caption font-normal">{i18n.t('tienDoXuatCont.copy.108')}</div></div>}{k.da_xuat && k.con_lai > 0 && <div className="mt-1 text-caption font-semibold text-red-700">{i18n.t('tienDoXuatCont.copy.109')}{so(k.con_lai)} {i18n.t('tienDoXuatCont.copy.110')}</div>}</td>
                  <td className="border-b border-r border-border bg-emerald-50/60 p-2 text-xs"><span className={cx('inline-block rounded-md px-2 py-1 font-medium', k.da_xuat ? 'bg-emerald-200 text-emerald-950' : 'bg-amber-100 text-amber-950')}>{k.da_xuat ? 'Đã xuất cont' : nhanTrangThai(k.trang_thai)}</span>{k.thuc_so_cont && <div className="mt-1 text-caption font-medium">Cont {k.thuc_so_cont}</div>}{k.xe.length > 0 && !k.da_xuat && <div className="mt-1 text-caption text-muted-foreground">{k.xe.length} {i18n.t('tienDoXuatCont.copy.111')}</div>}</td>
                  <td className="border-b border-r border-border bg-purple-50/60 p-2 text-xs">{k.phan_anh.length ? <div className="flex flex-wrap gap-1">{k.phan_anh.map((p) => <span key={p.id} className="rounded-md bg-purple-200 px-1.5 py-0.5 font-semibold text-purple-900">{p.ma_vu_viec}</span>)}</div> : <span className="text-muted-foreground">—</span>}</td>
                  <td className="border-b border-border bg-slate-50 p-2"><Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={(e) => { e.stopPropagation(); setChiTietId(k.id); }}>{i18n.t('tienDoXuatCont.copy.112')}</Button><div className="mt-1 text-caption text-muted-foreground">#{k.id}</div></td>
                </tr>)}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 pb-3 md:hidden">
            {ds.map((k) => <button key={k.id} type="button" onClick={() => setChiTietId(k.id)} className="block w-full rounded-xl border border-sky-200 bg-card p-3 text-left shadow-sm">
              <div className="flex flex-wrap items-center gap-1.5"><span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs font-bold text-violet-900">T{k.tuan}/{k.nam_tuan}</span><span className={cx('rounded border px-1.5 py-0.5 text-xs font-bold', mauKhach(k.khach_hang))}>{k.khach_hang}</span><span className="rounded bg-sky-100 px-1.5 py-0.5 text-xs font-semibold text-sky-900">{k.port || '—'} · {k.so_cont} cont</span><span className={cx('ml-auto rounded px-1.5 py-0.5 text-xs font-medium', k.da_xuat ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900')}>{k.da_xuat ? 'Đã xuất' : nhanTrangThai(k.trang_thai)}</span></div>
              <div className="mt-2 space-y-1 text-xs">{k.phan_bo.map((p) => <div key={p.id} className="flex justify-between gap-2"><span>{data.hang_hoa.find((h) => h.id === p.id_hang_hoa)?.ma} · {p.so_luong.toLocaleString('vi-VN')} {i18n.t('tienDoXuatCont.copy.113')}<div className="text-caption text-muted-foreground">{data.chi_nhanh.find((c) => c.id === p.id_chi_nhanh)?.ma} / {data.kho.find((x) => x.id === p.id_kho)?.ten}</div></span>{p.thieu > 0 && <span className="font-semibold text-red-700">{i18n.t('tienDoXuatCont.copy.114')}{so(p.thieu)}</span>}</div>)}</div>
              <div className="mt-2 grid grid-cols-3 gap-1 text-caption"><div className="rounded bg-orange-50 p-1.5"><span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.115')}</span><div className="text-body-sm font-bold tabular-nums">{so(k.nhu_cau)}</div></div><div className="rounded bg-emerald-50 p-1.5"><span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.116')}</span><div className="text-body-sm font-bold tabular-nums">{k.xe.length ? so(k.thuc_xep) : '—'}</div></div><div className="rounded bg-sky-50 p-1.5"><span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.117')}</span><div className="text-body-sm font-bold tabular-nums">{so(k.da_xuat_kho)}</div></div></div>
              <div className="mt-2 flex justify-between text-xs"><span>{i18n.t('tienDoXuatCont.copy.118')}{formatDate(k.ngay_xuat_du_kien)}</span>{k.phan_anh.length > 0 && <span className="font-semibold text-purple-700">{k.phan_anh.map((p) => p.ma_vu_viec).join(', ')}</span>}</div>
            </button>)}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 px-1 pb-2 text-xs">
            <span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.091')}</span>
            <div className="w-28"><Select value={String(pageSize)} onChange={(e) => setPageSize(Number(e.target.value))} options={[25, 50, 100].map((n) => ({ value: String(n), label: `${n} / ${i18n.t('tienDoXuatCont.paging.trang')}` }))} /></div>
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft size={14} className="mr-1" />{i18n.t('tienDoXuatCont.paging.truoc')}</Button>
            <span className="min-w-16 text-center font-medium">{page} / {Math.max(1, Math.ceil(data.tong / pageSize))}</span>
            <Button size="sm" variant="outline" disabled={page >= Math.ceil(data.tong / pageSize)} onClick={() => setPage((p) => p + 1)}>{i18n.t('tienDoXuatCont.paging.sau')}<ChevronRight size={14} className="ml-1" /></Button>
          </div>
        </>}
      </>}

      {moForm && <KeHoachForm data={data} initial={sua} onClose={() => { setMoForm(false); setSua(null); }} />}
      {moNhap && <NhapExcel data={data} onClose={() => setMoNhap(false)} />}
      {chiTiet && duLieuChiTiet && !sua && <KeHoachDetail key={chiTiet.id} data={duLieuChiTiet} kh={chiTiet} onClose={() => setChiTietId(null)} onEdit={() => { setSua(chiTiet); setChiTietId(null); setMoForm(true); }} />}
    </div>
  );
}

