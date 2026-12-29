import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import EmptyState from '../../../../components/shared/EmptyState';
import ErrorState from '../../../../components/shared/ErrorState';
import LoadingSpinnerWithText from '../../../../components/shared/LoadingSpinnerWithText';
import { useConfirmStore } from '../../../../store/useConfirmStore';
import { useIsMobile } from '../../../../lib/hooks/use-is-mobile';
import { formatYmdToDisplay } from '../../../../lib/utils';
import { useBranches } from '../../../he-thong/chi-nhanh/hooks/use-chi-nhanh';
import {
  docFarmAn,
  dungBangKeHoachNhanSu,
  ghepBanNhap,
  homNayYmd,
  laNgayYmdHopLe,
  locDongNhapThayDoi,
  locNhaSoChe,
  suaBanNhap,
  trangThaiDong,
  type BanNhap,
  type FarmSoCheNguon,
  type KeHoachNhanSuDong,
  type ONhap,
} from '../core/ke-hoach-nhan-su';
import {
  useChotKeHoachNhanSu,
  useKeHoachNhanSuNgay,
  useKeHoachNhanSuQuyen,
  useKeHoachNhanSuViewScope,
  useLuuKeHoachNhanSu,
  useMoChotKeHoachNhanSu,
} from '../hooks/use-ke-hoach-nhan-su';
import QuanLyFarmDrawer from './QuanLyFarmDrawer';
import BangKeHoach from './ke-hoach-nhan-su/BangKeHoach';
import CaiDatKyVongDialog from './ke-hoach-nhan-su/CaiDatKyVongDialog';
import TheKeHoachMobile from './ke-hoach-nhan-su/TheKeHoachMobile';
import ToolbarKeHoach, { NutLuuChot, type NutLuuChotProps } from './ke-hoach-nhan-su/ToolbarKeHoach';

const FARM_AN_STORAGE_KEY = 'erp.ke-hoach-nhan-su.farm-an';
const NHAP_RONG: BanNhap = {};

function docFarmAnDaLuu(): string[] {
  try {
    return docFarmAn(localStorage.getItem(FARM_AN_STORAGE_KEY));
  } catch {
    return [];
  }
}

