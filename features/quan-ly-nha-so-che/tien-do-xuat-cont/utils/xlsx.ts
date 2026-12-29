import { formatDateTime } from '../../../../lib/utils';
import { tuanCuaNgay, type TdHang, type TdKeHoachView, type TdxcData } from '../core/tien-do';

export interface DongNhap {
  key: string;
  nhan: string;
  so_luong: number;
  /** Nhóm dòng gốc đã đọc từ Excel (để bắt buộc chia đủ mục tiêu ban đầu). */
  nhom: string;
  muc_tieu: number;
  id_hang_hoa: string;
  id_chi_nhanh: string;
  id_kho: string;
  loi?: string;
}
export interface KeHoachNhap {
  key: string;
  ngay_xuat_du_kien: string;
  tuan: number;
  nam_tuan: number;
  khach_hang: string;
  port: string;
  so_cont: number;
  huong_dan: string;
  trang_thai: 'cho_dong_hang' | 'dang_luan_chuyen' | 'dang_dong_cont';
  dong: DongNhap[];
  canh_bao: string[];
}

const TT_MAP: Record<string, KeHoachNhap['trang_thai']> = {
  'chờ đóng hàng': 'cho_dong_hang', 'đang luân chuyển': 'dang_luan_chuyen',
  'đang đóng cont': 'dang_dong_cont', 'đã xuất cont': 'dang_dong_cont',
};
const norm = (s: unknown) => String(s ?? '').toLocaleLowerCase('vi').normalize('NFC').trim();
const ngayYmd = (v: unknown): string => {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    const y = v.getFullYear(); const m = String(v.getMonth() + 1).padStart(2, '0'); const d = String(v.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};

function timHang(nhan: string, hang: TdHang[]): string {
  const n = norm(nhan).replace(/\s+/g, ' ');
  return hang.find((h) => norm(h.ten).replace(/\s+/g, ' ') === n || norm(h.ma).replace(/\s+/g, ' ') === n)?.id ?? '';
}

/** Đọc trang kế hoạch của file mẫu. Không tự đoán mã hàng, farm, kho hay chia số thùng. */
export async function docFileKeHoach(file: File, data: TdxcData): Promise<{ ds: KeHoachNhap[]; loiFile: string[] }> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return { ds: [], loiFile: ['File Excel không có trang tính.'] };
  const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  const headerIdx = raw.findIndex((r) => r.some((c) => norm(c).includes('khách hàng')) && r.some((c) => norm(c).includes('phẩm cấp')));
  if (headerIdx < 0) return { ds: [], loiFile: ['Không tìm thấy dòng tiêu đề kế hoạch (cần các cột như Khách Hàng, Phẩm Cấp & Quy Cách, Ngày Xuất Cont).'] };
  const header = raw[headerIdx].map((c) => norm(c));
  const cot = (...tu: string[]) => header.findIndex((h) => tu.some((t) => h.includes(t)));
  const iNgay = cot('ngày xuất'); const iKhach = cot('khách hàng'); const iPort = cot('port'); const iFarm = cot('farm đóng');
  const iCt = header.findIndex((h) => h.includes('chi tiết số thùng')) >= 0
    ? header.findIndex((h) => h.includes('chi tiết số thùng')) : header.findIndex((h) => h.includes('phẩm cấp')); const iCont = cot('số lượng cont');
  const iHd = cot('nội dung xuất'); const iTt = cot('trạng thái'); const iTuan = cot('tuần');
  const loiFile: string[] = []; const ds: KeHoachNhap[] = [];
  for (let r = headerIdx + 1; r < raw.length; r++) {
    const row = raw[r]; if (!row.some((c) => String(c).trim())) continue;
    const soDong = r + 1; const ngay = ngayYmd(row[iNgay]);
    const khach = String(row[iKhach] ?? '').trim();
    const cont = Number(String(row[iCont] ?? '1').replace(',', '.'));
    if (!ngay || !khach) { loiFile.push(`Dòng ${soDong}: thiếu ngày xuất hoặc khách hàng.`); continue; }
    const cw = tuanCuaNgay(ngay);
    const tuanExcel = Number(String(row[iTuan] ?? '').replace(/\D/g, ''));
    const canhBao: string[] = [];
    if (tuanExcel && tuanExcel !== cw.tuan) canhBao.push(`Tuần Excel ${tuanExcel} lệch tuần farm T${cw.tuan}/${cw.nam} — dùng tuần farm.`);
    const cellCt = String(row[iCt] ?? '').replace(/<br\s*\/?>/gi, ' | ').replace(/\n/g, ' | ');
    const parts = [...cellCt.matchAll(/([^|,]+?):\s*([\d.]+)\s*thùng/gi)];
    const dong: DongNhap[] = parts.map((m, i) => {
      const nhan = m[1].trim(); const sl = Number(m[2].replace(/\./g, ''));
      return { key: `${r}-${i}`, nhan, so_luong: sl, nhom: `${r}-${i}`, muc_tieu: sl, id_hang_hoa: timHang(nhan, data.hang_hoa), id_chi_nhanh: '', id_kho: '' };
    });
    if (dong.length === 0) { loiFile.push(`Dòng ${soDong}: không đọc được số thùng từng mã trong cột Phẩm Cấp & Quy Cách.`); continue; }
    const farmText = norm(row[iFarm]);
    if (farmText.includes('farm') || !farmText) canhBao.push(`Dòng ${soDong}: cột Farm Đóng chưa chỉ rõ farm (${String(row[iFarm] || 'trống')}); hãy chia từng farm, kho bên dưới.`);
    const ttRaw = norm(row[iTt]);
    const trang_thai = TT_MAP[ttRaw] ?? 'cho_dong_hang';
    if (ttRaw === 'đã xuất cont') canhBao.push(`Dòng ${soDong}: chưa được tính đã xuất; cần gắn xe/phiếu kho hoặc xác nhận xuất sau khi nhập.`);
    ds.push({
      key: `nhap-${r}`, ngay_xuat_du_kien: ngay, tuan: cw.tuan, nam_tuan: cw.nam, khach_hang: khach,
      port: String(row[iPort] ?? '').trim(), so_cont: Number.isFinite(cont) && cont > 0 ? cont : 1,
      huong_dan: String(row[iHd] ?? '').trim(), trang_thai, dong, canh_bao: canhBao,
    });
  }
  if (ds.length === 0 && loiFile.length === 0) loiFile.push('File không có dòng kế hoạch nào.');
  return { ds, loiFile };
}

