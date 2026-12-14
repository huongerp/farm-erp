import React, { useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import Combobox from '../../../../components/ui/Combobox';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import Textarea from '../../../../components/ui/Textarea';
import { useGiamSatOptions, useNhaSoCheOptions } from '../../kpi-giam-sat/hooks/use-kpi-giam-sat';
import { taoChecklistTuDanhMuc, tongHopChecklist, type ChecklistItem } from '../core/checklist';
import type { HinhThucAudit, LuotAudit } from '../core/kpi-audit';
import { checklistFormSchema, luotAuditFormSchema } from '../core/schema';
import type { LuotAuditInput } from '../core/types';
import { useKpiAuditPermissions, useLuuLuot, useNhanVienAuditList, useTieuChiAudit } from '../hooks/use-kpi-audit';
import ChecklistAuditKhoi from './ChecklistAuditKhoi';

interface Props {
  /** Có `luot` = sửa; không có = thêm mới. */
  luot?: LuotAudit | null;
  /** NV đang lọc ở nhật ký (rỗng = tất cả). */
  idNhanVienMacDinh: string;
  ngayMacDinh: string;
  onClose: () => void;
}

const hien = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', ','));

const Tick: React.FC<{ label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }> = ({ label, checked, disabled, onChange }) => (
  <label className="flex items-start gap-2 text-sm">
    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}</span>
  </label>
);

