/**
 * Chọn điểm cắt trang cho PDF chụp một ảnh dài (html2canvas) — cắt ở mép dưới dòng bảng / khối gần
 * nhất thay vì cắt cố định, để không chia đôi một dòng chữ qua hai trang.
 *
 * @param tongCao   chiều cao ảnh (px canvas)
 * @param caoTrang  chiều cao tối đa một trang (px canvas)
 * @param diemAnToan mép dưới các dòng / khối (px canvas, thứ tự bất kỳ)
 * @returns các điểm kết thúc từng trang, tăng dần, phần tử cuối = `tongCao`
 */
export function chonDiemNgatTrang(tongCao: number, caoTrang: number, diemAnToan: readonly number[]): number[] {
  if (!(tongCao > 0) || !(caoTrang > 0)) return tongCao > 0 ? [tongCao] : [];
  const diem = [...new Set(diemAnToan.filter((y) => y > 0 && y < tongCao))].sort((a, b) => a - b);
  const ketQua: number[] = [];
  let dau = 0;
  while (tongCao - dau > caoTrang) {
    const toiDa = dau + caoTrang;
    // Mép dòng xa nhất còn vừa trang; chỉ nhận nếu trang không bị bỏ trống quá nửa (khối quá cao → cắt cứng).
    let cat = toiDa;
    for (const y of diem) {
      if (y > toiDa) break;
      if (y > dau + caoTrang / 2) cat = y;
    }
    ketQua.push(cat);
    dau = cat;
  }
  ketQua.push(tongCao);
  return ketQua;
}
