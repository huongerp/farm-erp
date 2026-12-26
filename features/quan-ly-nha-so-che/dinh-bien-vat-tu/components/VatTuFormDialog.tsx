import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import Modal from '../../../../components/shared/Modal';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import ToggleSwitch from '../../../../components/ui/ToggleSwitch';
import { useHangHoaList } from '../../../kho-van/danh-sach-hang-hoa/hooks/use-hang-hoa';
import { dinhMucGhi, docSo } from '../core/nhap-lieu';
import { dinhMucHieuLuc } from '../core/tinh-dinh-bien';
import type { LoaiSanLuong, NguonHang, VatTu } from '../core/types';
import { thangHienTai, useHangHoaSoChe, useLuuCaiDat } from '../hooks/use-dinh-bien';
import { fmtThang, soVaoO } from '../utils/dinh-dang';

interface Props {
  /** null = thêm mới. */
  vatTu: VatTu | null;
  tatCaVatTu: readonly VatTu[];
  loaiSanLuong: readonly LoaiSanLuong[];
  onClose: () => void;
}

interface DongDinhMuc {
  idSanLuong: string;
  so: string;
}
interface DongMa {
  nguon: NguonHang;
  idHangHoa: string;
  nhan: string;
  dvt: string;
  heSo: string;
}

const dongDinhMucCua = (vt: VatTu | null, thang: string): DongDinhMuc[] =>
  vt ? dinhMucHieuLuc(vt.dinhMuc, thang).map((d) => ({ idSanLuong: d.idSanLuong, so: soVaoO(d.dinhMuc) })) : [];

const soDuong = (s: string) => {
  const n = docSo(s);
  return n != null && n > 0 ? n : null;
};
const cungDvt = (a: string, b: string) => a.trim().toLocaleLowerCase('vi') === b.trim().toLocaleLowerCase('vi');

