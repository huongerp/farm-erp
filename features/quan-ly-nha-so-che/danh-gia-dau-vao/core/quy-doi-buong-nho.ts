/**
 * Khoảng ngày (theo ngày phiếu) mà một lý do đánh giá được tính là «buồng nhỏ» — dòng 10.1 Dự báo SL đóng thùng
 * (migration 151). Bỏ dấu thì đóng khoảng ở hôm qua chứ không xoá, để phiếu cũ không đổi số.
 */
import { congNgay } from './tuan';

export interface KhoangQuyDoi {
  quy_doi_tu_ngay: string | null;
  quy_doi_den_ngay: string | null;
}

export const dangQuyDoi = (k: KhoangQuyDoi | null | undefined, homNay: string): boolean =>
  !!k?.quy_doi_tu_ngay && (!k.quy_doi_den_ngay || k.quy_doi_den_ngay >= homNay);

/** `tuNgay` chỉ dùng khi bật lần đầu; bật lại lý do đã từng quy đổi thì giữ mốc bắt đầu cũ. */
export function khoangQuyDoiMoi(cu: KhoangQuyDoi | null, bat: boolean, tuNgay: string, homNay: string): KhoangQuyDoi {
  const giu = { quy_doi_tu_ngay: cu?.quy_doi_tu_ngay ?? null, quy_doi_den_ngay: cu?.quy_doi_den_ngay ?? null };
  if (bat === dangQuyDoi(cu, homNay)) return giu;
  if (bat) return { quy_doi_tu_ngay: giu.quy_doi_tu_ngay ?? tuNgay, quy_doi_den_ngay: null };
  const homQua = congNgay(homNay, -1);
  // Bật và tắt trong cùng ngày (hoặc mốc bắt đầu ở tương lai): chưa ngày nào áp → coi như chưa bật.
  if (!giu.quy_doi_tu_ngay || homQua < giu.quy_doi_tu_ngay) return { quy_doi_tu_ngay: null, quy_doi_den_ngay: null };
  return { quy_doi_tu_ngay: giu.quy_doi_tu_ngay, quy_doi_den_ngay: homQua };
}
