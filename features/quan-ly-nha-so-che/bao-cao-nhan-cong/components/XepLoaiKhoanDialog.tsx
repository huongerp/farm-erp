import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, Save } from 'lucide-react';
import Button from '../../../../components/ui/Button';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Select from '../../../../components/ui/Select';
import { DIALOG_SIZE } from '../../../../lib/dialog-sizes';
import { formatNumberVN, formatYmdToDisplay } from '../../../../lib/utils';
import {
  tinhThuongXepLoai,
  XEP_LOAI_KHOAN,
  type NguoiKhoanThang,
  type TuyChonKhoan,
  type XepLoaiKhoan,
} from '../core/luong-khoan';
import { useLuuXepLoaiKhoanThang } from '../hooks/use-luong-khoan';

const th = 'px-2 py-2 font-medium text-right whitespace-nowrap border-b border-border';
const td = 'px-2 py-2 text-right tabular-nums whitespace-nowrap';
const tdTrai = 'px-2 py-2 text-left';

const THANG_HIEN_THI = (thang: string) => `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;

interface Props {
  idChiNhanh: string;
  tenNha: string;
  thang: string;
  nguoi: readonly NguoiKhoanThang[];
  xepLoaiTheoKhoa: ReadonlyMap<string, XepLoaiKhoan>;
  tuyChon: TuyChonKhoan;
  coQuyen: boolean;
  onClose: () => void;
}

/**
 * Xếp loại A/B/C theo tháng cho từng người trong nhà sơ chế (QL, nhóm trưởng, công nhân).
 * Thưởng tháng = mức A/B × số ngày công; lưu vào fp_var_bcnc_khoan_xep_loai.
 */
const XepLoaiKhoanDialog: React.FC<Props> = ({
  idChiNhanh,
  tenNha,
  thang,
  nguoi,
  xepLoaiTheoKhoa,
  tuyChon,
  coQuyen,
  onClose,
}) => {
  const { t } = useTranslation();
  const luu = useLuuXepLoaiKhoanThang(onClose);
  const [chon, setChon] = useState<Record<string, XepLoaiKhoan | ''>>(() =>
    Object.fromEntries(nguoi.map((n) => [n.khoa, xepLoaiTheoKhoa.get(n.khoa) ?? '']))
  );
  const banDau = useMemo(
    () => JSON.stringify(nguoi.map((n) => [n.khoa, xepLoaiTheoKhoa.get(n.khoa) ?? ''])),
    [nguoi, xepLoaiTheoKhoa]
  );
  const hienTai = JSON.stringify(nguoi.map((n) => [n.khoa, chon[n.khoa] ?? '']));
  const coThayDoi = hienTai !== banDau;

  const options = useMemo(
    () => [
      { value: '', label: t('baoCaoNhanCong.khoan.xepLoai.chuaXep') },
      ...XEP_LOAI_KHOAN.map((l) => ({ value: l, label: t(`baoCaoNhanCong.khoan.xepLoai.loai_${l}`) })),
    ],
    [t]
  );

  const luuLai = () => {
    if (!coQuyen || !coThayDoi) return;
    const doi = chon;
    luu.mutate({
      idChiNhanh,
      thang,
      dong: nguoi.map((n) => ({
        khoa: n.khoa,
        idNhanVien: n.id_nhan_vien,
        hoTen: n.ho_ten,
        xepLoai: doi[n.khoa] ? (doi[n.khoa] as XepLoaiKhoan) : null,
      })),
    });
  };

  return (
    <GenericDrawer
      title={t('baoCaoNhanCong.khoan.xepLoai.tieuDe', { thang: THANG_HIEN_THI(thang) })}
      subtitle={tenNha}
      icon={<Award className="text-primary" size={22} />}
      onClose={onClose}
      variant="modal"
      maxWidthClass={DIALOG_SIZE.LARGE}
      isDirty={coThayDoi && coQuyen}
      footer={
        <div className="flex justify-end gap-2 w-full">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          {coQuyen && (
            <Button type="button" size="sm" isLoading={luu.isPending} disabled={!coThayDoi} onClick={luuLai}>
              {!luu.isPending && <Save size={14} className="mr-1.5" />}
              {t('common.save')}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-3">
        <p className="m-0 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
          {t('baoCaoNhanCong.khoan.xepLoai.gioiThieu', {
            mucA: formatNumberVN(tuyChon.mucA),
            mucB: formatNumberVN(tuyChon.mucB),
          })}
        </p>
        {nguoi.length === 0 ? (
          <p className="text-sm text-muted-foreground m-0">{t('baoCaoNhanCong.khoan.chuaCoNguoi')}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted text-muted-foreground">
                  <th className={th}>{t('baoCaoNhanCong.khoan.colStt')}</th>
                  <th className={`${th} text-left`}>{t('baoCaoNhanCong.khoan.colHoTen')}</th>
                  <th className={`${th} text-left`}>{t('baoCaoNhanCong.khoan.colChuyen')}</th>
                  <th className={th}>{t('baoCaoNhanCong.khoan.colSoNgay')}</th>
                  <th className={th}>{t('baoCaoNhanCong.khoan.colXepLoai')}</th>
                  <th className={th}>{t('baoCaoNhanCong.khoan.colThuongXepLoai')}</th>
                </tr>
              </thead>
              <tbody>
                {nguoi.map((n, i) => {
                  const loai = (chon[n.khoa] ?? '') as XepLoaiKhoan | '';
                  const thuong = tinhThuongXepLoai(loai || null, n.soNgay, tuyChon);
                  return (
                    <tr key={n.khoa} className="border-b border-border/60 last:border-b-0">
                      <td className={td}>{i + 1}</td>
                      <td className={tdTrai}>
                        <span className="font-medium">{n.ho_ten}</span>
                        {n.vi_tri && <span className="block text-caption text-muted-foreground">{n.vi_tri}</span>}
                        {!n.duocChiaKhoan && (
                          <span className="block text-caption text-amber-700 dark:text-amber-400">
                            {t('baoCaoNhanCong.khoan.xepLoai.khongChiaKhoan')}
                          </span>
                        )}
                      </td>
                      <td className={`${tdTrai} text-muted-foreground`}>{n.chuyen.join(' · ')}</td>
                      <td className={td}>{n.soNgay}</td>
                      <td className={`${td} w-36 text-right`}>
                        <Select
                          options={options}
                          value={loai}
                          disabled={!coQuyen || luu.isPending}
                          onChange={(e) =>
                            setChon((c) => ({ ...c, [n.khoa]: (e.target.value as XepLoaiKhoan | '') ?? '' }))
                          }
                          aria-label={`${n.ho_ten} — ${t('baoCaoNhanCong.khoan.colXepLoai')}`}
                          className="h-8 py-1 text-xs"
                        />
                      </td>
                      <td className={td}>{thuong > 0 ? formatNumberVN(thuong) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {tuyChon.thuongXepLoai ? (
          <p className="m-0 text-caption text-muted-foreground">
            {t('baoCaoNhanCong.khoan.xepLoai.tongDuKien', {
              tong: formatNumberVN(nguoi.reduce((s, n) => s + tinhThuongXepLoai((chon[n.khoa] || null) as XepLoaiKhoan | null, n.soNgay, tuyChon), 0)),
            })}
          </p>
        ) : (
          <p className="m-0 text-caption text-amber-700 dark:text-amber-400">{t('baoCaoNhanCong.khoan.xepLoai.dangTatThuong')}</p>
        )}
        <p className="m-0 text-caption text-muted-foreground">
          {t('baoCaoNhanCong.khoan.xepLoai.ghiChu', { thang: formatYmdToDisplay(`${thang}-01`).slice(3) })}
        </p>
      </div>
    </GenericDrawer>
  );
};

export default XepLoaiKhoanDialog;
