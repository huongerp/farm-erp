/**
 * Nội dung in Bảng đánh giá đầu vào theo mẫu FP5: mỗi ngày × chi nhánh một trang (khổ ngang mặc định) —
 * đầu phiếu chuẩn (băng hình + công ty, qua KhungPhieu), tiêu đề «BẢNG KIỂM TRA ĐÁNH GIÁ ĐẦU VÀO <chi nhánh>»,
 * dòng KSC · Tổng thu · Tuần thu hoạch · Ngày, rồi lưới như màn hình. Số lấy từ mô hình lưới (core/bang-tinh).
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../../lib/utils';
import { HangKyTen, KhungPhieu, TD_IN, TH_IN } from '../../../../../components/shared/phieu-in/PhieuInParts';
import type { DgdvKhoiNgay, DgdvLuoiNgay } from '../../core/bang-tinh';
import { sangSlDat } from '../../core/chi-tiet-dong';
import { tuoiChuoiTuan } from '../../core/tuan';
import { styleTieuDeCot } from '../../utils/mau-day';
import { tomTatChuyenLuoi } from '../../utils/export-luoi';
import { nhanTiLeKsc } from '../../utils/export-danh-sach';
import { dongLoiTuPhieu, tongHopTheoLyDo } from '../../core/nhom-loi';
import { useLyDoDgdv, useMauDay } from '../../hooks/use-danh-muc-dgdv';
import { nhanCotDay } from '../../core/bang-tinh';
import { nhanKhoang, tomTatMauBuong } from '../../core/mau-buong';

// ~47 cột (11 màu × 4) trên A4 ngang: tiêu đề phụ nhãn ngắn, ô chữ được ngắt giữa từ (`anywhere` hạ bề rộng tối
// thiểu) để bảng luôn vừa khổ thay vì tràn mất cột cuối; ô số giữ bề rộng (`break-words` chỉ ngắt khi bị ép).
// Người dùng kéo cột (khung in đặt table-layout fixed) thì chữ / số xuống dòng trong ô, không đè sang ô bên.
const th = `${TH_IN} px-0.5 py-0.5 text-center align-middle [overflow-wrap:anywhere]`;
const td = `${TD_IN} px-0.5 py-0.5 align-middle [overflow-wrap:anywhere]`;
const tdSo = `${TD_IN} px-0.5 py-0.5 align-middle text-right tabular-nums break-words`;
const VANG = 'bg-amber-50';
const XANH = 'bg-sky-50';
const fmt = (n: number) => (n === 0 ? '' : formatNumberVN(n));

const LuoiIn: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const soCot = 3 + luoi.cot.length * 4;
  return (
    <table className="w-full border-collapse text-[0.82em]">
      <thead>
        <tr>
          <th rowSpan={3} className={cn(th, VANG)}>{t('danhGiaDauVao.luoi.colLo')}</th>
          <th rowSpan={3} className={cn(th, VANG)}>{t('danhGiaDauVao.luoi.colSlBuong')}</th>
          {luoi.nhomCot.map((g, i) => (
            <th key={i} colSpan={g.cot.length * 4} className={th}>
              {g.tuanThuHoach
                ? t('danhGiaDauVao.luoi.tuanTuoi', { tuan: g.tuanThuHoach.tuan, tuoi: tuoiChuoiTuan(g.tuanThuHoach, luoi.ngay) })
                : t('danhGiaDauVao.luoi.chuaCoTuan')}
            </th>
          ))}
          <th rowSpan={3} className={cn(th, VANG)}>{t('danhGiaDauVao.luoi.colGhiChu')}</th>
        </tr>
        <tr>
          {luoi.cot.map((c) => (
            <th key={c.id} colSpan={4} className={th} style={styleTieuDeCot(c.ma_mau_1, c.ma_mau_2)}>
              {c.nhan}
            </th>
          ))}
        </tr>
        <tr>
          {luoi.cot.map((c) => (
            <React.Fragment key={c.id}>
              <th className={cn(th, 'font-medium')} title={t('danhGiaDauVao.luoi.colSoLuong')}>{t('danhGiaDauVao.luoi.inSoLuong')}</th>
              <th className={cn(th, 'font-medium')} title={t('danhGiaDauVao.luoi.colDanhGia')}>{t('danhGiaDauVao.luoi.inDanhGia')}</th>
              <th className={cn(th, 'font-medium')} title={t('danhGiaDauVao.luoi.colSlLoi')}>{t('danhGiaDauVao.luoi.inSlHuy')}</th>
              <th className={cn(th, 'font-medium')} title={t('danhGiaDauVao.luoi.colLyDoLoi')}>{t('danhGiaDauVao.luoi.inLyDo')}</th>
            </React.Fragment>
          ))}
        </tr>
      </thead>
      <tbody>
        {luoi.nhomToTruong.length === 0 && (
          <tr>
            <td colSpan={soCot} className={cn(td, 'text-center italic text-gray-500')}>
              {t('danhGiaDauVao.luoi.chuaCoLo')}
            </td>
          </tr>
        )}
        {luoi.nhomToTruong.map((g) => (
          <React.Fragment key={g.ids_phieu_lo.join(',')}>
            <tr className={cn(XANH, 'font-semibold')}>
              <td className={td}>{g.ten_to_truong ?? t('danhGiaDauVao.luoi.chuaCoToTruong')}</td>
              <td className={tdSo}>{formatNumberVN(g.slBuong)}</td>
              {luoi.cot.map((c) => (
                <React.Fragment key={c.id}>
                  <td className={tdSo}>{fmt(g.datTheoCot[c.id] ?? 0)}</td>
                  <td className={td} />
                  <td className={tdSo}>{fmt(g.huyTheoCot[c.id] ?? 0)}</td>
                  <td className={td} />
                </React.Fragment>
              ))}
              <td className={td} />
            </tr>
            {g.lo.map((lo) =>
              lo.dong.map((d, i) => (
                <tr key={`${lo.id_phieu_lo}-${d.stt_dong}`}>
                  {i === 0 && (
                    <>
                      <td rowSpan={lo.dong.length} className={cn(td, VANG, 'align-top')}>
                        <div className="font-medium">{lo.ten_lo ?? '—'}</div>
                        {lo.dutDay > 0 && (
                          <div className="text-[0.85em] text-gray-600">
                            {t('danhGiaDauVao.luoi.dutDayN', { n: formatNumberVN(lo.dutDay) })}
                          </div>
                        )}
                      </td>
                      <td rowSpan={lo.dong.length} className={cn(tdSo, VANG, 'align-top font-semibold')}>
                        {formatNumberVN(lo.slBuong)}
                      </td>
                    </>
                  )}
                  {luoi.cot.map((c) => {
                    const o = d.o[c.id];
                    return (
                      <React.Fragment key={c.id}>
                        <td className={tdSo}>{o ? fmt(sangSlDat(o.so_luong, o.so_luong_huy)) : ''}</td>
                        <td className={td}>{o?.danh_gia ?? ''}</td>
                        <td className={tdSo}>{o ? fmt(o.so_luong_huy) : ''}</td>
                        <td className={td}>{o?.ly_do_huy ?? ''}</td>
                      </React.Fragment>
                    );
                  })}
                  {i === 0 && (
                    <td rowSpan={lo.dong.length} className={cn(td, 'align-top whitespace-pre-wrap')}>
                      {lo.ghi_chu ?? ''}
                    </td>
                  )}
                </tr>
              ))
            )}
          </React.Fragment>
        ))}
        {luoi.nhomToTruong.length > 0 && (
          <tr className="font-bold bg-gray-100">
            <td className={td}>{t('danhGiaDauVao.luoi.tongCong')}</td>
            <td className={tdSo}>{formatNumberVN(luoi.tongThu)}</td>
            {luoi.cot.map((c) => (
              <React.Fragment key={c.id}>
                <td className={tdSo}>{formatNumberVN(luoi.datTheoCot[c.id] ?? 0)}</td>
                <td className={td} />
                <td className={tdSo}>{formatNumberVN(luoi.huyTheoCot[c.id] ?? 0)}</td>
                <td className={td} />
              </React.Fragment>
            ))}
            <td className={td} />
          </tr>
        )}
      </tbody>
    </table>
  );
};

/**
 * Dòng cân mẫu buồng dưới tiêu đề: phiếu một chuyến «6 buồng · 198,6 kg · bình quân 33,1 kg/buồng · lúc 07:30»;
 * lưới tổng ngày liệt kê từng chuyến rồi tổng. Chưa cân chuyến nào thì không hiện.
 */
