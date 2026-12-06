#!/usr/bin/env bash
# Lưu trữ nhật ký thay đổi cũ: xuất dòng fp_var_nhat_ky_thay_doi cũ hơn N tháng (mặc định 12,
# Công chốt 06/12/2026) ra backup/nhat-ky-truoc-<mốc>.csv.gz, đếm khớp rồi mới xoá khỏi DB.
#
# Dùng: bash scripts/nhat-ky-luu-tru.sh            # giữ 12 tháng
#       bash scripts/nhat-ky-luu-tru.sh 18         # giữ 18 tháng
#       bash scripts/nhat-ky-luu-tru.sh 12 --thu   # chỉ đếm, không xuất / không xoá
#
# File xuất chứa dữ liệu thật (dòng bị xoá, người làm) — backup/ đã gitignore, KHÔNG commit / gửi đi.
# Cần khôi phục: giải nén rồi `\copy fp_var_nhat_ky_thay_doi FROM 'file.csv' CSV HEADER` (id giữ nguyên).
set -euo pipefail
cd "$(dirname "$0")/.."

SO_THANG="${1:-12}"
CHE_DO="${2:-}"
if ! [[ "$SO_THANG" =~ ^[0-9]+$ ]] || (( SO_THANG < 6 )); then
  echo "Số tháng phải là số nguyên >= 6 (nhận: $SO_THANG)" >&2
  exit 1
fi

SQL=(bash scripts/db-sql.sh -At)

# Chốt mốc thời gian một lần, mọi bước sau dùng cùng giá trị.
MOC=$("${SQL[@]}" -c "SELECT to_char(date_trunc('day', now() - interval '$SO_THANG months'), 'YYYY-MM-DD')")
SO_DONG=$("${SQL[@]}" -c "SELECT count(*) FROM public.fp_var_nhat_ky_thay_doi WHERE thoi_diem < '$MOC'::date")
echo "Mốc: trước $MOC (giữ $SO_THANG tháng) — $SO_DONG dòng cần lưu trữ."

if [[ "$SO_DONG" == "0" ]]; then
  echo "Không có gì để làm."
  exit 0
fi
if [[ "$CHE_DO" == "--thu" ]]; then
  echo "Chế độ thử: không xuất, không xoá."
  exit 0
fi

mkdir -p backup
FILE="backup/nhat-ky-truoc-$MOC.csv.gz"
if [[ -e "$FILE" ]]; then
  echo "Đã có $FILE — đổi tên/di chuyển file cũ trước khi chạy lại." >&2
  exit 1
fi

echo "Xuất ra $FILE…"
"${SQL[@]}" -c "\\copy (SELECT * FROM public.fp_var_nhat_ky_thay_doi WHERE thoi_diem < '$MOC'::date ORDER BY id) TO STDOUT WITH (FORMAT csv, HEADER)" \
  | gzip -9 > "$FILE"
gzip -t "$FILE"

# Đếm bằng trình đọc CSV (jsonb có thể chứa xuống dòng nên không đếm theo dòng văn bản).
SO_XUAT=$(gzip -dc "$FILE" | python3 -c 'import csv,sys; csv.field_size_limit(sys.maxsize); r=csv.reader(sys.stdin); next(r); print(sum(1 for _ in r))')
if [[ "$SO_XUAT" != "$SO_DONG" ]]; then
  echo "Số dòng xuất ($SO_XUAT) khác số dòng trong DB ($SO_DONG) — KHÔNG xoá. Kiểm tra $FILE." >&2
  exit 1
fi
echo "Đã xuất đủ $SO_XUAT dòng ($(du -h "$FILE" | cut -f1))."

DA_XOA=$("${SQL[@]}" -c "WITH x AS (DELETE FROM public.fp_var_nhat_ky_thay_doi WHERE thoi_diem < '$MOC'::date RETURNING 1) SELECT count(*) FROM x")
echo "Đã xoá $DA_XOA dòng khỏi DB."
"${SQL[@]}" -c "VACUUM (ANALYZE) public.fp_var_nhat_ky_thay_doi" >/dev/null
echo "Xong. Giữ $FILE ở nơi an toàn."