/** Form thêm / sửa 1 lượt audit. Qua portal (mở được cả trong vùng có transform). Khối «Tái kiểm» chỉ hiện với quản lý. */
const LuotAuditFormDialog: React.FC<Props> = ({ luot, idNhanVienMacDinh, ngayMacDinh, onClose }) => {
  const { t } = useTranslation();
  const formId = useId();
  const perm = useKpiAuditPermissions();
  const nvQ = useNhanVienAuditList();
  const nvTatCa = useGiamSatOptions();
  const cn = useNhaSoCheOptions(true);
  const luuM = useLuuLuot(onClose);
  const tcQ = useTieuChiAudit();

  const [ngay, setNgay] = useState(luot?.ngay ?? ngayMacDinh);
  const [idNhanVien, setIdNhanVien] = useState(luot?.idNhanVien ?? (perm.quanLy ? idNhanVienMacDinh : (perm.currentEmployeeId ?? '')));
  const [idChiNhanh, setIdChiNhanh] = useState(luot?.idChiNhanh ?? '');
  const [hinhThuc, setHinhThuc] = useState<HinhThucAudit>(luot?.hinhThuc ?? 'dinh_ky');
  const [diemAudit, setDiemAudit] = useState(hien(luot?.diemAudit));
  const [du20Muc, setDu20Muc] = useState(luot?.du20Muc ?? true);
  const [guiBc, setGuiBc] = useState(luot?.guiBcDungHan ?? true);
  const [soLoi, setSoLoi] = useState(String(luot?.soLoi ?? 0));
  const [soBangChung, setSoBangChung] = useState(String(luot?.soLoiCoBangChung ?? 0));
  const [soDongHan, setSoDongHan] = useState(String(luot?.soLoiDongDungHan ?? 0));
  const [soLap, setSoLap] = useState(String(luot?.soLoiLapLai ?? 0));
  const [ghiChu, setGhiChu] = useState(luot?.ghiChu ?? '');
  const [diemTaiKiem, setDiemTaiKiem] = useState(hien(luot?.diemTaiKiem));
  const [boSot, setBoSot] = useState(luot?.boSotLoiNghiemTrong ?? false);
  const [loi, setLoi] = useState<Record<string, string>>({});

  // Checklist: sửa lượt dùng ảnh chụp đã lưu; lượt mới chụp từ danh mục đang dùng.
  // Lượt cũ (checklist rỗng) hoặc danh mục chưa có tiêu chí → giữ nhập tay như trước.
  const snapshotMacDinh = useMemo(() => (luot || !tcQ.data ? null : taoChecklistTuDanhMuc(tcQ.data)), [luot, tcQ.data]);
  const [checklistSua, setChecklistSua] = useState<ChecklistItem[] | null>(() => (luot?.checklist?.length ? luot.checklist : null));
  const checklist = checklistSua ?? snapshotMacDinh;
  const setChecklist = setChecklistSua;
  const [loiChecklist, setLoiChecklist] = useState<Record<string, string>>({});

  const coChecklist = checklist != null && checklist.length > 0;
  const tongHop = useMemo(() => tongHopChecklist(checklist ?? []), [checklist]);

  // Audit viên sửa lượt đã tái kiểm: khoá ngày / cơ sở / điểm audit (DB cũng chặn).
  const khoa = luot != null && luot.diemTaiKiem != null && !perm.quanLy;

  // NV audit đã khai báo lên đầu, sau đó mọi NV đang làm (danh sách NV audit có thể còn trống — lưu lượt đầu sẽ tự thêm).
  const optNv = useMemo(() => {
    const daKhaiBao = new Set(nvQ.ds.map((r) => r.idNhanVien));
    const audit = nvQ.ds.filter((r) => r.dangDung || r.idNhanVien === luot?.idNhanVien).map((r) => ({ value: r.idNhanVien, label: r.hoTen }));
    const khac = nvTatCa.ds.filter((o) => !daKhaiBao.has(o.value)).map((o) => ({ value: o.value, label: o.label }));
    return [...audit, ...khac];
  }, [nvQ.ds, nvTatCa.ds, luot?.idNhanVien]);
  // Cơ sở thuộc phạm vi của NV đó lên đầu.
  const optCoSo = useMemo(() => {
    const phamVi = new Set(nvQ.ds.find((r) => r.idNhanVien === idNhanVien)?.idChiNhanhIds ?? []);
    const moi = cn.ds.map((b) => ({ value: b.id, label: `${b.ma_chi_nhanh} — ${b.ten_chi_nhanh}`, trong: phamVi.has(b.id) }));
    return [...moi.filter((o) => o.trong), ...moi.filter((o) => !o.trong)].map(({ value, label }) => ({ value, label }));
  }, [cn.ds, nvQ.ds, idNhanVien]);
  const optHinhThuc = [
    { value: 'dinh_ky', label: t('kpiAudit.nhatKy.hinhThuc.dinh_ky') },
    { value: 'dot_xuat', label: t('kpiAudit.nhatKy.hinhThuc.dot_xuat') },
  ];

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    // Không đạt bắt buộc mô tả lỗi; thiếu ảnh chỉ cảnh báo (không chặn lưu).
    const loiCl: Record<string, string> = {};
    if (coChecklist && checklist) {
      const kqCl = checklistFormSchema.safeParse(checklist);
      if (!kqCl.success) {
        for (const i of kqCl.error.issues) {
          const id = checklist[Number(i.path[0])]?.idTieuChi;
          if (id && !loiCl[id]) loiCl[id] = i.message;
        }
      }
    }
    setLoiChecklist(loiCl);
    if (Object.keys(loiCl).length > 0) return;

    const r = luotAuditFormSchema.safeParse({
      ngay,
      idNhanVien,
      idChiNhanh,
      hinhThuc,
      diemAudit: coChecklist ? String(tongHop.diem) : diemAudit,
      du20Muc: coChecklist ? tongHop.du20Muc : du20Muc,
      guiBcDungHan: guiBc,
      soLoi: coChecklist ? String(tongHop.soLoi) : soLoi,
      soLoiCoBangChung: coChecklist ? String(tongHop.soLoiCoBangChung) : soBangChung,
      soLoiDongDungHan: soDongHan,
      soLoiLapLai: soLap,
      ghiChu,
      diemTaiKiem: perm.quanLy ? diemTaiKiem : '',
      boSotLoiNghiemTrong: perm.quanLy ? boSot : false,
    });
    if (!r.success) {
      const m: Record<string, string> = {};
      for (const i of r.error.issues) {
        const k = String(i.path[0] ?? '');
        if (k && !m[k]) m[k] = i.message;
      }
      setLoi(m);
      return;
    }
    const d = r.data;
    const themNvAudit = !nvQ.ds.some((x) => x.idNhanVien === d.idNhanVien);
    if (themNvAudit && !perm.canAdmin) {
      setLoi({ idNhanVien: t('kpiAudit.form.nvChuaKhaiBao') });
      return;
    }
    setLoi({});
    const input: LuotAuditInput = {
      id: luot?.id,
      ngay: d.ngay,
      idNhanVien: d.idNhanVien,
      idChiNhanh: d.idChiNhanh,
      hinhThuc: d.hinhThuc,
      diemAudit: d.diemAudit as number,
      du20Muc: d.du20Muc,
      guiBcDungHan: d.guiBcDungHan,
      soLoi: d.soLoi,
      soLoiCoBangChung: d.soLoiCoBangChung,
      soLoiDongDungHan: d.soLoiDongDungHan,
      soLoiLapLai: d.soLoiLapLai,
      ghiChu: d.ghiChu,
      checklist: coChecklist && checklist ? checklist : [],
      ...(perm.quanLy ? { taiKiem: { diemTaiKiem: d.diemTaiKiem, boSotLoiNghiemTrong: d.boSotLoiNghiemTrong } } : {}),
    };
    luuM.mutate({ ...input, themNvAudit });
  };

  return createPortal(
    <GenericDrawer
      variant="modal"
      title={t(luot ? 'kpiAudit.form.suaTieuDe' : 'kpiAudit.form.themTieuDe')}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={luuM.isPending} className="h-10 border border-border sm:h-auto">
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} isLoading={luuM.isPending} className="h-10 sm:h-auto">
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={gui} noValidate>
        {khoa && <p className="m-0 mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{t('kpiAudit.form.daTaiKiemKhoa')}</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input type="date" label={t('kpiAudit.form.ngay')} required value={ngay} disabled={khoa} onChange={(e) => setNgay(e.target.value)} error={loi.ngay} />
          {perm.quanLy && (
            <Combobox label={t('kpiAudit.form.nhanVien')} required options={optNv} value={idNhanVien} placeholder={t('kpiAudit.form.chonNhanVien')} searchPlaceholder={t('common.search')} onChange={(v: string) => setIdNhanVien(v)} error={loi.idNhanVien} />
          )}
          <Combobox label={t('kpiAudit.form.coSo')} required options={optCoSo} value={idChiNhanh} placeholder={t('kpiAudit.form.chonCoSo')} searchPlaceholder={t('common.search')} disabled={khoa} onChange={(v: string) => setIdChiNhanh(v)} error={loi.idChiNhanh} />
          <Select label={t('kpiAudit.form.hinhThuc')} required options={optHinhThuc} value={hinhThuc} onChange={(e) => setHinhThuc(e.target.value as HinhThucAudit)} />
          {coChecklist && checklist && (
            <div className="sm:col-span-2">
              <ChecklistAuditKhoi items={checklist} onChange={setChecklist} khoa={khoa} loi={loiChecklist} />
            </div>
          )}
          <Input
            label={t('kpiAudit.form.diemAudit')}
            required
            inputMode="decimal"
            value={coChecklist ? String(tongHop.diem).replace('.', ',') : diemAudit}
            disabled={khoa || coChecklist}
            onChange={(e) => setDiemAudit(e.target.value)}
            error={loi.diemAudit}
          />
          <div className="flex flex-col justify-end gap-2 pb-1">
            <Tick label={t('kpiAudit.form.du20Muc')} checked={coChecklist ? tongHop.du20Muc : du20Muc} disabled={coChecklist} onChange={setDu20Muc} />
            <Tick label={t('kpiAudit.form.guiBcDungHan')} checked={guiBc} onChange={setGuiBc} />
          </div>
          <Input
            label={t('kpiAudit.form.soLoi')}
            required
            inputMode="numeric"
            value={coChecklist ? String(tongHop.soLoi) : soLoi}
            disabled={coChecklist}
            onChange={(e) => setSoLoi(e.target.value)}
            error={loi.soLoi}
          />
          <Input
            label={t('kpiAudit.form.soLoiCoBangChung')}
            required
            inputMode="numeric"
            value={coChecklist ? String(tongHop.soLoiCoBangChung) : soBangChung}
            disabled={coChecklist}
            onChange={(e) => setSoBangChung(e.target.value)}
            error={loi.soLoiCoBangChung}
          />
          <Input label={t('kpiAudit.form.soLoiDongDungHan')} required inputMode="numeric" value={soDongHan} onChange={(e) => setSoDongHan(e.target.value)} error={loi.soLoiDongDungHan} />
          <Input label={t('kpiAudit.form.soLoiLapLai')} required inputMode="numeric" value={soLap} onChange={(e) => setSoLap(e.target.value)} error={loi.soLoiLapLai} />
          <div className="sm:col-span-2">
            <Textarea label={t('kpiAudit.form.ghiChu')} rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
          </div>
          {perm.quanLy && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-border p-3 sm:col-span-2 sm:grid-cols-2">
              <h4 className="m-0 text-sm font-semibold text-primary sm:col-span-2">{t('kpiAudit.form.taiKiemTieuDe')}</h4>
              <Input label={t('kpiAudit.form.diemTaiKiem')} inputMode="decimal" value={diemTaiKiem} onChange={(e) => setDiemTaiKiem(e.target.value)} error={loi.diemTaiKiem} />
              <div className="flex items-end pb-1">
                <Tick label={t('kpiAudit.form.boSotLoiNghiemTrong')} checked={boSot} onChange={setBoSot} />
              </div>
            </div>
          )}
        </div>
      </form>
    </GenericDrawer>,
    document.body
  );
};

export default LuotAuditFormDialog;
