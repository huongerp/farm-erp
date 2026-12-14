import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Save } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Textarea from '../../../../components/ui/Textarea';
import type { NhapThangAudit } from '../core/kpi-audit';
import { useLuuNhapThangAudit } from '../hooks/use-kpi-audit';
import { docSoNguyen } from '../utils/dinh-dang';

interface Props {
  thang: string;
  idNhanVien: string;
  nhap: NhapThangAudit;
  /** Chỉ quản lý sửa và chưa chốt. */
  sua: boolean;
}

const hien = (v: number | null) => (v == null ? '' : String(v));

/** Khối «Nhập theo tháng»: số lượt kế hoạch (KPI 1), vi phạm báo cáo sự cố (KPI 7), đề xuất (KPI 8), cờ vi phạm nghiêm trọng. */
const NhapThangAuditKhoi: React.FC<Props> = ({ thang, idNhanVien, nhap, sua }) => {
  const { t } = useTranslation();
  const luuM = useLuuNhapThangAudit();
  const [keHoach, setKeHoach] = useState(hien(nhap.soLuotKeHoach));
  const [viPham, setViPham] = useState(hien(nhap.soViPhamQuyTrinh));
  const [deXuat, setDeXuat] = useState(hien(nhap.soDeXuatCaiTien));
  const [nghiemTrong, setNghiemTrong] = useState(nhap.viPhamNghiemTrong);
  const [ghiChu, setGhiChu] = useState(nhap.ghiChu);

  const keHoachSo = docSoNguyen(keHoach);
  const viPhamSo = docSoNguyen(viPham);
  const deXuatSo = docSoNguyen(deXuat);
  const sai = keHoachSo === undefined || viPhamSo === undefined || deXuatSo === undefined;
  const doi =
    keHoach !== hien(nhap.soLuotKeHoach) || viPham !== hien(nhap.soViPhamQuyTrinh) || deXuat !== hien(nhap.soDeXuatCaiTien) || nghiemTrong !== nhap.viPhamNghiemTrong || ghiChu !== nhap.ghiChu;
  const loiSo = t('kpiAudit.nhapThang.soKhongHopLe');

  const luu = () => {
    if (sai) return;
    luuM.mutate({
      thang,
      idNhanVien,
      nhap: {
        soLuotKeHoach: keHoachSo ?? null,
        soViPhamQuyTrinh: viPhamSo ?? 0,
        soDeXuatCaiTien: deXuatSo ?? 0,
        viPhamNghiemTrong: nghiemTrong,
        ghiChu,
      },
    });
  };

  return (
    <section className="overflow-hidden rounded-lg border border-border">
      <div className="bg-muted/40 px-3 py-2">
        <h4 className="m-0 text-sm font-semibold text-primary">{t('kpiAudit.nhapThang.tieuDe')}</h4>
        <p className="m-0 text-caption text-muted-foreground">{t('kpiAudit.nhapThang.ghiChu')}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-3">
        <Input label={t('kpiAudit.nhapThang.soLuotKeHoach')} inputMode="numeric" value={keHoach} disabled={!sua} onChange={(e) => setKeHoach(e.target.value)} error={keHoachSo === undefined ? loiSo : undefined} />
        <Input label={t('kpiAudit.nhapThang.soViPham')} inputMode="numeric" value={viPham} disabled={!sua} onChange={(e) => setViPham(e.target.value)} error={viPhamSo === undefined ? loiSo : undefined} />
        <Input label={t('kpiAudit.nhapThang.soDeXuat')} inputMode="numeric" value={deXuat} disabled={!sua} onChange={(e) => setDeXuat(e.target.value)} error={deXuatSo === undefined ? loiSo : undefined} />
        <label className="flex items-start gap-2 text-sm sm:col-span-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={nghiemTrong} disabled={!sua} onChange={(e) => setNghiemTrong(e.target.checked)} />
          <span>{t('kpiAudit.nhapThang.viPhamNghiemTrong')}</span>
        </label>
        <div className="sm:col-span-3">
          <Textarea label={t('kpiAudit.nhapThang.ghiChuLabel')} rows={2} value={ghiChu} disabled={!sua} onChange={(e) => setGhiChu(e.target.value)} />
        </div>
        {sua && (
          <div className="sm:col-span-3">
            <Button type="button" size="sm" disabled={sai || !doi} isLoading={luuM.isPending} onClick={luu}>
              <Save size={14} className="mr-1.5" />
              {t('common.save')}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default NhapThangAuditKhoi;
