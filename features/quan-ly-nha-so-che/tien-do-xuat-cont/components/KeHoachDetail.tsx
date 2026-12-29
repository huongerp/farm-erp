import i18n from '../../../../lib/i18n';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, ExternalLink, Link2, Truck, X } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../../../../components/shared/Modal';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import { cn as cx, formatDate, formatDateTime, getTodayISO } from '../../../../lib/utils';
import { nhanTrangThai, type TdKeHoachView, type TdPhanBoView, type TdxcData } from '../core/tien-do';
import { loiTdxc, useDoiChieuPhieuXe, useDoiTrangThai, useGanChungTu, useGanXe, useGoChungTu, useGoXe, useTdxcLuaChon, useXacNhanXuat, useXoaKeHoach } from '../services/tien-do.service';

interface Props { data: TdxcData; kh: TdKeHoachView; onClose: () => void; onEdit: () => void }
const so = (n: number) => n.toLocaleString('vi-VN');

export default function KeHoachDetail({ data, kh, onClose, onEdit }: Props) {
  const nav = useNavigate();
  const tt = useDoiTrangThai(); const ganXe = useGanXe(); const goXe = useGoXe(); const xn = useXacNhanXuat();
  const ganCt = useGanChungTu(); const goCt = useGoChungTu(); const xoa = useXoaKeHoach(); const doiChieuXe = useDoiChieuPhieuXe();
  const luaChon = useTdxcLuaChon(kh.id);
  const dsDangKy = luaChon.data?.dang_ky ?? data.dang_ky;
  const dsPhieu = luaChon.data?.phieu ?? data.phieu;
  const [xeChon, setXeChon] = useState(''); const [cuoi, setCuoi] = useState(true);
  const [soCont, setSoCont] = useState(kh.thuc_so_cont ?? ''); const [luc, setLuc] = useState(`${getTodayISO()}T08:00`);
  const [chonPb, setChonPb] = useState(kh.phan_bo[0]?.id ?? ''); const [loaiCt, setLoaiCt] = useState<'xuat' | 'chuyen'>(kh.phan_bo[0]?.id_kho ? 'xuat' : 'xuat');
  const [phieuChon, setPhieuChon] = useState(''); const [khoNguon, setKhoNguon] = useState(''); const [slCt, setSlCt] = useState('');
  const cn = useMemo(() => new Map(data.chi_nhanh.map((x) => [x.id, x.ten])), [data.chi_nhanh]);
  const kho = useMemo(() => new Map(data.kho.map((x) => [x.id, x.ten])), [data.kho]);
  const hang = useMemo(() => new Map(data.hang_hoa.map((x) => [x.id, x])), [data.hang_hoa]);
  const dk = useMemo(() => new Map(dsDangKy.map((x) => [x.id, x])), [dsDangKy]);
  const phieu = useMemo(() => new Map(dsPhieu.map((x) => [x.id, x])), [dsPhieu]);
  const finalXe = kh.xe.find((x) => x.la_chuyen_cuoi);
  const dkCuoi = finalXe ? dk.get(finalXe.id_dang_ky) : undefined;
  const autoXuat = !!dkCuoi && dkCuoi.trang_thai === 'da_ra' && !!dkCuoi.tg_ra_thuc_te;
  const pb = kh.phan_bo.find((p) => p.id === chonPb) ?? kh.phan_bo[0];
  const canSua = kh.phan_bo.length > 0 && kh.phan_bo.every((p) => data.chi_nhanh.find((x) => x.id === p.id_chi_nhanh)?.cap_nhat_duoc);

  const giuCuaPb = (p: TdPhanBoView) => p.giu.map((g) => ({ ...g, ten: kho.get(g.id_kho) ?? g.id_kho }));
  const nguonOpts = useMemo(() => {
    if (!pb) return [];
    return pb.giu.filter((g) => g.so_luong > 0).map((g) => ({ value: g.id_kho, label: `${kho.get(g.id_kho) ?? g.id_kho} (đang giữ ${so(g.so_luong)} thùng)` }));
  }, [pb, kho]);
  const phieuOpts = useMemo(() => {
    const xePlan = new Set(kh.xe.map((x) => x.id_dang_ky));
    if (!pb || !dsPhieu.length) return [];
    return dsPhieu.filter((p) => p.loai === (loaiCt === 'xuat' ? 'xuất' : 'chuyển') && p.trang_thai !== 'Không duyệt')
      .filter((p) => p.dong.some((d) => d.id_hang_hoa === pb.id_hang_hoa))
      .filter((p) => loaiCt === 'chuyen' ? p.kho_id === pb.id_kho && !!p.kho_den_id && p.kho_den_id !== p.kho_id : !khoNguon || p.kho_id === khoNguon)
      .map((p) => ({ value: p.id, label: `${p.so_phieu} · ${formatDate(p.ngay)} · ${p.ten_kho ?? ''}${p.kho_den_id ? ` → ${p.ten_kho_den ?? ''}` : ''} · ${p.trang_thai}${p.id_dang_ky && xePlan.has(p.id_dang_ky) ? ' · của xe' : ''}` }))
      .sort((a, b) => Number(b.label.includes('· của xe')) - Number(a.label.includes('· của xe')));
  }, [dsPhieu, pb, loaiCt, khoNguon, kh.xe]);

  const chay = async (fn: () => Promise<unknown>, ok?: string) => {
    try { await fn(); if (ok) toast.success(ok); } catch (e) { toast.error(loiTdxc(e)); }
  };
  const xoaKh = () => {
    if (!window.confirm('Xoá kế hoạch này? Chỉ xoá được khi chưa gắn xe, phiếu kho hoặc phản ánh.')) return;
    void chay(async () => { await xoa.mutateAsync(kh.id); onClose(); }, 'Đã xoá kế hoạch.');
  };

  return (
    <Modal open onClose={onClose} title={`Kế hoạch #${kh.id} · ${kh.khach_hang}${kh.port ? ` → ${kh.port}` : ''}`} subtitle={`${nhanTrangThai(kh.trang_thai)} · T${kh.tuan}/${kh.nam_tuan} · ${formatDate(kh.ngay_xuat_du_kien)}`} size="XLARGE" mobile="fullscreen"
      footer={<div className="flex flex-wrap justify-between gap-2"><Button variant="ghost" onClick={xoaKh} disabled={!canSua || tt.isPending}>{i18n.t('tienDoXuatCont.copy.001')}</Button><div className="flex gap-2"><Button variant="outline" onClick={onClose}>{i18n.t('tienDoXuatCont.copy.002')}</Button>{canSua && <Button variant="outline" onClick={onEdit}>{i18n.t('tienDoXuatCont.copy.003')}</Button>}</div></div>}>
      <div className="space-y-4">
        <div className="grid gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950 sm:grid-cols-3">
          <div><span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.004')}</span> <b>{so(kh.nhu_cau)} {i18n.t('tienDoXuatCont.copy.005')}</b> ({kh.so_cont} cont)</div>
          <div><span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.006')}</span> <b>{so(kh.da_xuat_kho)} {i18n.t('tienDoXuatCont.copy.007')}</b> {i18n.t('tienDoXuatCont.copy.008')}<b>{so(kh.con_lai)}</b></div>
          <div><span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.009')}</span> <b>{kh.xe.length ? `${so(kh.thuc_xep)} thùng` : '—'}</b></div>
          <div className="sm:col-span-3"><span className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.010')}</span> {kh.huong_dan || '—'} {kh.ghi_chu ? ` · Ghi chú: ${kh.ghi_chu}` : ''}</div>
        </div>

        <section className="rounded-xl border border-border overflow-hidden">
          <h3 className="bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-900">{i18n.t('tienDoXuatCont.copy.011')}{so(kh.thieu)} {i18n.t('tienDoXuatCont.copy.012')}</h3>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-body-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">{i18n.t('tienDoXuatCont.copy.013')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.014')}</th><th className="p-2 text-right bg-sky-50">{i18n.t('tienDoXuatCont.copy.015')}</th><th className="p-2 text-right bg-emerald-50">{i18n.t('tienDoXuatCont.copy.016')}</th><th className="p-2 text-right bg-amber-50">{i18n.t('tienDoXuatCont.copy.017')}</th><th className="p-2 text-right bg-red-50">{i18n.t('tienDoXuatCont.copy.018')}</th><th className="p-2 bg-violet-50">{i18n.t('tienDoXuatCont.copy.019')}</th></tr></thead>
            <tbody>{pb && kh.phan_bo.map((p) => {
              const h = hang.get(p.id_hang_hoa);
              return <tr key={p.id} className="border-t border-border align-top">
                <td className="p-2"><div className="font-medium">{h?.ma} — {h?.ten}</div><div className="text-caption text-muted-foreground">{h?.pham_cap || ''}</div></td>
                <td className="p-2">{cn.get(p.id_chi_nhanh) ?? ''}<div className="text-caption text-muted-foreground">{kho.get(p.id_kho) ?? ''}</div></td>
                <td className="p-2 text-right bg-sky-50/60 font-semibold tabular-nums">{so(p.so_luong)}</td>
                <td className="p-2 text-right bg-emerald-50/60 tabular-nums">{so(p.da_xuat_kho)}</td>
                <td className="p-2 text-right bg-amber-50/60 tabular-nums">{so(p.con_lai)}</td>
                <td className={cx('p-2 text-right bg-red-50/60 tabular-nums', p.thieu > 0 ? 'font-semibold text-red-700' : 'text-emerald-700')}>{p.thieu > 0 ? so(p.thieu) : 'Đủ'}</td>
                <td className="p-2 bg-violet-50/60 text-xs">{giuCuaPb(p).map((g) => <div key={g.id_kho}>{g.ten}: <b>{so(g.so_luong)}</b></div>)}{p.giu.length === 0 && 'Không còn giữ chỗ'}</td>
              </tr>;
            })}</tbody>
          </table></div>
        </section>

        {canSua && <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border p-3">
          <div className="w-48"><Select label="Trạng thái đóng hàng" value={kh.trang_thai} onChange={(e) => void chay(() => tt.mutateAsync({ id: kh.id, tt: e.target.value }), 'Đã cập nhật trạng thái.')} options={[{ value: 'cho_dong_hang', label: 'Chờ đóng hàng' }, { value: 'dang_luan_chuyen', label: 'Đang luân chuyển' }, { value: 'dang_dong_cont', label: 'Đang đóng cont' }]} /></div>
          {kh.da_xuat && <span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-800">{i18n.t('tienDoXuatCont.copy.020')}{kh.thuc_so_cont ? `· ${kh.thuc_so_cont}` : ''} · {kh.thuc_xuat_at ? formatDateTime(kh.thuc_xuat_at) : ''}</span>}
        </div>}

        <section className="rounded-xl border border-border p-3">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-violet-800"><Truck size={15} />{i18n.t('tienDoXuatCont.copy.021')}</h3>
          <ul className="space-y-1 text-xs">
            {kh.xe.map((x) => { const d = dk.get(x.id_dang_ky); return <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/30 px-2 py-1.5">
              <span><b>{d?.so_cont || 'Chưa có số cont'}</b> · xe {d?.so_xe || '—'} · {d?.ten_chi_nhanh || ''} · {d ? formatDate(d.ngay_dang_ky) : ''} · {d?.trang_thai === 'da_ra' ? `đã ra ${d.tg_ra_thuc_te ? formatDateTime(d.tg_ra_thuc_te) : ''}` : 'chưa ra cổng'}{x.la_chuyen_cuoi ? ' · Chuyến cuối' : ''}</span>
              {canSua && <button type="button" aria-label="Gỡ chuyến" className="text-muted-foreground hover:text-destructive" onClick={() => void chay(async () => { await goXe.mutateAsync(x.id); }, 'Đã gỡ chuyến.')}><X size={14} /></button>}
            </li>; })}
            {kh.xe.length === 0 && <li className="text-muted-foreground">{i18n.t('tienDoXuatCont.copy.022')}</li>}
          </ul>
          {canSua && <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <Select label="Gắn chuyến đăng ký nhận hàng" value={xeChon} onChange={(e) => setXeChon(e.target.value)} options={dsDangKy.map((d) => ({ value: d.id, label: `${d.so_cont || 'Chưa số cont'} · ${d.so_xe || 'chưa xe'} · ${formatDate(d.ngay_dang_ky)} · ${d.ten_chi_nhanh ?? ''} · ${d.trang_thai === 'da_ra' ? 'Đã ra' : d.trang_thai === 'da_vao' ? 'Đã vào' : 'Chờ vào'}` }))} placeholder="Chọn đăng ký xe" />
            <label className="flex h-10 items-center gap-1.5 text-xs"><input type="checkbox" checked={cuoi} onChange={(e) => setCuoi(e.target.checked)} />{i18n.t('tienDoXuatCont.copy.023')}</label>
            <Button size="sm" disabled={!xeChon || ganXe.isPending} onClick={() => void chay(async () => { await ganXe.mutateAsync({ id: kh.id, dk: xeChon, cuoi }); setXeChon(''); }, 'Đã gắn chuyến. Lưu ý: chuyến cuối đã ra cổng sẽ tự nhận là đã xuất; cần gắn phiếu kho để đối chiếu.')}>{i18n.t('tienDoXuatCont.copy.024')}</Button>
          </div>}
          {canSua && kh.xe.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" loading={doiChieuXe.isPending} onClick={() => void chay(async () => { const kq = await doiChieuXe.mutateAsync(kh.id); toast.success(i18n.t('tienDoXuatCont.detail.tuDoiChieuKetQua', { daGan: kq.daGan, boQua: kq.boQua })); })}>{i18n.t('tienDoXuatCont.detail.tuDoiChieu')}</Button><span className="text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.detail.tuDoiChieuHuongDan')}</span></div>}
          {canSua && !kh.da_xuat && kh.xe.length === 0 && <div className="mt-3 grid gap-2 border-t border-dashed border-border pt-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Input label="Hoặc tự xác nhận xuất · số cont thực tế" value={soCont} onChange={(e) => setSoCont(e.target.value)} placeholder="VD: TGHU1234567" />
            <Input label="Thời điểm xuất thực tế" type="datetime-local" value={luc} onChange={(e) => setLuc(e.target.value)} />
            <Button size="sm" variant="outline" disabled={!soCont.trim() || !luc || xn.isPending} onClick={() => void chay(async () => { const d = new Date(luc); if (Number.isNaN(d.getTime())) throw new Error('Thời điểm xuất không hợp lệ.'); await xn.mutateAsync({ id: kh.id, cont: soCont.trim().toUpperCase(), luc: d.toISOString() }); }, 'Đã xác nhận xuất cont.')}>{i18n.t('tienDoXuatCont.copy.025')}</Button>
          </div>}
          {canSua && !kh.da_xuat && kh.xe.length > 0 && <p className="mt-2 text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.detail.daGanXeChuaRa')}</p>}
          {canSua && !autoXuat && kh.xe.length > 0 && kh.da_xuat_kho > 0 && <p className="mt-2 text-xs font-medium text-amber-800">{i18n.t('tienDoXuatCont.detail.canhBaoDoiChieuXe')}</p>}
          {canSua && kh.da_xuat && !autoXuat && <Button size="sm" variant="ghost" className="mt-2" onClick={() => void chay(async () => { await xn.mutateAsync({ id: kh.id, cont: null, luc: null }); setSoCont(''); }, 'Đã huỷ xác nhận thủ công.')}>{i18n.t('tienDoXuatCont.copy.026')}</Button>}
          <p className="mt-2 text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.copy.027')}</p>
        </section>

        <section className="rounded-xl border border-border p-3">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-800"><ClipboardCheck size={15} />{i18n.t('tienDoXuatCont.copy.028')}</h3>
          {canSua && <>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Select label="Phân bổ" value={pb?.id ?? ''} onChange={(e) => { setChonPb(e.target.value); setPhieuChon(''); setKhoNguon(''); }} options={kh.phan_bo.map((p) => ({ value: p.id, label: `${hang.get(p.id_hang_hoa)?.ma} · ${cn.get(p.id_chi_nhanh)} · ${kho.get(p.id_kho)}` }))} />
              <Select label="Loại chứng từ" value={loaiCt} onChange={(e) => { setLoaiCt(e.target.value as 'xuat' | 'chuyen'); setPhieuChon(''); }} options={[{ value: 'xuat', label: 'Phiếu xuất kho' }, { value: 'chuyen', label: 'Phiếu chuyển kho' }]} />
              <Select label="Kho giữ hàng nguồn" value={khoNguon} onChange={(e) => { setKhoNguon(e.target.value); setPhieuChon(''); }} options={nguonOpts} placeholder={loaiCt === 'chuyen' ? 'Chỉ kho gốc được chuyển' : 'Chọn kho đang giữ chỗ'} disabled={loaiCt === 'chuyen'} />
              <Select label="Phiếu kho có sẵn" value={phieuChon} onChange={(e) => setPhieuChon(e.target.value)} options={loaiCt === 'chuyen' ? dsPhieu.filter((p) => p.loai === 'chuyển' && p.trang_thai !== 'Không duyệt' && pb && p.kho_id === pb.id_kho && !!p.kho_den_id && p.dong.some((d) => d.id_hang_hoa === pb.id_hang_hoa)).map((p) => ({ value: p.id, label: `${p.so_phieu} · ${formatDate(p.ngay)} · ${p.ten_kho ?? ''} → ${p.ten_kho_den ?? ''} · ${p.trang_thai}` })) : phieuOpts} placeholder={phieuOpts.length ? 'Chọn phiếu' : 'Không có phiếu phù hợp'} />
            </div>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <div className="w-36"><Input label="Số thùng gắn" type="number" min={1} value={slCt} onChange={(e) => setSlCt(e.target.value)} placeholder="VD: 400" /></div>
              <Button size="sm" variant="outline" disabled={!pb || !phieuChon || !khoNguon || !(Number(slCt) > 0) || ganCt.isPending} onClick={() => void chay(async () => { if (!pb) return; await ganCt.mutateAsync({ pb: pb.id, loai: loaiCt, phieu: phieuChon, kho: loaiCt === 'chuyen' ? pb.id_kho : khoNguon, sl: Number(slCt) }); setSlCt(''); setPhieuChon(''); }, 'Đã đối chiếu phiếu kho.')}><Link2 size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.029')}</Button>
              {canSua && !autoXuat && loaiCt === 'chuyen' && pb && <p className="text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.copy.030')}</p>}
            </div>
          </>}
          <div className="mt-3 space-y-2">
            {kh.phan_bo.flatMap((p) => p.docs.map((d) => {
              const ph = phieu.get(d.id_phieu_kho); const h = hang.get(p.id_hang_hoa);
              return <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/30 px-2 py-1.5 text-xs">
                <span><b>{d.loai === 'xuat' ? 'Xuất' : 'Chuyển'} {so(d.so_luong)} {i18n.t('tienDoXuatCont.copy.031')}</b> · {h?.ma} · {ph?.so_phieu ?? `#${d.id_phieu_kho}`} {ph ? `(${ph.trang_thai})` : ''} · {kho.get(d.id_kho_nguon) ?? ''}{d.id_kho_den ? ` → ${kho.get(d.id_kho_den) ?? ''}` : ''} · farm {cn.get(p.id_chi_nhanh) ?? ''}</span>
                {canSua && <button type="button" aria-label="Gỡ phiếu" className="text-muted-foreground hover:text-destructive" onClick={() => void chay(() => goCt.mutateAsync(d.id), 'Đã gỡ liên kết phiếu.')}><X size={14} /></button>}
              </div>;
            }))}
            {kh.phan_bo.every((p) => p.docs.length === 0) && <p className="text-xs text-muted-foreground">{i18n.t('tienDoXuatCont.copy.032')}{kh.da_xuat ? `Cần đối chiếu ${so(kh.con_lai)} thùng còn giữ chỗ.` : ''}</p>}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-violet-50/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-violet-800">{i18n.t('tienDoXuatCont.copy.033')}{kh.phan_anh.length ? `(${kh.phan_anh.length})` : ''}</h3>
            <Button size="sm" variant="outline" onClick={() => nav(`/quan-ly-nha-so-che/phan-anh-khach-hang?tab=vu-viec&tao_tdxc=${encodeURIComponent(kh.id)}`)}><ExternalLink size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.034')}</Button>
          </div>
          {kh.phan_anh.map((p) => <div key={p.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-white/70 px-2 py-1.5 text-xs">
            <span><b>{p.ma_vu_viec}</b> · cont {p.so_cont} · {p.khach_hang || '—'} · {p.trang_thai.replaceAll('_', ' ')} {p.mo_ta ? `· ${p.mo_ta}` : ''}</span>
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => nav(`/quan-ly-nha-so-che/phan-anh-khach-hang?tab=vu-viec&search=${encodeURIComponent(p.ma_vu_viec)}`)}>{i18n.t('tienDoXuatCont.copy.035')}</Button>
          </div>)}
          {kh.phan_anh.length === 0 && <p className="mt-1 text-xs text-muted-foreground">{i18n.t('tienDoXuatCont.copy.036')}</p>}
        </section>
      </div>
    </Modal>
  );
}
