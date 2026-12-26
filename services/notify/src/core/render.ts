/**
 * Viết tiêu đề và nội dung tiếng Việt cho từng loại sự kiện.
 *
 * Để ở TypeScript thay vì PL/pgSQL chính là lý do chọn kiến trúc outbox: sửa câu
 * chữ không phải chạy migration, và câu chữ kiểm được bằng test.
 */

import type { DongOutbox, SuKienDaPhanTich } from './types.ts';
import type { MoTaBang } from './mo-ta-bang.ts';
import type { ThayDoiCot } from './thay-doi-phieu.ts';

const DAI_TOI_DA_TRAO_DOI = 120;

/** Liệt kê quá dài thì chuông và push đều bị cắt — nêu vài cột rồi đếm phần còn lại. */
const SO_THAY_DOI_KE_TEN = 4;

export interface NguCanhRender {
  moTa: MoTaBang;
  dong: DongOutbox;
  suKien: SuKienDaPhanTich;
  /** Tên người gây ra sự kiện; null khi không tra được (đổi từ SQL tay, import…). */
  tenActor: string | null;
  /** Tên loại phiếu tra từ danh mục; null khi module không có hoặc tra không ra. */
  tenLoaiPhieu?: string | null;
  /** Tên loại phiếu TRƯỚC khi sửa — chỉ dùng cho sự kiện sửa sau duyệt. */
  tenLoaiPhieuCu?: string | null;
}

export interface NoiDungThongBao {
  tieuDe: string;
  noiDung: string | null;
}

function chuoi(v: unknown): string | null {
  if (typeof v === 'string') {
    const s = v.trim();
    return s === '' ? null : s;
  }
  if (typeof v === 'number') return String(v);
  return null;
}

function catBot(s: string, dai: number): string {
  return s.length <= dai ? s : `${s.slice(0, dai - 1).trimEnd()}…`;
}

