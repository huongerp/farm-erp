import React, { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link2 } from 'lucide-react';
import ChonHangTaoPhieuDialog from '../../../../components/shared/ChonHangTaoPhieuDialog';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import FormDrawerFooter from '../../../../components/shared/FormDrawerFooter';
import Combobox from '../../../../components/ui/Combobox';
import { DIALOG_SIZE } from '../../../../lib/dialog-sizes';
import { TRANG_THAI_HOAT_DONG } from '../../../../lib/constants';
import { formatNumberVN } from '../../../../lib/utils';
import { useHangHoaRefQuery } from '../../../../lib/hooks/use-ref-queries';
import { ganThongTinHang, ghepDongChon, tinhConLai, type DongDaChon } from '../../../../lib/thuc-hien-tung-phan';
import type { Kho } from '../../../kho-van/danh-sach-kho/core/types';
import type { EmployeeRef } from '../../../he-thong/nhan-vien/services/nhan-vien-service';
import type { DeXuatMuaHang } from '../../../quan-ly-nha-so-che/de-xuat-mua-hang/core/types';
import { deXuatNscToDonDatHangPrefill } from '../core/don-dat-hang-to-form-values';
import { ghepHangNsc, taoBangMaHangMuaHang } from '../core/ghep-hang-nsc';
import { useDaDatTheoDeXuatNsc } from '../hooks/use-don-dat-hang';
import DonDatHangForm from './DonDatHangForm';

interface Props {
  /** Đề xuất mua hàng NSC đã tải đủ chi_tiet. */
  phieu: DeXuatMuaHang;
  khoList: Kho[];
  employees: EmployeeRef[];
  onClose: () => void;
}

/**
 * Lập đơn đặt hàng (PO) từ Đề xuất mua hàng NSC theo từng phần:
 * 1) chọn hàng + SL đặt lần này; 2) ghép hàng NSC sang hàng danh mục Mua hàng (tự khớp theo mã,
 * dòng không khớp chọn tay); 3) form đơn điền sẵn.
 */
