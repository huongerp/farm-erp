import i18n from '../../../../lib/i18n';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn as cx } from '../../../../lib/utils';
import Select from '../../../../components/ui/Select';
import type { TdKeHoachView, TdPhanBoView, TdxcData } from '../core/tien-do';

interface Props { data: TdxcData; ds: TdKeHoachView[] }
const so = (n: number) => n.toLocaleString('vi-VN');
type DongTon = { id_chi_nhanh: string; id_kho: string; id_hang_hoa: string; ton: number; giu_cho: number; kha_dung: number };

export default function TonHeThongTab({ data, ds }: Props) {
  const [farm, setFarm] = useState(''); const [maHang, setMaHang] = useState('');
  const cn = useMemo(() => new Map(data.chi_nhanh.map((x) => [x.id, x])), [data.chi_nhanh]);
  const kho = useMemo(() => new Map(data.kho.map((x) => [x.id, x])), [data.kho]);
  const hang = useMemo(() => new Map(data.hang_hoa.map((x) => [x.id, x])), [data.hang_hoa]);
  const farmShown = data.chi_nhanh.filter((c) => c.co_so_che && (!farm || c.id === farm));

  const nhuCau = useMemo(() => {
    const m = new Map<string, { thieu: number; can: number }>();
    for (const k of ds) for (const p of k.phan_bo) for (const g of (p.giu.length ? p.giu : [{ id_kho: p.id_kho, so_luong: p.con_lai }])) {
      if (!g.so_luong) continue;
      const f = data.kho.find((x) => x.id === g.id_kho)?.chi_nhanh_id ?? '';
      const key = `${f}|${p.id_hang_hoa}`;
      const cur = m.get(key) ?? { thieu: 0, can: 0 }; cur.can += g.so_luong; m.set(key, cur);
    }
    for (const k of ds) for (const p of k.phan_bo) if (p.thieu > 0) {
      const key = `${p.id_chi_nhanh}|${p.id_hang_hoa}`; const cur = m.get(key) ?? { thieu: 0, can: 0 }; cur.thieu += p.thieu; m.set(key, cur);
    }
    return m;
  }, [ds, data.kho]);

  const maRows = useMemo(() => {
    const ids = new Set(data.ton.map((t) => t.id_hang_hoa));
    for (const p of data.phan_bo) ids.add(p.id_hang_hoa);
    return [...ids].filter((id) => !maHang || id === maHang).sort((a, b) => `${hang.get(a)?.pham_cap ?? ''}${hang.get(a)?.ma ?? ''}`.localeCompare(`${hang.get(b)?.pham_cap ?? ''}${hang.get(b)?.ma ?? ''}`, 'vi'));
  }, [data.ton, data.phan_bo, hang, maHang]);

  const chiTiet: DongTon[] = useMemo(() => {
    const map = new Map<string, DongTon>();
    for (const t of data.ton) map.set(`${t.id_kho}|${t.id_hang_hoa}`, { ...t });
    for (const k of ds) for (const p of k.phan_bo) for (const g of p.giu) {
      const key = `${g.id_kho}|${p.id_hang_hoa}`; const f = data.kho.find((x) => x.id === g.id_kho)?.chi_nhanh_id ?? '';
      if (!map.has(key)) map.set(key, { id_chi_nhanh: f, id_kho: g.id_kho, id_hang_hoa: p.id_hang_hoa, ton: 0, giu_cho: 0, kha_dung: 0 });
    }
    // Giữ chỗ theo kho lấy từ tồn hệ thống (gồm cả nhu cầu các farm khác cùng kho); nhu cầu có giữ nhưng chưa có tồn hiện bảng riêng.
    return [...map.values()].filter((t) => (!farm || t.id_chi_nhanh === farm) && (!maHang || t.id_hang_hoa === maHang)).sort((a, b) => (cn.get(a.id_chi_nhanh)?.ma ?? '').localeCompare(cn.get(b.id_chi_nhanh)?.ma ?? '', 'vi', { numeric: true }) || (hang.get(a.id_hang_hoa)?.ma ?? '').localeCompare(hang.get(b.id_hang_hoa)?.ma ?? '', 'vi') || (kho.get(a.id_kho)?.ten ?? '').localeCompare(kho.get(b.id_kho)?.ten ?? '', 'vi'));
  }, [data.ton, ds, data.kho, farm, maHang, cn, hang, kho]);

  const docLienQuan = useMemo(() => {
    const pbs = new Map<string, TdPhanBoView>(); for (const k of ds) for (const p of k.phan_bo) pbs.set(p.id, p);
    return data.chung_tu.filter((d) => !farm || data.kho.find((x) => x.id === d.id_kho_nguon)?.chi_nhanh_id === farm).filter((d) => !maHang || d.id_hang_hoa === maHang)
      .map((d) => ({ ...d, pb: pbs.get(d.id_phan_bo), phieu: data.phieu.find((p) => p.id === d.id_phieu_kho) })).slice(0, 100);
  }, [data.chung_tu, data.phieu, data.kho, ds, farm, maHang]);

  return (
    <div className="space-y-4 overflow-y-auto p-3 sm:p-4">
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-3 shadow-sm">
        <div className="w-full sm:w-56"><Select label="Farm" value={farm} onChange={(e) => setFarm(e.target.value)} options={data.chi_nhanh.filter((c) => c.co_so_che).map((c) => ({ value: c.id, label: `${c.ma} — ${c.ten}` }))} placeholder="Tất cả farm" /></div>
        <div className="w-full sm:w-72"><Select label="Thành phẩm / phẩm cấp" value={maHang} onChange={(e) => setMaHang(e.target.value)} options={data.hang_hoa.map((h) => ({ value: h.id, label: `${h.ma} — ${h.ten}${h.pham_cap ? ` (${h.pham_cap})` : ''}` }))} placeholder="Tất cả thành phẩm" /></div>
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
                const tonF = data.ton.filter((t) => t.id_chi_nhanh === c.id && t.id_hang_hoa === id).reduce((s, t) => s + t.ton, 0);
                const giuF = data.ton.filter((t) => t.id_chi_nhanh === c.id && t.id_hang_hoa === id).reduce((s, t) => s + t.giu_cho, 0);
                const nc = nhuCau.get(`${c.id}|${id}`); const canF = nc?.can ?? 0; const thieuF = nc?.thieu ?? 0;
                tongTon += tonF; tonNhuCau += giuF; thieu += thieuF;
                return <td key={c.id} className={cx('p-2 text-right align-middle bg-emerald-50/60', (tonF - giuF) < 0 && 'bg-red-50')} title={`Tồn ${so(tonF)} · khả dụng ${so(tonF - giuF)} · cần ${so(canF)} · thiếu ${so(thieuF)}`}>
                  <div className="font-semibold tabular-nums">{so(tonF)}</div>{(tonF - giuF) < 0 && <div className="text-caption font-medium text-red-700">AM {so(tonF - giuF)}</div>}{thieuF > 0 && <div className="text-caption font-medium text-red-700">{i18n.t('tienDoXuatCont.copy.127')}{so(thieuF)}</div>}
                </td>;
              })}
              <td className="p-2 text-right bg-sky-50/70 font-semibold tabular-nums">{so(tongTon)}</td>
              <td className="p-2 text-right bg-amber-50/70 tabular-nums">{so(tonNhuCau)}</td>
              <td className={cx('p-2 text-right bg-violet-50/70 font-semibold tabular-nums', tongTon - tonNhuCau < 0 && 'text-red-700')}>{so(tongTon - tonNhuCau)}</td>
              <td className={cx('p-2 text-right bg-red-50/70 font-semibold tabular-nums', thieu > 0 ? 'text-red-700' : 'text-emerald-700')}>{thieu > 0 ? so(thieu) : 'Đủ'}</td>
            </tr>;
          })}{maRows.length === 0 && <tr><td colSpan={farmShown.length + 5} className="p-8 text-center text-muted-foreground">{i18n.t('tienDoXuatCont.copy.128')}</td></tr>}</tbody>
        </table></div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">{i18n.t('tienDoXuatCont.copy.129')}</div>
        <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-body-sm">
          <thead><tr className="bg-slate-100 text-left text-xs"><th className="p-2">Farm</th><th className="p-2">Kho</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.130')}</th><th className="p-2 text-right bg-sky-100">{i18n.t('tienDoXuatCont.copy.131')}</th><th className="p-2 text-right bg-amber-100">{i18n.t('tienDoXuatCont.copy.132')}</th><th className="p-2 text-right bg-violet-100">{i18n.t('tienDoXuatCont.copy.133')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.134')}</th></tr></thead>
          <tbody>{chiTiet.map((t) => { const h = hang.get(t.id_hang_hoa); const k = kho.get(t.id_kho); return <tr key={`${t.id_kho}|${t.id_hang_hoa}`} className="border-t border-border">
            <td className="p-2 text-xs">{cn.get(t.id_chi_nhanh)?.ma ?? ''}</td><td className="p-2 text-xs">{k?.ten ?? ''}</td>
            <td className="p-2 text-xs"><span className="font-medium">{h?.ma}</span> — {h?.ten}<div className="text-caption text-muted-foreground">{h?.pham_cap || ''}</div></td>
            <td className="p-2 text-right font-semibold bg-sky-50/60 tabular-nums">{so(t.ton)}</td><td className="p-2 text-right bg-amber-50/60 tabular-nums">{so(t.giu_cho)}</td><td className={cx('p-2 text-right font-semibold bg-violet-50/60 tabular-nums', t.kha_dung < 0 && 'text-red-700')}>{so(t.kha_dung)}</td>
            <td className="p-2 text-xs"><Link className="text-primary underline-offset-2 hover:underline" to={`/quan-ly-nha-so-che/ton-kho-phan-thuoc?kho=${encodeURIComponent(t.id_kho)}`}>{i18n.t('tienDoXuatCont.copy.135')}</Link><div><Link className="text-primary underline-offset-2 hover:underline" to={`/quan-ly-nha-so-che/phieu-kho-phan-thuoc`}>{i18n.t('tienDoXuatCont.copy.136')}</Link></div></td>
          </tr>; })}</tbody>
        </table></div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="bg-violet-100 px-3 py-2 text-xs font-semibold text-violet-950">{i18n.t('tienDoXuatCont.copy.137')}</div>
        <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-body-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">{i18n.t('tienDoXuatCont.copy.138')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.139')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.140')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.141')}</th><th className="p-2 text-right">{i18n.t('tienDoXuatCont.copy.142')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.143')}</th></tr></thead>
          <tbody>{docLienQuan.map((d) => <tr key={d.id} className="border-t border-border"><td className="p-2 font-medium">{d.phieu?.so_phieu ?? `#${d.id_phieu_kho}`}</td><td className="p-2">{d.loai === 'xuat' ? 'Xuất' : 'Chuyển'}</td><td className="p-2">{hang.get(d.id_hang_hoa)?.ma}</td><td className="p-2 text-xs">{kho.get(d.id_kho_nguon)?.ten ?? ''}{d.id_kho_den ? ` → ${kho.get(d.id_kho_den)?.ten ?? ''}` : ''}</td><td className="p-2 text-right tabular-nums">{so(d.so_luong)}</td><td className="p-2 text-xs">{d.phieu?.trang_thai ?? '—'}</td></tr>)}</tbody>
        </table></div>
        {docLienQuan.length === 0 && <p className="p-6 text-center text-xs text-muted-foreground">{i18n.t('tienDoXuatCont.copy.144')}</p>}
      </section>
    </div>
  );
}
