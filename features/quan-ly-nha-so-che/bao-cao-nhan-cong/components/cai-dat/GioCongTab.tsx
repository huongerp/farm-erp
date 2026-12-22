import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Save, Trash2 } from 'lucide-react';
import Button from '../../../../../components/ui/Button';
import Input from '../../../../../components/ui/Input';
import { docGioCong, gioCongTuNhap, MA_GIO_CONG_NHAP, type GioCong, type MaGioCongNhap } from '../../core/gio-cong';
import { gioCongTaiNgay, mocKeTiep, mocTaiNgay, TU_NGAY_TU_DAU } from '../../core/lich-cai-dat';
import { addCalendarDaysIso } from '../../core/form-mappers';
import { useLichGioCong, useLuuMocGioCong, useXoaMocGioCong } from '../../hooks/use-gio-cong';
import { useBaoCaoNhanCongPermissions } from '../../hooks/use-bao-cao-nhan-cong-permissions';
import { formatYmdToDisplay, getTodayISO } from '../../../../../lib/utils';
import { useConfirmStore } from '../../../../../store/useConfirmStore';

const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;
const NHAN: Record<MaGioCongNhap, string> = {
  CA_NGAY: 'baoCaoNhanCong.gioCong.caNgay',
  SANG: 'baoCaoNhanCong.gioCong.sang',
  CHIEU: 'baoCaoNhanCong.gioCong.chieu',
  NUA_NGAY: 'baoCaoNhanCong.gioCong.nuaNgay',
};
const hienSo = (v: number) => String(v).replace('.', ',');

/** Bốn ô giờ của một mốc — remount khi đổi mốc / tải lại để lấy giá trị ban đầu. */
const BangGioCong: React.FC<{ tuNgay: string; gio: GioCong; coQuyen: boolean; onDaLuu: () => void }> = ({ tuNgay, gio, coQuyen, onDaLuu }) => {
  const { t } = useTranslation();
  const [nhap, setNhap] = useState<Record<MaGioCongNhap, string>>(() => ({
    CA_NGAY: hienSo(gio.CA_NGAY),
    SANG: hienSo(gio.SANG),
    CHIEU: hienSo(gio.CHIEU),
    NUA_NGAY: hienSo(gio.NUA_NGAY),
  }));
  const luu = useLuuMocGioCong(onDaLuu);
  const ketQua = gioCongTuNhap(nhap);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {MA_GIO_CONG_NHAP.map((ma) => (
          <Input
            key={ma}
            type="text"
            inputMode="decimal"
            label={t(NHAN[ma])}
            value={nhap[ma]}
            disabled={!coQuyen}
            onChange={(e) => setNhap((n) => ({ ...n, [ma]: e.target.value }))}
            className={`text-right ${docGioCong(nhap[ma]) == null ? 'border-rose-500' : ''}`}
          />
        ))}
      </div>
      <p className="m-0 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
        {t('baoCaoNhanCong.gioCong.giaiThich')}
      </p>
      {coQuyen && (
        <div className="flex items-center justify-end gap-2">
          {!ketQua && <span className="text-xs text-rose-600">{t('baoCaoNhanCong.gioCong.loiNhap')}</span>}
          <Button type="button" size="sm" disabled={!ketQua || luu.isPending} onClick={() => ketQua && luu.mutate({ tuNgay, gio: ketQua })}>
            <Save size={14} className="mr-1.5" />
            {t('common.save')}
          </Button>
        </div>
      )}
    </div>
  );
};

