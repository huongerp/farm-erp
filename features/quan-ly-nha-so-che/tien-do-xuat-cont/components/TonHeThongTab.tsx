import i18n from '../../../../lib/i18n';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn as cx } from '../../../../lib/utils';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import type { TdTonKy, TdxcData } from '../core/tien-do';
import { useTdxcLichSuKho } from '../services/tien-do.service';

interface Props { data: TdxcData; tonTu: string; tonDen: string; setTonTu: (v: string) => void; setTonDen: (v: string) => void }
const so = (n: number) => n.toLocaleString('vi-VN');
type DongTon = { id_chi_nhanh: string; id_kho: string; id_hang_hoa: string; ton: number; giu_cho: number; kha_dung: number };

export default function TonHeThongTab({ data, tonTu, tonDen, setTonTu, setTonDen }: Props) {
  const [farm, setFarm] = useState(''); const [maHang, setMaHang] = useState('');
  const [chon, setChon] = useState('');
  const cn = useMemo(() => new Map(data.chi_nhanh.map((x) => [x.id, x])), [data.chi_nhanh]);
  const kho = useMemo(() => new Map(data.kho.map((x) => [x.id, x])), [data.kho]);
  const hang = useMemo(() => new Map(data.hang_hoa.map((x) => [x.id, x])), [data.hang_hoa]);
  const farmShown = data.chi_nhanh.filter((c) => c.co_so_che && (!farm || c.id === farm));
  const [chonKho, chonHang] = chon ? chon.split('|') : ['', ''];
  const lichSu = useTdxcLichSuKho(chonKho, chonHang, tonTu, tonDen);

  const nhuCau = useMemo(() => {
    const m = new Map<string, { thieu: number; can: number }>();
    for (const x of data.nhu_cau) m.set(`${x.id_chi_nhanh}|${x.id_hang_hoa}`, { can: x.so_luong, thieu: 0 });
    for (const x of data.thieu_ton) {
      const key = `${x.id_chi_nhanh}|${x.id_hang_hoa}`; const cur = m.get(key) ?? { can: 0, thieu: 0 };
      cur.thieu += x.thieu; m.set(key, cur);
    }
    return m;
  }, [data.nhu_cau, data.thieu_ton]);

  const maRows = useMemo(() => {
    const ids = new Set([...data.ton.map((t) => t.id_hang_hoa), ...data.nhu_cau.map((t) => t.id_hang_hoa), ...data.thieu_ton.map((t) => t.id_hang_hoa), ...data.ton_ky.map((t) => t.id_hang_hoa)]);
    return [...ids].filter((id) => !maHang || id === maHang).sort((a, b) => `${hang.get(a)?.pham_cap ?? ''}${hang.get(a)?.ma ?? ''}`.localeCompare(`${hang.get(b)?.pham_cap ?? ''}${hang.get(b)?.ma ?? ''}`, 'vi'));
  }, [data.ton, data.nhu_cau, data.thieu_ton, data.ton_ky, hang, maHang]);

  const tonKy = useMemo(() => new Map(data.ton_ky.map((x) => [`${x.id_kho}|${x.id_hang_hoa}`, x])), [data.ton_ky]);
  const chiTiet: DongTon[] = useMemo(() => {
    const map = new Map<string, DongTon>();
    for (const t of data.ton) map.set(`${t.id_kho}|${t.id_hang_hoa}`, { ...t });
    for (const t of data.ton_ky) {
      const key = `${t.id_kho}|${t.id_hang_hoa}`;
      if (!map.has(key)) map.set(key, { id_chi_nhanh: data.kho.find((k) => k.id === t.id_kho)?.chi_nhanh_id ?? '', id_kho: t.id_kho, id_hang_hoa: t.id_hang_hoa, ton: t.ton_cuoi, giu_cho: 0, kha_dung: t.ton_cuoi });
    }
    return [...map.values()].filter((t) => (!farm || t.id_chi_nhanh === farm) && (!maHang || t.id_hang_hoa === maHang))
      .sort((a, b) => (cn.get(a.id_chi_nhanh)?.ma ?? '').localeCompare(cn.get(b.id_chi_nhanh)?.ma ?? '', 'vi', { numeric: true }) || (hang.get(a.id_hang_hoa)?.ma ?? '').localeCompare(hang.get(b.id_hang_hoa)?.ma ?? '', 'vi') || (kho.get(a.id_kho)?.ten ?? '').localeCompare(kho.get(b.id_kho)?.ten ?? '', 'vi'));
  }, [data.ton, data.ton_ky, data.kho, farm, maHang, cn, hang, kho]);

  const kyCua = (t: DongTon): TdTonKy | undefined => tonKy.get(`${t.id_kho}|${t.id_hang_hoa}`);

  return (
    <div className="space-y-4 overflow-y-auto p-3 sm:p-4">
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-3 shadow-sm">
        <div className="w-full sm:w-52"><Select label={i18n.t('tienDoXuatCont.ton.farm')} value={farm} onChange={(e) => setFarm(e.target.value)} options={data.chi_nhanh.filter((c) => c.co_so_che).map((c) => ({ value: c.id, label: `${c.ma} — ${c.ten}` }))} placeholder={i18n.t('tienDoXuatCont.ton.tatCaFarm')} /></div>
        <div className="w-full sm:w-64"><Select label={i18n.t('tienDoXuatCont.ton.thanhPham')} value={maHang} onChange={(e) => setMaHang(e.target.value)} options={data.hang_hoa.map((h) => ({ value: h.id, label: `${h.ma} — ${h.ten}${h.pham_cap ? ` (${h.pham_cap})` : ''}` }))} placeholder={i18n.t('tienDoXuatCont.ton.tatCaThanhPham')} /></div>
        <div className="w-[calc(50%-4px)] sm:w-36"><Input label={i18n.t('tienDoXuatCont.ton.tuNgay')} type="date" value={tonTu} onChange={(e) => setTonTu(e.target.value)} /></div>
        <div className="w-[calc(50%-4px)] sm:w-36"><Input label={i18n.t('tienDoXuatCont.ton.denNgay')} type="date" value={tonDen} onChange={(e) => setTonDen(e.target.value)} /></div>
        <p className="ml-auto max-w-md text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.copy.119')}</p>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-700 px-3 py-2 text-xs font-semibold text-white"><span>{i18n.t('tienDoXuatCont.copy.120')}</span><span className="font-normal text-sky-100">{i18n.t('tienDoXuatCont.copy.121')}</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-body-sm">
          <thead><tr className="bg-sky-50 text-xs text-sky-950"><th className="sticky left-0 z-10 bg-sky-50 p-2 text-left min-w-[190px]">{i18n.t('tienDoXuatCont.copy.122')}</th>{farmShown.map((c) => <th key={c.id} className="p-2 text-right bg-emerald-100 whitespace-nowrap">{c.ma}<div className="font-normal text-caption">{c.ten}</div></th>)}<th className="p-2 text-right bg-sky-200">{i18n.t('tienDoXuatCont.copy.123')}</th><th className="p-2 text-right bg-amber-100">{i18n.t('tienDoXuatCont.copy.124')}</th><th className="p-2 text-right bg-violet-100">{i18n.t('tienDoXuatCont.copy.125')}</th><th className="p-2 text-right bg-red-100">{i18n.t('tienDoXuatCont.copy.126')}</th></tr></thead>
          <tbody>{maRows.map((id) => {
            const h = hang.get(id); let tongTon = 0; let tonNhuCau = 0; let thieu = 0;
            return <tr key={id} className="border-t border-border align-top">
              <td className="sticky left-0 z-[1] bg-sky-50/80 p-2 text-xs"><div className="font-semibold">{h?.ma}</div><div>{h?.ten}</div><div className="text-caption text-muted-foreground">{h?.pham_cap || ''}</div></td>
              {farmShown.map((c) => {
                const rows = data.ton.filter((t) => t.id_chi_nhanh === c.id && t.id_hang_hoa === id);
                const tonF = rows.reduce((s, t) => s + t.ton, 0); const giuF = rows.reduce((s, t) => s + t.giu_cho, 0);
                const nc = nhuCau.get(`${c.id}|${id}`); const thieuF = nc?.thieu ?? 0;
                tongTon += tonF; tonNhuCau += giuF; thieu += thieuF;
                return <td key={c.id} className={cx('p-2 text-right align-middle bg-emerald-50/60', tonF - giuF < 0 && 'bg-red-50')} title={i18n.t('tienDoXuatCont.ton.chuThich', { ton: so(tonF), khaDung: so(tonF - giuF), can: so(nc?.can ?? 0), thieu: so(thieuF) })}>
                  <div className="font-semibold tabular-nums">{so(tonF)}</div>{tonF - giuF < 0 && <div className="text-caption font-medium text-red-700">AM {so(tonF - giuF)}</div>}{thieuF > 0 && <div className="text-caption font-medium text-red-700">{i18n.t('tienDoXuatCont.copy.127')}{so(thieuF)}</div>}
                </td>;
              })}
              <td className="p-2 text-right bg-sky-50/70 font-semibold tabular-nums">{so(tongTon)}</td>
              <td className="p-2 text-right bg-amber-50/70 tabular-nums">{so(tonNhuCau)}</td>
              <td className={cx('p-2 text-right bg-violet-50/70 font-semibold tabular-nums', tongTon - tonNhuCau < 0 && 'text-red-700')}>{so(tongTon - tonNhuCau)}</td>
              <td className={cx('p-2 text-right bg-red-50/70 font-semibold tabular-nums', thieu > 0 ? 'text-red-700' : 'text-emerald-700')}>{thieu > 0 ? so(thieu) : i18n.t('tienDoXuatCont.ton.du')}</td>
            </tr>;
          })}{maRows.length === 0 && <tr><td colSpan={farmShown.length + 5} className="p-8 text-center text-muted-foreground">{i18n.t('tienDoXuatCont.copy.128')}</td></tr>}</tbody>
        </table></div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">{i18n.t('tienDoXuatCont.copy.129')}</div>
        <div className="overflow-x-auto"><table className="w-full min-w-[1120px] text-body-sm">
          <thead><tr className="bg-slate-100 text-left text-xs"><th className="p-2">Farm</th><th className="p-2">{i18n.t('tienDoXuatCont.ton.kho')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.130')}</th><th className="p-2 text-right bg-slate-200">{i18n.t('tienDoXuatCont.ton.dauKy')}</th><th className="p-2 text-right bg-emerald-100">{i18n.t('tienDoXuatCont.ton.nhap')}</th><th className="p-2 text-right bg-cyan-100">{i18n.t('tienDoXuatCont.ton.chuyenDen')}</th><th className="p-2 text-right bg-rose-100">{i18n.t('tienDoXuatCont.ton.xuat')}</th><th className="p-2 text-right bg-orange-100">{i18n.t('tienDoXuatCont.ton.chuyenDi')}</th><th className="p-2 text-right bg-slate-200">{i18n.t('tienDoXuatCont.ton.cuoiKy')}</th><th className="p-2 text-right bg-sky-100">{i18n.t('tienDoXuatCont.copy.131')}</th><th className="p-2 text-right bg-amber-100">{i18n.t('tienDoXuatCont.copy.132')}</th><th className="p-2 text-right bg-violet-100">{i18n.t('tienDoXuatCont.copy.133')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.134')}</th></tr></thead>
          <tbody>{chiTiet.map((t) => {
            const h = hang.get(t.id_hang_hoa); const k = kho.get(t.id_kho); const ky = kyCua(t); const key = `${t.id_kho}|${t.id_hang_hoa}`;
            return <tr key={key} onClick={() => setChon(key)} className={cx('cursor-pointer border-t border-border hover:bg-sky-50/60', chon === key && 'bg-sky-100/70')}>
              <td className="p-2 text-xs">{cn.get(t.id_chi_nhanh)?.ma ?? ''}</td><td className="p-2 text-xs">{k?.ten ?? ''}</td>
              <td className="p-2 text-xs"><span className="font-medium">{h?.ma}</span> — {h?.ten}<div className="text-caption text-muted-foreground">{h?.pham_cap || ''}</div></td>
              <td className="p-2 text-right tabular-nums">{ky ? so(ky.ton_dau) : '—'}</td><td className="p-2 text-right bg-emerald-50/50 tabular-nums">{ky ? so(ky.nhap) : '—'}</td>
              <td className="p-2 text-right bg-cyan-50/50 tabular-nums">{ky ? so(ky.chuyen_den) : '—'}</td><td className="p-2 text-right bg-rose-50/50 tabular-nums">{ky ? so(ky.xuat) : '—'}</td>
              <td className="p-2 text-right bg-orange-50/50 tabular-nums">{ky ? so(ky.chuyen_di) : '—'}</td><td className="p-2 text-right font-semibold bg-slate-100/70 tabular-nums">{ky ? so(ky.ton_cuoi) : '—'}</td>
              <td className="p-2 text-right font-semibold bg-sky-50/60 tabular-nums">{so(t.ton)}</td><td className="p-2 text-right bg-amber-50/60 tabular-nums">{so(t.giu_cho)}</td><td className={cx('p-2 text-right font-semibold bg-violet-50/60 tabular-nums', t.kha_dung < 0 && 'text-red-700')}>{so(t.kha_dung)}</td>
              <td className="p-2 text-xs"><Link className="text-primary underline-offset-2 hover:underline" to={`/quan-ly-nha-so-che/phieu-kho-phan-thuoc`}>{i18n.t('tienDoXuatCont.copy.136')}</Link></td>
            </tr>;
          })}</tbody>
        </table></div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="bg-violet-100 px-3 py-2 text-xs font-semibold text-violet-950">{i18n.t('tienDoXuatCont.ton.lichSu')}</div>
        {!chon ? <p className="p-6 text-center text-xs text-muted-foreground">{i18n.t('tienDoXuatCont.ton.chonChiTiet')}</p> : <>
          <div className="border-b border-border bg-muted/20 px-3 py-2 text-xs font-medium">
            {i18n.t('tienDoXuatCont.ton.dangXem', { hang: hang.get(chonHang)?.ma ?? '', kho: kho.get(chonKho)?.ten ?? '', tu: tonTu || '…', den: tonDen || '…' })}
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-body-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">{i18n.t('tienDoXuatCont.copy.138')}</th><th className="p-2">{i18n.t('tienDoXuatCont.ton.ngay')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.139')}</th><th className="p-2">{i18n.t('tienDoXuatCont.ton.huongKho')}</th><th className="p-2 text-right">{i18n.t('tienDoXuatCont.copy.142')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.143')}</th></tr></thead>
            <tbody>{licihSu(lichSu.data).map((d) => <tr key={d.id} className="border-t border-border"><td className="p-2 font-medium">{d.so_phieu}</td><td className="p-2">{d.ngay}</td><td className="p-2">{d.loai}</td><td className="p-2 text-xs">{d.huong === 'di' ? `${d.ten_kho ?? ''} → ${d.ten_kho_den ?? ''}` : d.huong === 'den' ? `${d.ten_kho ?? ''} → ${d.ten_kho_den ?? ''}` : (d.ten_kho ?? '')}</td><td className="p-2 text-right tabular-nums">{so(d.so_luong)}</td><td className="p-2 text-xs">{d.trang_thai}</td></tr>)}</tbody>
          </table></div>
          {!lichSu.isLoading && (lichSu.data ?? []).length === 0 && <p className="p-6 text-center text-xs text-muted-foreground">{i18n.t('tienDoXuatCont.ton.khongCoLichSu')}</p>}
          {lichSu.isLoading && <p className="p-6 text-center text-xs text-muted-foreground">{i18n.t('tienDoXuatCont.ton.dangTai')}</p>}
        </>}
      </section>
    </div>
  );
}

function licihSu<T>(v: T[] | undefined): T[] { return Array.isArray(v) ? v : []; }
