import i18n from '../../../../lib/i18n';
import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../../../../components/shared/Modal';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import Textarea from '../../../../components/ui/Textarea';
import { getTodayISO } from '../../../../lib/utils';
import { tuanCuaNgay, type TdKeHoachView, type TdxcData } from '../core/tien-do';
import { loiTdxc, thanhPayloadLuu, useLuuKeHoach } from '../services/tien-do.service';

interface Dong { key: string; id_hang_hoa: string; id_chi_nhanh: string; id_kho: string; so_luong: string }
interface Props { data: TdxcData; initial: TdKeHoachView | null; onClose: () => void }

export default function KeHoachForm({ data, initial, onClose }: Props) {
  const { mutateAsync, isPending } = useLuuKeHoach();
  const coLienKet = !!initial && (initial.phan_bo.some((p) => p.docs.length > 0) || initial.xe.length > 0 || initial.phan_anh.length > 0);
  const [ngay, setNgay] = useState(initial?.ngay_xuat_du_kien ?? getTodayISO());
  const [khach, setKhach] = useState(initial?.khach_hang ?? '');
  const [port, setPort] = useState(initial?.port ?? '');
  const [soCont, setSoCont] = useState(String(initial?.so_cont ?? 1));
  const [khoChinh, setKhoChinh] = useState(initial?.kho_chinh_id ?? '');
  const [huongDan, setHuongDan] = useState(initial?.huong_dan ?? '');
  const [ghiChu, setGhiChu] = useState(initial?.ghi_chu ?? '');
  const [trangThai, setTrangThai] = useState<'cho_dong_hang' | 'dang_luan_chuyen' | 'dang_dong_cont'>(initial?.trang_thai ?? 'cho_dong_hang');
  const [dong, setDong] = useState<Dong[]>(() => (initial?.phan_bo.length
    ? initial.phan_bo.map((p, i) => ({ key: `pb-${i}`, id_hang_hoa: p.id_hang_hoa, id_chi_nhanh: p.id_chi_nhanh, id_kho: p.id_kho, so_luong: String(p.so_luong) }))
    : [{ key: 'moi-1', id_hang_hoa: '', id_chi_nhanh: '', id_kho: '', so_luong: '' }]));
  const [loi, setLoi] = useState<string[]>([]);
  const tuan = tuanCuaNgay(ngay);
  const chiNhanh = useMemo(() => data.chi_nhanh.filter((c) => c.co_so_che && (initial ? c.cap_nhat_duoc : c.sua_duoc)), [data.chi_nhanh, initial]);
  const hangOpts = useMemo(() => data.hang_hoa.map((h) => ({ value: h.id, label: `${h.ma} — ${h.ten}${h.pham_cap ? ` (${h.pham_cap})` : ''}` })), [data.hang_hoa]);
  const farmOpts = chiNhanh.map((c) => ({ value: c.id, label: `${c.ma} — ${c.ten}` }));
  const khoLoc = (cn: string) => data.kho.filter((k) => k.chi_nhanh_id === cn).map((k) => ({ value: k.id, label: k.ten }));
  const doiDong = (key: string, patch: Partial<Dong>) => setDong((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const tong = dong.reduce((s, d) => s + (Number(d.so_luong) || 0), 0);

  const luu = async () => {
    const errs: string[] = [];
    if (!ngay) errs.push('Chọn ngày xuất dự kiến.');
    if (!khach.trim()) errs.push('Nhập khách hàng.');
    if (!Number.isInteger(Number(soCont)) || Number(soCont) < 1) errs.push('Số cont phải là số nguyên dương.');
    if (!coLienKet) {
      if (dong.length === 0) errs.push('Cần ít nhất một dòng phân bổ.');
      for (const d of dong) {
        if (!d.id_hang_hoa || !d.id_chi_nhanh || !d.id_kho) { errs.push('Chọn đủ thành phẩm, farm và kho của farm cho từng dòng.'); break; }
        if (!Number.isInteger(Number(d.so_luong)) || Number(d.so_luong) <= 0) { errs.push('Số thùng từng dòng phải là số nguyên dương.'); break; }
      }
    }
    setLoi(errs);
    if (errs.length) return;
    try {
      await mutateAsync({ id: initial?.id ?? null, data: thanhPayloadLuu({
        id: initial?.id, ngay_xuat_du_kien: ngay, tuan: tuan.tuan, nam_tuan: tuan.nam, khach_hang: khach.trim(), port: port.trim() || null,
        so_cont: Number(soCont), kho_chinh_id: khoChinh || null, huong_dan: huongDan.trim() || null, ghi_chu: ghiChu.trim() || null, trang_thai: trangThai,
        huy_phan_bo: coLienKet,
        phan_bo: dong.map((d) => ({ id_hang_hoa: d.id_hang_hoa, id_chi_nhanh: d.id_chi_nhanh, id_kho: d.id_kho, so_luong: Number(d.so_luong) })),
      }) });
      toast.success(initial ? 'Đã lưu kế hoạch.' : 'Đã tạo kế hoạch đóng hàng.');
      onClose();
    } catch (e) { setLoi([loiTdxc(e)]); }
  };

  return (
    <Modal open onClose={onClose} title={initial ? 'Sửa kế hoạch xuất cont' : 'Thêm kế hoạch đóng hàng'} size="XLARGE" mobile="fullscreen" closeDisabled={isPending}
      footer={<div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose} disabled={isPending}>{i18n.t('tienDoXuatCont.copy.037')}</Button><Button onClick={() => void luu()} loading={isPending}>{i18n.t('tienDoXuatCont.copy.038')}</Button></div>}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Ngày xuất dự kiến *" type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} />
          <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs text-sky-800"><div>{i18n.t('tienDoXuatCont.form.tuanFarm')}</div><div className="text-body-sm font-semibold">T{tuan.tuan}/{tuan.nam}</div></div>
          <Input label="Khách hàng *" value={khach} onChange={(e) => setKhach(e.target.value)} placeholder="VD: TQ5, NB2…" />
          <Input label="Port" value={port} onChange={(e) => setPort(e.target.value)} placeholder="DL, SH, HCM…" />
          <Input label="Số lượng cont *" type="number" min={1} value={soCont} onChange={(e) => setSoCont(e.target.value)} />
          <Select label="Kho xuất chính (dự kiến)" value={khoChinh} onChange={(e) => setKhoChinh(e.target.value)} options={data.kho.map((k) => ({ value: k.id, label: `${k.ten} — ${data.chi_nhanh.find((c) => c.id === k.chi_nhanh_id)?.ten ?? ''}` }))} placeholder="Không chọn" />
          <Select label="Trạng thái đóng hàng" value={trangThai} onChange={(e) => setTrangThai(e.target.value as 'cho_dong_hang' | 'dang_luan_chuyen' | 'dang_dong_cont')} options={[{ value: 'cho_dong_hang', label: 'Chờ đóng hàng' }, { value: 'dang_luan_chuyen', label: 'Đang luân chuyển' }, { value: 'dang_dong_cont', label: 'Đang đóng cont' }]} />
          <Input label="Hướng dẫn đóng / tem" value={huongDan} onChange={(e) => setHuongDan(e.target.value)} placeholder="Dán tem, quy cách thùng…" />
        </div>
        <Textarea label="Ghi chú" rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900">
            <span>{coLienKet ? 'Phân bổ (đã có liên kết — chỉ xem)' : 'Phân bổ thành phẩm cho từng farm / kho'}</span>
            <span>{i18n.t('tienDoXuatCont.copy.039')}{dong.reduce((s, d) => s + (Number(d.so_luong) || 0), 0).toLocaleString('vi-VN')} {i18n.t('tienDoXuatCont.copy.040')}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-body-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">{i18n.t('tienDoXuatCont.copy.041')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.042')}</th><th className="p-2">{i18n.t('tienDoXuatCont.copy.043')}</th><th className="p-2 w-28">{i18n.t('tienDoXuatCont.copy.044')}</th><th className="p-2 w-10" /></tr></thead>
              <tbody>
                {dong.map((d) => {
                  const cn = coLienKet ? data.chi_nhanh.find((c) => c.id === d.id_chi_nhanh) : undefined;
                  return (
                    <tr key={d.key} className="border-t border-border align-top">
                      <td className="p-2 min-w-[210px]">{coLienKet ? data.hang_hoa.find((h) => h.id === d.id_hang_hoa)?.ten : <Select value={d.id_hang_hoa} onChange={(e) => doiDong(d.key, { id_hang_hoa: e.target.value })} options={hangOpts} placeholder="Chọn thành phẩm" />}</td>
                      <td className="p-2 min-w-[170px]">{coLienKet ? (cn?.ten ?? '') : <Select value={d.id_chi_nhanh} onChange={(e) => doiDong(d.key, { id_chi_nhanh: e.target.value, id_kho: '' })} options={farmOpts} placeholder="Chọn farm" />}</td>
                      <td className="p-2 min-w-[170px]">{coLienKet ? (data.kho.find((k) => k.id === d.id_kho)?.ten ?? '') : <Select value={d.id_kho} onChange={(e) => doiDong(d.key, { id_kho: e.target.value })} options={khoLoc(d.id_chi_nhanh)} placeholder="Chọn kho" disabled={!d.id_chi_nhanh} />}</td>
                      <td className="p-2">{coLienKet ? Number(d.so_luong).toLocaleString('vi-VN') : <Input type="number" min={1} value={d.so_luong} onChange={(e) => doiDong(d.key, { so_luong: e.target.value })} aria-label="Số thùng" />}</td>
                      <td className="p-2">{!coLienKet && dong.length > 1 && <button type="button" aria-label="Xoá dòng" className="p-1 text-muted-foreground hover:text-destructive" onClick={() => setDong((ds) => ds.filter((x) => x.key !== d.key))}><Trash2 size={15} /></button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!coLienKet && (
            <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-3 py-2">
              <span className="hidden text-caption text-muted-foreground sm:block">{i18n.t('tienDoXuatCont.copy.045')}</span>
              <Button size="sm" variant="outline" onClick={() => setDong((ds) => [...ds, { key: `moi-${Date.now()}`, id_hang_hoa: '', id_chi_nhanh: '', id_kho: '', so_luong: '' }])} className="h-8"><Plus size={14} className="mr-1" />{i18n.t('tienDoXuatCont.copy.046')}</Button>
            </div>
          )}
        </div>
        {coLienKet && <p className="text-xs text-amber-700">{i18n.t('tienDoXuatCont.copy.047')}{initial?.xe.length ? 'xe ' : ''}{initial?.phan_bo.some((p) => p.docs.length) ? 'phiếu kho ' : ''}{initial?.phan_anh.length ? 'phản ánh ' : ''}{i18n.t('tienDoXuatCont.copy.048')}</p>}
        {loi.length > 0 && <ul className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 space-y-1" role="alert">{loi.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        <p className="text-caption text-muted-foreground">{i18n.t('tienDoXuatCont.copy.049')}{tong.toLocaleString('vi-VN')} {i18n.t('tienDoXuatCont.copy.050')}</p>
      </div>
    </Modal>
  );
}
