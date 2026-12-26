/**
 * Các khối của phiếu in Đánh giá đầu vào (dùng cho phiếu chuyến và tổng ngày): đầu phiếu, dải chỉ số, ba bảng.
 * Số liệu dựng sẵn ở `core/mau-in`; màu cố định (không theo theme), dây tô nền nhạt `styleDayNhat`.
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatNumberVN, formatYmdToDisplay } from '../../../../../lib/utils';
import { useUIStore } from '../../../../../store/useStore';
import { BangHinhPhieuIn } from '../../../../../components/shared/phieu-in/PhieuInParts';
import { usePhieuIn } from '../../../../../components/shared/phieu-in/phieu-in-context';
import { nhanCotDay, type DgdvCotHienThi, type DgdvLuoiNgay } from '../../core/bang-tinh';
import { tenKhongTrung } from '../../core/chuan-hoa-ten';
import type { CanMauIn, DanhGiaIn, DongDanhGiaIn, KhoiDanhGiaIn } from '../../core/mau-in';
import { nhanKhoang, type KhoangSo } from '../../core/mau-buong';
import { tuoiChuoiTuan } from '../../core/tuan';
import type { VarMauDay } from '../../core/types';
import { nhanTiLeKsc } from '../../utils/export-danh-sach';
import { styleDayNhat } from '../../utils/mau-day';

const VIEN = 'border border-slate-300';
// `anywhere` hạ bề rộng tối thiểu của ô chữ: ngày đông tới 13 màu dây vẫn vừa khổ, không tràn mất cột cuối.
const th = `${VIEN} bg-slate-100 px-1 py-1 text-center align-middle font-semibold leading-tight text-slate-900 [overflow-wrap:anywhere]`;
const td = `${VIEN} px-1 py-1 text-center align-middle leading-tight text-slate-800 tabular-nums`;
const DONG_TONG = 'bg-slate-100 font-bold';
const BANG = 'w-full table-fixed border-collapse text-[0.82em]';
const XANH_FP = 'text-green-800';

const so2 = (n: number) => formatNumberVN(n, { maxFractionDigits: 2 });
/** Số 0 in gạch mờ để ô có số nổi lên. */
const So: React.FC<{ n: number | undefined }> = ({ n }) => (n ? <>{formatNumberVN(n)}</> : <span className="text-slate-400">–</span>);

/**
 * Tỉ lệ cột cố định để bảng sang trang không nhảy độ rộng. Dùng thuộc tính `width` (không phải style) để độ rộng
 * người dùng kéo trên khung in (CSS theo `<col>`) vẫn thắng.
 */
const CotRong: React.FC<{ tiLe: number[] }> = ({ tiLe }) => {
  const tong = tiLe.reduce((s, x) => s + x, 0);
  return (
    <colgroup>
      {tiLe.map((x, i) => (
        <col key={i} width={`${((x / tong) * 100).toFixed(2)}%`} />
      ))}
    </colgroup>
  );
};

export const MucIn: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className={cn('mb-1.5 mt-3 border-0 border-l-[3px] border-solid border-green-800 pl-2 text-[0.95em] font-bold uppercase leading-tight', XANH_FP)}>
    {children}
  </h3>
);

