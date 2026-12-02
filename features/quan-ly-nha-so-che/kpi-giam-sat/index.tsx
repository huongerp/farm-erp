import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { BookX, ClipboardCheck, Settings, UsersRound } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import BangKpiTab from './components/BangKpiTab';
import PhanCongTab from './components/PhanCongTab';
import NhatKyLoiTab from './components/NhatKyLoiTab';
import CaiDatTab from './components/CaiDatTab';
import { useKpiGsPermissions } from './hooks/use-kpi-giam-sat';

const TAB_IDS = ['bang-kpi', 'phan-cong', 'nhat-ky-loi', 'cai-dat'] as const;
type TabId = (typeof TAB_IDS)[number];

const KpiGiamSatPage: React.FC = () => {
  const { t } = useTranslation();
  const perm = useKpiGsPermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const hopLe = (id: string | null): id is TabId => TAB_IDS.includes(id as TabId) && (id !== 'cai-dat' || perm.canAdmin);
  const tabFromUrl = searchParams.get('tab');
  const [chon, setChon] = useState<TabId>(() => (hopLe(tabFromUrl) ? tabFromUrl : 'bang-kpi'));
  // Tab trên URL đổi (back/forward, link) → đồng bộ tab đang mở, điều chỉnh ngay lúc render.
  const [prevTabFromUrl, setPrevTabFromUrl] = useState(tabFromUrl);
  if (tabFromUrl !== prevTabFromUrl) {
    setPrevTabFromUrl(tabFromUrl);
    if (hopLe(tabFromUrl)) setChon(tabFromUrl);
  }
  const activeTab: TabId = chon === 'cai-dat' && !perm.canAdmin && !perm.isLoading ? 'bang-kpi' : chon;

  const handleTabChange = (id: string) => {
    if (!hopLe(id)) return;
    setChon(id);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', id);
        return next;
      },
      { replace: true }
    );
  };

  const tabs = useMemo(
    () => [
      { id: 'bang-kpi', label: t('kpiGiamSat.tabs.bangKpi'), icon: ClipboardCheck },
      { id: 'phan-cong', label: t('kpiGiamSat.tabs.phanCong'), icon: UsersRound },
      { id: 'nhat-ky-loi', label: t('kpiGiamSat.tabs.nhatKyLoi'), icon: BookX },
      ...(perm.canAdmin ? [{ id: 'cai-dat', label: t('kpiGiamSat.tabs.caiDat'), icon: Settings }] : []),
    ],
    [t, perm.canAdmin]
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="shrink-0 relative z-0">
        <TabGroup tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />
      </div>
      <div className="flex-1 min-h-0 flex flex-col mt-1.5">
        {activeTab === 'bang-kpi' && <BangKpiTab />}
        {activeTab === 'phan-cong' && <PhanCongTab />}
        {activeTab === 'nhat-ky-loi' && <NhatKyLoiTab />}
        {activeTab === 'cai-dat' && <CaiDatTab />}
      </div>
    </div>
  );
};

export default KpiGiamSatPage;
