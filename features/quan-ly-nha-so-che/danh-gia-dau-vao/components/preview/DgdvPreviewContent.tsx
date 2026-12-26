/**
 * Nội dung in Đánh giá đầu vào (phiếu một chuyến và tổng ngày): mỗi ngày × chi nhánh bắt đầu một trang mới —
 * đầu phiếu, dải chỉ số, 1. cân mẫu theo chuyến, 2. số lượng theo lô × dây, 3. đánh giá theo lô, ghi chú, ô ký.
 * File XLSX vẫn xuất dạng lưới như màn hình (utils/export-luoi).
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { HangKyTen, KhungPhieu } from '../../../../../components/shared/phieu-in/PhieuInParts';
import type { DgdvKhoiNgay, DgdvLuoiNgay } from '../../core/bang-tinh';
import { dungCanMauIn, dungDanhGiaIn } from '../../core/mau-in';
import type { VarDgdvLyDo, VarMauDay } from '../../core/types';
import { useLyDoDgdv, useMauDay } from '../../hooks/use-danh-muc-dgdv';
import { BangCanMau, BangDanhGia, BangTheoLo, DaiChiSo, DauPhieuDgdv, MucIn } from './BangInDgdv';

/** Ghi chú phiếu (theo chuyến), lô, dây — mỗi ý một dòng; không có chữ thì không hiện. */
const GhiChuIn: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const ds: [string, string][] = [
    ...luoi.ghiChuChuyen.map((g): [string, string] => [
      luoi.chuyen === 0 ? t('danhGiaDauVao.detail.tieuDeChuyen', { chuyen: g.chuyen }) : t('danhGiaDauVao.preview.ghiChuPhieu'),
      g.ghi_chu,
    ]),
    ...luoi.nhomToTruong.flatMap((g) =>
      g.lo.map((l): [string, string] => [t('danhGiaDauVao.preview.ghiChuLo', { lo: l.ten_lo ?? '—' }), l.ghi_chu?.trim() ?? ''])
    ),
    ...luoi.cot.map((c): [string, string] => [t('danhGiaDauVao.preview.ghiChuDay', { day: c.nhan }), c.ghi_chu?.trim() ?? '']),
  ].filter((x): x is [string, string] => x[1] !== '');
  if (ds.length === 0) return null;
  return (
    <>
      <MucIn>{t('danhGiaDauVao.preview.mucGhiChu')}</MucIn>
      <div className="text-[0.82em]">
        {ds.map(([nhan, chu], i) => (
          <p key={i} className="m-0 mb-0.5 whitespace-pre-wrap">
            <span className="font-semibold">{nhan}:</span> {chu}
          </p>
        ))}
      </div>
    </>
  );
};

/** Một ngày × chi nhánh — thuần theo props (danh mục truyền vào) để dựng được ngoài trang in. */
export const PhieuDgdvIn: React.FC<{
  luoi: DgdvLuoiNgay;
  mauTheoId: ReadonlyMap<string, VarMauDay>;
  dsLyDo: readonly VarDgdvLyDo[];
}> = ({ luoi, mauTheoId, dsLyDo }) => {
  const { t } = useTranslation();
  const canMau = dungCanMauIn(luoi);
  const motChuyen = luoi.chuyen !== 0;
  const tieuDe = t('danhGiaDauVao.preview.tieuDe', { chiNhanh: luoi.ten_chi_nhanh ?? '' }).trim();
  return (
    <KhungPhieu
      title={motChuyen ? t('danhGiaDauVao.preview.tieuDeChuyen', { tieuDe, chuyen: luoi.chuyen }) : tieuDe}
      dauRieng={<DauPhieuDgdv luoi={luoi} />}
    >
      {/* Phiếu một chuyến: dòng thấp hơn để chuyến 1 lô gọn trong một trang cùng hàng ký. */}
      <div className={motChuyen ? '[&_td]:!py-0.5 [&_th]:!py-0.5' : undefined}>
        <DaiChiSo luoi={luoi} canMau={canMau} />
        <MucIn>{t('danhGiaDauVao.preview.mucCanMau')}</MucIn>
        <BangCanMau ds={canMau} mauTheoId={mauTheoId} />
        <MucIn>{t('danhGiaDauVao.preview.mucLo')}</MucIn>
        <BangTheoLo luoi={luoi} />
        <MucIn>{t('danhGiaDauVao.preview.mucDanhGia')}</MucIn>
        <BangDanhGia luoi={luoi} ds={dungDanhGiaIn(luoi, dsLyDo)} />
        <GhiChuIn luoi={luoi} />
        <HangKyTen
          labels={[t('danhGiaDauVao.preview.kyNguoiKiemTra'), t('danhGiaDauVao.preview.kyToTruong'), t('danhGiaDauVao.preview.kyQuanLy')]}
          className={motChuyen ? '!mt-2' : undefined}
          khoangKyMm={motChuyen ? 11 : 15}
        />
      </div>
    </KhungPhieu>
  );
};

const DgdvPreviewContent: React.FC<{ dsKhoi: DgdvKhoiNgay[] }> = ({ dsKhoi }) => {
  const { t } = useTranslation();
  const { mauTheoId } = useMauDay();
  const { data: dsLyDo = [] } = useLyDoDgdv();
  const dsLuoi = dsKhoi.flatMap((k) => k.luoi);

  if (dsLuoi.length === 0) {
    return (
      <KhungPhieu title={t('danhGiaDauVao.preview.tieuDe', { chiNhanh: '' }).trim()}>
        <p className="text-center italic text-gray-500 py-6">{t('danhGiaDauVao.preview.trong')}</p>
      </KhungPhieu>
    );
  }
  return (
    <>
      {dsLuoi.map((luoi, i) => (
        <div key={`${luoi.ngay}-${luoi.id_phieu}`} data-break-before={i > 0 ? 'page' : undefined}>
          <PhieuDgdvIn luoi={luoi} mauTheoId={mauTheoId} dsLyDo={dsLyDo} />
        </div>
      ))}
    </>
  );
};

export default DgdvPreviewContent;
