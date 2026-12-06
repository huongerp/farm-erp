/**
 * Khung modal dùng chung (hộp giữa màn hình trên desktop, bottom sheet / toàn màn trên điện thoại).
 *
 * Thay cho các modal tự dựng `fixed inset-0` trong features/ — mỗi cái một kiểu Escape,
 * z-index, khoá cuộn. Quy ước: docs/UI-CONVENTIONS.md mục 5.
 *
 * - Portal vào `document.body`: modal hay được mở từ trong GenericDrawer, mà panel
 *   `.presence-drawer` có `transform` → `position: fixed` của con bị kẹt trong drawer.
 * - Chồng lớp qua `lib/overlay-stack.ts`: chỉ modal trên cùng phản hồi Escape, drawer bên
 *   dưới (cũng hỏi overlay-stack) không đóng theo. Modal mở sau được portal sau nên nằm trên.
 * - Escape nghe ở pha BUBBLE trên document, không phải capture: Combobox/MultiSelect trong
 *   modal nghe Escape ở pha capture để đóng dropdown rồi `stopImmediatePropagation` — nếu
 *   modal cũng nghe capture thì (đăng ký trước dropdown) sẽ chạy trước và đóng luôn modal.
 *   Khi xử lý, modal gọi `stopImmediatePropagation` để listener bubble đăng ký sau không chạy.
 * - Khoá cuộn nền bằng `lib/body-scroll-lock.ts` (đếm lồng nhau).
 * - `isDirty`: đóng bằng Escape / backdrop / nút X hỏi xác nhận trước (như GenericDrawer).
 * - `closeDisabled`: đang lưu → không đóng được bằng Escape / backdrop / X.
 */
