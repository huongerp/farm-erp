import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, BarChart3, FileSpreadsheet, Gauge, Settings } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import { useModulePermissionFromContext } from '../../../components/shared/ModulePermissionGuard';
import VuViecTab from './components/VuViecTab';
import ChiTietLoiTab from './components/ChiTietLoiTab';
import KpiFarmTab from './components/KpiFarmTab';
import ThongKeTab from './components/ThongKeTab';
import CaiDatDialog from './components/CaiDatDialog';

const VALID_TABS = ['vu-viec', 'chi-tiet-loi', 'kpi-farm', 'thong-ke'] as const;
type TabId = (typeof VALID_TABS)[number];

const PhanAnhKhachHangPage: React.FC = () => {
  const { t } = useTranslation();
  const { canAdmin } = useModulePermissionFromContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    VALID_TABS.includes(tabFromUrl as TabId) ? (tabFromUrl as TabId) : 'vu-viec'
  );
  // Tab trên URL đổi (back/forward, link) → đồng bộ tab đang mở, điều chỉnh ngay lúc render.
  const [prevTabFromUrl, setPrevTabFromUrl] = useState(tabFromUrl);
  if (tabFromUrl !== prevTabFromUrl) {
    setPrevTabFromUrl(tabFromUrl);
    if (VALID_TABS.includes(tabFromUrl as TabId)) setActiveTab(tabFromUrl as TabId);
  }
  const [showCaiDat, setShowCaiDat] = useState(false);

  const handleTabChange = (id: string) => {
    if (VALID_TABS.includes(id as TabId)) {
      setActiveTab(id as TabId);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', id);
        return next;
      });
    }
  };

  const tabs = useMemo(
    () => [
      { id: 'vu-viec', label: t('phanAnhKhachHang.tabs.vuViec'), icon: AlertTriangle },
      { id: 'chi-tiet-loi', label: t('phanAnhKhachHang.tabs.chiTietLoi'), icon: FileSpreadsheet },
      { id: 'kpi-farm', label: t('phanAnhKhachHang.tabs.kpiFarm'), icon: Gauge },
      { id: 'thong-ke', label: t('phanAnhKhachHang.tabs.thongKe'), icon: BarChart3 },
    ],
    [t]
  );

  const khungThongKe = 'flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card shadow-sm overflow-hidden';

  return (
    <div className="flex flex-col h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-4.5rem)] relative">
      <div className="shrink-0 relative z-0 flex items-center justify-between gap-2">
        <TabGroup tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />
        {canAdmin && (
          <button
            type="button"
            onClick={() => setShowCaiDat(true)}
            aria-label={t('phanAnhKhachHang.caiDat.nut')}
            className="h-10 sm:h-8 px-3 flex items-center gap-1.5 rounded-lg border border-border bg-background text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all active:scale-[0.98]"
          >
            <Settings size={14} />
            <span className="hidden sm:inline">{t('phanAnhKhachHang.caiDat.nut')}</span>
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 flex flex-col mt-1.5">
        {activeTab === 'vu-viec' && <VuViecTab />}
        {activeTab === 'chi-tiet-loi' && <ChiTietLoiTab />}
        {activeTab === 'kpi-farm' && (
          <div className={khungThongKe}>
            <KpiFarmTab />
          </div>
        )}
        {activeTab === 'thong-ke' && (
          <div className={khungThongKe}>
            <ThongKeTab />
          </div>
        )}
      </div>

      {showCaiDat && canAdmin && <CaiDatDialog onClose={() => setShowCaiDat(false)} />}
    </div>
  );
};

export default PhanAnhKhachHangPage;
