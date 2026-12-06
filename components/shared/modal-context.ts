import { createContext } from 'react';

/**
 * true khi đang ở trong `components/shared/Modal`. Thân Modal cuộn (`overflow-y-auto`) nên
 * dropdown tuyệt đối của Combobox bị cắt — Combobox đọc context này để tự chuyển sang portal.
 * Tách file riêng để components/ui không phải import cả Modal.
 */
export const TrongModalContext = createContext(false);
