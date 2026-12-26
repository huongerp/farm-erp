import { describe, it, expect } from 'vitest';
import { renderThongBao } from './render.ts';
import { MO_TA_BANG } from './mo-ta-bang.ts';
import type { DongOutbox, SuKienDaPhanTich } from './types.ts';

function nguCanh(
  bang: string,
  loai: string,
  payload: Record<string, unknown> = {},
  duLieu: Record<string, unknown> = {},
  tenActor: string | null = 'Nguyễn Văn A'
) {
  const dong: DongOutbox = {
    id: 1,
    module_id: MO_TA_BANG[bang]!.moduleId,
    bang,
    ban_ghi_id: 10,
    thao_tac: 'UPDATE',
    trang_thai_cu: null,
    trang_thai_moi: null,
    actor_id: 1,
    payload,
    payload_cu: null,
  };
  const suKien: SuKienDaPhanTich = { loai, muc: 'thuong', vai: [], duLieu };
  return { moTa: MO_TA_BANG[bang]!, dong, suKien, tenActor };
}

describe('phiếu có luồng duyệt', () => {
  it('tiêu đề mang số phiếu', () => {
    const kq = renderThongBao(nguCanh('fp_mh_phieu_kho', 'phieu.cho_duyet', { so_phieu: 'PX-0042' }));
    expect(kq.tieuDe).toBe('Phiếu kho PX-0042 chờ duyệt');
    expect(kq.noiDung).toBe('Nguyễn Văn A vừa gửi phiếu, đang chờ bạn duyệt.');
  });

  it('thiếu số phiếu thì vẫn ra câu đọc được', () => {
    const kq = renderThongBao(nguCanh('fp_mh_phieu_kho', 'phieu.cho_duyet', {}));
    expect(kq.tieuDe).toBe('Phiếu kho chờ duyệt');
  });

  it('từ chối thì nêu lý do', () => {
    const kq = renderThongBao(
      nguCanh('fp_farm_de_xuat_mua_hang', 'phieu.khong_duyet', { so_phieu: 'FDX-0113' }, { lyDo: 'Thiếu chứng từ' })
    );
    expect(kq.tieuDe).toBe('Đề xuất mua hàng FDX-0113 không được duyệt');
    expect(kq.noiDung).toContain('Lý do: Thiếu chứng từ');
  });

  it('không có lý do thì câu vẫn trọn vẹn, không lòi chữ null', () => {
    const kq = renderThongBao(nguCanh('fp_mh_phieu_kho', 'phieu.khong_duyet', { so_phieu: 'PX-1' }));
    expect(kq.noiDung).toBe('Nguyễn Văn A không duyệt phiếu.');
  });

  it('không tra được tên người thao tác thì lui về cách nói trung tính', () => {
    const kq = renderThongBao(
      nguCanh('fp_mh_phieu_kho', 'phieu.da_duyet', { so_phieu: 'PX-7' }, {}, null)
    );
    expect(kq.noiDung).toBe('Có người đã duyệt phiếu của bạn.');
  });

  it('sửa sau duyệt thì kể rõ cột nào đổi, cũ → mới', () => {
    const kq = renderThongBao(
      nguCanh(
        'fp_mh_phieu_de_xuat_vat_tu',
        'phieu.sua_sau_duyet',
        { so_phieu: 'PDX-0796' },
        {
          thayDoi: [
            { cot: 'ngay_can', nhan: 'Ngày cần', cu: '17/09/2026', moi: '19/09/2026' },
            { cot: 'id_nguoi_duyet', nhan: 'Người duyệt', cu: null, moi: null },
          ],
        },
        'Vi Thị Thủy'
      )
    );
    expect(kq.tieuDe).toBe('Phiếu đề xuất vật tư PDX-0796 đã duyệt vừa bị sửa');
    expect(kq.noiDung).toBe(
      'Vi Thị Thủy đã sửa phiếu sau khi phiếu được duyệt. Ngày cần: 17/09/2026 → 19/09/2026; đổi người duyệt.'
    );
  });

  it('sửa sau duyệt mà cột phiếu không đổi thì chỉ ra chỗ thay đổi là mặt hàng', () => {
    const kq = renderThongBao(
      nguCanh('fp_mh_phieu_de_xuat_vat_tu', 'phieu.sua_sau_duyet', { so_phieu: 'PDX-0796' }, { thayDoi: [] })
    );
    expect(kq.noiDung).toBe(
      'Nguyễn Văn A đã sửa phiếu sau khi phiếu được duyệt. Thông tin chung không đổi — thay đổi nằm ở danh sách mặt hàng.'
    );
  });

  it('nhiều thay đổi thì kể bốn cái rồi đếm phần còn lại', () => {
    const thayDoi = ['Số phiếu', 'Ngày', 'Ngày cần', 'Ghi chú', 'Mô tả', 'Kho'].map((nhan, i) => ({
      cot: `c${i}`,
      nhan,
      cu: 'a',
      moi: 'b',
    }));
    const kq = renderThongBao(
      nguCanh('fp_mh_phieu_kho', 'phieu.sua_sau_duyet', { so_phieu: 'PX-1' }, { thayDoi })
    );
    expect(kq.noiDung).toContain('Số phiếu: a → b; Ngày: a → b; Ngày cần: a → b; Ghi chú: a → b; và 2 thay đổi khác.');
  });

  it('mỗi module dùng đúng tên chứng từ của nó', () => {
    expect(
      renderThongBao(nguCanh('fp_mh_phieu_de_xuat_vat_tu', 'phieu.da_duyet', { so_phieu: 'DX-1' })).tieuDe
    ).toBe('Phiếu đề xuất vật tư DX-1 đã được duyệt');
    expect(
      renderThongBao(nguCanh('fp_farm_phieu_kho_phan_thuoc', 'phieu.da_duyet', { so_phieu: 'PT-1' })).tieuDe
    ).toBe('Phiếu kho farm PT-1 đã được duyệt');
    expect(
      renderThongBao(nguCanh('fp_pt_phieu_kho', 'phieu.da_duyet', { so_phieu: 'PNK-0001' })).tieuDe
    ).toBe('Phiếu kho phân thuốc PNK-0001 đã được duyệt');
  });
});

