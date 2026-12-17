import { db, fetchAllRows } from '../../../../lib/db';
import { getKhoRef } from '../../../kho-van/danh-sach-kho/services/kho-service';
import { BIEN_THE_SO_CHE } from '../../kho-bien-the/bien-the';
import { tongPhieuNhapTheoPhamCap, type DongPhieuNhapThanhPham } from '../core/phieu-nhap-thanh-pham';

/** Danh mục gốc chứa hàng thành phẩm (thùng chuối) trong kho Sơ chế. */
const TEN_DANH_MUC_THANH_PHAM = 'Thành phẩm';

interface DongPhieuNhapRow extends DongPhieuNhapThanhPham {
  id_hang_hoa: number | string | null;
}

/** Hàng hoá kho Sơ chế thuộc danh mục "Thành phẩm" (kể cả danh mục con): id → mô tả ("Thùng 18kg"…). */
async function fetchHangThanhPham(): Promise<Map<string, string | null>> {
  const { data: dm, error: dmErr } = await db
    .from(BIEN_THE_SO_CHE.bang.danhMucHangHoa)
    .select('id')
    .ilike('ten_danh_muc', TEN_DANH_MUC_THANH_PHAM);
  if (dmErr) throw dmErr;
  const dmIds = (dm ?? []).map((r: { id: number }) => r.id);
  if (dmIds.length === 0) return new Map();

  const list = dmIds.join(',');
  const rows = await fetchAllRows<{ id: number; mo_ta: string | null }>((from, to) =>
    db
      .from(BIEN_THE_SO_CHE.bang.hangHoa)
      .select('id, mo_ta')
      .or(`danh_muc_id.in.(${list}),danh_muc_cha_id.in.(${list})`)
      .range(from, to)
  );
  return new Map(rows.map((r) => [String(r.id), r.mo_ta]));
}

/**
 * Tổng số thùng phiếu nhập kho thành phẩm theo phẩm cấp báo cáo — cùng ngày + chi nhánh
 * (kho Sơ chế của chi nhánh, bỏ phiếu "Không duyệt").
 */
export async function fetchPhieuNhapSoLuongByPhamCap(
  ngay: string,
  idChiNhanh: string
): Promise<Record<string, number>> {
  const ngayTrim = ngay?.trim();
  const idTrim = idChiNhanh?.trim();
  if (!ngayTrim || !idTrim) return {};

  const khoIds = (await getKhoRef())
    .filter((k) => k.id_chi_nhanh != null && String(k.id_chi_nhanh) === idTrim)
    .map((k) => Number(k.id))
    .filter((id) => !Number.isNaN(id));

  if (khoIds.length === 0) return {};

  const [hangThanhPham, rows] = await Promise.all([
    fetchHangThanhPham(),
    fetchAllRows<DongPhieuNhapRow>((from, to) =>
      db
        .from(BIEN_THE_SO_CHE.view.phieuKhoChiTietFlat)
        .select('id_hang_hoa, ten_hang_hoa, pham_cap, so_luong')
        .eq('ngay', ngayTrim)
        .eq('loai', 'nhập')
        .neq('trang_thai', 'Không duyệt')
        .in('kho_id', khoIds)
        .range(from, to)
    ),
  ]);

  return tongPhieuNhapTheoPhamCap(
    rows
      .filter((r) => hangThanhPham.has(String(r.id_hang_hoa)))
      .map((r) => ({ ...r, mo_ta: hangThanhPham.get(String(r.id_hang_hoa)) ?? null }))
  );
}
