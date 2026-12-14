import { describe, expect, it } from 'vitest';
import { taoChecklistTuDanhMuc, tongHopChecklist, type ChecklistItem, type TieuChiAudit } from './checklist';

const muc = (p: Partial<ChecklistItem> = {}): ChecklistItem => ({
  idTieuChi: '1',
  nhom: 'Vệ sinh',
  ten: 'Nhà xưởng sạch',
  cachKiem: null,
  trongYeu: false,
  ketQua: 'dat',
  ghiChu: '',
  anh: [],
  ...p,
});

describe('tongHopChecklist', () => {
  it('điểm = Đạt / (Đạt + Không đạt) × 100, N/A loại khỏi mẫu, làm tròn 2 số', () => {
    const kq = tongHopChecklist([
      muc(),
      muc(),
      muc({ ketQua: 'khong_dat', ghiChu: 'Bẩn', anh: ['/media/f/a.jpg'] }),
      muc({ ketQua: 'na' }),
    ]);
    expect(kq.soDat).toBe(2);
    expect(kq.soKhongDat).toBe(1);
    expect(kq.soNa).toBe(1);
    expect(kq.diem).toBe(66.67);
    expect(kq.soLoi).toBe(1);
    expect(kq.soLoiCoBangChung).toBe(1);
    expect(kq.chamHet).toBe(true);
    expect(kq.du20Muc).toBe(true);
  });

  it('chưa chấm hết thì không đủ hạng mục', () => {
    const kq = tongHopChecklist([muc(), muc({ ketQua: null })]);
    expect(kq.soChuaCham).toBe(1);
    expect(kq.chamHet).toBe(false);
    expect(kq.du20Muc).toBe(false);
    expect(kq.diem).toBe(100);
  });

  it('Không đạt thiếu ảnh: không đủ hạng mục, không tính là có bằng chứng', () => {
    const kq = tongHopChecklist([
      muc({ ketQua: 'khong_dat', ghiChu: 'Rệp sáp', anh: [] }),
      muc({ ketQua: 'khong_dat', ghiChu: 'Sai nhiệt', anh: ['/media/f/b.jpg'] }),
    ]);
    expect(kq.diem).toBe(0);
    expect(kq.soLoi).toBe(2);
    expect(kq.soLoiCoBangChung).toBe(1);
    expect(kq.chamHet).toBe(true);
    expect(kq.du20Muc).toBe(false);
  });

  it('toàn N/A → điểm 100; checklist rỗng → điểm 0, chưa đủ hạng mục', () => {
    expect(tongHopChecklist([muc({ ketQua: 'na' }), muc({ ketQua: 'na' })]).diem).toBe(100);
    const rong = tongHopChecklist([]);
    expect(rong.diem).toBe(0);
    expect(rong.chamHet).toBe(false);
    expect(rong.du20Muc).toBe(false);
  });
});

describe('taoChecklistTuDanhMuc', () => {
  it('chỉ lấy tiêu chí đang dùng, theo thứ tự, kết quả để trống', () => {
    const ds: TieuChiAudit[] = [
      { id: '3', nhom: 'B', ten: 'C', cachKiem: null, trongYeu: false, thuTu: 3, dangDung: true },
      { id: '1', nhom: 'A', ten: 'A', cachKiem: 'Nhìn', trongYeu: true, thuTu: 1, dangDung: true },
      { id: '2', nhom: 'A', ten: 'B', cachKiem: null, trongYeu: false, thuTu: 2, dangDung: false },
    ];
    const cl = taoChecklistTuDanhMuc(ds);
    expect(cl.map((x) => x.idTieuChi)).toEqual(['1', '3']);
    expect(cl[0]).toEqual({
      idTieuChi: '1',
      nhom: 'A',
      ten: 'A',
      cachKiem: 'Nhìn',
      trongYeu: true,
      ketQua: null,
      ghiChu: '',
      anh: [],
    });
  });
});