describe('công việc', () => {
  it('dùng tiêu đề công việc thay số phiếu', () => {
    const kq = renderThongBao(
      nguCanh('fp_hc_cong_viec', 'cong_viec.duoc_giao', { tieu_de: 'Kiểm kê kho A' })
    );
    expect(kq.tieuDe).toBe('Bạn được giao: Kiểm kê kho A');
  });

  it('trao đổi mới trích nội dung bình luận', () => {
    const kq = renderThongBao(
      nguCanh('fp_hc_cong_viec', 'cong_viec.trao_doi_moi', { tieu_de: 'Kiểm kê kho A' }, { noiDungTraoDoi: 'Đã xong phần 1' })
    );
    expect(kq.noiDung).toBe('Nguyễn Văn A: Đã xong phần 1');
  });

  it('trao đổi quá dài thì cắt bớt', () => {
    const dai = 'x'.repeat(300);
    const kq = renderThongBao(
      nguCanh('fp_hc_cong_viec', 'cong_viec.trao_doi_moi', { tieu_de: 'T' }, { noiDungTraoDoi: dai })
    );
    expect(kq.noiDung!.length).toBeLessThan(200);
    expect(kq.noiDung).toContain('…');
  });

  it('công việc không có tiêu đề vẫn render được', () => {
    const kq = renderThongBao(nguCanh('fp_hc_cong_viec', 'cong_viec.hoan_thanh', {}));
    expect(kq.tieuDe).toBe('Đã hoàn thành: Công việc');
  });
});

