import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import MultiImageInput, { type ImageItem } from '../../../../components/ui/MultiImageInput';
import Select from '../../../../components/ui/Select';
import Textarea from '../../../../components/ui/Textarea';
import { uploadAnh } from '../../../../lib/media-upload';
import { NHOM_LOI } from '../core/kpi-giam-sat';
import type { KpiGsLoi, KpiGsLoiInput } from '../core/types';
import { useGiamSatOptions, useLuuLoi, useNhaSoCheOptions } from '../hooks/use-kpi-giam-sat';
import { docPhanTram, hienPhanTram, MUC_TRU_GOI_Y_DUT_HANG, MUC_TRU_MAC_DINH } from '../utils/dinh-dang';

const uploadAnhKpi = (file: File) => uploadAnh(file, 'kpi-giam-sat');

interface Props {
  /** Có `loi` = sửa; không có = thêm mới. */
  loi?: KpiGsLoi | null;
  /** Farm mặc định khi thêm (đang lọc). */
  idChiNhanhMacDinh: string;
  /** Ngày mặc định khi thêm (trong tháng đang xem). */
  ngayMacDinh: string;
  onClose: () => void;
}

/** Form thêm / sửa 1 dòng nhật ký lỗi. Qua portal (mở được cả trong vùng có transform). */
const LoiFormDialog: React.FC<Props> = ({ loi, idChiNhanhMacDinh, ngayMacDinh, onClose }) => {
  const { t } = useTranslation();
  const farms = useNhaSoCheOptions(false);
  const gs = useGiamSatOptions();
  const luuM = useLuuLoi(onClose);
  const [ngay, setNgay] = useState(loi?.ngay ?? ngayMacDinh);
  const [idChiNhanh, setIdChiNhanh] = useState(loi?.idChiNhanh ?? idChiNhanhMacDinh);
  const [nhom, setNhom] = useState(String(loi?.nhomKpi ?? NHOM_LOI[0]));
  const [maDoiTuong, setMaDoiTuong] = useState(loi?.maDoiTuong ?? '');
  const [moTa, setMoTa] = useState(loi?.moTa ?? '');
  const [mucTru, setMucTru] = useState(hienPhanTram(loi?.mucTru ?? MUC_TRU_MAC_DINH));
  const [anh, setAnh] = useState<ImageItem[]>((loi?.hinhAnhUrls ?? []).map((src, i) => ({ id: `${i}-${src}`, src })));
  const [idXacNhan, setIdXacNhan] = useState(loi?.idNguoiXacNhan ?? '');
  const [thu, setThu] = useState(false);

  const mucTruSo = docPhanTram(mucTru);
  const loiNgay = !/^\d{4}-\d{2}-\d{2}$/.test(ngay);
  const loiFarm = idChiNhanh === '';
  const loiMoTa = moTa.trim() === '';
  const loiMucTru = mucTruSo == null;
  const coLoi = loiNgay || loiFarm || loiMoTa || loiMucTru;

  const optFarm = useMemo(() => farms.ds.map((b) => ({ value: b.id, label: `${b.ma_chi_nhanh} — ${b.ten_chi_nhanh}` })), [farms.ds]);
  const optNhom = NHOM_LOI.map((n) => ({ value: String(n), label: t(`kpiGiamSat.loi.nhom.${n}`) }));
  const optXacNhan = useMemo(() => [{ label: '—', value: '' }, ...gs.ds], [gs.ds]);

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    setThu(true);
    if (coLoi || mucTruSo == null) return;
    const input: KpiGsLoiInput = {
      id: loi?.id,
      ngay,
      idChiNhanh,
      nhomKpi: Number(nhom),
      maDoiTuong,
      moTa,
      mucTru: mucTruSo,
      hinhAnhUrls: anh.map((a) => a.src),
      idNguoiXacNhan: idXacNhan || null,
    };
    luuM.mutate(input);
  };

  return createPortal(
    <div
      role="presentation"
      onKeyDown={(e) => e.key === 'Escape' && !luuM.isPending && onClose()}
      onClick={(e) => e.target === e.currentTarget && !luuM.isPending && onClose()}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <form role="dialog" aria-modal="true" onSubmit={gui} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-muted/30 px-6 py-4">
          <h3 className="m-0 text-lg font-semibold text-foreground">{t(loi ? 'kpiGiamSat.loi.suaTieuDe' : 'kpiGiamSat.loi.themTieuDe')}</h3>
          <button type="button" onClick={onClose} disabled={luuM.isPending} aria-label={t('common.close')} className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50">
            <X size={18} />
          </button>
        </div>
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-auto px-6 py-4 sm:grid-cols-2">
          <Input type="date" label={t('kpiGiamSat.loi.colNgay')} required value={ngay} onChange={(e) => setNgay(e.target.value)} error={thu && loiNgay ? t('kpiGiamSat.loi.batBuoc') : undefined} />
          <Select label={t('kpiGiamSat.loi.colFarm')} required options={optFarm} value={idChiNhanh} onChange={(e) => setIdChiNhanh(e.target.value)} placeholder={t('kpiGiamSat.loi.chonFarm')} error={thu && loiFarm ? t('kpiGiamSat.loi.batBuoc') : undefined} />
          <Select label={t('kpiGiamSat.loi.colNhom')} required options={optNhom} value={nhom} onChange={(e) => setNhom(e.target.value)} />
          <Input label={t('kpiGiamSat.loi.colMaDoiTuong')} value={maDoiTuong} onChange={(e) => setMaDoiTuong(e.target.value)} placeholder={t('kpiGiamSat.loi.maDoiTuongPlaceholder')} />
          <div className="sm:col-span-2">
            <Textarea label={t('kpiGiamSat.loi.colMoTa')} required rows={3} value={moTa} onChange={(e) => setMoTa(e.target.value)} error={thu && loiMoTa ? t('kpiGiamSat.loi.batBuoc') : undefined} />
          </div>
          <div>
            <Input
              label={t('kpiGiamSat.loi.colMucTru')}
              required
              inputMode="decimal"
              value={mucTru}
              onChange={(e) => setMucTru(e.target.value)}
              error={(thu || mucTru !== '') && loiMucTru ? t('kpiGiamSat.loi.mucTruSai') : undefined}
            />
            {nhom === '7' && (
              <button type="button" className="mt-1 text-caption text-primary hover:underline" onClick={() => setMucTru(hienPhanTram(MUC_TRU_GOI_Y_DUT_HANG))}>
                {t('kpiGiamSat.loi.goiYDutHang', { pct: hienPhanTram(MUC_TRU_GOI_Y_DUT_HANG) })}
              </button>
            )}
          </div>
          <Combobox label={t('kpiGiamSat.loi.colNguoiXacNhan')} options={optXacNhan} value={idXacNhan} onChange={(v: string) => setIdXacNhan(v)} searchPlaceholder={t('common.search')} />
          <div className="sm:col-span-2">
            <MultiImageInput label={t('kpiGiamSat.loi.colAnh')} value={anh} onChange={setAnh} uploadFile={uploadAnhKpi} maxFiles={8} columns={4} />
          </div>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-border px-6 py-3">
          <Button type="button" variant="ghost" onClick={onClose} disabled={luuM.isPending} className="border border-border">
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={luuM.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </div>,
    document.body
  );
};

export default LoiFormDialog;
