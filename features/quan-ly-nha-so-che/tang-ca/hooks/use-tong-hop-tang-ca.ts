import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useBaoCaoNhanCongTomTat } from '../../bao-cao-nhan-cong/hooks/use-bao-cao-nhan-cong';
import { getPhieuOtTheoKhoang } from '../services/phieu-ot.service';
import { fetchNhanCongTangCaNhieuFarm, fetchThungThanhPhamNgay } from '../services/tang-ca-tuan.service';
import { tongHopCacFarm, type FarmBiet } from '../core/tong-hop-farm';
import { bangSuatComThang, caiDatTheoNgay, cacNgayCuaThang, type BangSuatComFarm } from '../core/suat-com';
import type { ChuyenTangCaInput } from '../core/tong-hop-tuan';
import { QK_TANG_CA, useCaiDatTangCa, useChotThangTangCa, useTangCaViewScope } from './use-phieu-ot';

/** Nhà sơ chế trong phạm vi xem (đã từng có Báo cáo nhân công). */
export function useFarmTangCa() {
  const scope = useTangCaViewScope();
  const tomTat = useBaoCaoNhanCongTomTat(scope.viewAll, scope.allowedBranchIds, !scope.isLoading);
  const farms = useMemo<FarmBiet[]>(() => {
    const m = new Map<string, string>();
    for (const r of tomTat.data ?? []) {
      if (r.id_chi_nhanh == null) continue;
      const id = String(r.id_chi_nhanh);
      if (!scope.viewAll && !scope.allowedBranchIds.includes(id)) continue;
      if (!m.has(id)) m.set(id, r.ten_chi_nhanh?.trim() || id);
    }
    return [...m.entries()].map(([id, ten]) => ({ id, ten })).sort((a, b) => a.ten.localeCompare(b.ten, 'vi'));
  }, [tomTat.data, scope.viewAll, scope.allowedBranchIds]);
  return { scope, farms, isLoading: scope.isLoading || tomTat.isPending };
}

/** Tab «Tổng hợp các farm» của một ngày. */
export function useTongHopFarmNgay(ngay: string) {
  const { scope, farms, isLoading: dangTaiFarm } = useFarmTangCa();
  const caiDat = useCaiDatTangCa(!scope.isLoading);
  const pv = { viewAll: scope.viewAll, allowedBranchIds: scope.allowedBranchIds };
  const nguon = useQuery({
    queryKey: [...QK_TANG_CA, 'tongHopFarm', ngay, pv],
    queryFn: async () => {
      const [phieu, bcnc, thung] = await Promise.all([
        getPhieuOtTheoKhoang(ngay, ngay, pv),
        fetchNhanCongTangCaNhieuFarm(ngay, ngay, pv),
        fetchThungThanhPhamNgay(ngay, pv),
      ]);
      return { phieu, bcnc, thung };
    },
    enabled: !scope.isLoading,
    staleTime: 1000 * 60,
  });
  const ketQua = useMemo(() => {
    const bcncTheoFarm = new Map<string, ChuyenTangCaInput[]>();
    for (const p of nguon.data?.bcnc ?? []) {
      bcncTheoFarm.set(p.id_chi_nhanh, [...(bcncTheoFarm.get(p.id_chi_nhanh) ?? []), ...p.chi_tiet]);
    }
    return tongHopCacFarm({
      farms,
      phieuOt: nguon.data?.phieu ?? [],
      bcncTheoFarm,
      thungCaNgayTheoFarm: nguon.data?.thung ?? new Map(),
      nguongGio: caiDatTheoNgay(caiDat.data ?? [], ngay).nguong_gio_com,
    });
  }, [farms, nguon.data, caiDat.data, ngay]);
  return { nguon, ketQua, isLoading: dangTaiFarm || nguon.isPending };
}

export interface DongSuatComFarm extends BangSuatComFarm {
  idChiNhanh: string;
  tenChiNhanh: string;
  /** Đã chốt: số liệu lấy từ ảnh chụp lúc chốt. */
  daChot: boolean;
  tgChot: string | null;
}

/** Tab «Suất cơm tháng»: mỗi nhà một cột; tháng đã chốt đọc ảnh chụp. `thang` = 'YYYY-MM'. */
export function useSuatComThang(thang: string) {
  const { scope, farms, isLoading: dangTaiFarm } = useFarmTangCa();
  const caiDat = useCaiDatTangCa(!scope.isLoading);
  const chot = useChotThangTangCa(thang, !scope.isLoading);
  const pv = { viewAll: scope.viewAll, allowedBranchIds: scope.allowedBranchIds };
  const ngays = useMemo(() => cacNgayCuaThang(thang), [thang]);
  const tu = ngays[0];
  const den = ngays[ngays.length - 1];
  const nguon = useQuery({
    queryKey: [...QK_TANG_CA, 'suatCom', thang, pv],
    queryFn: async () => {
      const [phieu, bcnc] = await Promise.all([getPhieuOtTheoKhoang(tu, den, pv), fetchNhanCongTangCaNhieuFarm(tu, den, pv)]);
      return { phieu, bcnc };
    },
    enabled: !scope.isLoading,
    staleTime: 1000 * 60,
  });

  const cot = useMemo<DongSuatComFarm[]>(() => {
    const chotTheoFarm = new Map((chot.data ?? []).map((c) => [c.id_chi_nhanh, c]));
    const ten = new Map(farms.map((f) => [f.id, f.ten]));
    for (const p of nguon.data?.bcnc ?? []) if (!ten.has(p.id_chi_nhanh)) ten.set(p.id_chi_nhanh, p.ten_chi_nhanh ?? p.id_chi_nhanh);
    for (const c of chot.data ?? []) if (!ten.has(c.id_chi_nhanh)) ten.set(c.id_chi_nhanh, c.id_chi_nhanh);
    return [...ten.entries()]
      .map(([id, tenCn]): DongSuatComFarm => {
        const c = chotTheoFarm.get(id);
        if (c) {
          const ngay = ngays.map(
            (d) =>
              c.chi_tiet_ngay.find((x) => x.ngay === d) ?? { ngay: d, suat: 0, suatChuaDuyet: 0, gioOt: 0, donGia: 0, tien: 0 }
          );
          return {
            idChiNhanh: id,
            tenChiNhanh: tenCn,
            ngay,
            tongSuat: c.so_suat,
            tongSuatChuaDuyet: ngay.reduce((s, x) => s + (x.suatChuaDuyet ?? 0), 0),
            tongTien: c.tong_tien,
            daChot: true,
            tgChot: c.tg_chot,
          };
        }
        const bang = bangSuatComThang(
          thang,
          {
            bcnc: (nguon.data?.bcnc ?? []).filter((p) => p.id_chi_nhanh === id),
            phieuOt: (nguon.data?.phieu ?? []).filter((p) => p.id_chi_nhanh === id),
          },
          caiDat.data ?? []
        );
        return { idChiNhanh: id, tenChiNhanh: tenCn, ...bang, daChot: false, tgChot: null };
      })
      .sort((a, b) => a.tenChiNhanh.localeCompare(b.tenChiNhanh, 'vi'));
  }, [farms, nguon.data, chot.data, caiDat.data, thang, ngays]);

  return {
    ngays,
    cot,
    nguon,
    isLoading: dangTaiFarm || nguon.isPending || chot.isPending || caiDat.isPending,
    isError: nguon.isError || chot.isError,
  };
}
