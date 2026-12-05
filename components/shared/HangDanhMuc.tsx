import React from 'react';
import { cn } from '../../lib/utils';

interface HangDanhMucProps {
  /** Checkbox / mũi tên sắp xếp… nằm đầu hàng (cùng dòng với tên). */
  leading?: React.ReactNode;
  /** Tên + dòng phụ. Mobile cho xuống dòng, không cắt. */
  ten: React.ReactNode;
  /** Select, badge, nút phụ. */
  controls?: React.ReactNode;
  /** Nút sửa / xoá. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Một hàng danh mục trong danh sách cài đặt (`<li>`). Mobile: tên chiếm cả dòng đầu, dòng 2 là controls + actions
 * căn phải (wrap được). Từ `sm`: một hàng ngang.
 */
const HangDanhMuc: React.FC<HangDanhMucProps> = ({ leading, ten, controls, actions, className }) => (
  <li className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2', className)}>
    <div className="flex min-w-0 basis-full items-center gap-2 sm:basis-0 sm:flex-1">
      {leading && <div className="flex shrink-0 items-center">{leading}</div>}
      <div className="min-w-0 flex-1 break-words text-sm sm:break-normal">{ten}</div>
    </div>
    {(controls || actions) && (
      <div className="flex basis-full flex-wrap items-center justify-end gap-2 sm:basis-auto sm:shrink-0">
        {controls}
        {actions}
      </div>
    )}
  </li>
);

interface NutIconHangProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  'aria-label': string;
  tone?: 'default' | 'danger';
}

/** Nút icon vuông cho hàng danh mục: 40px trên mobile, 32px từ `sm`. */
export const NutIconHang: React.FC<NutIconHangProps> = ({ tone = 'default', className, type = 'button', children, ...rest }) => (
  <button
    type={type}
    className={cn(
      'flex h-10 w-10 shrink-0 items-center justify-center rounded-md hover:bg-muted active:scale-95 transition-all sm:h-8 sm:w-8',
      'disabled:opacity-30 disabled:hover:bg-transparent',
      tone === 'danger' ? 'text-rose-500' : 'text-primary',
      className
    )}
    {...rest}
  >
    {children}
  </button>
);

export default HangDanhMuc;
