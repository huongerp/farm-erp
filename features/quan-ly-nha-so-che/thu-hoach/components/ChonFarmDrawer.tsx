import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ListFilter } from 'lucide-react';
import GenericDrawer from '../../../../components/shared/GenericDrawer';
import Button from '../../../../components/ui/Button';
import { DIALOG_SIZE } from '../../../../lib/dialog-sizes';
import type { FarmSoCheNguon } from '../core/ke-hoach-nhan-su';

interface Props {
  /** Farm đang dùng, có sơ chế, trong phạm vi được xem. */
  farms: readonly FarmSoCheNguon[];
  /** Id farm đang bị bỏ chọn. */
  anIds: readonly string[];
  onApply: (anIds: string[]) => void;
  onClose: () => void;
}

/** Chọn farm hiện trong bảng Kế hoạch nhân sự sơ chế (bỏ chọn = ẩn khỏi bảng). */
const ChonFarmDrawer: React.FC<Props> = ({ farms, anIds, onApply, onClose }) => {
  const { t } = useTranslation();
  const [an, setAn] = useState<Set<string>>(() => new Set(anIds.map(String)));
  const coChon = (id: string) => !an.has(id);
  const soChon = farms.filter((f) => coChon(String(f.id))).length;

  const datChon = (id: string, chon: boolean) => {
    setAn((prev) => {
      const next = new Set(prev);
      if (chon) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <GenericDrawer
      title={t('thuHoach.keHoachNhanSu.chonFarm.title')}
      subtitle={t('thuHoach.keHoachNhanSu.chonFarm.subtitle')}
      icon={<ListFilter size={20} />}
      variant="modal"
      maxWidthClass={DIALOG_SIZE.COMPACT}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => onApply([...an])}>
            {t('thuHoach.keHoachNhanSu.chonFarm.apply')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {t('thuHoach.keHoachNhanSu.chonFarm.daChon', { count: soChon, total: farms.length })}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setAn(new Set())} disabled={soChon === farms.length}>
              {t('thuHoach.keHoachNhanSu.chonFarm.chonTatCa')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAn(new Set(farms.map((f) => String(f.id))))}
              disabled={soChon === 0}
            >
              {t('thuHoach.keHoachNhanSu.chonFarm.boChonTatCa')}
            </Button>
          </div>
        </div>

        {farms.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            {t('thuHoach.keHoachNhanSu.chonFarm.khongCoFarm')}
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border rounded-lg border border-border overflow-hidden">
            {farms.map((f) => {
              const id = String(f.id);
              return (
                <label
                  key={id}
                  className="flex items-center gap-3 px-3 py-3 min-h-[44px] cursor-pointer hover:bg-muted/40 transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={coChon(id)}
                    onChange={(e) => datChon(id, e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-primary cursor-pointer"
                  />
                  <span className="text-sm font-medium text-foreground truncate">{f.ten}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </GenericDrawer>
  );
};

export default ChonFarmDrawer;