const TaoDonTuDeXuatNsc: React.FC<Props> = ({ phieu, khoList, employees, onClose }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [dongChon, setDongChon] = useState<DongDaChon[] | null>(null);
  const [chonTay, setChonTay] = useState<Record<string, string>>({});
  const [daGhepXong, setDaGhepXong] = useState(false);
  const [loi, setLoi] = useState<string>();
  const daDat = useDaDatTheoDeXuatNsc(phieu.id);
  const { data: hangHoaList = [], isPending: dangTaiHang } = useHangHoaRefQuery();

  const rows = useMemo(
    () =>
      ganThongTinHang(tinhConLai(phieu.chi_tiet, daDat.data ?? []), phieu.chi_tiet, (d) => ({
        ten_hang: d.ten_hang,
        ma_hang: d.ma_hang,
        don_vi_tinh: d.don_vi_tinh,
      })),
    [phieu.chi_tiet, daDat.data]
  );

  const hangDangDung = useMemo(
    () => hangHoaList.filter((h) => h.trang_thai === TRANG_THAI_HOAT_DONG.DANG_HOAT_DONG),
    [hangHoaList]
  );
  const hangOptions = useMemo(
    () =>
      hangDangDung.map((h) => {
        const ma = h.ma_hang || h.ma_hang_hoa || '';
        const ten = h.ten_hang || h.ten_hang_hoa || '';
        return { value: h.id, label: ma && ten ? `${ma} - ${ten}` : ten || ma || h.id, subLabel: h.dvt ?? undefined };
      }),
    [hangDangDung]
  );

  /** Dòng đã chọn + hàng Mua hàng tự khớp theo mã (null = phải chọn tay). */
  const dongGhep = useMemo(() => {
    if (!dongChon) return [];
    const bang = taoBangMaHangMuaHang(hangDangDung);
    return ghepDongChon(phieu.chi_tiet, dongChon).map(({ dong, so_luong }) => ({
      dong,
      so_luong,
      tuKhop: ghepHangNsc(dong.ma_hang, bang),
    }));
  }, [dongChon, phieu.chi_tiet, hangDangDung]);

  const hangMuaHang = useMemo(() => {
    const m: Record<string, string> = {};
    for (const g of dongGhep) {
      const id = chonTay[String(g.dong.id_hang_hoa)] || g.tuKhop;
      if (id) m[String(g.dong.id_hang_hoa)] = id;
    }
    return m;
  }, [dongGhep, chonTay]);

  const khopHet = dongGhep.length > 0 && dongGhep.every((g) => g.tuKhop);
  const sangForm = !!dongChon && !dangTaiHang && (khopHet || daGhepXong);

  /** Ổn định tham chiếu để form không reset lại mỗi lần render. */
  const prefill = useMemo(
    () => (sangForm && dongChon ? deXuatNscToDonDatHangPrefill(phieu, dongChon, hangMuaHang) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ tính lại khi chuyển sang form
    [sangForm]
  );

  if (!dongChon) {
    return (
      <ChonHangTaoPhieuDialog
        title={t('common.tungPhan.taoDonTitle')}
        subtitle={phieu.so_phieu}
        rows={rows}
        nhanDaThucHien={t('common.tungPhan.daDat')}
        isLoading={daDat.isPending}
        onClose={onClose}
        onConfirm={setDongChon}
      />
    );
  }

  if (prefill) {
    return (
      <DonDatHangForm
        khoList={khoList}
        employees={employees}
        prefillValues={prefill}
        soPhieuDeXuatNsc={phieu.so_phieu}
        onClose={onClose}
      />
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (dongGhep.some((g) => !hangMuaHang[String(g.dong.id_hang_hoa)])) {
      setLoi(t('donDatHang.ghepHangNsc.chuaGhepDu'));
      return;
    }
    setDaGhepXong(true);
  };

  return (
    <GenericDrawer
      title={t('donDatHang.ghepHangNsc.title')}
      subtitle={phieu.so_phieu}
      icon={<Link2 className="text-primary" size={20} />}
      onClose={onClose}
      variant="modal"
      maxWidthClass={DIALOG_SIZE.LARGE}
      footer={
        <FormDrawerFooter
          formId={formId}
          onCancel={onClose}
          isLoading={dangTaiHang}
          createLabel={t('donDatHang.ghepHangNsc.tiepTuc')}
          cancelLabel={t('common.cancel')}
          createIcon={<Link2 className="mr-2 h-4 w-4" />}
        />
      }
    >
      <form id={formId} className="space-y-3 pb-2" onSubmit={onSubmit}>
        <p className="text-caption text-muted-foreground m-0">{t('donDatHang.ghepHangNsc.hint')}</p>
        <div className="rounded-lg border border-border divide-y divide-border">
          {dongGhep.map(({ dong, so_luong, tuKhop }) => {
            const key = String(dong.id_hang_hoa);
            return (
              <div key={key} className="grid gap-2 px-3 py-2.5 sm:grid-cols-2 sm:items-center">
                <div className="min-w-0">
                  <div className="text-body-sm font-medium text-foreground truncate">
                    {dong.ten_hang || '—'}
                    {dong.ma_hang && <span className="ml-1.5 font-mono text-caption text-muted-foreground">{dong.ma_hang}</span>}
                  </div>
                  <div className="text-caption text-muted-foreground tabular-nums">
                    {t('donDatHang.ghepHangNsc.soLuong', { sl: formatNumberVN(so_luong), dvt: dong.don_vi_tinh ?? '' })}
                    {tuKhop && !chonTay[key] && (
                      <span className="ml-1.5 font-medium text-emerald-600 dark:text-emerald-400">· {t('donDatHang.ghepHangNsc.tuKhop')}</span>
                    )}
                  </div>
                </div>
                <Combobox
                  options={hangOptions}
                  value={chonTay[key] || tuKhop || ''}
                  onChange={(v) => {
                    setChonTay((s) => ({ ...s, [key]: v ? String(v) : '' }));
                    setLoi(undefined);
                  }}
                  placeholder={t('donDatHang.ghepHangNsc.chonHang')}
                  searchable
                  dropdownInPortal
                />
              </div>
            );
          })}
        </div>
        {loi && <p className="text-caption text-destructive m-0">{loi}</p>}
      </form>
    </GenericDrawer>
  );
};

export default TaoDonTuDeXuatNsc;
