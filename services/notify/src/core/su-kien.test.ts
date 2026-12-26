import { describe, it, expect } from 'vitest';
import { phanTichSuKien } from './su-kien.ts';
import type { DongOutbox } from './types.ts';

function dong(p: Partial<DongOutbox>): DongOutbox {
  return {
    id: 1,
    module_id: 'kho-van/phieu-kho',
    bang: 'fp_mh_phieu_kho',
    ban_ghi_id: 10,
    thao_tac: 'UPDATE',
    trang_thai_cu: null,
    trang_thai_moi: null,
    actor_id: 99,
    payload: {},
    payload_cu: null,
    ...p,
  };
}

describe('phiếu có luồng duyệt', () => {
  it('phiếu mới ở Chờ duyệt thì báo cho nhóm duyệt', () => {
    const kq = phanTichSuKien(dong({ thao_tac: 'INSERT', trang_thai_moi: 'Chờ duyệt' }));
    expect(kq).toHaveLength(1);
    expect(kq[0]!.loai).toBe('phieu.cho_duyet');
    expect(kq[0]!.vai).toEqual(['nhom_duyet']);
  });

  it('phiếu mới ở trạng thái khác Chờ duyệt thì không báo', () => {
    expect(phanTichSuKien(dong({ thao_tac: 'INSERT', trang_thai_moi: 'Đã duyệt' }))).toEqual([]);
  });

  it('duyệt phiếu thì báo cho người tạo, mức thường', () => {
    const kq = phanTichSuKien(dong({ trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Đã duyệt' }));
    expect(kq[0]!.loai).toBe('phieu.da_duyet');
    expect(kq[0]!.vai).toEqual(['nguoi_tao']);
    expect(kq[0]!.muc).toBe('thuong');
  });

  it('không duyệt thì báo mức cao và mang theo lý do', () => {
    const kq = phanTichSuKien(
      dong({ trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Không duyệt', payload: { ghi_chu: 'Thiếu chứng từ' } })
    );
    expect(kq[0]!.loai).toBe('phieu.khong_duyet');
    expect(kq[0]!.muc).toBe('cao');
    expect(kq[0]!.duLieu['lyDo']).toBe('Thiếu chứng từ');
  });

  it('chuyển sang Đợi duyệt thì báo cả người tạo lẫn nhóm duyệt tầng sau', () => {
    const kq = phanTichSuKien(dong({ trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Đợi duyệt' }));
    expect(kq[0]!.vai).toEqual(['nguoi_tao', 'nhom_duyet']);
  });

  it('trạng thái không đổi thì không sinh sự kiện đổi trạng thái', () => {
    const kq = phanTichSuKien(dong({ trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Chờ duyệt' }));
    expect(kq).toEqual([]);
  });

  it('sửa nội dung phiếu đang ở Đã duyệt thì báo mức cao cho người duyệt và người tạo', () => {
    const kq = phanTichSuKien(dong({ trang_thai_cu: 'Đã duyệt', trang_thai_moi: 'Đã duyệt' }));
    expect(kq[0]!.loai).toBe('phieu.sua_sau_duyet');
    expect(kq[0]!.muc).toBe('cao');
    expect(kq[0]!.vai).toEqual(['nguoi_tao', 'nguoi_duyet']);
  });

  it('áp dụng cho các bảng phiếu duyệt còn lại, kể cả bảng Phân thuốc', () => {
    for (const bang of [
      'fp_mh_phieu_de_xuat_vat_tu',
      'fp_farm_de_xuat_mua_hang',
      'fp_farm_phieu_kho_phan_thuoc',
      'fp_pt_de_xuat_mua_hang',
      'fp_pt_phieu_kho',
    ]) {
      const kq = phanTichSuKien(dong({ bang, trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Đã duyệt' }));
      expect(kq[0]!.loai).toBe('phieu.da_duyet');
    }
  });
});

describe('phiếu kho — xin sửa phiếu đã duyệt (trang_thai_sua)', () => {
  const pk = (cu: string | null, moi: string | null, them: Record<string, unknown> = {}) =>
    dong({
      bang: 'fp_pt_phieu_kho',
      trang_thai_cu: 'Đã duyệt',
      trang_thai_moi: 'Đã duyệt',
      payload_cu: { trang_thai_sua: cu },
      payload: { trang_thai_sua: moi, ...them },
    });

  it('xin sửa thì báo mức cao cho nhóm quản trị module, kèm lý do — không ra sua_sau_duyet', () => {
    const kq = phanTichSuKien(pk(null, 'cho_cap', { ly_do_xin_sua: 'Sai số lượng' }));
    expect(kq).toHaveLength(1);
    expect(kq[0]!.loai).toBe('phieu.xin_sua');
    expect(kq[0]!.muc).toBe('cao');
    expect(kq[0]!.vai).toEqual(['quan_tri_module']);
    expect(kq[0]!.duLieu['lyDo']).toBe('Sai số lượng');
  });

  it('cấp quyền thì báo người xin; từ chối cũng báo người xin', () => {
    expect(phanTichSuKien(pk('cho_cap', 'da_cap'))[0]).toMatchObject({
      loai: 'phieu.duyet_xin_sua',
      vai: ['nguoi_xin_sua'],
    });
    expect(phanTichSuKien(pk('cho_cap', null))[0]).toMatchObject({
      loai: 'phieu.tu_choi_xin_sua',
      vai: ['nguoi_xin_sua'],
    });
  });

  it('cấp cao khoá lại (da_cap → NULL) thì im lặng', () => {
    expect(phanTichSuKien(pk('da_cap', null))).toEqual([]);
  });

  it('duyệt lại phiếu (xoá luôn quyền đã cấp) chỉ ra phieu.da_duyet', () => {
    const kq = phanTichSuKien(
      dong({
        bang: 'fp_farm_phieu_kho_phan_thuoc',
        trang_thai_cu: 'Chờ duyệt',
        trang_thai_moi: 'Đã duyệt',
        payload_cu: { trang_thai_sua: 'da_cap' },
        payload: { trang_thai_sua: null },
      })
    );
    expect(kq.map((x) => x.loai)).toEqual(['phieu.da_duyet']);
  });
});

describe('công việc', () => {
  const cv = (p: Partial<DongOutbox>) => dong({ bang: 'fp_hc_cong_viec', ...p });

  it('tạo công việc có người chịu trách nhiệm thì báo mức cao', () => {
    const kq = phanTichSuKien(cv({ thao_tac: 'INSERT', payload: { trach_nhiem: 7 } }));
    expect(kq[0]!.loai).toBe('cong_viec.duoc_giao');
    expect(kq[0]!.muc).toBe('cao');
  });

  it('đổi người chịu trách nhiệm thì báo cho người mới', () => {
    const kq = phanTichSuKien(
      cv({ payload_cu: { trach_nhiem: 3 }, payload: { trach_nhiem: 8 } })
    );
    expect(kq.map((s) => s.loai)).toContain('cong_viec.duoc_giao');
  });

  it('giữ nguyên người chịu trách nhiệm thì không báo lại', () => {
    const kq = phanTichSuKien(
      cv({ payload_cu: { trach_nhiem: 3, mo_ta: 'a' }, payload: { trach_nhiem: 3, mo_ta: 'b' } })
    );
    expect(kq.map((s) => s.loai)).not.toContain('cong_viec.duoc_giao');
  });

  it('chỉ báo cho người VỪA được thêm vào hỗ trợ', () => {
    const kq = phanTichSuKien(
      cv({ payload_cu: { nguoi_ho_tro: [1, 2] }, payload: { nguoi_ho_tro: [1, 2, 5] } })
    );
    const sk = kq.find((s) => s.loai === 'cong_viec.them_ho_tro');
    expect(sk!.duLieu['hoTroMoi']).toEqual([5]);
  });

  it('bớt người hỗ trợ thì không sinh thông báo thêm hỗ trợ', () => {
    const kq = phanTichSuKien(
      cv({ payload_cu: { nguoi_ho_tro: [1, 2, 5] }, payload: { nguoi_ho_tro: [1] } })
    );
    expect(kq.map((s) => s.loai)).not.toContain('cong_viec.them_ho_tro');
  });

  it('trao đổi dài thêm thì báo cho cả nhóm kèm trích nội dung', () => {
    const kq = phanTichSuKien(
      cv({
        payload_cu: { trao_doi: [{ noi_dung: 'cũ' }] },
        payload: { trao_doi: [{ noi_dung: 'cũ' }, { noi_dung: 'mới' }] },
      })
    );
    const sk = kq.find((s) => s.loai === 'cong_viec.trao_doi_moi');
    expect(sk!.vai).toEqual(['nguoi_giao', 'trach_nhiem', 'ho_tro']);
    expect(sk!.duLieu['noiDungTraoDoi']).toBe('mới');
  });

  it('chuyển sang chờ báo cáo thì báo mức cao cho người giao', () => {
    const kq = phanTichSuKien(
      cv({ trang_thai_cu: 'dang_thuc_hien', trang_thai_moi: 'cho_bao_cao' })
    );
    const sk = kq.find((s) => s.loai === 'cong_viec.cho_bao_cao');
    expect(sk!.muc).toBe('cao');
    expect(sk!.vai).toEqual(['nguoi_giao']);
  });

  it('huỷ công việc thì báo cho người làm và người hỗ trợ', () => {
    const kq = phanTichSuKien(cv({ trang_thai_cu: 'dang_thuc_hien', trang_thai_moi: 'huy' }));
    const sk = kq.find((s) => s.loai === 'cong_viec.huy');
    expect(sk!.vai).toEqual(['trach_nhiem', 'ho_tro']);
  });

  it('một lần sửa đổi nhiều thứ thì sinh nhiều sự kiện', () => {
    const kq = phanTichSuKien(
      cv({
        payload_cu: { trach_nhiem: 1, nguoi_ho_tro: [], trao_doi: [] },
        payload: { trach_nhiem: 2, nguoi_ho_tro: [9], trao_doi: [{ noi_dung: 'x' }] },
      })
    );
    expect(kq.map((s) => s.loai).sort()).toEqual(
      ['cong_viec.duoc_giao', 'cong_viec.them_ho_tro', 'cong_viec.trao_doi_moi'].sort()
    );
  });
});

describe('phiếu hành chính — một cấp duyệt', () => {
  const hc = (p: Partial<DongOutbox>) => dong({ bang: 'fp_hr_phieu_hanh_chinh', ...p });

  it('phiếu mới thì báo mức cao cho người duyệt', () => {
    const kq = phanTichSuKien(hc({ thao_tac: 'INSERT', trang_thai_moi: 'Chờ duyệt' }));
    expect(kq[0]!.loai).toBe('hanh_chinh.cho_duyet');
    expect(kq[0]!.muc).toBe('cao');
  });

  it('duyệt và từ chối đều báo cho người tạo', () => {
    expect(
      phanTichSuKien(hc({ trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Đã duyệt' }))[0]!.vai
    ).toEqual(['nguoi_tao']);
    expect(
      phanTichSuKien(hc({ trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Từ chối' }))[0]!.vai
    ).toEqual(['nguoi_tao']);
  });

  it('huỷ phiếu thì báo cho người duyệt, mức thường', () => {
    const kq = phanTichSuKien(hc({ trang_thai_cu: 'Chờ duyệt', trang_thai_moi: 'Đã hủy' }));
    expect(kq[0]!.loai).toBe('hanh_chinh.da_huy');
    expect(kq[0]!.muc).toBe('thuong');
  });

  // --- Sửa phiếu đã duyệt ---------------------------------------------------

  /** Phiếu đã duyệt, không đổi trạng thái — chỉ khác nhau ở cột nội dung. */
  const suaDaDuyet = (cu: Record<string, unknown>, moi: Record<string, unknown>) =>
    phanTichSuKien(
      hc({
        trang_thai_cu: 'Đã duyệt',
        trang_thai_moi: 'Đã duyệt',
        payload_cu: { id: 10, trang_thai: 'Đã duyệt', ...cu },
        payload: { id: 10, trang_thai: 'Đã duyệt', ...moi },
      })
    );

  it('sửa ngày của phiếu đã duyệt thì báo người tạo và nhóm duyệt, mức cao', () => {
    const kq = suaDaDuyet({ ngay: '2026-09-17' }, { ngay: '2026-09-19' });
    expect(kq).toHaveLength(1);
    expect(kq[0]!.loai).toBe('hanh_chinh.sua_sau_duyet');
    expect(kq[0]!.muc).toBe('cao');
    expect(kq[0]!.vai).toEqual(['nguoi_tao', 'nhom_duyet']);
    const thayDoi = kq[0]!.duLieu['thayDoi'] as { cot: string }[];
    expect(thayDoi.map((t) => t.cot)).toEqual(['ngay']);
  });

  it('kéo dài đến ngày / đổi buổi của phiếu nghỉ đã duyệt cũng báo', () => {
    const kq = suaDaDuyet(
      { den_ngay: '2026-09-19', den_buoi: 'Chiều' },
      { den_ngay: '2026-09-20', den_buoi: 'Sáng' }
    );
    const thayDoi = kq[0]!.duLieu['thayDoi'] as { cot: string }[];
    expect(thayDoi.map((t) => t.cot).sort()).toEqual(['den_buoi', 'den_ngay']);
  });

  it('CHỈ đổi ghi_chu thì KHÔNG báo — duyệt kèm ghi chú bắn hai update', () => {
    // admin-form-detail.tsx: duyệt xong ghi ghi_chu thành một update riêng,
    // không đổi trạng thái. Nếu bắt ca này thì mỗi lần duyệt kèm ghi chú lại
    // đẻ thêm một thông báo "phiếu đã duyệt bị sửa" gửi cho cả nhóm duyệt.
    expect(suaDaDuyet({ ghi_chu: null }, { ghi_chu: 'Đồng ý' })).toEqual([]);
  });

  it('chỉ đổi tg_cap_nhat thì không báo', () => {
    expect(
      suaDaDuyet({ tg_cap_nhat: '2026-09-18T01:00:00Z' }, { tg_cap_nhat: '2026-09-19T02:00:00Z' })
    ).toEqual([]);
  });

  it('đổi ly_do lẫn ghi_chu thì chỉ kể ly_do', () => {
    const kq = suaDaDuyet(
      { ly_do: 'Việc nhà', ghi_chu: null },
      { ly_do: 'Khám bệnh', ghi_chu: 'Đồng ý' }
    );
    const thayDoi = kq[0]!.duLieu['thayDoi'] as { cot: string }[];
    expect(thayDoi.map((t) => t.cot)).toEqual(['ly_do']);
  });

  it('đổi cùng lúc loại phiếu và ca thì kể cả hai', () => {
    const kq = suaDaDuyet(
      { loai_phieu_id: 2, ca: 'Sáng' },
      { loai_phieu_id: 6, ca: 'Cả ngày' }
    );
    const thayDoi = kq[0]!.duLieu['thayDoi'] as { cot: string; nhan: string }[];
    expect(thayDoi.map((t) => t.cot).sort()).toEqual(['ca', 'loai_phieu_id']);
    expect(thayDoi.map((t) => t.nhan).sort()).toEqual(['Ca', 'Loại phiếu']);
  });

  it('sửa nội dung khi phiếu còn Chờ duyệt thì không báo', () => {
    const kq = phanTichSuKien(
      hc({
        trang_thai_cu: 'Chờ duyệt',
        trang_thai_moi: 'Chờ duyệt',
        payload_cu: { id: 10, ngay: '2026-09-17' },
        payload: { id: 10, ngay: '2026-09-19' },
      })
    );
    expect(kq).toEqual([]);
  });

  it('duyệt phiếu và đổi nội dung trong cùng một update thì chỉ báo đã duyệt', () => {
    const kq = phanTichSuKien(
      hc({
        trang_thai_cu: 'Chờ duyệt',
        trang_thai_moi: 'Đã duyệt',
        payload_cu: { id: 10, ngay: '2026-09-17' },
        payload: { id: 10, ngay: '2026-09-19' },
      })
    );
    expect(kq.map((s) => s.loai)).toEqual(['hanh_chinh.da_duyet']);
  });

  it('payload_cu rỗng mà phiếu đang Đã duyệt thì không ném lỗi', () => {
    expect(() =>
      phanTichSuKien(
        hc({ trang_thai_cu: 'Đã duyệt', trang_thai_moi: 'Đã duyệt', payload_cu: null })
      )
    ).not.toThrow();
  });

  it('INSERT thẳng ở Đã duyệt thì không báo', () => {
    expect(phanTichSuKien(hc({ thao_tac: 'INSERT', trang_thai_moi: 'Đã duyệt' }))).toEqual([]);
  });
});

describe('đơn đặt hàng', () => {
  const dh = (cu: string, moi: string) =>
    phanTichSuKien(dong({ bang: 'fp_mh_don_dat_hang', trang_thai_cu: cu, trang_thai_moi: moi }));

  it('báo đúng 5 mốc đáng quan tâm', () => {
    // Đơn mới tạo vào thẳng Chờ duyệt (migration 049 bỏ Nháp) → INSERT có trạng thái cũ null.
    const taoMoi = phanTichSuKien(
      dong({ bang: 'fp_mh_don_dat_hang', thao_tac: 'INSERT', trang_thai_cu: null, trang_thai_moi: 'Chờ duyệt' })
    );
    expect(taoMoi[0]!.loai).toBe('don_hang.cho_duyet');
    expect(dh('Đã gửi', 'Đã xác nhận')[0]!.loai).toBe('don_hang.da_xac_nhan');
    expect(dh('Đã xác nhận', 'Đang giao')[0]!.loai).toBe('don_hang.dang_giao');
    expect(dh('Đang giao', 'Đã nhận đủ')[0]!.loai).toBe('don_hang.da_nhan_du');
    expect(dh('Chờ duyệt', 'Hủy')[0]!.loai).toBe('don_hang.huy');
  });

  it('bỏ qua các mốc không ai phải hành động', () => {
    expect(dh('Chờ duyệt', 'Đã gửi')).toEqual([]);
    expect(dh('Đã nhận đủ', 'Đã đóng')).toEqual([]);
  });

  it('huỷ đơn là mức cao', () => {
    expect(dh('Đang giao', 'Hủy')[0]!.muc).toBe('cao');
  });
});

describe('sổ quỹ — duyệt / không duyệt', () => {
  const quy = (cu: string | null, moi: string, payload: Record<string, unknown> = {}) =>
    phanTichSuKien(
      dong({
        bang: 'fp_tc_quy_thu_chi',
        module_id: 'tai-chinh/thu-chi-quy',
        trang_thai_cu: cu,
        trang_thai_moi: moi,
        payload,
      })
    );

  it('không duyệt thì báo người lập phiếu, mức cao, kèm lý do', () => {
    const kq = quy('cho_duyet', 'khong_duyet', { ly_do_khong_duyet: 'Mua hàng chưa nhập kho' });
    expect(kq).toHaveLength(1);
    expect(kq[0]!.loai).toBe('quy.khong_duyet');
    expect(kq[0]!.vai).toEqual(['nguoi_tao']);
    expect(kq[0]!.muc).toBe('cao');
    expect(kq[0]!.duLieu['lyDo']).toBe('Mua hàng chưa nhập kho');
  });

  it('duyệt (kể cả đổi ý từ không duyệt) báo người lập phiếu, mức thường', () => {
    for (const cu of ['cho_duyet', 'khong_duyet']) {
      const kq = quy(cu, 'da_duyet');
      expect(kq[0]!.loai).toBe('quy.da_duyet');
      expect(kq[0]!.vai).toEqual(['nguoi_tao']);
      expect(kq[0]!.muc).toBe('thuong');
    }
  });

  it('đưa về chờ duyệt thì im lặng', () => {
    expect(quy('da_duyet', 'cho_duyet')).toEqual([]);
    expect(quy('khong_duyet', 'cho_duyet')).toEqual([]);
  });

  it('trạng thái không đổi thì im lặng (import Excel, sửa nội dung)', () => {
    expect(quy('da_duyet', 'da_duyet')).toEqual([]);
    expect(phanTichSuKien(dong({ bang: 'fp_tc_quy_thu_chi', trang_thai_moi: null }))).toEqual([]);
  });
});

describe('bảng chưa đấu thông báo', () => {
  it('không sinh sự kiện nào', () => {
    expect(phanTichSuKien(dong({ bang: 'fp_hr_bang_luong', trang_thai_moi: 'x' }))).toEqual([]);
  });
});

describe('checklist công đoạn (fp_farm_cl_phieu)', () => {
  const cl = (cu: string | null, moi: string, payload: Record<string, unknown> = {}) =>
    phanTichSuKien(
      dong({
        bang: 'fp_farm_cl_phieu',
        module_id: 'quan-ly-nha-so-che/checklist-ban-giao',
        trang_thai_cu: cu,
        trang_thai_moi: moi,
        payload,
      })
    );

  it('chuyển sang (kể cả chuyển lại sau khi bị trả) báo khâu kiểm tra lại', () => {
    for (const cu of ['nhap', 'tra_lai', 'hoan_thanh']) {
      const kq = cl(cu, 'cho_kiem_tra', { so_lan_tra_lai: 1 });
      expect(kq[0]!.loai).toBe('checklist.cho_kiem_tra');
      expect(kq[0]!.vai).toEqual(['khau_kiem_tra']);
    }
  });

  it('trả lại báo người tạo mức cao kèm lý do; nhận báo người tạo', () => {
    const tra = cl('cho_kiem_tra', 'tra_lai', { ly_do_tra_lai: 'Sai tem lô 12' });
    expect(tra[0]).toMatchObject({ loai: 'checklist.tra_lai', muc: 'cao', vai: ['nguoi_tao'] });
    expect(tra[0]!.duLieu['lyDo']).toBe('Sai tem lô 12');
    expect(cl('cho_kiem_tra', 'hoan_thanh')[0]!.loai).toBe('checklist.da_nhan');
  });

  it('không báo khi huỷ hoặc mẫu không có khâu sau (nhap → hoan_thanh)', () => {
    expect(cl('nhap', 'huy')).toEqual([]);
    expect(cl('nhap', 'hoan_thanh')).toEqual([]);
  });
});

describe('lịch bảo dưỡng tài sản', () => {
  const lich = (muc: string | null) => dong({ bang: 'fp_ts_lich_bao_duong', trang_thai_moi: muc, actor_id: null });

  it.each(['sap_toi', 'den_han', 'qua_han'])('mức %s báo người phụ trách và quản trị, mức thường', (muc) => {
    expect(phanTichSuKien(lich(muc))).toEqual([
      { loai: `bao_duong.${muc}`, muc: 'thuong', vai: ['nguoi_phu_trach', 'quan_tri_module'], duLieu: {} },
    ]);
  });

  it('còn hạn hoặc thiếu mức thì không báo', () => {
    expect(phanTichSuKien(lich('con_han'))).toEqual([]);
    expect(phanTichSuKien(lich(null))).toEqual([]);
  });
});
