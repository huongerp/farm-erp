import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '../../../../lib/i18n';
import { getTodayISO } from '../../../../lib/utils';
import {
  luongQlNtThang,
  phanLoaiNhomLuong,
  tongHopThuongThang,
  viTriKhongThuongVuot,
  type CaiDatThuongVuot,
  type NhomLuong,
} from '../core/thuong-vuot-thung';
import { caiDatKemGioChuan, mocTrongKhoang, type LichCaiDat } from '../core/lich-cai-dat';
import { fetchBaoCaoNhanCongKemNvForListQuery } from '../services/bao-cao-nhan-cong-db.service';
import {
  chotThang,
  getLichCaiDatThuongVuot,
  getChotThang,
  getHeSoLoiThang,
  getKpiSoChe,
  moChotThang,
  type ChotThangInput,
  luuMocCaiDatThuongVuot,
  xoaMocCaiDatThuongVuot,
  luuHeSoLoiThang,
  type LuuHeSoLoi,
} from '../services/thuong-vuot.service';
import { QUERY_KEY_BAO_CAO_NHAN_CONG, useBaoCaoNhanCongTomTat, useViTriSoChe } from './use-bao-cao-nhan-cong';
import { useLichGioCong } from './use-gio-cong';
import { useBaoCaoNhanCongViewScope } from './use-bao-cao-nhan-cong-view-scope';

/** Dưới khoá module → lưu / sửa phiếu invalidate là bảng tháng tính lại. */
export const QUERY_KEY_THUONG_VUOT = [...QUERY_KEY_BAO_CAO_NHAN_CONG, 'thuongVuot'] as const;

/** Một mảng cố định để `lich` không đổi tham chiếu mỗi lần render khi chưa có dữ liệu. */
const LICH_RONG: LichCaiDat = [];

/** Lịch cài đặt (các mốc «áp dụng từ ngày») của một nhà sơ chế; chưa chọn nhà → rỗng (= mặc định). */
export function useLichCaiDatThuongVuot(idChiNhanh: string | null | undefined) {
  const id = idChiNhanh ? String(idChiNhanh) : '';
  const q = useQuery({
    queryKey: [...QUERY_KEY_THUONG_VUOT, 'lichCaiDat', id],
    queryFn: () => getLichCaiDatThuongVuot(id),
    enabled: id !== '',
    staleTime: 1000 * 60 * 5,
  });
  return { ...q, lich: q.data ?? LICH_RONG };
}

/**
 * Cài đặt hiệu lực ở ngày `ngay` (phiếu nhân công tính theo ngày của phiếu); bỏ trống → hôm nay.
 * Chưa chọn nhà / chưa có mốc → mặc định.
 */
export function useCaiDatThuongVuot(idChiNhanh: string | null | undefined, ngay?: string | null) {
  const q = useLichCaiDatThuongVuot(idChiNhanh);
  const khoa = ngay ? String(ngay).slice(0, 10) : getTodayISO();
  const gioQ = useLichGioCong();
  const lichGio = gioQ.lich;
  const caiDat = useMemo(() => caiDatKemGioChuan(q.lich, lichGio, khoa), [q.lich, lichGio, khoa]);
  return { ...q, isPending: q.isPending || gioQ.isPending, caiDat, lichGio, loiGioCong: gioQ.isError && !gioQ.data, taiLaiGioCong: gioQ.refetch };
}

/** Lưu một mốc cài đặt (tạo mới nếu chưa có ngày đó). */
export function useLuuMocCaiDatThuongVuot(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idChiNhanh, tuNgay, caiDat }: { idChiNhanh: string; tuNgay: string; caiDat: CaiDatThuongVuot }) =>
      luuMocCaiDatThuongVuot(idChiNhanh, tuNgay, caiDat),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THUONG_VUOT });
      toast.success(i18n.t('baoCaoNhanCong.vuot.daLuuCaiDat'));
      onDone?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useXoaMocCaiDatThuongVuot(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idChiNhanh, tuNgay }: { idChiNhanh: string; tuNgay: string }) => xoaMocCaiDatThuongVuot(idChiNhanh, tuNgay),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THUONG_VUOT });
      toast.success(i18n.t('baoCaoNhanCong.vuot.daXoaMoc'));
      onDone?.();
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;