describe('phiếu hành chính', () => {
  /** Bảng này không có số phiếu: nhãn ghép từ loại phiếu + ngày + ca. */
  function nguCanhHc(
    loai: string,
    payload: Record<string, unknown> = {},
    duLieu: Record<string, unknown> = {},
    tenLoaiPhieu: string | null = null,
    tenLoaiPhieuCu: string | null = null
  ) {
    return {
      ...nguCanh('fp_hr_phieu_hanh_chinh', loai, payload, duLieu),
      tenLoaiPhieu,
      tenLoaiPhieuCu,
    };
  }

  it('nhãn ghép đủ loại phiếu, ngày và ca', () => {
    const kq = renderThongBao(
      nguCanhHc('hanh_chinh.cho_duyet', { ngay: '2026-09-18', ca: 'Cả ngày' }, {}, 'Xin nghỉ phép')
    );
    expect(kq.tieuDe).toBe('Xin nghỉ phép 18/09 (Cả ngày) chờ duyệt');
    expect(kq.noiDung).toBe('Nguyễn Văn A vừa gửi phiếu, đang chờ bạn duyệt.');
  });

  it('phiếu nhiều ngày ghi khoảng kèm buổi hai đầu, bỏ ca', () => {
    const kq = renderThongBao(
      nguCanhHc(
        'hanh_chinh.cho_duyet',
        { ngay: '2026-09-01', den_ngay: '2026-09-03', tu_buoi: 'Chiều', den_buoi: 'Sáng', ca: null },
        {},
        'Xin nghỉ phép'
      )
    );
    expect(kq.tieuDe).toBe('Xin nghỉ phép 01/09 (Chiều) → 03/09 (Sáng) chờ duyệt');
  });

  it('phiếu trong 1 ngày (den_ngay = ngay) vẫn ghi ca như cũ', () => {
    const kq = renderThongBao(
      nguCanhHc(
        'hanh_chinh.cho_duyet',
        { ngay: '2026-09-18', den_ngay: '2026-09-18', tu_buoi: 'Sáng', den_buoi: 'Chiều', ca: 'Cả ngày' },
        {},
        'Xin nghỉ phép'
      )
    );
    expect(kq.tieuDe).toBe('Xin nghỉ phép 18/09 (Cả ngày) chờ duyệt');
  });

  it('tra không ra tên loại phiếu thì lui về "Phiếu hành chính", không lòi null', () => {
    const kq = renderThongBao(
      nguCanhHc('hanh_chinh.cho_duyet', { ngay: '2026-09-18', ca: 'Sáng' })
    );
    expect(kq.tieuDe).toBe('Phiếu hành chính 18/09 (Sáng) chờ duyệt');
  });

  it('thiếu ca thì không lòi dấu ngoặc rỗng', () => {
    const kq = renderThongBao(
      nguCanhHc('hanh_chinh.cho_duyet', { ngay: '2026-09-18' }, {}, 'Tăng ca')
    );
    expect(kq.tieuDe).toBe('Tăng ca 18/09 chờ duyệt');
  });

  it('thiếu cả ngày, ca và loại phiếu thì vẫn ra câu đọc được', () => {
    const kq = renderThongBao(nguCanhHc('hanh_chinh.da_duyet', {}));
    expect(kq.tieuDe).toBe('Phiếu hành chính đã được duyệt');
  });

  it('từ chối thì nêu lý do', () => {
    const kq = renderThongBao(
      nguCanhHc('hanh_chinh.tu_choi', { ngay: '2026-09-18' }, { lyDo: 'Hết định mức' }, 'Xin nghỉ phép')
    );
    expect(kq.tieuDe).toBe('Xin nghỉ phép 18/09 bị từ chối');
    expect(kq.noiDung).toBe('Nguyễn Văn A đã từ chối phiếu. Lý do: Hết định mức');
  });

  it('sửa sau duyệt kể tên cột đã đổi', () => {
    const kq = renderThongBao(
      nguCanhHc(
        'hanh_chinh.sua_sau_duyet',
        { ngay: '2026-09-19' },
        { thayDoi: [{ cot: 'ngay', nhan: 'Ngày', cu: '17/09/2026', moi: '19/09/2026' }] },
        'Xin nghỉ phép'
      )
    );
    expect(kq.tieuDe).toBe('Xin nghỉ phép 19/09 đã duyệt vừa bị sửa');
    expect(kq.noiDung).toContain('Ngày: 17/09/2026 → 19/09/2026');
    // Bảng này không có bảng chi tiết nên không được mượn câu của phiếu kho.
    expect(kq.noiDung).not.toContain('danh sách mặt hàng');
  });

  it('đổi loại phiếu thì in TÊN loại, không in id', () => {
    const kq = renderThongBao(
      nguCanhHc(
        'hanh_chinh.sua_sau_duyet',
        {},
        { thayDoi: [{ cot: 'loai_phieu_id', nhan: 'Loại phiếu', cu: null, moi: null }] },
        'Xin nghỉ phép',
        'Công tác'
      )
    );
    expect(kq.noiDung).toContain('Loại phiếu: Công tác → Xin nghỉ phép');
  });

  it('đổi loại phiếu mà thiếu tên cũ thì lui về câu chung, không in id', () => {
    const kq = renderThongBao(
      nguCanhHc(
        'hanh_chinh.sua_sau_duyet',
        {},
        { thayDoi: [{ cot: 'loai_phieu_id', nhan: 'Loại phiếu', cu: null, moi: null }] },
        'Xin nghỉ phép'
      )
    );
    // Khoá ngoại không có giá trị đọc được thì chỉ nói "đổi loại phiếu".
    expect(kq.noiDung).toContain('đổi loại phiếu');
    expect(kq.noiDung).not.toContain('→');
  });
});