export function kiemTraNhap(ds: KeHoachNhap[], data: TdxcData, duocTao: (cn: string) => boolean): string[] {
  const loi: string[] = [];
  for (const k of ds) {
    for (const d of k.dong) {
      const hang = data.hang_hoa.find((h) => h.id === d.id_hang_hoa);
      const kho = data.kho.find((x) => x.id === d.id_kho);
      if (!hang) { loi.push(`${k.ngay_xuat_du_kien} ${k.khach_hang}: «${d.nhan}» chưa nhận diện mã thành phẩm.`); continue; }
      if (!d.id_chi_nhanh || !kho || kho.chi_nhanh_id !== d.id_chi_nhanh) { loi.push(`${k.ngay_xuat_du_kien} ${k.khach_hang}: ${d.nhan} chưa chọn đủ farm và kho của farm.`); continue; }
      if (!duocTao(d.id_chi_nhanh)) { loi.push(`${k.ngay_xuat_du_kien} ${k.khach_hang}: không có quyền phân bổ cho farm đã chọn.`); continue; }
      if (!Number.isInteger(d.so_luong) || d.so_luong <= 0) { loi.push(`${k.ngay_xuat_du_kien} ${k.khach_hang}: số thùng phải là số nguyên dương.`); }
    }
    const theoNhom = new Map<string, DongNhap[]>();
    for (const d of k.dong) theoNhom.set(d.nhom, [...(theoNhom.get(d.nhom) ?? []), d]);
    for (const dong of theoNhom.values()) {
      const tong = dong.reduce((s, d) => s + (Number.isFinite(d.so_luong) ? d.so_luong : 0), 0);
      const ma = new Set(dong.map((d) => d.id_hang_hoa).filter(Boolean));
      if (ma.size !== 1) loi.push(`${k.ngay_xuat_du_kien} ${k.khach_hang}: nhóm «${dong[0].nhan}» phải cùng một mã thành phẩm.`);
      if (tong !== dong[0].muc_tieu) loi.push(`${k.ngay_xuat_du_kien} ${k.khach_hang}: nhóm «${dong[0].nhan}» cần chia đủ ${dong[0].muc_tieu.toLocaleString('vi-VN')} thùng, hiện ${tong.toLocaleString('vi-VN')}.`);
    }
  }
  return loi;
}

