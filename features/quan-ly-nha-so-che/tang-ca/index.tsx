import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { CalendarRange, ClipboardList, Hourglass, LayoutGrid, Utensils } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import BaoCaoTuanTab from './components/BaoCaoTuanTab';
import ChoChuoiTab from './components/ChoChuoiTab';
import PhieuOtTab from './components/PhieuOtTab';
import TongHopFarmTab from './components/TongHopFarmTab';
import SuatComThangTab from './components/SuatComThangTab';

const TABS = ['phieu', 'cho-chuoi', 'tong-hop', 'bao-cao-tuan', 'suat-com'] as const;
type TabId = (typeof TABS)[number];

/**
 * Module «Tăng ca» (Quản lý nhà sơ chế, migration 138):
 * Phiếu đăng ký OT · Chờ chuối (giờ chờ được duyệt thì trừ, migration 162) · Tổng hợp các farm theo ngày · Báo cáo tuần theo farm · Suất cơm tháng.
 * Tab nằm trên URL (`?tab=`) để liên kết chéo (bấm ô suất cơm → mở phiếu ngày đó).
 */
const TangCaModule: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get('tab');
  const tab: TabId = (TABS as readonly string[]).includes(raw ?? '') ? (raw as TabId) : 'phieu';

  const doiTab = (id: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('tab', id);
        return p;
      },
      { replace: true }
    );

  return (
    <div className="flex flex-col gap-3 h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <TabGroup
        className="shrink-0"
        activeTab={tab}
        onChange={doiTab}
        tabs={[
          { id: 'phieu', label: t('tangCa.tab.phieu'), icon: ClipboardList },
          { id: 'cho-chuoi', label: t('tangCa.tab.choChuoi'), icon: Hourglass },
          { id: 'tong-hop', label: t('tangCa.tab.tongHop'), icon: LayoutGrid },
          { id: 'bao-cao-tuan', label: t('tangCa.tab.baoCaoTuan'), icon: CalendarRange },
          { id: 'suat-com', label: t('tangCa.tab.suatCom'), icon: Utensils },
        ]}
      />
      <div className="flex-1 min-h-0 flex flex-col">
        {tab === 'phieu' && <PhieuOtTab />}
        {tab === 'cho-chuoi' && <ChoChuoiTab />}
        {tab === 'tong-hop' && <TongHopFarmTab />}
        {tab === 'bao-cao-tuan' && <BaoCaoTuanTab />}
        {tab === 'suat-com' && <SuatComThangTab />}
      </div>
    </div>
  );
};

export default TangCaModule;