/** Ngày cuối tháng "yyyy-mm" → "yyyy-mm-dd". */
const ngayCuoiThang = (thang: string) => {
  const [y, m] = thang.split('-').map(Number);
  return `${thang}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};

/** KPI Báo cáo sơ chế (thu hồi + NS) theo ngày của một nhà sơ chế trong khoảng [tuNgay, denNgay]. */
export function useKpiSoChe(idChiNhanh: string | null | undefined, tuNgay: string | null | undefined, denNgay: string | null | undefined, enabled = true) {
  const id = idChiNhanh ? String(idChiNhanh) : '';
  const tu = tuNgay ? String(tuNgay).slice(0, 10) : '';
  const den = denNgay ? String(denNgay).slice(0, 10) : '';
  return useQuery({
    queryKey: [...QUERY_KEY_THUONG_VUOT, 'kpiSoChe', id, tu, den],
    queryFn: () => getKpiSoChe(id, tu, den),
    enabled: enabled && id !== '' && RE_NGAY.test(tu) && RE_NGAY.test(den),
    staleTime: 1000 * 60,
  });
}

/** KPI Báo cáo sơ chế của đúng một ngày (phiếu nhân công); chưa có báo cáo → null. */
export function useKpiSoCheNgay(idChiNhanh: string | null | undefined, ngay: string | null | undefined) {
  const q = useKpiSoChe(idChiNhanh, ngay, ngay);
  const khoa = ngay ? String(ngay).slice(0, 10) : '';
  return { ...q, kpi: q.data?.get(khoa) ?? null };
}

/** Tập vị trí (khoá tên) không nhận thưởng vượt — từ danh mục Vị trí. */
export function useViTriKhongThuongVuot(): ReadonlySet<string> {
  const { data } = useViTriSoChe();
  return useMemo(() => viTriKhongThuongVuot(data ?? []), [data]);
}

/** Hàm phân loại nhóm lương (QL / NT / null = công nhân) của một vị trí — từ danh mục Vị trí. */
export function useNhomLuongViTri(): (viTri: string | null | undefined) => NhomLuong | null {
  const { data } = useViTriSoChe();
  return useMemo(() => phanLoaiNhomLuong(data ?? []), [data]);
}

/** Phiếu (kèm tên từng người) của một nhà sơ chế trong tháng "yyyy-mm" hoặc của riêng ngày đã chọn. */
export function usePhieuThangThuongVuot(
  idChiNhanh: string,
  thang: string,
  scope: { viewAll: boolean; allowedBranchIds: string[] },
  enabled: boolean,
  ngay?: string
) {
  return useQuery({
    queryKey: [...QUERY_KEY_THUONG_VUOT, 'phieu', idChiNhanh, ngay ?? thang, scope.viewAll, scope.allowedBranchIds],
    queryFn: () =>
      fetchBaoCaoNhanCongKemNvForListQuery({
        page: 1,
        pageSize: 1000,
        searchTerm: '',
        viewAll: scope.viewAll,
        allowedBranchIds: scope.allowedBranchIds,
        nam: [],
        thang: ngay ? [] : [thang],
        ngayFrom: ngay,
        ngayTo: ngay,
        trangThai: [],
        idChiNhanh: [idChiNhanh],
        sortColumn: 'ngay',
        sortDirection: 'asc',
      }),
    enabled: enabled && idChiNhanh !== '' && /^\d{4}-\d{2}$/.test(thang),
    staleTime: 1000 * 60,
  });
}

export function useHeSoLoiThang(idChiNhanh: string, thang: string, enabled: boolean) {
  return useQuery({
    queryKey: [...QUERY_KEY_THUONG_VUOT, 'ki', idChiNhanh, thang],
    queryFn: () => getHeSoLoiThang(idChiNhanh, thang),
    enabled: enabled && idChiNhanh !== '' && /^\d{4}-\d{2}$/.test(thang),
    staleTime: 1000 * 60,
  });
}

export function useLuuHeSoLoiThang() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: LuuHeSoLoi) => luuHeSoLoiThang(p),
    onSuccess: (_d, p) => qc.invalidateQueries({ queryKey: [...QUERY_KEY_THUONG_VUOT, 'ki', p.idChiNhanh, p.thang] }),
    onError: (err: Error) => toast.error(err.message),
  });
}

/** Ảnh chụp tháng đã chốt (null = chưa chốt). */
export function useChotThang(idChiNhanh: string, thang: string, enabled: boolean) {
  return useQuery({
    queryKey: [...QUERY_KEY_THUONG_VUOT, 'chot', idChiNhanh, thang],
    queryFn: () => getChotThang(idChiNhanh, thang),
    enabled: enabled && idChiNhanh !== '' && /^\d{4}-\d{2}$/.test(thang),
    staleTime: 1000 * 60,
  });
}

export function useChotThangMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: ChotThangInput) => chotThang(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THUONG_VUOT });
      toast.success(i18n.t('baoCaoNhanCong.vuot.daChot'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useMoChotThangMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idChiNhanh, thang }: { idChiNhanh: string; thang: string }) => moChotThang(idChiNhanh, thang),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY_THUONG_VUOT });
      toast.success(i18n.t('baoCaoNhanCong.vuot.daMoChot'));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/**
 * Bảng thưởng vượt tháng dùng chung cho tab và trang in: tháng đã chốt → ảnh chụp (kèm đơn giá / ngưỡng
 * lúc chốt); chưa chốt → tính sống từ phiếu × cài đặt × Ki.
 */
export function useBangThuongThang(
  idChiNhanh: string,
  thang: string,
  scope: { viewAll: boolean; allowedBranchIds: string[]; isLoading: boolean }
) {
  const sanSang = !scope.isLoading;
  const thangHopLe = /^\d{4}-\d{2}$/.test(thang);
  // Cài đặt hiển thị (dòng ghi chú / quỹ / chốt) = mốc hiệu lực ở min(hôm nay, cuối tháng); tiền từng ngày tính theo mốc của ngày đó.
  const homNay = getTodayISO();
  const ngayHienThi = thangHopLe && ngayCuoiThang(thang) < homNay ? ngayCuoiThang(thang) : homNay;
  const { caiDat: caiDatSong, lich, lichGio, isPending: dangTaiCaiDat, loiGioCong, taiLaiGioCong } = useCaiDatThuongVuot(idChiNhanh, ngayHienThi);
  const caiDatNgay = useMemo(() => (ngay: string) => caiDatKemGioChuan(lich, lichGio, ngay), [lich, lichGio]);
  /** Trong tháng có hơn một đơn giá / thùng vượt (đổi mốc giữa tháng) → dòng quỹ tháng không ghi «× đơn giá». */
  const nhieuDonGia = useMemo(() => {
    if (!thangHopLe) return false;
    const gia = new Set(mocTrongKhoang(lich, `${thang}-01`, ngayCuoiThang(thang)).map((m) => m.caiDat.donGia));
    return gia.size > 1;
  }, [lich, thang, thangHopLe]);
  /** Trong tháng có ngày tính kiểu «nhân thẳng» (hệ số nhân số thùng từng người, migration 132). */
  const nhanThang = useMemo(
    () => thangHopLe && mocTrongKhoang(lich, `${thang}-01`, ngayCuoiThang(thang)).some((m) => m.caiDat.cachTinh === 'nhan_thang'),
    [lich, thang, thangHopLe]
  );
  const viTriLoai = useViTriKhongThuongVuot();
  const nhomLuong = useNhomLuongViTri();
  const chotQ = useChotThang(idChiNhanh, thang, sanSang);
  const chot = chotQ.data ?? null;
  const daChot = chot != null;
  // Đã chốt thì không cần tải Ki / KPI để tính lại; phiếu vẫn tải vì khối QL · NT luôn tính sống (ảnh chụp không có).
  const phieuQ = usePhieuThangThuongVuot(idChiNhanh, thang, scope, sanSang && chotQ.isSuccess);
  const kiQ = useHeSoLoiThang(idChiNhanh, thang, sanSang && chotQ.isSuccess && !daChot);
  const kpiQ = useKpiSoChe(
    idChiNhanh,
    thangHopLe ? `${thang}-01` : '',
    thangHopLe ? ngayCuoiThang(thang) : '',
    sanSang && chotQ.isSuccess && !daChot
  );

  const ds = useMemo(
    () =>
      chot ? chot.dong : tongHopThuongThang(phieuQ.data ?? [], kpiQ.data ?? new Map(), caiDatNgay, viTriLoai, kiQ.data ?? {}, nhomLuong),
    [chot, phieuQ.data, kpiQ.data, caiDatNgay, viTriLoai, kiQ.data, nhomLuong]
  );
  /** Quản lý / nhóm trưởng không có dòng thưởng: chỉ lương theo giờ (mức riêng), luôn tính sống. */
  const dsQlNt = useMemo(
    () => luongQlNtThang(phieuQ.data ?? [], caiDatNgay, nhomLuong, new Set(ds.map((d) => d.khoa))),
    [phieuQ.data, caiDatNgay, nhomLuong, ds]
  );
  const caiDat = useMemo(
    () =>
      chot
        ? { ...caiDatSong, donGia: chot.donGia ?? caiDatSong.donGia, nguongPct: chot.nguongPct ?? caiDatSong.nguongPct }
        : caiDatSong,
    [chot, caiDatSong]
  );
  const coNha = idChiNhanh !== '';
  const isLoading =
    coNha && (chotQ.isPending || dangTaiCaiDat || phieuQ.isPending || (!daChot && (kiQ.isPending || kpiQ.isPending)));
  // Thiếu giờ công thì công thực tế (siết chuyền) có thể sai → báo lỗi thay vì hiện / chốt số sai; tháng đã chốt không cần.
  const isError = (!daChot && loiGioCong) || chotQ.isError || phieuQ.isError || kiQ.isError || kpiQ.isError;
  return {
    ds,
    dsQlNt,
    chot,
    caiDat,
    /** Cài đặt hiệu lực của từng ngày (quỹ ngày, bảng ngày). Tháng đã chốt → vẫn theo lịch hiện tại cho lương giờ. */
    caiDatNgay,
    nhieuDonGia,
    nhanThang,
    isLoading,
    isError,
    /** KPI Báo cáo sơ chế theo ngày (chi tiết từng ngày của tab tháng); tháng đã chốt → rỗng. */
    kpiTheoNgay: kpiQ.data,
    isFetching: chotQ.isFetching || phieuQ.isFetching || kpiQ.isFetching,
    refetch: () => {
      void chotQ.refetch();
      void phieuQ.refetch();
      if (!daChot) {
        if (loiGioCong) void taiLaiGioCong();
        void kiQ.refetch();
        void kpiQ.refetch();
      }
    },
  };
}

/** Nhà sơ chế trong phạm vi xem đã từng có phiếu (lấy từ danh sách tóm tắt), sắp theo tên. */
export function useNhaSoCheTrongPhamVi() {
  const scope = useBaoCaoNhanCongViewScope();
  const tomTat = useBaoCaoNhanCongTomTat(scope.viewAll, scope.allowedBranchIds, !scope.isLoading);
  const options = useMemo(() => {
    const theoId = new Map<string, string>();
    for (const r of tomTat.data ?? []) {
      if (r.id_chi_nhanh == null) continue;
      const id = String(r.id_chi_nhanh);
      if (!theoId.has(id)) theoId.set(id, r.ten_chi_nhanh?.trim() || id);
    }
    return [...theoId.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [tomTat.data]);
  return { scope, options, isLoading: scope.isLoading || tomTat.isPending };
}