const CanMauIn: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const ds = luoi.canMauChuyen;
  if (ds.length === 0) return null;
  const so = (soBuong: number, kg: number) =>
    t('danhGiaDauVao.preview.canMauSo', {
      soBuong: formatNumberVN(soBuong),
      kg: formatNumberVN(kg, { maxFractionDigits: 2 }),
      bq: formatNumberVN(kg / soBuong, { maxFractionDigits: 2 }),
    });
  const gio = (g: string | null, kt: string | null) =>
    (g ? ` · ${t('danhGiaDauVao.preview.canMauGio', { gio: g })}` : '') + (kt ? ` · ${t('danhGiaDauVao.preview.canMauKyThuat', { ten: kt })}` : '');
  const nhieuChuyen = luoi.chuyen === 0 && luoi.dsChuyen.length > 1;
  let noiDung: string;
  if (!nhieuChuyen) {
    const c = ds[0];
    noiDung = so(c.so_buong_can_mau, c.tong_can_nang_mau) + gio(c.gio_can_mau, c.ten_ky_thuat);
  } else {
    const tungChuyen = ds.map(
      (c) =>
        `${t('danhGiaDauVao.detail.tieuDeChuyen', { chuyen: c.chuyen })}: ${so(c.so_buong_can_mau, c.tong_can_nang_mau)}${gio(c.gio_can_mau, c.ten_ky_thuat)}`
    );
    const tongBuong = ds.reduce((s, c) => s + c.so_buong_can_mau, 0);
    const tongKg = ds.reduce((s, c) => s + c.tong_can_nang_mau, 0);
    noiDung = [...tungChuyen, `${t('danhGiaDauVao.preview.canMauTong')} ${so(tongBuong, tongKg)}`].join(' | ');
  }
  return (
    <p className="text-center m-0 mb-2">
      <span className="font-semibold">{t('danhGiaDauVao.preview.canMau')}</span> {noiDung}
    </p>
  );
};