/** Tab Kế hoạch nhân sự sơ chế: farm nhập số trong ngày, người có quyền Duyệt kiểm tra rồi chốt từng farm. */
const KeHoachNhanSuTab: React.FC = () => {
  const { t } = useTranslation();
  const quyen = useKeHoachNhanSuQuyen();
  const confirm = useConfirmStore((s) => s.confirm);
  const isMobile = useIsMobile(640);
  const [farmAn, setFarmAn] = useState<string[]>(docFarmAnDaLuu);
  const [moQuanLyFarm, setMoQuanLyFarm] = useState(false);
  const [moCongThuc, setMoCongThuc] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const ngayParam = searchParams.get('ngay');
  const ngay = laNgayYmdHopLe(ngayParam) ? ngayParam : homNayYmd();

  const viewScope = useKeHoachNhanSuViewScope();
  const { data: branches = [], isLoading: dangTaiChiNhanh } = useBranches();
  const farmsTrongPhamVi = useMemo(() => {
    const allowed = new Set(viewScope.allowedBranchIds.map(String));
    return branches.filter((b) => viewScope.viewAll || allowed.has(String(b.id)));
  }, [branches, viewScope.viewAll, viewScope.allowedBranchIds]);
  const nhaSoChe = useMemo<FarmSoCheNguon[]>(() => {
    const nguon = farmsTrongPhamVi.map((b) => ({
      id: String(b.id),
      ten: b.ten_chi_nhanh,
      co_so_che: b.co_so_che,
      trang_thai: b.trang_thai,
    }));
    const giu = new Set(locNhaSoChe(nguon, { viewAll: true, allowedIds: [], anIds: [] }).map((f) => f.id));
    return nguon.filter((f) => giu.has(f.id));
  }, [farmsTrongPhamVi]);

  const dangChuanBi = quyen.isLoading || viewScope.isLoading || dangTaiChiNhanh;
  const idsNhaSoChe = useMemo(() => nhaSoChe.map((n) => n.id), [nhaSoChe]);
  const duLieu = useKeHoachNhanSuNgay(ngay, idsNhaSoChe, !dangChuanBi && nhaSoChe.length > 0);
  const data = duLieu.data;

  // Nháp chỉ giữ ô đang sửa, đặt lên số mới nhất từ server — farm khác nhập xong là thấy ngay, không bị đè.
  const [nhap, setNhap] = useState<{ ngay: string; ban: BanNhap }>({ ngay, ban: NHAP_RONG });
  const ban = nhap.ngay === ngay ? nhap.ban : NHAP_RONG;
  const daLuu = useMemo(
    () =>
      data
        ? dungBangKeHoachNhanSu(nhaSoChe, data.duThu, data.bcsc, data.nhap, data.nsThucTe, { ngay, mocs: data.mocKyVong })
        : [],
    [data, nhaSoChe, ngay]
  );
  const tatCaDong = useMemo(() => ghepBanNhap(daLuu, ban), [daLuu, ban]);
  const dong = useMemo(() => {
    const an = new Set(farmAn);
    const hien = tatCaDong.filter((d) => !an.has(d.id_chi_nhanh));
    // Mọi farm trong phạm vi đều bị ẩn (lựa chọn cũ) → coi như chưa lọc.
    return hien.length > 0 ? hien : tatCaDong;
  }, [tatCaDong, farmAn]);
  const rowsCanLuu = useMemo(() => locDongNhapThayDoi(tatCaDong, data?.nhap ?? []), [tatCaDong, data?.nhap]);
  const coThayDoi = rowsCanLuu.length > 0;
  const chotDuoc = dong.filter((d) => trangThaiDong(d) === 'da_nhap');
  const chuaNhap = dong.filter((d) => trangThaiDong(d) === 'chua_nhap');

  const luu = useLuuKeHoachNhanSu();
  const chot = useChotKeHoachNhanSu();
  const moChot = useMoChotKeHoachNhanSu();

  const doiNgay = (next: string) => {
    if (!laNgayYmdHopLe(next) || next === ngay) return;
    const ap = () =>
      setSearchParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.set('ngay', next);
          return p;
        },
        { replace: true }
      );
    if (!coThayDoi) {
      ap();
      return;
    }
    confirm({
      title: t('thuHoach.keHoachNhanSu.boThayDoiTitle'),
      message: t('thuHoach.keHoachNhanSu.boThayDoiMessage'),
      variant: 'warning',
      confirmText: t('common.discard'),
      cancelText: t('common.cancel'),
      onConfirm: () => {
        setNhap({ ngay: next, ban: NHAP_RONG });
        ap();
      },
    });
  };

  const doiFarmAn = (ids: string[]) => {
    setFarmAn(ids);
    try {
      localStorage.setItem(FARM_AN_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      /* trình duyệt chặn bộ nhớ cục bộ — chỉ mất lựa chọn sau khi tải lại */
    }
  };

  const suaO = (id: string, patch: ONhap) => {
    const goc = daLuu.find((d) => d.id_chi_nhanh === id);
    if (!goc) return;
    setNhap((prev) => ({ ngay, ban: suaBanNhap(prev.ngay === ngay ? prev.ban : NHAP_RONG, goc, patch) }));
  };

  const luuThayDoi = async () => {
    if (!quyen.canNhap || !coThayDoi || luu.isPending) return;
    const daGui = ban;
    try {
      const kq = await luu.mutateAsync({ ngay, rows: rowsCanLuu });
      setNhap((prev) => {
        if (prev.ngay !== ngay) return prev;
        const con = { ...prev.ban };
        // Dòng gõ tiếp trong lúc đang lưu thì giữ lại.
        for (const r of kq) if (con[r.id_chi_nhanh] === daGui[r.id_chi_nhanh]) delete con[r.id_chi_nhanh];
        return { ngay, ban: con };
      });
    } catch {
      /* hook đã hiện toast lỗi */
    }
  };

  const hoiChot = (rows: KeHoachNhanSuDong[], keFarmThieu: boolean) =>
    confirm({
      title: t('thuHoach.keHoachNhanSu.chot.title', { ngay: formatYmdToDisplay(ngay) }),
      message: (
        <div className="space-y-2">
          <p>{t('thuHoach.keHoachNhanSu.chot.message', { ds: rows.map((d) => d.ten_nha_so_che).join(', ') })}</p>
          {keFarmThieu && chuaNhap.length > 0 && (
            <p className="text-amber-600 dark:text-amber-400">
              {t('thuHoach.keHoachNhanSu.chot.conThieu', { ds: chuaNhap.map((d) => d.ten_nha_so_che).join(', ') })}
            </p>
          )}
        </div>
      ),
      confirmText: t('thuHoach.keHoachNhanSu.chot.mot'),
      cancelText: t('common.cancel'),
      onConfirm: () =>
        chot
          .mutateAsync({
            ngay,
            rows: rows.map((d) => ({
              id_chi_nhanh: d.id_chi_nhanh,
              tg_nhap: d.tg_nhap,
              ns_ky_vong_sc: d.he_so_ky_vong ? d.ns_ky_vong_sc : undefined,
            })),
          })
          .catch(() => undefined),
    });

  const hoiMoChot = (d: KeHoachNhanSuDong) =>
    confirm({
      title: t('thuHoach.keHoachNhanSu.chot.moTitle', { ten: d.ten_nha_so_che }),
      message: t('thuHoach.keHoachNhanSu.chot.moMessage'),
      variant: 'warning',
      confirmText: t('thuHoach.keHoachNhanSu.chot.mo'),
      cancelText: t('common.cancel'),
      onConfirm: () => moChot.mutateAsync({ ngay, idChiNhanh: d.id_chi_nhanh }).catch(() => undefined),
    });

  const nutLuuChot: NutLuuChotProps = {
    canNhap: quyen.canNhap,
    canChot: quyen.canChot,
    coThayDoi,
    dangLuu: luu.isPending,
    dangChot: chot.isPending,
    soChotDuoc: chotDuoc.length,
    onLuu: () => void luuThayDoi(),
    onChotTatCa: () => hoiChot(chotDuoc, true),
  };

  const renderBody = () => {
    if (dangChuanBi) return <LoadingSpinnerWithText text={t('thuHoach.loading')} className="py-10" />;
    if (nhaSoChe.length === 0) return <EmptyState title={t('thuHoach.keHoachNhanSu.empty')} />;
    if (duLieu.isError && !data) return <ErrorState onRetry={() => duLieu.refetch()} />;
    if (!data) return <LoadingSpinnerWithText text={t('thuHoach.loading')} className="py-10" />;
    const HienThi = isMobile ? TheKeHoachMobile : BangKeHoach;
    return (
      <>
        <div className="shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="font-medium text-foreground tabular-nums">
            {t('thuHoach.keHoachNhanSu.tomTat', {
              nhap: dong.length - chuaNhap.length,
              chot: dong.length - chuaNhap.length - chotDuoc.length,
              tong: dong.length,
            })}
          </span>
          {coThayDoi && (
            <span className="font-medium text-amber-600 dark:text-amber-400">{t('thuHoach.keHoachNhanSu.coThayDoi')}</span>
          )}
          <span className="hidden sm:inline text-muted-foreground">{t('thuHoach.keHoachNhanSu.hint')}</span>
          <span className="w-full font-medium text-foreground">{t('thuHoach.keHoachNhanSu.gioKyVong')}</span>
        </div>
        <HienThi
          dong={dong}
          canNhap={quyen.canNhap}
          canChot={quyen.canChot}
          khoaNutChot={coThayDoi || chot.isPending || moChot.isPending}
          onSua={suaO}
          onChot={(d) => hoiChot([d], false)}
          onMoChot={hoiMoChot}
        />
      </>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <ToolbarKeHoach
        ngay={ngay}
        onDoiNgay={doiNgay}
        farms={nhaSoChe}
        farmAn={farmAn}
        onDoiFarmAn={doiFarmAn}
        onQuanLyFarm={quyen.canQuanLyFarm ? () => setMoQuanLyFarm(true) : undefined}
        onCongThuc={quyen.canCaiCongThuc ? () => setMoCongThuc(true) : undefined}
        nutLuuChot={nutLuuChot}
      />

      <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto sm:overflow-hidden p-3 sm:p-4">{renderBody()}</div>

      {(quyen.canNhap || quyen.canChot) && (
        <div className="sm:hidden shrink-0 flex gap-2 border-t border-border bg-card px-3 py-2">
          <NutLuuChot {...nutLuuChot} className="flex-1 h-10 rounded-lg" />
        </div>
      )}

      {moCongThuc && <CaiDatKyVongDialog nhaSoChe={nhaSoChe} ngay={ngay} onClose={() => setMoCongThuc(false)} />}

      {moQuanLyFarm && (
        <QuanLyFarmDrawer farms={farmsTrongPhamVi} canCreate canUpdate canDelete onClose={() => setMoQuanLyFarm(false)} />
      )}
    </div>
  );
};

export default KeHoachNhanSuTab;
