import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ImportColumn,
  ImportErrorRow,
  ImportReferenceSheet,
  ImportSampleRow,
  ImportSummary,
} from '../../../../lib/import-types';
import { PHAN_LOAI_CHUAN } from '../core/constants';
import { DMKT_TRANG_THAI_OPTIONS, planDanhMucKeToanImport } from '../utils/import-danh-muc-ke-toan';
import { useImportDanhMucKeToan } from './use-danh-muc-ke-toan';

/** Wiring Import Excel danh mục kế toán. Bố cục file mẫu do `lib/import-template.ts` dựng. */
export function useDanhMucKeToanImport() {
  const { t } = useTranslation();
  const [showImport, setShowImport] = useState(false);
  const [importErrors, setImportErrors] = useState<ImportErrorRow[]>([]);
  const importMutation = useImportDanhMucKeToan();

  const importColumns = useMemo<ImportColumn[]>(
    () => [
      { key: 'ma_dm', label: t('danhMucKeToan.form.code'), hint: t('danhMucKeToan.import.hintMa') },
      { key: 'ten', label: t('danhMucKeToan.form.name'), required: true, hint: t('danhMucKeToan.import.hintTen') },
      { key: 'phan_loai', label: t('danhMucKeToan.form.phanLoai'), hint: t('danhMucKeToan.import.hintPhanLoai') },
      { key: 'thu_tu', label: t('danhMucKeToan.detail.order'), hint: t('danhMucKeToan.import.hintThuTu') },
      { key: 'trang_thai', label: t('common.status'), hint: t('danhMucKeToan.import.hintTrangThai') },
      { key: 'mo_ta', label: t('danhMucKeToan.detail.description'), hint: t('danhMucKeToan.import.hintTuyChon') },
    ],
    [t]
  );

  const sampleRows = useMemo<ImportSampleRow[]>(
    () => [
      ['DMKT-01', t('danhMucKeToan.import.exampleTen1'), PHAN_LOAI_CHUAN[2], 1, DMKT_TRANG_THAI_OPTIONS[0].value, ''],
      ['', t('danhMucKeToan.import.exampleTen2'), PHAN_LOAI_CHUAN[2], 2, '', ''],
    ],
    [t]
  );

  const referenceSheets = useMemo<ImportReferenceSheet[]>(
    () => [
      {
        name: t('danhMucKeToan.import.sheetPhanLoai'),
        headers: [t('danhMucKeToan.form.phanLoai')],
        data: PHAN_LOAI_CHUAN.map((p) => [p]),
      },
      {
        name: t('danhMucKeToan.import.sheetTrangThai'),
        headers: [t('common.status')],
        data: DMKT_TRANG_THAI_OPTIONS.map((o) => [o.value]),
      },
    ],
    [t]
  );

  const handleImport = useCallback(
    async (rows: Record<string, unknown>[]): Promise<ImportSummary> => {
      setImportErrors([]);
      const plan = planDanhMucKeToanImport(rows);
      const result =
        plan.toCreate.length > 0 ? await importMutation.mutateAsync(plan.toCreate) : { created: 0, errors: [] };
      setImportErrors([...plan.errors, ...result.errors].sort((a, b) => a.row - b.row));
      return { created: result.created, updated: 0 };
    },
    [importMutation]
  );

  return {
    showImport,
    openImport: () => setShowImport(true),
    closeImport: () => {
      setShowImport(false);
      setImportErrors([]);
    },
    importColumns,
    sampleRows,
    referenceSheets,
    importErrors,
    handleImport,
    templateFileName: t('danhMucKeToan.importTemplateName'),
  };
}