/** Tab «Giờ công»: giờ điền sẵn theo mã chấm công, chung mọi nhà sơ chế, theo các mốc «áp dụng từ ngày». */
const GioCongTab: React.FC = () => {
  const { t } = useTranslation();
  const { canUpdate, canAdmin } = useBaoCaoNhanCongPermissions();
  const coQuyen = canUpdate || canAdmin;
  const confirm = useConfirmStore((s) => s.confirm);
  const { lich, data, isPending, dataUpdatedAt, refetch } = useLichGioCong();
  /** Mốc đang xem (tu_ngay); null → mốc đang áp dụng hôm nay. */
  const [mocChon, setMocChon] = useState<string | null>(null);
  /** Mốc mới chưa lưu — chép giờ đang áp dụng ngày đó. */
  const [mocMoi, setMocMoi] = useState<string | null>(null);
  const [ngayMocMoi, setNgayMocMoi] = useState('');
  const xoaMoc = useXoaMocGioCong(() => setMocChon(null));

  const dangApDung = mocTaiNgay(lich, getTodayISO())?.tuNgay ?? TU_NGAY_TU_DAU;
  const dsMoc = lich.length > 0 ? lich.map((m) => m.tuNgay) : [TU_NGAY_TU_DAU];
  const tuNgay = mocMoi ?? (mocChon && dsMoc.includes(mocChon) ? mocChon : dangApDung);
  const keTiep = mocKeTiep(lich, tuNgay);
  const den = keTiep ? formatYmdToDisplay(addCalendarDaysIso(keTiep.tuNgay, -1)) : null;
  const tu = formatYmdToDisplay(tuNgay);
  const phamVi = mocMoi
    ? t('baoCaoNhanCong.vuot.mocMoiChuaLuu', { ngay: tu })
    : tuNgay === TU_NGAY_TU_DAU
      ? den
        ? t('baoCaoNhanCong.vuot.mocPhamViTuDauDen', { den })
        : t('baoCaoNhanCong.vuot.mocPhamViTuDauMo')
      : den
        ? t('baoCaoNhanCong.vuot.mocPhamViDen', { tu, den })
        : t('baoCaoNhanCong.vuot.mocPhamViMo', { tu });
  const nhanMoc = (m: string) =>
    m === TU_NGAY_TU_DAU ? t('baoCaoNhanCong.vuot.mocTuDau') : t('baoCaoNhanCong.vuot.mocTuNgay', { ngay: formatYmdToDisplay(m) });

  const taoMoc = () => {
    if (!RE_NGAY.test(ngayMocMoi)) return;
    // Trùng ngày một mốc có sẵn → mở mốc đó để sửa.
    if (dsMoc.includes(ngayMocMoi)) {
      setMocChon(ngayMocMoi);
      setMocMoi(null);
    } else setMocMoi(ngayMocMoi);
    setNgayMocMoi('');
  };
  const hoiXoaMoc = () =>
    confirm({
      title: t('baoCaoNhanCong.gioCong.xoaMocTieuDe'),
      message: t('baoCaoNhanCong.gioCong.xoaMocNoiDung', { ngay: tu }),
      variant: 'danger',
      confirmText: t('common.delete'),
      onConfirm: () => xoaMoc.mutateAsync(tuNgay).then(() => undefined),
    });
  const coTheXoa = coQuyen && !mocMoi && tuNgay !== TU_NGAY_TU_DAU;

  if (isPending) return <p className="text-sm text-muted-foreground">{t('baoCaoNhanCong.loading')}</p>;
  // Không tải được thì không cho sửa: bảng nhập sẽ hiện số gốc và lưu đè nhầm lên mốc đang có.
  if (!data) {
    return (
      <div className="flex items-center gap-2 text-sm text-rose-600">
        {t('baoCaoNhanCong.gioCong.loiTai')}
        <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
          {t('baoCaoNhanCong.gioCong.thuLai')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.gioCong.gioiThieu')}</p>
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground m-0">{t('baoCaoNhanCong.gioCong.mocGioiThieu')}</p>
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {dsMoc.map((m) => {
            const dangChon = !mocMoi && m === tuNgay;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={dangChon}
                onClick={() => {
                  setMocChon(m);
                  setMocMoi(null);
                }}
                className={`h-10 sm:h-8 rounded-full border px-3 text-xs font-medium ${
                  dangChon ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/50'
                }`}
              >
                {nhanMoc(m)}
                {m === dangApDung && (
                  <span className={`ml-1.5 font-normal ${dangChon ? 'opacity-90' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    · {t('baoCaoNhanCong.vuot.mocDangApDung')}
                  </span>
                )}
              </button>
            );
          })}
          {mocMoi && (
            <span className="h-10 sm:h-8 inline-flex items-center rounded-full border border-dashed border-primary bg-primary/10 px-3 text-xs font-medium text-primary">
              {nhanMoc(mocMoi)} · {t('baoCaoNhanCong.vuot.mocChuaLuu')}
            </span>
          )}
        </div>
        {coQuyen && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-44">
              <Input type="date" label={t('baoCaoNhanCong.vuot.mocApDungTuNgay')} value={ngayMocMoi} onChange={(e) => setNgayMocMoi(e.target.value)} />
            </div>
            <Button type="button" size="sm" variant="outline" disabled={!RE_NGAY.test(ngayMocMoi)} onClick={taoMoc}>
              <Plus size={14} className="mr-1.5" />
              {t('baoCaoNhanCong.vuot.mocMoi')}
            </Button>
            {mocMoi && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setMocMoi(null)}>
                {t('common.cancel')}
              </Button>
            )}
            {coTheXoa && (
              <Button type="button" size="sm" variant="ghost" className="text-rose-600" disabled={xoaMoc.isPending} onClick={hoiXoaMoc}>
                <Trash2 size={14} className="mr-1.5" />
                {t('baoCaoNhanCong.vuot.xoaMoc')}
              </Button>
            )}
          </div>
        )}
        <p className="text-xs m-0 font-medium text-foreground">{phamVi}</p>
      </div>
      <BangGioCong
        key={`${tuNgay}-${mocMoi ? 'moi' : ''}-${dataUpdatedAt}`}
        tuNgay={tuNgay}
        gio={gioCongTaiNgay(lich, tuNgay)}
        coQuyen={coQuyen}
        onDaLuu={() => {
          setMocChon(tuNgay);
          setMocMoi(null);
        }}
      />
    </div>
  );
};

export default GioCongTab;