/**
 * QLL + mẫu buồng cân của từng chuyến, gom theo màu dây: «Xanh lá: 5 buồng · nải 8–10 (TB 9,2) · size đầu 46–47 …».
 * Từng buồng xem ở Detail phiếu / sheet «Mẫu buồng» — in hết sẽ tràn khổ giấy.
 */
const MauBuongIn: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const { mauTheoId } = useMauDay();
  if (luoi.mauBuongChuyen.length === 0) return null;
  const tb = t('danhGiaDauVao.mauBuong.tb');
  return (
    <div className="mb-2 text-center text-[0.9em]">
      {luoi.mauBuongChuyen.map((c) => {
        const phan = [
          ...(c.qll ? [t('danhGiaDauVao.form.qllNgan', { ten: c.qll })] : []),
          ...tomTatMauBuong(c.mau_buong).map((m) => {
            const mau = m.id_mau_1 ? nhanCotDay({ id_mau_1: m.id_mau_1, id_mau_2: m.id_mau_2, xe_doi: false }, mauTheoId, '') : t('danhGiaDauVao.mauBuong.khongMau');
            const so = [
              ...(m.soNai ? [t('danhGiaDauVao.mauBuong.inNai', { so: nhanKhoang(m.soNai, formatNumberVN, tb) })] : []),
              ...(m.sizeDau ? [t('danhGiaDauVao.mauBuong.inSizeDau', { so: nhanKhoang(m.sizeDau, formatNumberVN, tb) })] : []),
              ...(m.sizeCuoi ? [t('danhGiaDauVao.mauBuong.inSizeCuoi', { so: nhanKhoang(m.sizeCuoi, formatNumberVN, tb) })] : []),
            ];
            return `${mau}: ${[t('danhGiaDauVao.mauBuong.inSoBuong', { so: m.soBuong }), ...so].join(' · ')}`;
          }),
        ];
        return (
          <p key={c.chuyen} className="m-0">
            {luoi.chuyen === 0 && <span className="font-semibold">{t('danhGiaDauVao.detail.tieuDeChuyen', { chuyen: c.chuyen })} — </span>}
            {phan.join(' | ')}
          </p>
        );
      })}
    </div>
  );
};

/**
 * Tổng số buồng theo từng lý do dưới lưới: «Đánh giá: Rệp sáp 7 · 6 nải 4» và «Lý do huỷ: Thiếu size 1».
 * Cùng luật đếm tab «Tỷ lệ lỗi» (ô ghép nhiều lỗi tính đủ cho mỗi lỗi; ô Đánh giá đếm cả buồng huỷ của dòng).
 */
const TongLyDoIn: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const { data: dsLyDo = [] } = useLyDoDgdv();
  const ds = tongHopTheoLyDo(
    dongLoiTuPhieu([
      {
        ngay: luoi.ngay,
        id_chi_nhanh: luoi.id_chi_nhanh,
        lo: luoi.nhomToTruong.flatMap((g) => g.lo.map((lo) => ({ id_lo: lo.id_lo, dong: lo.dong.flatMap((d) => Object.values(d.o)) }))),
      },
    ]),
    dsLyDo,
    luoi.tongThu
  );
  const dg = ds.filter((d) => d.soDanhGia > 0).sort((a, b) => b.soDanhGia - a.soDanhGia || a.ten.localeCompare(b.ten, 'vi'));
  const huy = ds.filter((d) => d.soHuy > 0).sort((a, b) => b.soHuy - a.soHuy || a.ten.localeCompare(b.ten, 'vi'));
  if (dg.length === 0 && huy.length === 0) return null;
  return (
    <div className="mt-2 text-[0.82em]">
      {dg.length > 0 && (
        <p className="m-0">
          <span className="font-semibold">{t('danhGiaDauVao.preview.tongDanhGia')}</span>{' '}
          {dg.map((d) => `${d.ten} ${formatNumberVN(d.soDanhGia)}`).join(' · ')}
        </p>
      )}
      {huy.length > 0 && (
        <p className="m-0">
          <span className="font-semibold">{t('danhGiaDauVao.preview.tongLyDoHuy')}</span>{' '}
          {huy.map((d) => `${d.ten} ${formatNumberVN(d.soHuy)}`).join(' · ')}
        </p>
      )}
    </div>
  );
};

