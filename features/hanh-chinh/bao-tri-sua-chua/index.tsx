import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { List, BarChart3, CalendarClock } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import TatCaTab from './components/TatCaTab';
import LichBaoDuongTab from './components/LichBaoDuongTab';
import ThongKeTab from './components/ThongKeTab';

const BaoTriSuaChuaPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const taiSanIdFromQuery = searchParams.get('tai_san_id') ?? undefined;
  // Thông báo nhắc bảo dưỡng mở bằng ?lich=<id>; bấm thông báo khác khi trang đang mở cũng phải nhảy tab.
  const lichId = searchParams.get('lich');
  const [activeTab, setActiveTab] = useState(lichId ? 'lich' : 'all');
  const [prevLichId, setPrevLichId] = useState(lichId);
  if (lichId !== prevLichId) {
    setPrevLichId(lichId);
    if (lichId) setActiveTab('lich');
  }
  const setLichId = useCallback(
    (id: string | null) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id) next.set('lich', id);
          else next.delete('lich');
          return next;
        },
        { replace: true }
      ),
    [setSearchParams]
  );

  const tabs = useMemo(
    () => [
      { id: 'all', label: t('baoTriSuaChua.tabs.all'), icon: List },
      { id: 'lich', label: t('baoTriSuaChua.tabs.lich'), icon: CalendarClock },
      { id: 'stats', label: t('baoTriSuaChua.tabs.stats'), icon: BarChart3 },
    ],
    [t]
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="shrink-0 relative z-0">
        <TabGroup tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {activeTab === 'all' && (
        <div className="flex-1 min-h-0 flex flex-col mt-1.5">
          <TatCaTab defaultTaiSanId={taiSanIdFromQuery} />
        </div>
      )}
      {activeTab === 'lich' && (
        <div className="flex-1 min-h-0 flex flex-col mt-1.5">
          <LichBaoDuongTab lichId={lichId} onLichIdChange={setLichId} />
        </div>
      )}
      {activeTab === 'stats' && (
        <div className="flex-1 min-h-0 flex flex-col mt-1.5">
          <ThongKeTab />
        </div>
      )}
    </div>
  );
};

export default BaoTriSuaChuaPage;