export const DauPhieuDgdv: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const company = useUIStore((s) => s.companyInfo);
  const { logo } = usePhieuIn();
  const phu = [
    company.address && `${t('company.address')}: ${company.address}`,
    company.phone && `${t('common.phieuIn.dt')}: ${company.phone}`,
    company.taxId && `${t('common.phieuIn.mst')}: ${company.taxId}`,
  ].filter(Boolean);
  const phai: [string, string][] = [
    [t('danhGiaDauVao.preview.ngayKiemTra'), formatYmdToDisplay(luoi.ngay)],
    [t('danhGiaDauVao.preview.kyThuat'), tenKhongTrung(luoi.nhomToTruong.map((g) => g.ten_to_truong)).join(', ')],
    [t('danhGiaDauVao.preview.qll'), tenKhongTrung(luoi.mauBuongChuyen.map((c) => c.qll)).join(', ')],
  ];
  return (
    <div className="mb-2.5 border-0 border-b-2 border-solid border-green-800 pb-2">
      <BangHinhPhieuIn rongMm={70} />
      <div className="flex items-end gap-4">
        {logo && <img src={logo} alt="" data-in-logo className="h-10 w-10 shrink-0 object-contain" />}
        <div className="min-w-0 flex-1">
          <h2 className={cn('m-0 break-words text-[12pt] font-bold uppercase leading-tight', XANH_FP)}>{company.companyName}</h2>
          {phu.length > 0 && <p className="m-0 mt-0.5 text-[8pt] text-slate-600">{phu.join(' · ')}</p>}
        </div>
        <div className="max-w-[45%] shrink-0 text-right text-[8.5pt] leading-snug text-slate-700">
          {phai.map(([nhan, v]) =>
            v ? (
              <p key={nhan} className="m-0">
                <span className="font-bold">{nhan}:</span> {v}
              </p>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
};

export const DaiChiSo: React.FC<{ luoi: DgdvLuoiNgay; canMau: CanMauIn[] }> = ({ luoi, canMau }) => {
  const { t } = useTranslation();
  const p = (k: string, o?: Record<string, unknown>) => t(`danhGiaDauVao.preview.${k}`, o);
  const soMau = canMau.reduce((s, c) => s + c.soBuong, 0);
  const kg = canMau.reduce((s, c) => s + c.tongKg, 0);
  const gio = luoi.chuyen !== 0 ? canMau[0]?.gio : null;
  const tuan = luoi.tuanThuHoach.length > 0 ? luoi.tuanThuHoach.map((x) => x.tuan).join(', ') : String(luoi.tuan);
  const o: { nhan: string; chinh: string; phu?: string | null }[] = [
    { nhan: p('oTongThu'), chinh: p('soBuong', { so: formatNumberVN(luoi.tongThu) }) },
    luoi.chuyen === 0
      ? {
          nhan: p('oSoChuyen'),
          chinh: t('danhGiaDauVao.tongHop.soChuyen', { n: luoi.dsChuyen.length }),
          phu: luoi.dsChuyen.map((c) => t('danhGiaDauVao.bang.chuyenNhan', { chuyen: c.chuyen, tongThu: formatNumberVN(c.tongThu) })).join(' · '),
        }
      : {
          nhan: p('oChuyen'),
          chinh: t('danhGiaDauVao.detail.tieuDeChuyen', { chuyen: luoi.chuyen }),
          phu: gio ? p('canLuc', { gio }) : null,
        },
    { nhan: p('oTuanThu'), chinh: tuan },
    {
      nhan: p('oBinhQuan'),
      chinh: soMau > 0 ? p('kgBuong', { so: so2(kg / soMau) }) : '–',
      phu: soMau > 0 ? p('mau', { soBuong: formatNumberVN(soMau), kg: so2(kg) }) : p('chuaCan'),
    },
    { nhan: p('oTiLeHuy'), chinh: nhanTiLeKsc(luoi.ksc, luoi.tongThu), phu: p('ksc', { so: formatNumberVN(luoi.ksc) }) },
  ];
  const vien = 'border border-green-200 text-center align-middle px-1.5';
  return (
    <table className="w-full table-fixed border-collapse" data-in-co-dinh>
      <tbody>
        <tr>
          {o.map((x) => (
            <td key={x.nhan} className={cn(vien, 'bg-green-50 py-1 text-[0.78em] font-bold uppercase', XANH_FP)}>
              {x.nhan}
            </td>
          ))}
        </tr>
        <tr>
          {o.map((x) => (
            <td key={x.nhan} className={cn(vien, 'py-1.5 leading-tight')}>
              <div className="font-bold text-slate-900">{x.chinh}</div>
              {x.phu && <div className="mt-0.5 text-[0.78em] text-slate-600">{x.phu}</div>}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
};

/** Bảng 1: mỗi chuyến một `tbody` (không tách đôi khi sang trang), mỗi màu dây một dòng. */
export const BangCanMau: React.FC<{ ds: CanMauIn[]; mauTheoId: ReadonlyMap<string, VarMauDay> }> = ({ ds, mauTheoId }) => {
  const { t } = useTranslation();
  const p = (k: string, o?: Record<string, unknown>) => t(`danhGiaDauVao.preview.${k}`, o);
  const khoang = (k: KhoangSo | null | undefined) => (k ? nhanKhoang(k, formatNumberVN, t('danhGiaDauVao.mauBuong.tb')) : <So n={0} />);
  const kg = (n: number) => (n > 0 ? p('kg', { so: so2(n) }) : <So n={0} />);
  const nhieuQll = tenKhongTrung(ds.map((c) => c.qll)).length > 1;
  const tongMau = ds.reduce((s, c) => s + c.soBuong, 0);
  const tongKg = ds.reduce((s, c) => s + c.tongKg, 0);
  const tongDo = ds.reduce((s, c) => s + c.mau.reduce((x, m) => x + m.soBuong, 0), 0);
  const cot = [
    t('danhGiaDauVao.store.colChuyen'), t('danhGiaDauVao.tongHop.colGioCan'), p('colSlMau'), p('colTongKl'), p('colBq'),
    t('danhGiaDauVao.mauBuong.mauDay'), p('colSlDo'), p('colSoNai'), p('colSizeDau'), p('colSizeCuoi'),
  ];
  return (
    <table className={BANG}>
      <CotRong tiLe={[1.2, 0.9, 0.9, 1.1, 1.2, 1.5, 0.8, 1.6, 1.6, 1.6]} />
      <thead>
        <tr>
          {cot.map((c) => (
            <th key={c} className={th}>{c}</th>
          ))}
        </tr>
      </thead>
      {ds.length === 0 && (
        <tbody>
          <tr>
            <td colSpan={cot.length} className={cn(td, 'italic text-slate-500')}>{p('chuaCan')}</td>
          </tr>
        </tbody>
      )}
      {ds.map((c) => {
        const dong = c.mau.length > 0 ? c.mau : [null];
        return (
          <tbody key={c.chuyen} className="break-inside-avoid">
            {dong.map((m, i) => (
              <tr key={m?.khoa ?? 'gop'}>
                {i === 0 && (
                  <>
                    <td rowSpan={dong.length} className={cn(td, 'font-bold')}>
                      {t('danhGiaDauVao.detail.tieuDeChuyen', { chuyen: c.chuyen })}
                      {nhieuQll && c.qll && (
                        <div className="text-[0.88em] font-normal text-slate-600">{t('danhGiaDauVao.form.qllNgan', { ten: c.qll })}</div>
                      )}
                    </td>
                    <td rowSpan={dong.length} className={td}>{c.gio ?? <So n={0} />}</td>
                    <td rowSpan={dong.length} className={td}><So n={c.soBuong} /></td>
                    <td rowSpan={dong.length} className={td}>{kg(c.tongKg)}</td>
                    <td rowSpan={dong.length} className={td}>{kg(c.soBuong > 0 ? c.tongKg / c.soBuong : 0)}</td>
                  </>
                )}
                <td
                  className={td}
                  style={m?.id_mau_1 ? styleDayNhat(mauTheoId.get(m.id_mau_1)?.ma_mau ?? null, m.id_mau_2 ? (mauTheoId.get(m.id_mau_2)?.ma_mau ?? null) : null) : undefined}
                >
                  {!m ? <So n={0} /> : m.id_mau_1 ? nhanCotDay({ id_mau_1: m.id_mau_1, id_mau_2: m.id_mau_2, xe_doi: false }, mauTheoId, '') : t('danhGiaDauVao.mauBuong.khongMau')}
                </td>
                <td className={td}><So n={m?.soBuong} /></td>
                <td className={td}>{khoang(m?.soNai)}</td>
                <td className={td}>{khoang(m?.sizeDau)}</td>
                <td className={td}>{khoang(m?.sizeCuoi)}</td>
              </tr>
            ))}
          </tbody>
        );
      })}
      {ds.length > 1 && (
        <tbody>
          <tr className={DONG_TONG}>
            <td className={cn(td, 'uppercase')}>{p('tongTb')}</td>
            <td className={td}><So n={0} /></td>
            <td className={td}><So n={tongMau} /></td>
            <td className={td}>{kg(tongKg)}</td>
            <td className={td}>{kg(tongMau > 0 ? tongKg / tongMau : 0)}</td>
            <td className={td}><So n={0} /></td>
            <td className={td}><So n={tongDo} /></td>
            {[0, 1, 2].map((i) => (
              <td key={i} className={td}><So n={0} /></td>
            ))}
          </tr>
        </tbody>
      )}
    </table>
  );
};

/** Ô tiêu đề một dây: «Tuần 50 (11t)» + tên màu, nền nhạt theo màu. */
const ThDay: React.FC<{ c: DgdvCotHienThi; ngay: string }> = ({ c, ngay }) => {
  const { t } = useTranslation();
  return (
    <th className={th} style={styleDayNhat(c.ma_mau_1, c.ma_mau_2)}>
      {c.tuanThuHoach
        ? t('danhGiaDauVao.preview.tuanNgan', { tuan: c.tuanThuHoach.tuan, tuoi: tuoiChuoiTuan(c.tuanThuHoach, ngay) })
        : t('danhGiaDauVao.luoi.chuaCoTuan')}
      <br />
      {c.nhan}
    </th>
  );
};

/** Bảng 2: lô × dây (buồng đạt), đứt dây, huỷ. Từ 2 lô có dòng tổng cộng, từ 2 kỹ thuật có dòng cộng từng người. */
export const BangTheoLo: React.FC<{ luoi: DgdvLuoiNgay }> = ({ luoi }) => {
  const { t } = useTranslation();
  const p = (k: string) => t(`danhGiaDauVao.preview.${k}`);
  const dsLo = luoi.nhomToTruong.flatMap((g) => g.lo);
  const dutDay = dsLo.reduce((s, l) => s + l.dutDay, 0);
  const soO = (x: { datTheoCot: Record<string, number>; dutDay: number; soLuongLoi: number }) => (
    <>
      {luoi.cot.map((c) => (
        <td key={c.id} className={td}><So n={x.datTheoCot[c.id]} /></td>
      ))}
      {dutDay > 0 && <td className={td}><So n={x.dutDay} /></td>}
      <td className={cn(td, x.soLuongLoi > 0 && 'text-red-700')}><So n={x.soLuongLoi} /></td>
    </>
  );
  return (
    <table className={BANG}>
      <CotRong tiLe={[1.4, 1.8, 1, ...luoi.cot.map(() => 1), ...(dutDay > 0 ? [1] : []), 1]} />
      <thead>
        <tr>
          <th className={th}>{t('danhGiaDauVao.luoi.colLo')}</th>
          <th className={th}>{p('colPhuTrach')}</th>
          <th className={th}>{p('colTongSl')}</th>
          {luoi.cot.map((c) => (
            <ThDay key={c.id} c={c} ngay={luoi.ngay} />
          ))}
          {dutDay > 0 && <th className={th}>{t('danhGiaDauVao.luoi.dutDay')}</th>}
          <th className={th}>{p('colSlHuy')}</th>
        </tr>
      </thead>
      <tbody>
        {dsLo.length === 0 && (
          <tr>
            <td colSpan={4 + luoi.cot.length} className={cn(td, 'italic text-slate-500')}>{t('danhGiaDauVao.luoi.chuaCoLo')}</td>
          </tr>
        )}
        {luoi.nhomToTruong.map((g) => {
          const ten = g.ten_to_truong ?? t('danhGiaDauVao.luoi.chuaCoToTruong');
          return (
            <React.Fragment key={g.ids_phieu_lo.join(',')}>
              {g.lo.map((lo) => (
                <tr key={lo.id_phieu_lo}>
                  <td className={cn(td, 'font-bold')}>{lo.ten_lo ?? '—'}</td>
                  <td className={td}>{ten}</td>
                  <td className={cn(td, 'font-bold')}><So n={lo.slBuong} /></td>
                  {soO(lo)}
                </tr>
              ))}
              {luoi.nhomToTruong.length > 1 && (
                <tr className="bg-slate-50 font-semibold">
                  <td className={td}>{p('cong')}</td>
                  <td className={td}>{ten}</td>
                  <td className={td}><So n={g.slBuong} /></td>
                  {soO(g)}
                </tr>
              )}
            </React.Fragment>
          );
        })}
        {dsLo.length > 1 && (
          <tr className={DONG_TONG}>
            <td className={td}>{t('danhGiaDauVao.luoi.tongCong')}</td>
            <td className={td} />
            <td className={td}><So n={luoi.tongThu} /></td>
            {soO({ datTheoCot: luoi.datTheoCot, dutDay, soLuongLoi: luoi.ksc })}
          </tr>
        )}
      </tbody>
    </table>
  );
};

/** Bảng 3: lô × đánh giá × dây; nhiều lô thì khối «Tất cả lô» đứng đầu. Tên lô lặp từng dòng để sang trang vẫn đọc được. */
export const BangDanhGia: React.FC<{ luoi: DgdvLuoiNgay; ds: DanhGiaIn }> = ({ luoi, ds }) => {
  const { t } = useTranslation();
  const p = (k: string, o?: Record<string, unknown>) => t(`danhGiaDauVao.preview.${k}`, o);
  const dsCot = luoi.cot.filter((c) => ds.idsCot.includes(c.id));
  const nhan = (d: DongDanhGiaIn) =>
    d.loai === 'huy' ? (d.ten ? p('huyLyDo', { ten: d.ten }) : p('huyKhongLyDo')) : (d.ten ?? p('khongGhi'));
  const khoi = (khoa: string, tenLo: string, tong: string, k: KhoiDanhGiaIn, chung = false) => (
    <tbody key={khoa}>
      {k.dong.map((d) => {
        const lop = cn(td, d.loai === 'huy' && 'text-red-700', d.loai === 'danh_gia' && d.ten == null && 'italic text-slate-500');
        return (
          <tr key={d.khoa} className={chung ? 'bg-green-50' : undefined}>
            <td className={cn(td, chung && 'font-semibold')}>{tenLo}</td>
            <td className={cn(lop, 'text-left')}>{nhan(d)}</td>
            {dsCot.map((c) => (
              <td key={c.id} className={lop}><So n={d.theoCot[c.id]} /></td>
            ))}
            <td className={cn(lop, 'font-bold')}><So n={d.tong} /></td>
          </tr>
        );
      })}
      <tr className={DONG_TONG}>
        <td className={td}>{tenLo}</td>
        <td className={cn(td, 'text-left')}>{tong}</td>
        {dsCot.map((c) => (
          <td key={c.id} className={td}><So n={k.theoCot[c.id]} /></td>
        ))}
        <td className={td}><So n={k.tong} /></td>
      </tr>
    </tbody>
  );
  return (
    <table className={BANG}>
      <CotRong tiLe={[1.4, 3.4, ...dsCot.map(() => 1), 1]} />
      <thead>
        <tr>
          <th className={th}>{p('colLo')}</th>
          <th className={cn(th, 'text-left')}>{p('colLoaiLoi')}</th>
          {dsCot.map((c) => (
            <ThDay key={c.id} c={c} ngay={luoi.ngay} />
          ))}
          <th className={th}>{p('colTong')}</th>
        </tr>
      </thead>
      {ds.lo.length === 0 && (
        <tbody>
          <tr>
            <td colSpan={3} className={cn(td, 'italic text-slate-500')}>{p('chuaCoDanhGia')}</td>
          </tr>
        </tbody>
      )}
      {ds.lo.length > 1 && khoi('*', p('tatCaLo'), p('tongMoiLo'), ds.tatCa, true)}
      {ds.lo.map((l) => khoi(l.id_phieu_lo, l.ten_lo ?? '—', p('tongLo', { lo: l.ten_lo ?? '—' }), l))}
    </table>
  );
};
