/** Trang in phiếu đăng ký & xác nhận OT — route /quan-ly-nha-so-che/tang-ca/preview/:id */
import React from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PhieuInPage from '../../../components/shared/phieu-in/PhieuInPage';
import { useDauChim } from '../../../components/shared/phieu-in/use-dau-chim';
import { usePhieuOtById, useThucTePhieuOt } from './hooks/use-phieu-ot';
import PhieuOtPreviewContent from './components/preview/PhieuOtPreviewContent';
import { MAC_DINH_IN_PHIEU_OT, MAU_IN_PHIEU_OT } from './components/preview/mac-dinh-in';
import { formatYmdToDisplay } from '../../../lib/utils';

const PhieuOtPreviewPage: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = usePhieuOtById(id ?? null);
  const thucTe = useThucTePhieuOt(data?.id_chi_nhanh ?? null, data?.ngay ?? null);
  const dauChim = useDauChim(data?.trang_thai);

  const loi = isError
    ? (error?.message ?? t('tangCa.preview.notFound'))
    : !isLoading && !data
      ? t('tangCa.preview.notFound')
      : null;

  return (
    <PhieuInPage
      title={data ? `${t('tangCa.preview.title')} - ${formatYmdToDisplay(data.ngay)}` : t('tangCa.preview.title')}
      mauKey={MAU_IN_PHIEU_OT}
      dauChim={dauChim}
      duongDanGoc={id ? `/quan-ly-nha-so-che/tang-ca/preview/${id}` : null}
      macDinh={MAC_DINH_IN_PHIEU_OT}
      tenFile={data ? `Phieu-OT-${data.ten_chi_nhanh ?? ''}-${data.ngay}` : `Phieu-OT-${id ?? ''}`}
      duongDanVe="/quan-ly-nha-so-che/tang-ca"
      isLoading={isLoading || thucTe.isLoading}
      loi={loi}
      onRetry={isError ? () => void refetch() : undefined}
    >
      {data && <PhieuOtPreviewContent phieu={data} thucTe={thucTe} />}
    </PhieuInPage>
  );
};

export default PhieuOtPreviewPage;