import React, { useCallback, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { usePresenceTransition } from '../../lib/usePresenceTransition';
import { pushOverlay, popOverlay, isTopOverlay } from '../../lib/overlay-stack';
import { lockBodyScroll } from '../../lib/body-scroll-lock';
import { registerBusy } from '../../lib/app-busy';
import { type DIALOG_SIZE, MODAL_Z_INDEX } from '../../lib/dialog-sizes';
import { useConfirmStore } from '../../store/useConfirmStore';
import { TrongModalContext } from './modal-context';

export type ModalSize = keyof typeof DIALOG_SIZE;

export interface ModalProps {
  /** Mặc định true — component cha render có điều kiện thì không cần truyền. */
  open?: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  /** Dòng phụ dưới tiêu đề (chuỗi hoặc node). */
  subtitle?: React.ReactNode;
  /** Icon trong ô tròn cạnh tiêu đề. */
  icon?: React.ReactNode;
  /** Class màu cho ô icon (mặc định `bg-primary/10 text-primary`). */
  iconClassName?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Bề rộng trên desktop theo DIALOG_SIZE (mặc định MEDIUM = max-w-lg). */
  size?: ModalSize;
  /** Điện thoại: 'sheet' (mặc định) trượt từ dưới lên, 'fullscreen' phủ toàn màn. */
  mobile?: 'sheet' | 'fullscreen';
  /** Đang lưu: chặn đóng bằng Escape / backdrop / nút X. */
  closeDisabled?: boolean;
  /** Có thay đổi chưa lưu → hỏi xác nhận trước khi đóng. */
  isDirty?: boolean;
  /**
   * Có `onSubmit` thì thân + footer được bọc trong `<form>` — nút `type="submit"` ở footer
   * và Enter trong ô nhập đều gửi form.
   */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  /** Ghi đè class thân (mặc định `p-4 sm:p-5 space-y-4`). */
  bodyClassName?: string;
  /** Class thêm cho panel. */
  className?: string;
  /** role của panel — 'alertdialog' cho hộp hỏi lý do/ xác nhận. */
  role?: 'dialog' | 'alertdialog';
}

/** Tailwind quét class tĩnh — không ghép chuỗi `sm:${...}` được. Khớp DIALOG_SIZE. */
const SIZE_CLASS: Record<ModalSize, string> = {
  CONFIRM: 'sm:max-w-sm',
  COMPACT: 'sm:max-w-md',
  MEDIUM: 'sm:max-w-lg',
  LARGE: 'sm:max-w-2xl',
  XLARGE: 'sm:max-w-3xl',
};

const PANEL_FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const Modal: React.FC<ModalProps> = ({
  open = true,
  onClose,
  title,
  subtitle,
  icon,
  iconClassName,
  children,
  footer,
  size = 'MEDIUM',
  mobile = 'sheet',
  closeDisabled = false,
  isDirty = false,
  onSubmit,
  bodyClassName,
  className,
  role = 'dialog',
}) => {
  const { t } = useTranslation();
  const confirm = useConfirmStore((s) => s.confirm);
  const { mounted, visible } = usePresenceTransition(open);
  const panelRef = useRef<HTMLDivElement>(null);
  const overlayIdRef = useRef<number | null>(null);
  const titleId = useId();

  const requestClose = useCallback(() => {
    if (closeDisabled) return;
    if (isDirty) {
      confirm({
        title: t('common.unsavedChangesTitle'),
        message: t('common.unsavedChangesMessage'),
        variant: 'warning',
        confirmText: t('common.discard'),
        cancelText: t('common.keepEditing'),
        onConfirm: onClose,
      });
      return;
    }
    onClose();
  }, [closeDisabled, isDirty, confirm, t, onClose]);

  // Bản mới nhất cho listener — không gắn lại listener mỗi lần isDirty/closeDisabled đổi.
  const requestCloseRef = useRef(requestClose);
  useEffect(() => {
    requestCloseRef.current = requestClose;
  }, [requestClose]);

  // Overlay stack + khoá cuộn + trả focus — chỉ khi đang mở (không tính pha đóng dần).
  useEffect(() => {
    if (!open) return;
    const id = pushOverlay();
    overlayIdRef.current = id;
    const nhaCuon = lockBodyScroll();
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      popOverlay(id);
      overlayIdRef.current = null;
      nhaCuon();
      if (opener && typeof opener.focus === 'function' && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open || !isDirty) return;
    return registerBusy('dirty');
  }, [open, isDirty]);

  // Escape + giữ Tab trong panel.
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const id = overlayIdRef.current;
      if (id == null || !isTopOverlay(id)) return;
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        requestCloseRef.current();
        return;
      }
      const el = panelRef.current;
      if (e.key === 'Tab' && el) {
        const focusable = el.querySelectorAll<HTMLElement>(PANEL_FOCUSABLE);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!el.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    // Đưa focus vào panel nếu nội dung chưa tự focus ô nào (autoFocus / ref.focus()).
    const raf = requestAnimationFrame(() => {
      const el = panelRef.current;
      if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    });
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      cancelAnimationFrame(raf);
    };
  }, [open]);

  if (!mounted || typeof document === 'undefined') return null;

  const fullscreen = mobile === 'fullscreen';

  const header =
    title != null || icon != null ? (
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b border-border/60 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {icon != null && (
            <div className={cn('p-2 rounded-xl shrink-0', iconClassName ?? 'bg-primary/10 text-primary')}>{icon}</div>
          )}
          <div className="min-w-0">
            {title != null && (
              <h3 id={titleId} className="text-base font-semibold text-foreground leading-tight">
                {title}
              </h3>
            )}
            {subtitle != null && subtitle !== '' && (
              <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{subtitle}</div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={requestClose}
          disabled={closeDisabled}
          aria-label={t('common.close')}
          className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50 shrink-0"
        >
          <X size={18} />
        </button>
      </div>
    ) : null;

  const body = (
    <div className={cn('flex-1 min-h-0 overflow-y-auto custom-scrollbar', bodyClassName ?? 'p-4 sm:p-5 space-y-4')}>
      {children}
    </div>
  );

  const footerEl = footer ? (
    <div
      className="flex flex-wrap items-center justify-end gap-2 px-4 sm:px-5 pt-3 border-t border-border/60 bg-card shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3"
    >
      {footer}
    </div>
  ) : null;

  return createPortal(
    <div
      className={cn('fixed inset-0 flex justify-center', fullscreen ? 'items-stretch sm:items-center sm:p-4' : 'items-end sm:items-center sm:p-4')}
      style={{ zIndex: MODAL_Z_INDEX }}
    >
      <div
        role="presentation"
        onClick={requestClose}
        className={cn('absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm presence-overlay', visible && 'presence-visible')}
      />
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={title != null ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          'relative w-full bg-card border border-border/40 shadow-2xl flex flex-col outline-none presence-modal overflow-hidden',
          visible && 'presence-visible',
          fullscreen
            ? 'h-[100dvh] rounded-none sm:h-auto sm:max-h-[90vh] sm:rounded-2xl'
            : 'max-h-[92dvh] rounded-t-2xl sm:max-h-[90vh] sm:rounded-2xl',
          SIZE_CLASS[size],
          className,
        )}
      >
        <TrongModalContext.Provider value>
          {header}
          {onSubmit ? (
            <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
              {body}
              {footerEl}
            </form>
          ) : (
            <>
              {body}
              {footerEl}
            </>
          )}
        </TrongModalContext.Provider>
      </div>
    </div>,
    document.body,
  );
};

export default Modal;
