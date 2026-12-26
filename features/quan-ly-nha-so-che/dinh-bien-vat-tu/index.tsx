import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Scale, Settings } from 'lucide-react';
import TabGroup from '../../../components/ui/TabGroup';
import CaiDatTab from './components/CaiDatTab';
import TheoDoiTab from './components/TheoDoiTab';
import { useDinhBienQuyen } from './hooks/use-dinh-bien';

/** Định biên vật tư — một trang, hai lối vào (/quan-ly-nha-so-che và /mua-hang), chung dữ liệu và quyền. */
const DinhBienVatTuPage: React.FC = () => {
  const { t } = useTranslation();
  const { canAdmin } = useDinhBienQuyen();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'cai-dat' && canAdmin ? 'cai-dat' : 'theo-doi';
  const tabs = useMemo(
    () => [
      { id: 'theo-doi', label: t('dinhBienVatTu.tabs.theoDoi'), icon: Scale },
      { id: 'cai-dat', label: t('dinhBienVatTu.tabs.caiDat'), icon: Settings },
    ],
    [t]
  );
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
    <div className="relative flex h-[calc(100dvh-7.75rem-env(safe-area-inset-bottom,0px))] flex-col md:h-[calc(100dvh-4.5rem)]">
      {canAdmin && (
        <div className="relative z-0 mb-1.5 shrink-0">
          <TabGroup tabs={tabs} activeTab={tab} onChange={doiTab} />
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{tab === 'cai-dat' ? <CaiDatTab /> : <TheoDoiTab />}</div>
    </div>
  );
};

export default DinhBienVatTuPage;
