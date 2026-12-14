import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useEmployeeBranchModuleScope } from '../../../he-thong/nhan-vien/hooks/use-employee-branch-module-scope';
import { useBaoCaoNhanCongTomTat } from '../../bao-cao-nhan-cong/hooks/use-bao-cao-nhan-cong';
import { homNayYmd } from '../../bao-cao-nhan-cong/core/tong-hop-ngay';
import {
  cacTuanQuanh,
  congNgay,
  docKhoaTuanFarm,
  khoaTuanFarm,
  ngayDauTuanFarm,
  tuanFarmCuaNgay,
} from '../../danh-gia-dau-vao/core/tuan';
import type { TuanFarm } from '../../danh-gia-dau-vao/core/types';
import { fetchPhieuNhanCongTangCa, fetchSoBuongSoChe } from '../services/tang-ca-tuan.service';
import { tongHopNhieuTuan, tongHopTangCaTuan } from '../core/tong-hop-tuan';

export const MODULE_ID_TANG_CA = 'quan-ly-nha-so-che/tang-ca';

/** Nhật ký tuần: số tuần trước tuần đang xem + 1 tuần sau (như bảng mẫu của khách). */
const SO_TUAN_TRUOC = 8;
const SO_TUAN_SAU = 1;

export interface FarmOption {
  id: string;
  ten: string;
}

/**
 * Báo cáo tăng ca tuần của một nhà sơ chế. Farm + tuần nằm trên URL (`?farm=&tuan=2026-50`)
 * để gửi link cho người khác xem đúng chỗ. Một lượt tải phủ cả dải tuần của nhật ký.
 */
export function useTangCaTuan() {
  const viewScope = useEmployeeBranchModuleScope(MODULE_ID_TANG_CA);
  const [searchParams, setSearchParams] = useSearchParams();

  const tomTat = useBaoCaoNhanCongTomTat(viewScope.viewAll, viewScope.allowedBranchIds, !viewScope.isLoading);

  /** Nhà sơ chế trong phạm vi xem đã từng có Báo cáo nhân công. */
  const farmOptions = useMemo<FarmOption[]>(() => {
    const m = new Map<string, string>();
    for (const r of tomTat.data ?? []) {
      if (r.id_chi_nhanh == null) continue;
      const id = String(r.id_chi_nhanh);
      if (!viewScope.viewAll && !viewScope.allowedBranchIds.includes(id)) continue;
      if (!m.has(id)) m.set(id, r.ten_chi_nhanh?.trim() || id);
    }
    return [...m.entries()].map(([id, ten]) => ({ id, ten })).sort((a, b) => a.ten.localeCompare(b.ten, 'vi'));
  }, [tomTat.data, viewScope.viewAll, viewScope.allowedBranchIds]);

  const farmParam = searchParams.get('farm');
  const farmId = farmOptions.some((f) => f.id === farmParam) ? farmParam! : (farmOptions[0]?.id ?? null);
  const farm = farmOptions.find((f) => f.id === farmId) ?? null;

  const tuanHienTai = useMemo(() => tuanFarmCuaNgay(homNayYmd()), []);
  const tuanParam = searchParams.get('tuan') ?? '';
  const tuan = useMemo<TuanFarm>(() => docKhoaTuanFarm(tuanParam) ?? tuanHienTai, [tuanParam, tuanHienTai]);

  const setParam = (key: string, value: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set(key, value);
        return p;
      },
      { replace: true }
    );

  const cacTuanNhatKy = useMemo(() => cacTuanQuanh(tuan, SO_TUAN_TRUOC, SO_TUAN_SAU), [tuan]);
  const dau = cacTuanNhatKy[0];
  const cuoi = cacTuanNhatKy[cacTuanNhatKy.length - 1];
  const khoang = farmId
    ? { idChiNhanh: farmId, tuNgay: ngayDauTuanFarm(dau.nam, dau.tuan), denNgay: congNgay(ngayDauTuanFarm(cuoi.nam, cuoi.tuan), 6) }
    : null;

  const nguon = useQuery({
    queryKey: ['tangCa', 'tuan', khoang],
    queryFn: async () => {
      const [phieu, buong] = await Promise.all([fetchPhieuNhanCongTangCa(khoang!), fetchSoBuongSoChe(khoang!)]);
      return { phieu, buong };
    },
    enabled: khoang != null,
    staleTime: 1000 * 60 * 2,
  });

  const ketQuaTuan = useMemo(
    () => tongHopTangCaTuan(tuan, nguon.data?.phieu ?? [], nguon.data?.buong ?? []),
    [tuan, nguon.data]
  );
  const nhatKy = useMemo(
    () => tongHopNhieuTuan(cacTuanNhatKy, nguon.data?.phieu ?? [], nguon.data?.buong ?? []),
    [cacTuanNhatKy, nguon.data]
  );

  return {
    isLoadingFarm: viewScope.isLoading || tomTat.isPending,
    farmOptions,
    farm,
    setFarmId: (id: string) => setParam('farm', id),
    tuan,
    tuanHienTai,
    setTuan: (t: TuanFarm) => setParam('tuan', khoaTuanFarm(t)),
    nguon,
    ketQuaTuan,
    nhatKy,
  };
}