/** Ghi chú phiếu (theo chuyến) + ghi chú dây dưới lưới; không có chữ thì không hiện. */
const GhiChuIn: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const ghiChuPhieu =
    luoi.chuyen === 0
      ? luoi.ghiChuChuyen.map((g) => t('danhGiaDauVao.preview.ghiChuChuyen', { chuyen: g.chuyen, ghiChu: g.ghi_chu })).join(' · ')
      : luoi.ghiChuChuyen.map((g) => g.ghi_chu).join(' · ');
  const ghiChuDay = luoi.cot
    .flatMap((c) => {
      const gc = c.ghi_chu?.trim();
      return gc ? [`${c.nhan}: ${gc}`] : [];
    })
    .join(' · ');
  if (!ghiChuPhieu && !ghiChuDay) return null;
  return (
    <div className="mt-2 text-[0.82em] whitespace-pre-wrap">
      {ghiChuPhieu && (
        <p className="m-0">
          <span className="font-semibold">{t('danhGiaDauVao.preview.ghiChuPhieu')}</span> {ghiChuPhieu}
        </p>
      )}
      {ghiChuDay && (
        <p className="m-0">
          <span className="font-semibold">{t('danhGiaDauVao.preview.ghiChuDay')}</span> {ghiChuDay}
        </p>
      )}
    </div>
  );
};

const DgdvPreviewContent: React.FC<{ dsKhoi: DgdvKhoiNgay[]; chuyen?: number }> = ({ dsKhoi, chuyen }) => {
  const { t } = useTranslation();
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
      {dsLuoi.map((luoi, i) => {
        const tuanThu = luoi.tuanThuHoach.length > 0 ? luoi.tuanThuHoach.map((x) => x.tuan).join(', ') : String(luoi.tuan);
        const tomTat = tomTatChuyenLuoi(luoi, t);
        return (
          // Mỗi ngày một trang: KhungPhieu cao đúng một trang trên màn hình, khi in ngắt trang trước khối sau.
          <div key={`${luoi.ngay}-${luoi.id_phieu}`} style={i > 0 ? { breakBefore: 'page' } : undefined}>
            <KhungPhieu
              title={t('danhGiaDauVao.preview.tieuDe', { chiNhanh: luoi.ten_chi_nhanh ?? '' }).trim()}
              ngay={formatYmdToDisplay(luoi.ngay)}
            >
              <p className="text-center font-semibold m-0 mb-2">
                {t('danhGiaDauVao.luoi.ksc')} {formatNumberVN(luoi.ksc)} · {t('danhGiaDauVao.luoi.tongThu')}{' '}
                {formatNumberVN(luoi.tongThu)}
                {chuyen != null && <> · {t('danhGiaDauVao.detail.tieuDeChuyen', { chuyen })}</>} · {t('danhGiaDauVao.luoi.tuanThuHoach')} {tuanThu} · {t('danhGiaDauVao.luoi.ngay')}{' '}
                {formatYmdToDisplay(luoi.ngay)}
                {!tomTat && <> · {t('danhGiaDauVao.bang.tiLeKsc', { tiLe: nhanTiLeKsc(luoi.ksc, luoi.tongThu) })}</>}
              </p>
              {tomTat && <p className="text-center m-0 mb-2">{tomTat}</p>}
              <CanMauIn luoi={luoi} />
              <MauBuongIn luoi={luoi} />
              <LuoiIn luoi={luoi} />
              <TongLyDoIn luoi={luoi} />
              <GhiChuIn luoi={luoi} />
              <HangKyTen
                labels={[
                  t('danhGiaDauVao.preview.kyNguoiKiemTra'),
                  t('danhGiaDauVao.preview.kyToTruong'),
                  t('danhGiaDauVao.preview.kyQuanLy'),
                ]}
                khoangKyMm={15}
              />
            </KhungPhieu>
          </div>
        );
      })}
    </>
  );
};

export default DgdvPreviewContent;