/** Thêm / sửa 1 vật tư: quy đổi, định mức theo mốc tháng, các mã hàng hai bên. */
const VatTuFormDialog: React.FC<Props> = ({ vatTu, tatCaVatTu, loaiSanLuong, onClose }) => {
  const { t } = useTranslation();
  const k = (s: string, o?: Record<string, unknown>) => t(`dinhBienVatTu.form.${s}`, o);
  const luuM = useLuuCaiDat(onClose).vatTu;
  const [f, setF] = useState(() => ({
    ten: vatTu?.ten ?? '',
    dvtKho: vatTu?.dvtKho ?? '',
    dvtSuDung: vatTu?.dvtSuDung ?? '',
    heSo: soVaoO(vatTu?.heSoQuyDoi ?? 1),
    nguong: soVaoO(vatTu?.nguongPct ?? 2),
    ghiChu: vatTu?.ghiChu ?? '',
    thuTu: soVaoO(vatTu?.thuTu ?? Math.max(0, ...tatCaVatTu.map((v) => v.thuTu)) + 1),
    dangDung: vatTu?.dangDung ?? true,
  }));
  const [thang, setThang] = useState(thangHienTai);
  const [dinhMuc, setDinhMuc] = useState<DongDinhMuc[]>(() => dongDinhMucCua(vatTu, thangHienTai()));
  const [ma, setMa] = useState<DongMa[]>(() =>
    (vatTu?.hangHoa ?? []).map((h) => ({ nguon: h.nguon, idHangHoa: h.idHangHoa, nhan: `${h.ma} — ${h.ten}`, dvt: h.dvt, heSo: soVaoO(h.heSo) }))
  );
  const [daSua, setDaSua] = useState(false);
  const [thu, setThu] = useState(false);
  const dat = (p: Partial<typeof f>) => {
    setF((cu) => ({ ...cu, ...p }));
    setDaSua(true);
  };
  const datDinhMuc = (ds: DongDinhMuc[]) => {
    setDinhMuc(ds);
    setDaSua(true);
  };
  const datMa = (ds: DongMa[]) => {
    setMa(ds);
    setDaSua(true);
  };

  const mhQ = useHangHoaList();
  const scQ = useHangHoaSoChe();
  /** Mỗi mã chỉ gắn một vật tư → bỏ mã đã gắn nơi khác và mã đang có trong form. */
  const optHang = useMemo(() => {
    const daGan = new Set([
      ...tatCaVatTu.filter((v) => v.id !== vatTu?.id).flatMap((v) => v.hangHoa.map((h) => `${h.nguon}:${h.idHangHoa}`)),
      ...ma.map((m) => `${m.nguon}:${m.idHangHoa}`),
    ]);
    const lam = (nguon: NguonHang, ds: readonly { id: string; ma_hang_hoa: string; ten_hang_hoa: string; dvt: string | null }[]) =>
      ds.filter((h) => !daGan.has(`${nguon}:${h.id}`)).map((h) => ({ value: h.id, label: `${h.ma_hang_hoa} — ${h.ten_hang_hoa}`, subLabel: h.dvt ?? undefined }));
    return { mh: lam('mh', mhQ.data ?? []), sc: lam('sc', scQ.data ?? []) };
  }, [mhQ.data, scQ.data, tatCaVatTu, vatTu, ma]);
  const themMa = (nguon: NguonHang, id: string) => {
    const o = optHang[nguon].find((x) => x.value === id);
    if (o) datMa([...ma, { nguon, idHangHoa: id, nhan: o.label, dvt: o.subLabel ?? '', heSo: '1' }]);
  };

  const heSo = soDuong(f.heSo);
  const nguong = docSo(f.nguong);
  const thuTu = docSo(f.thuTu);
  const trungLoai = new Set(dinhMuc.map((d) => d.idSanLuong)).size !== dinhMuc.length;
  const loi = {
    ten: f.ten.trim() === '',
    dvtKho: f.dvtKho.trim() === '',
    dvtSuDung: f.dvtSuDung.trim() === '',
    heSo: heSo == null,
    nguong: nguong == null || Number.isNaN(nguong),
    thuTu: thuTu != null && !Number.isInteger(thuTu),
  };
  const loiDinhMuc = (d: DongDinhMuc) => {
    const n = docSo(d.so);
    return n == null || Number.isNaN(n);
  };
  const coLoi = Object.values(loi).some(Boolean) || trungLoai || dinhMuc.some((d) => d.idSanLuong === '' || loiDinhMuc(d)) || ma.some((m) => soDuong(m.heSo) == null);
  const batBuoc = (sai: boolean) => (thu && sai ? k('sai') : undefined);

  const mocDaCo = [...new Set((vatTu?.dinhMuc ?? []).map((d) => d.hieuLucTu))].sort().map(fmtThang);

  const doiThang = (moi: string) => {
    // Chưa đụng vào định mức thì nạp bộ của tháng vừa chọn; đã sửa thì giữ số đang gõ.
    if (JSON.stringify(dinhMuc) === JSON.stringify(dongDinhMucCua(vatTu, thang))) setDinhMuc(dongDinhMucCua(vatTu, moi));
    setThang(moi);
  };

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    setThu(true);
    if (coLoi || heSo == null || nguong == null) return;
    luuM.mutate({
      id: vatTu?.id ?? null,
      ten: f.ten.trim(),
      dvtKho: f.dvtKho.trim(),
      dvtSuDung: f.dvtSuDung.trim(),
      heSoQuyDoi: heSo,
      nguongPct: nguong,
      ghiChu: f.ghiChu,
      thuTu: thuTu ?? 0,
      dangDung: f.dangDung,
      ...dinhMucGhi(vatTu?.dinhMuc ?? [], thang, dinhMuc.map((d) => ({ idSanLuong: d.idSanLuong, dinhMuc: docSo(d.so) ?? 0 }))),
      hangHoa: ma.map((m) => ({ nguon: m.nguon, idHangHoa: m.idHangHoa, heSo: soDuong(m.heSo) ?? 1 })),
    });
  };

  const optLoai = loaiSanLuong
    .filter((l) => l.dangDung || dinhMuc.some((d) => d.idSanLuong === l.id))
    .map((l) => ({ value: l.id, label: l.ten }));

  return (
    <Modal
      onClose={onClose}
      title={vatTu ? k('suaVatTu') : k('themVatTu')}
      size="LARGE"
      mobile="fullscreen"
      isDirty={daSua}
      closeDisabled={luuM.isPending}
      onSubmit={gui}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          {thu && coLoi && <span className="mr-auto text-caption text-destructive">{k('conLoi')}</span>}
          <Button type="button" variant="ghost" onClick={onClose} disabled={luuM.isPending} className="border border-border">
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={luuM.isPending}>
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-4">
          <Input label={k('ten')} required value={f.ten} onChange={(e) => dat({ ten: e.target.value })} error={batBuoc(loi.ten)} />
        </div>
        <Input label={k('dvtKho')} required placeholder={k('dvtKhoVd')} value={f.dvtKho} onChange={(e) => dat({ dvtKho: e.target.value })} error={batBuoc(loi.dvtKho)} />
        <Input label={k('dvtSuDung')} required placeholder={k('dvtSuDungVd')} value={f.dvtSuDung} onChange={(e) => dat({ dvtSuDung: e.target.value })} error={batBuoc(loi.dvtSuDung)} />
        <Input
          label={k('heSo', { kho: f.dvtKho || k('dvtKho'), sd: f.dvtSuDung || k('dvtSuDung') })}
          required
          inputMode="decimal"
          value={f.heSo}
          onChange={(e) => dat({ heSo: e.target.value })}
          error={batBuoc(loi.heSo)}
        />
        <Input label={k('nguong')} required inputMode="decimal" value={f.nguong} onChange={(e) => dat({ nguong: e.target.value })} error={batBuoc(loi.nguong)} />
        <div className="col-span-2 sm:col-span-3">
          <Input label={k('ghiChu')} value={f.ghiChu} onChange={(e) => dat({ ghiChu: e.target.value })} />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <Input label={k('thuTu')} inputMode="numeric" value={f.thuTu} onChange={(e) => dat({ thuTu: e.target.value })} error={batBuoc(loi.thuTu)} />
        </div>
      </div>

      <section className="space-y-2 border-t border-border pt-4">
        <h4 className="text-sm font-semibold text-foreground">{k('dinhMuc')}</h4>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <Input type="month" label={k('apDungTu')} value={thang} onChange={(e) => e.target.value && doiThang(e.target.value)} />
          </div>
          <p className="min-w-0 flex-1 basis-56 text-caption text-muted-foreground">
            {k('apDungTuHint')}
            {mocDaCo.length > 0 && ` ${k('mocDaCo', { moc: mocDaCo.join(', ') })}`}
          </p>
        </div>
        {dinhMuc.map((d, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Select
                aria-label={k('loaiSanLuong')}
                options={optLoai}
                placeholder={k('chonLoai')}
                value={d.idSanLuong}
                onChange={(e) => datDinhMuc(dinhMuc.map((x, j) => (j === i ? { ...x, idSanLuong: e.target.value } : x)))}
                error={batBuoc(d.idSanLuong === '')}
              />
            </div>
            <div className="w-32 shrink-0 sm:w-40">
              <Input
                aria-label={k('dinhMucMotDonVi', { sd: f.dvtSuDung })}
                placeholder={k('dinhMucMotDonVi', { sd: f.dvtSuDung })}
                inputMode="decimal"
                value={d.so}
                onChange={(e) => datDinhMuc(dinhMuc.map((x, j) => (j === i ? { ...x, so: e.target.value } : x)))}
                error={batBuoc(loiDinhMuc(d))}
              />
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label={t('common.delete')} onClick={() => datDinhMuc(dinhMuc.filter((_, j) => j !== i))}>
              <Trash2 size={16} />
            </Button>
          </div>
        ))}
        {thu && trungLoai && <p className="text-caption text-destructive">{k('trungLoai')}</p>}
        <Button type="button" variant="outline" size="sm" onClick={() => datDinhMuc([...dinhMuc, { idSanLuong: '', so: '' }])}>
          <Plus size={14} className="mr-1.5" />
          {k('themDinhMuc')}
        </Button>
      </section>

      <section className="space-y-2 border-t border-border pt-4">
        <h4 className="text-sm font-semibold text-foreground">{k('maHang')}</h4>
        <p className="text-caption text-muted-foreground">{k('maHangHint')}</p>
        {ma.map((m, i) => (
          <div key={`${m.nguon}-${m.idHangHoa}`} className="rounded-lg border border-border px-3 py-2">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-body-sm text-foreground" title={m.nhan}>
                  {m.nhan}
                </p>
                <p className="text-caption text-muted-foreground">
                  {t(`dinhBienVatTu.nguonHang.${m.nguon}`)} · {m.dvt || '—'}
                </p>
              </div>
              <div className="w-20 shrink-0">
                <Input
                  aria-label={k('heSoMa', { dvt: m.dvt, kho: f.dvtKho })}
                  title={k('heSoMa', { dvt: m.dvt, kho: f.dvtKho })}
                  inputMode="decimal"
                  className="text-right"
                  value={m.heSo}
                  onChange={(e) => datMa(ma.map((x, j) => (j === i ? { ...x, heSo: e.target.value } : x)))}
                  error={batBuoc(soDuong(m.heSo) == null)}
                />
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={t('common.delete')} onClick={() => datMa(ma.filter((_, j) => j !== i))}>
                <Trash2 size={16} />
              </Button>
            </div>
            {f.dvtKho.trim() !== '' && m.dvt !== '' && !cungDvt(m.dvt, f.dvtKho) && (
              <p className="mt-1 text-caption text-amber-700 dark:text-amber-400">{k('khacDvt', { dvt: m.dvt, kho: f.dvtKho, heSo: m.heSo || '?' })}</p>
            )}
          </div>
        ))}
        <div className="grid gap-2 sm:grid-cols-2">
          {(['mh', 'sc'] as const).map((nguon) => (
            <Combobox
              key={nguon}
              label={k(nguon === 'mh' ? 'themMaMh' : 'themMaSc')}
              options={optHang[nguon]}
              value={null}
              onChange={(v: string) => themMa(nguon, v)}
              placeholder={k('chonMa')}
              searchPlaceholder={t('common.search')}
              clearable={false}
            />
          ))}
        </div>
      </section>

      <ToggleSwitch checked={f.dangDung} onChange={(v) => dat({ dangDung: v })} label={k('dangDung')} description={k('dangDungHint')} />
    </Modal>
  );
};

export default VatTuFormDialog;