/** Ngày dạng dd/MM — payload trả về chuỗi ISO hoặc yyyy-MM-dd. */
function ngayNgan(v: unknown): string | null {
  const s = chuoi(v);
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}` : s;
}

/** Nhãn chứng từ: "Phiếu kho PX-0042", lui về "Phiếu kho" khi thiếu số phiếu. */
function nhanChungTu(moTa: MoTaBang, dong: DongOutbox): string {
  const so = moTa.cotSoPhieu ? chuoi(dong.payload[moTa.cotSoPhieu]) : null;
  return so ? `${moTa.tenChungTu} ${so}` : moTa.tenChungTu;
}

/**
 * Nhãn phiếu hành chính: "Xin nghỉ phép 19/09 (Cả ngày)", phiếu nhiều ngày
 * "Xin nghỉ phép 01/09 (Chiều) → 03/09 (Sáng)".
 * Bảng này không có số phiếu, nên loại phiếu + ngày + ca chính là thứ giúp
 * người duyệt nhận ra phiếu nào mà không phải mở app. Thiếu phần nào thì bỏ
 * phần đó, không bao giờ in "null" hay "()" rỗng.
 */
function nhanPhieuHanhChinh(nc: NguCanhRender): string {
  const loai = chuoi(nc.tenLoaiPhieu) ?? 'Phiếu hành chính';
  const p = nc.dong.payload;
  const ngay = ngayNgan(p['ngay']);
  const denNgay = ngayNgan(p['den_ngay']);
  if (ngay && denNgay && denNgay !== ngay) {
    const tuBuoi = chuoi(p['tu_buoi']);
    const denBuoi = chuoi(p['den_buoi']);
    return `${loai} ${ngay}${tuBuoi ? ` (${tuBuoi})` : ''} → ${denNgay}${denBuoi ? ` (${denBuoi})` : ''}`;
  }
  const ca = chuoi(p['ca']);
  return `${loai}${ngay ? ` ${ngay}` : ''}${ca ? ` (${ca})` : ''}`;
}

/** Tiêu đề công việc dùng thay số phiếu. */
function tenCongViec(dong: DongOutbox): string {
  return chuoi(dong.payload['tieu_de']) ?? 'Công việc';
}

function boiActor(tenActor: string | null, hanhDong: string): string {
  return tenActor ? `${tenActor} ${hanhDong}` : `Có người ${hanhDong}`;
}

/** "Ngày cần: 17/09/2026 → 19/09/2026" — cột khoá ngoại thì chỉ nêu tên cột. */
function moTaMotThayDoi(td: ThayDoiCot): string {
  return td.cu === null || td.moi === null ? `đổi ${td.nhan.toLowerCase()}` : `${td.nhan}: ${td.cu} → ${td.moi}`;
}

function docThayDoi(duLieu: Record<string, unknown>): ThayDoiCot[] {
  const v = duLieu['thayDoi'];
  return Array.isArray(v) ? (v as ThayDoiCot[]) : [];
}

/**
 * Câu kể cụ thể cho ca "phiếu đã duyệt bị sửa".
 *
 * Không cột nào của phiếu đổi nghĩa là người dùng sửa danh sách mặt hàng: app
 * lưu phiếu bằng cách ghi lại bảng cha (chỉ `tg_cap_nhat` khác) rồi xoá/chèn lại
 * bảng chi tiết. Nói thẳng điều đó thay vì im lặng.
 */
function noiDungSuaSauDuyet(tenActor: string | null, thayDoi: ThayDoiCot[]): string {
  const mo = boiActor(tenActor, 'đã sửa phiếu sau khi phiếu được duyệt.');
  if (thayDoi.length === 0) {
    return `${mo} Thông tin chung không đổi — thay đổi nằm ở danh sách mặt hàng.`;
  }
  return `${mo} ${keTenThayDoi(thayDoi)}`;
}

/** Liệt kê tối đa SO_THAY_DOI_KE_TEN cột rồi đếm phần còn lại. */
function keTenThayDoi(thayDoi: ThayDoiCot[]): string {
  const keTen = thayDoi.slice(0, SO_THAY_DOI_KE_TEN).map(moTaMotThayDoi).join('; ');
  const conLai = thayDoi.length - SO_THAY_DOI_KE_TEN;
  return conLai > 0 ? `${keTen}; và ${conLai} thay đổi khác.` : `${keTen}.`;
}

/**
 * Phiếu hành chính không có bảng chi tiết: đã bắn sự kiện thì chắc chắn có cột
 * nghiệp vụ đổi, nên không có nhánh "thay đổi nằm ở danh sách mặt hàng".
 * `loai_phieu_id` là khoá ngoại nên soSanhCotPhieu bỏ trống giá trị — worker đã
 * tra sẵn tên cũ/mới, ghép vào đây để câu đọc được tên loại thay vì hai con số.
 */
function noiDungSuaSauDuyetHc(nc: NguCanhRender, thayDoi: ThayDoiCot[]): string {
  const day = thayDoi.map((td) =>
    td.cot === 'loai_phieu_id' && nc.tenLoaiPhieuCu && nc.tenLoaiPhieu
      ? { ...td, cu: nc.tenLoaiPhieuCu, moi: nc.tenLoaiPhieu }
      : td
  );
  return `${boiActor(nc.tenActor, 'đã sửa phiếu sau khi phiếu được duyệt.')} ${keTenThayDoi(day)}`;
}

const TIEU_DE_BAO_DUONG: Record<string, string> = {
  'bao_duong.sap_toi': 'Sắp tới hạn bảo dưỡng',
  'bao_duong.den_han': 'Đến hạn bảo dưỡng',
  'bao_duong.qua_han': 'Quá hạn bảo dưỡng',
};

function soHoacNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** "hạn 02/01 (còn 7 ngày); còn 300 km tới mốc 105.000 km" — lịch thiếu mốc nào thì bỏ mốc đó. */
function noiDungBaoDuong(p: Record<string, unknown>): string {
  const phan: string[] = [];
  const han = ngayNgan(p['han_ngay']);
  const conNgay = soHoacNull(p['con_ngay']);
  if (han && conNgay !== null) {
    const con = conNgay < 0 ? `quá ${-conNgay} ngày` : conNgay === 0 ? 'hôm nay' : `còn ${conNgay} ngày`;
    phan.push(`hạn ${han} (${con})`);
  }
  const hanKm = soHoacNull(p['han_km']);
  const conKm = soHoacNull(p['con_km']);
  if (hanKm !== null && conKm !== null) {
    const km = (n: number) => `${n.toLocaleString('vi-VN')} km`;
    phan.push(conKm < 0 ? `đã vượt mốc ${km(hanKm)} là ${km(-conKm)}` : `còn ${km(conKm)} tới mốc ${km(hanKm)}`);
  }
  const noi = [chuoi(p['ten_chi_nhanh']), chuoi(p['ma_tai_san'])].filter(Boolean).join(' · ');
  const phieu = chuoi(p['ma_phieu_dang_lam']);
  const cau = phan.join('; ');
  return [
    cau ? `${cau.charAt(0).toUpperCase()}${cau.slice(1)}.` : '',
    noi ? `${noi}.` : '',
    phieu ? `Phiếu ${phieu} chưa ghi ngày làm xong.` : '',
  ].filter(Boolean).join(' ');
}

export function renderThongBao(nc: NguCanhRender): NoiDungThongBao {
  const { moTa, dong, suKien, tenActor } = nc;
  const nhan = nhanChungTu(moTa, dong);
  const cv = tenCongViec(dong);
  const lyDo = chuoi(suKien.duLieu['lyDo']);

  switch (suKien.loai) {
    // --- Bốn module phiếu duyệt ---------------------------------------------
    case 'phieu.cho_duyet':
      return {
        tieuDe: `${nhan} chờ duyệt`,
        noiDung: boiActor(tenActor, 'vừa gửi phiếu, đang chờ bạn duyệt.'),
      };
    case 'phieu.doi_duyet':
      return {
        tieuDe: `${nhan} chuyển sang đợi duyệt`,
        noiDung: boiActor(tenActor, 'đã chuyển phiếu sang bước duyệt tiếp theo.'),
      };
    case 'phieu.da_duyet':
      return {
        tieuDe: `${nhan} đã được duyệt`,
        noiDung: boiActor(tenActor, 'đã duyệt phiếu của bạn.'),
      };
    case 'phieu.khong_duyet':
      return {
        tieuDe: `${nhan} không được duyệt`,
        noiDung: lyDo
          ? `${boiActor(tenActor, 'không duyệt phiếu.')} Lý do: ${lyDo}`
          : boiActor(tenActor, 'không duyệt phiếu.'),
      };
    case 'phieu.sua_sau_duyet':
      return {
        tieuDe: `${nhan} đã duyệt vừa bị sửa`,
        noiDung: noiDungSuaSauDuyet(tenActor, docThayDoi(suKien.duLieu)),
      };

    // --- Phiếu kho: xin sửa phiếu đã duyệt (mig 035) -------------------------
    case 'phieu.xin_sua':
      return {
        tieuDe: `${nhan} xin sửa`,
        noiDung: lyDo
          ? `${boiActor(tenActor, 'xin cấp quyền sửa phiếu đã duyệt.')} Lý do: ${catBot(lyDo, DAI_TOI_DA_TRAO_DOI)}`
          : boiActor(tenActor, 'xin cấp quyền sửa phiếu đã duyệt.'),
      };
    case 'phieu.duyet_xin_sua':
      return {
        tieuDe: `${nhan} đã được cấp quyền sửa`,
        noiDung: boiActor(tenActor, 'đã cấp quyền, bạn sửa hoặc xoá phiếu được rồi.'),
      };
    case 'phieu.tu_choi_xin_sua':
      return {
        tieuDe: `${nhan} bị từ chối xin sửa`,
        noiDung: boiActor(tenActor, 'đã từ chối yêu cầu sửa; phiếu vẫn đang khoá.'),
      };

    // --- Công việc -----------------------------------------------------------
    case 'cong_viec.duoc_giao':
      return {
        tieuDe: `Bạn được giao: ${cv}`,
        noiDung: boiActor(tenActor, 'vừa giao việc này cho bạn.'),
      };
    case 'cong_viec.them_ho_tro':
      return {
        tieuDe: `Bạn được thêm vào hỗ trợ: ${cv}`,
        noiDung: boiActor(tenActor, 'đã thêm bạn vào nhóm hỗ trợ công việc này.'),
      };
    case 'cong_viec.trao_doi_moi': {
      const noiDungTraoDoi = chuoi(suKien.duLieu['noiDungTraoDoi']);
      return {
        tieuDe: `Trao đổi mới: ${cv}`,
        noiDung: noiDungTraoDoi
          ? `${tenActor ?? 'Có người'}: ${catBot(noiDungTraoDoi, DAI_TOI_DA_TRAO_DOI)}`
          : boiActor(tenActor, 'vừa gửi một trao đổi mới.'),
      };
    }
    case 'cong_viec.cho_bao_cao':
      return {
        tieuDe: `Chờ bạn xem báo cáo: ${cv}`,
        noiDung: boiActor(tenActor, 'đã báo cáo kết quả và đang chờ bạn xem.'),
      };
    case 'cong_viec.hoan_thanh':
      return {
        tieuDe: `Đã hoàn thành: ${cv}`,
        noiDung: boiActor(tenActor, 'đã hoàn thành công việc.'),
      };
    case 'cong_viec.huy':
      return {
        tieuDe: `Công việc đã huỷ: ${cv}`,
        noiDung: boiActor(tenActor, 'đã huỷ công việc này.'),
      };

    // --- Phiếu hành chính ----------------------------------------------------
    case 'hanh_chinh.cho_duyet':
      return {
        tieuDe: `${nhanPhieuHanhChinh(nc)} chờ duyệt`,
        noiDung: boiActor(tenActor, 'vừa gửi phiếu, đang chờ bạn duyệt.'),
      };
    case 'hanh_chinh.da_duyet':
      return {
        tieuDe: `${nhanPhieuHanhChinh(nc)} đã được duyệt`,
        noiDung: boiActor(tenActor, 'đã duyệt phiếu của bạn.'),
      };
    case 'hanh_chinh.tu_choi':
      return {
        tieuDe: `${nhanPhieuHanhChinh(nc)} bị từ chối`,
        noiDung: lyDo
          ? `${boiActor(tenActor, 'đã từ chối phiếu.')} Lý do: ${lyDo}`
          : boiActor(tenActor, 'đã từ chối phiếu.'),
      };
    case 'hanh_chinh.da_huy':
      return {
        tieuDe: `${nhanPhieuHanhChinh(nc)} đã huỷ`,
        noiDung: boiActor(tenActor, 'đã huỷ phiếu.'),
      };
    case 'hanh_chinh.sua_sau_duyet':
      return {
        tieuDe: `${nhanPhieuHanhChinh(nc)} đã duyệt vừa bị sửa`,
        noiDung: noiDungSuaSauDuyetHc(nc, docThayDoi(suKien.duLieu)),
      };

    // --- Đơn đặt hàng --------------------------------------------------------
    case 'don_hang.cho_duyet':
      return {
        tieuDe: `${nhan} chờ duyệt`,
        noiDung: boiActor(tenActor, 'vừa gửi đơn, đang chờ bạn duyệt.'),
      };
    case 'don_hang.da_xac_nhan':
      return {
        tieuDe: `${nhan} đã được xác nhận`,
        noiDung: 'Nhà cung cấp đã xác nhận đơn hàng của bạn.',
      };
    case 'don_hang.dang_giao': {
      const ngayGiao = ngayNgan(dong.payload['ngay_giao_dk']);
      return {
        tieuDe: `${nhan} đang giao`,
        noiDung: ngayGiao ? `Hàng đang trên đường giao, dự kiến ${ngayGiao}.` : 'Hàng đang trên đường giao.',
      };
    }
    case 'don_hang.da_nhan_du':
      return {
        tieuDe: `${nhan} đã nhận đủ hàng`,
        noiDung: boiActor(tenActor, 'đã xác nhận nhận đủ hàng.'),
      };
    case 'don_hang.huy':
      return {
        tieuDe: `${nhan} đã bị huỷ`,
        noiDung: boiActor(tenActor, 'đã huỷ đơn đặt hàng này.'),
      };

    // --- Checklist công đoạn -----------------------------------------------------
    case 'checklist.cho_kiem_tra': {
      const lan = Number(suKien.duLieu['lanTraLai'] ?? 0);
      return {
        tieuDe: `${nhan} chờ bạn kiểm tra lại`,
        noiDung: boiActor(
          tenActor,
          lan > 0 ? 'đã sửa và chuyển lại phiếu bị trả, chờ khâu bạn kiểm tra.' : 'đã làm xong và chuyển phiếu, chờ khâu bạn kiểm tra lại.'
        ),
      };
    }
    case 'checklist.tra_lai':
      return {
        tieuDe: `${nhan} bị trả lại`,
        noiDung: lyDo
          ? `${boiActor(tenActor, 'trả lại phiếu, cần xử lý rồi chuyển lại.')} Lý do: ${catBot(lyDo, DAI_TOI_DA_TRAO_DOI)}`
          : boiActor(tenActor, 'trả lại phiếu, cần xử lý rồi chuyển lại.'),
      };
    case 'checklist.da_nhan':
      return {
        tieuDe: `${nhan} đã được khâu sau nhận`,
        noiDung: boiActor(tenActor, 'đã kiểm tra lại và nhận phiếu.'),
      };

    // --- Lịch bảo dưỡng tài sản ------------------------------------------------
    case 'bao_duong.sap_toi':
    case 'bao_duong.den_han':
    case 'bao_duong.qua_han': {
      const viec = [chuoi(dong.payload['noi_dung']), chuoi(dong.payload['ten_tai_san'])].filter(Boolean).join(' – ');
      return { tieuDe: `${TIEU_DE_BAO_DUONG[suKien.loai]}: ${viec}`, noiDung: noiDungBaoDuong(dong.payload) || null };
    }

    // --- Sổ quỹ: duyệt / không duyệt ------------------------------------------
    case 'quy.da_duyet':
      return {
        tieuDe: `${nhan} đã được duyệt`,
        noiDung: boiActor(tenActor, 'đã duyệt phiếu quỹ.'),
      };
    case 'quy.khong_duyet':
      return {
        tieuDe: `${nhan} không được duyệt`,
        noiDung: lyDo
          ? `${boiActor(tenActor, 'không duyệt phiếu quỹ, phiếu không được quyết toán.')} Lý do: ${catBot(lyDo, DAI_TOI_DA_TRAO_DOI)}`
          : boiActor(tenActor, 'không duyệt phiếu quỹ, phiếu không được quyết toán.'),
      };

    default:
      return { tieuDe: nhan, noiDung: null };
  }
}
