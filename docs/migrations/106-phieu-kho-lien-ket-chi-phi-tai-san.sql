-- =============================================================================
-- 106-phieu-kho-lien-ket-chi-phi-tai-san.sql — Phiếu xuất kho gắn với phiếu chi phí tài sản
--
-- Phiếu chi phí tài sản (sửa chữa bình chích bắp, bình phun…) tạo được phiếu xuất vật tư ở Kho vận
-- (fp_mh_phieu_kho, loai = 'xuất'). Cột id_chi_phi_tai_san ghi phiếu chi phí nguồn — cùng cách với
-- id_don_dat_hang của phiếu nhập. Xoá phiếu chi phí thì phiếu xuất giữ nguyên, chỉ mất liên kết.
-- Bảng đã có RLS/GRANT + trigger nhật ký; view tồn kho không đổi.
--
-- Chạy lại được. Chạy: bash scripts/db-sql.sh -v ON_ERROR_STOP=1 -f docs/migrations/106-phieu-kho-lien-ket-chi-phi-tai-san.sql
-- =============================================================================

BEGIN;

ALTER TABLE public.fp_mh_phieu_kho
  ADD COLUMN IF NOT EXISTS id_chi_phi_tai_san bigint
  REFERENCES public.fp_ts_chi_phi_tai_san(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_fp_mh_phieu_kho_id_chi_phi_tai_san
  ON public.fp_mh_phieu_kho (id_chi_phi_tai_san)
  WHERE id_chi_phi_tai_san IS NOT NULL;

COMMENT ON COLUMN public.fp_mh_phieu_kho.id_chi_phi_tai_san IS
  'Phiếu chi phí tài sản nguồn (fp_ts_chi_phi_tai_san) — phiếu xuất vật tư để sửa chữa tài sản';

NOTIFY pgrst, 'reload schema';

COMMIT;