describe('đơn đặt hàng', () => {
  it('dùng số PO làm nhãn', () => {
    const kq = renderThongBao(nguCanh('fp_mh_don_dat_hang', 'don_hang.cho_duyet', { so_po: 'PO-2026-001' }));
    expect(kq.tieuDe).toBe('Đơn đặt hàng PO-2026-001 chờ duyệt');
  });

  it('đang giao thì nêu ngày giao dự kiến', () => {
    const kq = renderThongBao(
      nguCanh('fp_mh_don_dat_hang', 'don_hang.dang_giao', { so_po: 'PO-1', ngay_giao_dk: '2026-09-25' })
    );
    expect(kq.noiDung).toBe('Hàng đang trên đường giao, dự kiến 25/09.');
  });
});

describe('sổ quỹ', () => {
  it('không duyệt nêu số phiếu và lý do', () => {
    const kq = renderThongBao(
      nguCanh('fp_tc_quy_thu_chi', 'quy.khong_duyet', { so_phieu: 'PC-0007' }, { lyDo: 'Mua hàng chưa nhập kho' })
    );
    expect(kq.tieuDe).toBe('Phiếu quỹ PC-0007 không được duyệt');
    expect(kq.noiDung).toBe(
      'Nguyễn Văn A không duyệt phiếu quỹ, phiếu không được quyết toán. Lý do: Mua hàng chưa nhập kho'
    );
  });

  it('thiếu lý do vẫn ra câu đọc được', () => {
    const kq = renderThongBao(nguCanh('fp_tc_quy_thu_chi', 'quy.khong_duyet', { so_phieu: 'PC-1' }));
    expect(kq.noiDung).toBe('Nguyễn Văn A không duyệt phiếu quỹ, phiếu không được quyết toán.');
  });

  it('đã duyệt', () => {
    expect(renderThongBao(nguCanh('fp_tc_quy_thu_chi', 'quy.da_duyet', { so_phieu: 'PT-9' })).tieuDe).toBe(
      'Phiếu quỹ PT-9 đã được duyệt'
    );
  });
});

describe('loại sự kiện lạ', () => {
  it('không ném lỗi, lui về nhãn chứng từ', () => {
    const kq = renderThongBao(nguCanh('fp_mh_phieu_kho', 'khong_biet_la_gi', { so_phieu: 'PX-9' }));
    expect(kq.tieuDe).toBe('Phiếu kho PX-9');
    expect(kq.noiDung).toBeNull();
  });
});

describe('lịch bảo dưỡng tài sản', () => {
  const goc = { noi_dung: 'Thay nhớt', ten_tai_san: 'Xe bán tải', ten_chi_nhanh: 'Farm fp2', ma_tai_san: 'TS-13' };

  it('nêu cả hạn ngày lẫn mốc km', () => {
    const kq = renderThongBao(nguCanh('fp_ts_lich_bao_duong', 'bao_duong.sap_toi', {
      ...goc, han_ngay: '2027-01-02', con_ngay: 7, han_km: 105000, con_km: 300,
    }, {}, null));
    expect(kq.tieuDe).toBe('Sắp tới hạn bảo dưỡng: Thay nhớt – Xe bán tải');
    expect(kq.noiDung).toBe('Hạn 02/01 (còn 7 ngày); còn 300 km tới mốc 105.000 km. Farm fp2 · TS-13.');
  });

  it('quá hạn, chỉ theo ngày, đang có phiếu dở', () => {
    const kq = renderThongBao(nguCanh('fp_ts_lich_bao_duong', 'bao_duong.qua_han', {
      ...goc, han_ngay: '2026-12-16', con_ngay: -10, han_km: null, con_km: null, ma_phieu_dang_lam: 'CPTS-0875',
    }, {}, null));
    expect(kq.noiDung).toBe('Hạn 16/12 (quá 10 ngày). Farm fp2 · TS-13. Phiếu CPTS-0875 chưa ghi ngày làm xong.');
  });

  it('vượt mốc km', () => {
    const kq = renderThongBao(nguCanh('fp_ts_lich_bao_duong', 'bao_duong.qua_han', {
      ...goc, han_ngay: null, con_ngay: null, han_km: 105000, con_km: -1200,
    }, {}, null));
    expect(kq.noiDung).toBe('Đã vượt mốc 105.000 km là 1.200 km. Farm fp2 · TS-13.');
  });
});
