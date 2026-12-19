import {
  congNgay,
  ngayDauTuanFarm,
  tuanFarmCuaNgay,
} from '../features/quan-ly-nha-so-che/danh-gia-dau-vao/core/tuan';

const THU_TRONG_TUAN = [
  'Chủ nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

export interface ThongTinNgayHomNay {
  /** Ngày dạng yyyy-mm-dd (giờ máy). */
  ymd: string;
  /** «Thứ Bảy» */
  thu: string;
  /** «19/12/2026» */
  ngay: string;
  /** Số tuần farm (T2 → CN), cùng quy ước với phiếu Đánh giá đầu vào. */
  tuan: number;
  /** Thứ Hai đầu tuần dạng dd/mm/yy, vd «14/12/26». */
  tu: string;
  /** Chủ nhật cuối tuần dạng dd/mm/yy, vd «20/12/26». */
  den: string;
}

/** Ngày theo giờ máy, dạng yyyy-mm-dd. */
function ymdCuaNgay(now: Date): string {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

function ngayDdMmYyyy(ymd: string): string {
  return `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`;
}

function ngayDdMmYy(ymd: string): string {
  return `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(2, 4)}`;
}

/** Thông tin ngày hôm nay và tuần farm chứa ngày đó để hiển thị trên card chào Trang chủ. */
export function thongTinNgayHomNay(now: Date = new Date()): ThongTinNgayHomNay {
  const ymd = ymdCuaNgay(now);
  const tuanFarm = tuanFarmCuaNgay(ymd);
  const dauTuan = ngayDauTuanFarm(tuanFarm.nam, tuanFarm.tuan);
  return {
    ymd,
    thu: THU_TRONG_TUAN[now.getDay()],
    ngay: ngayDdMmYyyy(ymd),
    tuan: tuanFarm.tuan,
    tu: ngayDdMmYy(dauTuan),
    den: ngayDdMmYy(congNgay(dauTuan, 6)),
  };
}

/** Số mili giây tới sau nửa đêm (0h ngày hôm sau) để card tự đổi ngày. */
export function msToiNuaDem(now: Date): number {
  const nuaDemSau = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1000, nuaDemSau.getTime() - now.getTime() + 1000);
}
