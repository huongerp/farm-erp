/**
 * Mẫu buồng cân (chỉ đọc): bảng tóm tắt theo màu dây (Detail phiếu, Detail tổng ngày) và bảng từng buồng.
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import SubTable, { type SubTableColumn } from '../../../../components/shared/sub-table/SubTable';
import { formatNumberVN } from '../../../../lib/utils';
import type { FarmDgdvMauBuong, VarMauDay } from '../core/types';
import { nhanKhoang, tomTatMauBuong, type KhoangSo, type TomTatMauBuong } from '../core/mau-buong';
import { ChipDay } from './ChipDay';

interface Props {
  ds: FarmDgdvMauBuong[];
  mauTheoId: ReadonlyMap<string, VarMauDay>;
}

const ChipMau: React.FC<{ r: { id_mau_1: string | null; id_mau_2: string | null }; mauTheoId: Props['mauTheoId'] }> = ({ r, mauTheoId }) => (
  <ChipDay cot={{ id_mau_1: r.id_mau_1 ?? '', id_mau_2: r.id_mau_2, xe_doi: false }} mauTheoId={mauTheoId} />
);

export const TomTatMauBuongTable: React.FC<Props> = ({ ds, mauTheoId }) => {
  const { t } = useTranslation();
  const columns: SubTableColumn[] = [
    { id: 'mau', label: t('danhGiaDauVao.mauBuong.mauDay'), width: 150, minWidth: 110, sticky: true, mobile: 'title' },
    { id: 'so_buong', label: t('danhGiaDauVao.tongHop.soBuongNgan'), width: 90, minWidth: 70, align: 'right' },
    { id: 'so_ky', label: t('danhGiaDauVao.mauBuong.soKy'), width: 160, minWidth: 90, align: 'right' },
    { id: 'so_nai', label: t('danhGiaDauVao.mauBuong.soNai'), width: 140, minWidth: 90, align: 'right' },
    { id: 'size_dau', label: t('danhGiaDauVao.mauBuong.sizeDau'), width: 150, minWidth: 90, align: 'right' },
    { id: 'size_cuoi', label: t('danhGiaDauVao.mauBuong.sizeCuoi'), width: 150, minWidth: 90, align: 'right' },
  ];
  const so = (k: KhoangSo | null) => <span className="text-sm tabular-nums">{nhanKhoang(k, formatNumberVN, t('danhGiaDauVao.mauBuong.tb'))}</span>;
  const renderCell = (col: string, r: TomTatMauBuong) => {
    switch (col) {
      case 'mau':
        return <ChipMau r={r} mauTheoId={mauTheoId} />;
      case 'so_buong':
        return <span className="text-sm tabular-nums">{formatNumberVN(r.soBuong)}</span>;
      case 'so_ky':
        return so(r.soKy);
      case 'so_nai':
        return so(r.soNai);
      case 'size_dau':
        return so(r.sizeDau);
      default:
        return so(r.sizeCuoi);
    }
  };
  return (
    <SubTable
      tableKey="danh-gia-dau-vao.mau-buong-tom-tat"
      columns={columns}
      rows={tomTatMauBuong(ds)}
      keyExtractor={(r) => r.khoa || 'khong-mau'}
      renderCell={renderCell}
      showIndex={false}
    />
  );
};

export const MauBuongTable: React.FC<Props> = ({ ds, mauTheoId }) => {
  const { t } = useTranslation();
  const columns: SubTableColumn[] = [
    { id: 'lo', label: t('danhGiaDauVao.form.lo'), width: 130, minWidth: 90, sticky: true, mobile: 'title' },
    { id: 'mau', label: t('danhGiaDauVao.mauBuong.mauDay'), width: 150, minWidth: 110, mobile: 'badge' },
    { id: 'so_ky', label: t('danhGiaDauVao.mauBuong.soKy'), width: 100, minWidth: 80, align: 'right' },
    { id: 'so_nai', label: t('danhGiaDauVao.mauBuong.soNai'), width: 100, minWidth: 80, align: 'right' },
    { id: 'size_dau', label: t('danhGiaDauVao.mauBuong.sizeDau'), width: 100, minWidth: 80, align: 'right' },
    { id: 'size_cuoi', label: t('danhGiaDauVao.mauBuong.sizeCuoi'), width: 100, minWidth: 80, align: 'right' },
  ];
  const renderCell = (col: string, r: FarmDgdvMauBuong) => {
    if (col === 'lo') return <span className="text-sm font-medium">{r.ten_lo ?? '—'}</span>;
    if (col === 'mau') return <ChipMau r={r} mauTheoId={mauTheoId} />;
    const n = r[col as 'so_ky' | 'so_nai' | 'size_dau' | 'size_cuoi'];
    return <span className="text-sm tabular-nums">{n == null ? '—' : formatNumberVN(n)}</span>;
  };
  return (
    <SubTable
      tableKey="danh-gia-dau-vao.mau-buong"
      columns={columns}
      rows={ds}
      keyExtractor={(r) => r.id}
      renderCell={renderCell}
      maxHeight="320px"
    />
  );
};
