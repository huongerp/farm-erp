/**
 * Bảng «Số lượng theo màu dây đã thu hoạch» của tab Tháng: mỗi dòng = một dây (màu 1 [+ màu 2] + xé đôi
 * + tuần thu hoạch), gom theo tháng của tuần thu hoạch (view `v_fp_farm_dgdv_thang_day`). Nhãn / nền màu
 * dùng đúng khuôn tab Tuần (`nhanCotDay`, `styleTieuDeCot`). Cuối mỗi tháng có dòng tổng các dây màu;
 * không gồm đứt dây. Xuất Excel riêng cho bảng này.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence } from 'framer-motion';
import { FileSpreadsheet } from 'lucide-react';
import ExportDialog from '../../../../../components/shared/LazyExportDialog';
import Button from '../../../../../components/ui/Button';
import Tooltip from '../../../../../components/ui/Tooltip';
import { cn, formatNumberVN } from '../../../../../lib/utils';
import { nhanCotDay } from '../../core/bang-tinh';
import type { DgdvThangDayNhom, DgdvTuanDay } from '../../core/tong-hop';
import { useMauDay } from '../../hooks/use-danh-muc-dgdv';
import { styleTieuDeCot } from '../../utils/mau-day';
import { nhanTiLeKsc } from '../../utils/export-danh-sach';
import { cotXuatThangMau, dongXuatThangMau, nhanThang } from '../../utils/export-tong-hop';
import { BangTongHop, TieuDeBang } from './BangTongHop';
import { TD, TH, fmtO } from './bang-tong-hop';

interface Props {
  nhom: readonly DgdvThangDayNhom[];
  dangTai: boolean;
  loi: string | null;
  fileName: string;
}

const BangThangTheoMau: React.FC<Props> = ({ nhom, dangTai, loi, fileName }) => {
  const { t } = useTranslation();
  const { mauTheoId } = useMauDay();
  const [moXuat, setMoXuat] = useState(false);

  const nhanXeDoi = t('danhGiaDauVao.luoi.xeDoi');
  const nhanDay = useCallback(
    (d: DgdvTuanDay) =>
      d.id_mau_1 == null
        ? t('danhGiaDauVao.luoi.dutDay')
        : nhanCotDay({ id_mau_1: d.id_mau_1, id_mau_2: d.id_mau_2, xe_doi: d.xe_doi }, mauTheoId, nhanXeDoi),
    [mauTheoId, nhanXeDoi, t]
  );

  const exportColumns = useMemo(() => cotXuatThangMau(t), [t]);
  const exportData = useMemo(() => (moXuat ? dongXuatThangMau(nhom, nhanDay, t) : []), [moXuat, nhom, nhanDay, t]);
  const coSo = nhom.length > 0;

  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <TieuDeBang>{t('danhGiaDauVao.thang.bangMau')}</TieuDeBang>
        <Tooltip content={t('danhGiaDauVao.thang.xuatMau')} placement="bottom">
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0 inline-flex items-center justify-center border-border text-muted-foreground hover:bg-muted/50"
            disabled={!coSo || dangTai}
            onClick={() => setMoXuat(true)}
            aria-label={t('danhGiaDauVao.thang.xuatMau')}
          >
            <FileSpreadsheet className="w-4 h-4" />
          </Button>
        </Tooltip>
      </div>

      {dangTai ? (
        <p className="m-0 text-sm text-muted-foreground">{t('danhGiaDauVao.thang.dangTaiMau')}</p>
      ) : loi ? (
        <p className="m-0 text-sm text-rose-600">{loi}</p>
      ) : !coSo ? (
        <p className="m-0 text-sm text-muted-foreground">{t('danhGiaDauVao.thang.khongCoMau')}</p>
      ) : (
        <>
          <BangTongHop>
            <thead>
              <tr>
                <th className={cn(TH, 'sticky left-0 z-20 min-w-[5rem] sm:min-w-[6.5rem] text-left')}>{t('danhGiaDauVao.thang.colThang')}</th>
                <th className={cn(TH, 'min-w-[9rem] text-left')}>{t('danhGiaDauVao.tuan.colDay')}</th>
                <th className={cn(TH, 'min-w-[8rem] text-left')}>{t('danhGiaDauVao.tuan.colTuanThuHoach')}</th>
                <th className={cn(TH, 'min-w-[5.5rem]')}>{t('danhGiaDauVao.store.colTongThu')}</th>
                <th className={cn(TH, 'min-w-[4.5rem]')}>{t('danhGiaDauVao.store.colKsc')}</th>
                <th className={cn(TH, 'min-w-[4.5rem]')}>{t('danhGiaDauVao.store.colTiLeKsc')}</th>
              </tr>
            </thead>
            <tbody>
              {nhom.map((g) => {
                const soDong = g.dsDay.length + 1;
                return (
                  <React.Fragment key={g.thang}>
                    {g.dsDay.map((d, i) => (
                      <tr key={`${g.thang}-${d.khoa}`}>
                        {i === 0 && (
                          <td
                            rowSpan={soDong}
                            className={cn(TD, 'sticky left-0 z-10 bg-card font-medium align-top whitespace-nowrap')}
                          >
                            {nhanThang(g.thang, t)}
                          </td>
                        )}
                        <td
                          className={cn(TD, 'font-medium')}
                          style={
                            d.id_mau_1
                              ? styleTieuDeCot(
                                  mauTheoId.get(d.id_mau_1)?.ma_mau ?? null,
                                  d.id_mau_2 ? (mauTheoId.get(d.id_mau_2)?.ma_mau ?? null) : null
                                )
                              : undefined
                          }
                        >
                          {nhanDay(d)}
                        </td>
                        <td className={cn(TD, 'whitespace-nowrap')}>
                          {d.tuanThuHoach && d.tuanChichBap
                            ? t('danhGiaDauVao.tuan.thCb', { th: d.tuanThuHoach.tuan, cb: d.tuanChichBap.tuan })
                            : t('danhGiaDauVao.luoi.chuaCoTuan')}
                        </td>
                        <td className={cn(TD, 'text-right tabular-nums font-semibold text-primary')}>{formatNumberVN(d.tongThu)}</td>
                        <td className={cn(TD, 'text-right tabular-nums text-rose-600')}>{fmtO(d.ksc)}</td>
                        <td className={cn(TD, 'text-right tabular-nums')}>{nhanTiLeKsc(d.ksc, d.tongThu)}</td>
                      </tr>
                    ))}
                    <tr className="bg-muted/60 border-b-2 border-border font-semibold">
                      <td className={cn(TD, 'text-body-sm')} colSpan={2}>
                        {t('danhGiaDauVao.thang.tongMau')}
                      </td>
                      <td className={cn(TD, 'text-right tabular-nums font-semibold')}>{formatNumberVN(g.tongThu)}</td>
                      <td className={cn(TD, 'text-right tabular-nums text-rose-600')}>{fmtO(g.ksc)}</td>
                      <td className={cn(TD, 'text-right tabular-nums')}>{nhanTiLeKsc(g.ksc, g.tongThu)}</td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </BangTongHop>
          <p className="m-0 text-caption text-muted-foreground">{t('danhGiaDauVao.thang.chuThichMau')}</p>
        </>
      )}

      <AnimatePresence>
        {moXuat && (
          <ExportDialog
            open={moXuat}
            onClose={() => setMoXuat(false)}
            columns={exportColumns}
            data={exportData}
            fileName={fileName}
            sheetName={t('danhGiaDauVao.thang.sheetMau')}
          />
        )}
      </AnimatePresence>
    </section>
  );
};

export default BangThangTheoMau;