export function goiNhap(ds: KeHoachNhap[]) {
  return ds.map((k) => ({
    ngay_xuat_du_kien: k.ngay_xuat_du_kien, tuan: k.tuan, nam_tuan: k.nam_tuan, khach_hang: k.khach_hang,
    port: k.port, so_cont: k.so_cont, huong_dan: k.huong_dan, ghi_chu: '', trang_thai: k.trang_thai,
    phan_bo: k.dong.map((d) => ({ id_hang_hoa: d.id_hang_hoa, id_chi_nhanh: d.id_chi_nhanh, id_kho: d.id_kho, so_luong: d.so_luong })),
  }));
}

export async function xuatExcel(keHoach: TdKeHoachView[], data: TdxcData, tenFile: string): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook(); wb.creator = 'Farm ERP'; wb.created = new Date();
  const cn = new Map(data.chi_nhanh.map((x) => [x.id, x.ten]));
  const kho = new Map(data.kho.map((x) => [x.id, x.ten]));
  const hang = new Map(data.hang_hoa.map((x) => [x.id, x]));
  const tong = keHoach.reduce((s, k) => s + k.nhu_cau, 0);
  const ws = wb.addWorksheet('Tiến độ đóng hàng', { views: [{ state: 'frozen', xSplit: 2, ySplit: 3 }] });
  ws.columns = [
    { width: 8 }, { width: 12 }, { width: 30 }, { width: 40 }, { width: 9 }, { width: 10 }, { width: 20 },
    { width: 35 }, { width: 16 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 24 }, { width: 30 },
  ];
  ws.mergeCells('A1:N1'); ws.getCell('A1').value = `TIẾN ĐỘ ĐÓNG HÀNG & XUẤT CONT — ${keHoach.length} cont, ${tong.toLocaleString('vi-VN')} thùng`;
  ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF1E3A8A' } };
  ws.mergeCells('A2:N2'); ws.getCell('A2').value = `Theo tuần farm · Xuất lúc ${formatDateTime(new Date().toISOString())}`;
  ws.getCell('A2').font = { size: 10, color: { argb: 'FF475569' } };
  const headers = ['Tuần', 'Khách hàng', 'Phẩm cấp & quy cách', 'Phân bổ từng farm / kho', 'SL cont', 'Port', 'Farm đóng', 'Nội dung xuất / luân chuyển', 'Ngày dự kiến', 'Ngày xuất thực tế', 'Cần / Thực xếp', 'Đã xuất kho', 'Kiểm tra tồn kho', 'Trạng thái / Phản ánh'];
  const hr = ws.getRow(3); hr.values = headers; hr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  const mauCots = ['FFDBEAFE', 'FFFEF3C7', 'FFE0F2FE', 'FFE0F2FE', 'FFE0F2FE', 'FFE0F2FE', 'FFD1FAE5', 'FFFEF3C7', 'FFFCE7F3', 'FFFCE7F3', 'FFFFEDD5', 'FFD1FAE5', 'FFFEE2E2', 'FFEDE9FE'];
  hr.height = 32;
  mauCots.forEach((mau, i) => { hr.getCell(i + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: mau } }; hr.getCell(i + 1).alignment = { wrapText: true, vertical: 'middle' }; });
  for (const k of keHoach) {
    const nhan = k.phan_bo.map((p) => `${cn.get(p.id_chi_nhanh) ?? ''} / ${kho.get(p.id_kho) ?? ''} — ${hang.get(p.id_hang_hoa)?.ten ?? ''}: ${p.so_luong.toLocaleString('vi-VN')}`).join('\n');
    const row = ws.addRow([
      k.tuan, k.khach_hang, [...new Set(k.phan_bo.map((p) => hang.get(p.id_hang_hoa)?.ten ?? ''))].join('\n'),
      `${cn.get(k.phan_bo[0]?.id_chi_nhanh ?? '') ?? ''}: ${k.nhu_cau.toLocaleString('vi-VN')} thùng\n${nhan}`,
      k.so_cont, k.port ?? '', [...new Set(k.phan_bo.map((p) => cn.get(p.id_chi_nhanh) ?? ''))].join(', '),
      k.huong_dan ?? '', k.ngay_xuat_du_kien, k.thuc_xuat_at ? k.thuc_xuat_at.slice(0, 10) : '',
      `${k.nhu_cau.toLocaleString('vi-VN')} / ${k.da_xuat ? `${k.thuc_xep.toLocaleString('vi-VN')} (thực xếp)` : '—'}`,
      k.da_xuat_kho.toLocaleString('vi-VN'), k.thieu > 0 ? `Thiếu ${k.thieu.toLocaleString('vi-VN')} thùng` : 'Đủ hàng theo thứ tự ưu tiên',
      `${k.da_xuat ? 'Đã xuất cont' : ({ cho_dong_hang: 'Chờ đóng hàng', dang_luan_chuyen: 'Đang luân chuyển', dang_dong_cont: 'Đang đóng cont' }[k.trang_thai])}${k.phan_anh.length ? ` · ${k.phan_anh.map((p) => p.ma_vu_viec).join(', ')}` : ''}`,
    ]);
    row.alignment = { vertical: 'top', wrapText: true };
    row.eachCell((cell, col) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: mauCots[col - 1] } }; if (k.thieu > 0 && (col === 11 || col === 13)) cell.font = { color: { argb: 'FFB91C1C' }, bold: true }; });
  }
  const ws2 = wb.addWorksheet('Phân bổ');
  ws2.columns = [{ width: 8 }, { width: 12 }, { width: 26 }, { width: 22 }, { width: 28 }, { width: 14 }, { width: 16 }, { width: 14 }];
  ws2.addRow(['ID kế hoạch', 'Khách hàng', 'Mã hàng / phẩm cấp', 'Farm đóng', 'Kho nguồn', 'Số thùng', 'Giữ chỗ còn lại', 'Đã xuất kho']).font = { bold: true };
  for (const k of keHoach) for (const p of k.phan_bo) { const h = hang.get(p.id_hang_hoa); ws2.addRow([k.id, k.khach_hang, `${h?.ma ?? ''} — ${h?.ten ?? ''}${h?.pham_cap ? ` (${h.pham_cap})` : ''}`, cn.get(p.id_chi_nhanh) ?? '', kho.get(p.id_kho) ?? '', p.so_luong, p.con_lai, p.da_xuat_kho]); }
  const ws3 = wb.addWorksheet('Tồn hệ thống');
  ws3.columns = [{ width: 20 }, { width: 28 }, { width: 40 }, { width: 14 }, { width: 14 }, { width: 14 }];
  ws3.addRow(['Farm', 'Kho', 'Mã hàng / phẩm cấp', 'Tồn hệ thống', 'Giữ chỗ', 'Khả dụng']).font = { bold: true };
  for (const t of data.ton) { const h = hang.get(t.id_hang_hoa); ws3.addRow([cn.get(t.id_chi_nhanh) ?? '', kho.get(t.id_kho) ?? '', `${h?.ma ?? ''} — ${h?.ten ?? ''}${h?.pham_cap ? ` (${h.pham_cap})` : ''}`, t.ton, t.giu_cho, t.kha_dung]); }
  for (const s of [ws2, ws3]) { const h = s.getRow(1); h.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } }; }); s.views = [{ state: 'frozen', ySplit: 1 }]; }
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a'); a.href = url; a.download = tenFile; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
}
