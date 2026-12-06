import React, { useState, useRef, useEffect, useMemo, useId, useContext } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import { useIsMobile } from '../../lib/hooks/use-is-mobile';
import { TrongModalContext } from '../shared/modal-context';
import { useTranslation } from 'react-i18next';

export interface Option {
  label: string;
  value: string | number;
  subLabel?: string;
}

interface ComboboxProps {
  options: Option[];
  value?: string | number | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- nơi gọi truyền handler kiểu (v: string) / setState<string|null>; thu hẹp kiểu sẽ phá ~12 chỗ dùng
  onChange: (value: any) => void;
  label?: string;
  placeholder?: string;
  error?: string;
  required?: boolean;
  className?: string;
  disabled?: boolean;
  searchPlaceholder?: string;
  /** Icon hiển thị bên trái ô trigger */
  icon?: React.ReactNode;
  /** Nội dung cạnh nhãn (vd. nút hành động phụ) */
  labelEnd?: React.ReactNode;
  /** Khi true (mặc định) hiển thị ô tìm kiếm trong dropdown */
  searchable?: boolean;
  /** Custom render cho từng option (vd. preview font) */
  renderOption?: (option: Option) => React.ReactNode;
  /** Custom render giá trị đã chọn trên trigger (vd. tên font hiển thị đúng kiểu chữ) */
  renderValue?: (option: Option) => React.ReactNode;
  /** Class cho ô trigger (mở dropdown) */
  triggerClassName?: string;
  /** Render dropdown qua portal vào body để tránh bị cắt và đảm bảo cuộn được. Mặc định true. */
  dropdownInPortal?: boolean;
  /** Cho phép nhập giá trị mới không có trong options (chọn "Thêm mới: ..." trong dropdown). */
  creatable?: boolean;
  /** Nhãn cho hành động thêm giá trị mới (mặc định "Thêm mới"). */
  creatableLabel?: string;
  /**
   * Cho dropdown co theo số mục thay vì luôn cao 320px. Dùng khi danh sách ngắn
   * và cố định (vd. lọc theo module trong panel thông báo) — chiều cao cố định
   * lúc đó để lại một mảng trống lớn. Mặc định false để không đổi 53 chỗ đang dùng.
   */
  dropdownAutoHeight?: boolean;
  /**
   * Tìm ở server: báo từ khoá mỗi khi gõ (và '' khi đóng dropdown). Có prop này thì
   * KHÔNG lọc client nữa — `options` truyền vào đã là kết quả lọc của server.
   */
  onSearchChange?: (term: string) => void;
  /** Hiện nút X xoá lựa chọn (mặc định true). Tắt khi đã có mục «trống» trong options hoặc ô quá hẹp. */
  clearable?: boolean;
}

const Combobox: React.FC<ComboboxProps> = ({
  options,
  value,
  onChange,
  label,
  placeholder: placeholderProp,
  searchPlaceholder: searchPlaceholderProp,
  error,
  required,
  className,
  disabled = false,
  icon,
  labelEnd,
  searchable = true,
  renderOption,
  renderValue,
  triggerClassName,
  dropdownInPortal = true,
  creatable = false,
  creatableLabel: creatableLabelProp,
  dropdownAutoHeight = false,
  onSearchChange,
  clearable = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  // Điện thoại: luôn mở dạng sheet phủ màn hình qua portal. Popover 320px ngay dưới ô sẽ bị
  // bàn phím ảo (~300px) che gần hết, chỉ còn thấy 1-2 lựa chọn.
  const isMobile = useIsMobile();
  // Trong Modal dùng chung: thân modal cuộn → dropdown tuyệt đối bị cắt, phải portal.
  const trongModal = useContext(TrongModalContext);
  const portalMode = dropdownInPortal || isMobile || trongModal;
  const { t } = useTranslation();
  const placeholder = placeholderProp ?? t('common.select.placeholderOne');
  const searchPlaceholder = searchPlaceholderProp ?? t('common.select.searchPlaceholder');
  const creatableLabel = creatableLabelProp ?? t('common.select.addNew');
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [dropdownRect, setDropdownRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  /** Trên mobile, scroll (keyboard/viewport) khi mở dropdown khiến listener đóng ngay → nháy. Bỏ qua scroll trong 400ms đầu. */
  const openedAtRef = useRef<number>(0);

  const updateDropdownRect = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const listHeight = 320;
    const spaceBelow = typeof window !== 'undefined' ? window.innerHeight - rect.bottom : listHeight;
    const openAbove = spaceBelow < Math.min(listHeight, 240);
    setDropdownRect({
      top: openAbove ? rect.top - listHeight - 4 : rect.bottom + 4,
      left: rect.left,
      width: rect.width,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    if (portalMode) {
      updateDropdownRect();
    }
  }, [isOpen, portalMode]);

  // Reset highlight khi mở lại hoặc khi danh sách lọc đổi (gõ tìm kiếm) — luôn bắt đầu ở đầu danh sách.
  // Điều chỉnh ngay khi render (so với giá trị trước) thay vì setState trong effect.
  const [prevHighlightKey, setPrevHighlightKey] = useState({ isOpen, searchTerm });
  if (prevHighlightKey.isOpen !== isOpen || prevHighlightKey.searchTerm !== searchTerm) {
    setPrevHighlightKey({ isOpen, searchTerm });
    setHighlightedIndex(0);
  }

  useEffect(() => {
    if (!isOpen) return;
    const el = document.getElementById(`${listboxId}-option-${highlightedIndex}`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex, isOpen, listboxId]);

  // Close when clicking outside (portal: also ignore clicks inside the portaled dropdown)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = (event.target as Node);
      if (containerRef.current?.contains(target)) return;
      if (portalMode && (target as Element).closest?.('[data-combobox-dropdown]')) return;
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside as (e: MouseEvent) => void);
    document.addEventListener('touchstart', handleClickOutside as (e: TouchEvent) => void, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside as (e: MouseEvent) => void);
      document.removeEventListener('touchstart', handleClickOutside as (e: TouchEvent) => void);
    };
  }, [portalMode]);

  // Escape đóng dropdown, KHÔNG đóng drawer/form bên ngoài. GenericDrawer cũng lắng
  // nghe Escape trên document — dùng stopImmediatePropagation để chặn handler đó chạy
  // (chỉ chặn được khi listener này được đăng ký trước, đúng vì Combobox là con nên
  // effect của nó chạy trước effect của GenericDrawer — React chạy effect từ trong ra).
  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.stopImmediatePropagation();
      setIsOpen(false);
    };
    // capture:true — chạy TRƯỚC listener bubble-phase của GenericDrawer trên cùng
    // document, bất kể thứ tự đăng ký (dropdown có thể mở lâu sau khi drawer đã mount).
    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, [isOpen]);

  // When dropdown in portal: close on scroll of outside elements. Trên mobile bỏ qua scroll trong 400ms sau khi mở để tránh nháy.
  useEffect(() => {
    // Sheet toàn màn trên điện thoại không trôi theo trang; bàn phím ảo bật lên còn làm cuộn viewport.
    if (!isOpen || !portalMode || isMobile) return;
    const onScroll = (e: Event) => {
      if (Date.now() - openedAtRef.current < 400) return;
      const target = e.target as Element | null;
      if (target?.closest?.('[data-combobox-dropdown]')) return;
      if (containerRef.current?.contains(target as Node)) return;
      setIsOpen(false);
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [isOpen, portalMode, isMobile]);

  // onSearchChange nên là hàm ổn định (vd setState) — đổi mỗi render sẽ gọi lại thừa.
  useEffect(() => {
    onSearchChange?.(isOpen ? searchTerm : '');
  }, [searchTerm, isOpen, onSearchChange]);

  // Filter options based on search term (or show all when not searchable)
  const filteredOptions = useMemo(() => {
    if (!searchable || !searchTerm || onSearchChange) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (option.subLabel && option.subLabel.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [options, searchTerm, searchable, onSearchChange]);

  // When creatable: show "Thêm mới: {searchTerm}" if searchTerm is non-empty and not exactly in options
  const canCreateNew = creatable && searchTerm.trim() !== '' && !options.some((o) => String(o.value).toLowerCase() === searchTerm.trim().toLowerCase());

  // Get selected option label (when creatable, value may not be in options)
  const selectedOption = options.find((opt) => opt.value === value)
    ?? (creatable && value != null && value !== '' ? { label: String(value), value } : undefined);

  const handleSelect = (optionValue: string | number) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleCreateNew = () => {
    const newVal = searchTerm.trim();
    if (newVal) {
      onChange(newVal);
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  // Bàn phím: ArrowUp/Down di chuyển highlight, Enter chọn — trước đây option chỉ là
  // <div onClick>, không thể hoàn thành form bằng bàn phím (mọi Combobox bắt buộc chặn luồng).
  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(i + 1, filteredOptions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = filteredOptions[highlightedIndex];
      if (opt) {
        handleSelect(opt.value);
      } else if (canCreateNew) {
        handleCreateNew();
      }
    }
  };

  const clearSelection = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  return (
    <div className={cn("w-full relative", className)} ref={containerRef}>
      {label && (
        <label className="text-xs font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 mb-1.5 flex items-center gap-1.5 text-foreground flex-wrap">
          {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
          <span className="inline-flex items-center gap-1 min-w-0">
            {label}
            {required && <span className="text-red-500 ml-0.5">*</span>}
            {labelEnd}
          </span>
        </label>
      )}
      
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        role="combobox"
        disabled={disabled}
        title={selectedOption?.label}
        className={cn(
          "relative w-full h-10 rounded-lg border border-border bg-background py-2 px-3 text-body-sm text-foreground ring-offset-background flex items-center justify-between cursor-pointer transition-all duration-200 text-left",
          isOpen ? "border-primary ring-2 ring-primary/20" : "hover:border-border/80 focus-within:border-border/80",
          error ? "border-destructive focus-visible:ring-destructive" : "",
          disabled ? "opacity-50 cursor-not-allowed bg-muted" : "",
          triggerClassName
        )}
        onClick={() => {
          if (disabled) return;
          const next = !isOpen;
          if (next) openedAtRef.current = Date.now();
          setIsOpen(next);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            openedAtRef.current = Date.now();
            setIsOpen(true);
            return;
          }
          // Khi không có ô tìm kiếm, dropdown mở nhưng không có input nào giữ focus —
          // trigger vẫn giữ focus nên phải tự xử lý điều hướng ở đây.
          if (isOpen && !searchable) handleListKeyDown(e);
        }}
      >
        <span className={cn("truncate flex-1 min-w-0", !selectedOption && "text-muted-foreground")}>
          {selectedOption ? (renderValue ? renderValue(selectedOption) : selectedOption.label) : placeholder}
        </span>
        
        <div className="flex items-center gap-1 shrink-0">
            {clearable && selectedOption && !disabled && (
                <div 
                    onClick={(e) => { e.stopPropagation(); clearSelection(e); }}
                    className="p-1 rounded-full hover:bg-muted text-muted-foreground transition-colors"
                    role="button"
                    tabIndex={-1}
                    aria-hidden
                >
                    <X size={14} />
                </div>
            )}
            <ChevronDown 
                size={16} 
                className={cn("text-muted-foreground transition-transform duration-200", isOpen && "rotate-180")} 
            />
        </div>
      </button>

      {error && <p className="text-xs font-medium text-destructive mt-1.5 ml-1">{error}</p>}

      {portalMode && isOpen && dropdownRect && typeof document !== 'undefined' ? (
        createPortal(
          <AnimatePresence>
            <motion.div
              id={listboxId}
              role="listbox"
              data-combobox-dropdown
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className={cn(
                'fixed z-[9999] flex flex-col bg-card overflow-hidden',
                isMobile ? 'inset-0' : 'border border-border rounded-xl shadow-xl'
              )}
              style={
                isMobile
                  ? { paddingTop: 'env(safe-area-inset-top, 0px)' }
                  : {
                      top: dropdownRect.top,
                      left: dropdownRect.left,
                      width: Math.max(dropdownRect.width, 280),
                      maxHeight: 320,
                      ...(dropdownAutoHeight ? {} : { height: 320 }),
                    }
              }
            >
              {isMobile && (
                <div className="flex-none flex items-center justify-between gap-2 pl-4 pr-2 h-12 border-b border-border">
                  <span className="text-sm font-semibold text-foreground truncate">{label ?? placeholder}</span>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label={t('common.close')}
                    className="h-10 w-10 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                  >
                    <X size={20} />
                  </button>
                </div>
              )}
              {searchable && (
                <div className="flex-none p-2 border-b border-border bg-card z-10">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      ref={inputRef}
                      type="text"
                      role="combobox"
                      aria-expanded={isOpen}
                      aria-controls={listboxId}
                      aria-autocomplete="list"
                      aria-activedescendant={filteredOptions[highlightedIndex] ? `${listboxId}-option-${highlightedIndex}` : undefined}
                      className="w-full pl-9 pr-3 py-2 text-body-sm text-foreground bg-muted border border-border rounded-lg placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                      placeholder={searchPlaceholder}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={handleListKeyDown}
                      // eslint-disable-next-line jsx-a11y/no-autofocus -- ô tìm kiếm trong dropdown vừa mở, focus ngay để gõ lọc
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                </div>
              )}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar p-1.5 space-y-1">
                {canCreateNew && (
                  <button
                    type="button"
                    className="w-full text-left flex items-center gap-2 px-3 py-2.5 rounded-lg text-body-sm cursor-pointer transition-colors text-primary hover:bg-primary/10 border border-primary/20"
                    onClick={(e) => { e.stopPropagation(); handleCreateNew(); }}
                  >
                    <Plus size={16} className="shrink-0" />
                    <span>{creatableLabel}: &quot;{searchTerm.trim()}&quot;</span>
                  </button>
                )}
                {filteredOptions.length === 0 && !canCreateNew ? (
                  <div className="py-8 text-center text-body-sm text-muted-foreground flex flex-col items-center">
                    <Search size={24} className="mb-2 opacity-20" />
                    {t('common.select.notFoundResult')}
                  </div>
                ) : (
                  filteredOptions.map((option, index) => {
                    const customRender = renderOption ? renderOption(option) : undefined;
                    return (
                      <div
                        key={option.value}
                        id={`${listboxId}-option-${index}`}
                        role="option"
                        tabIndex={-1}
                        aria-selected={value === option.value}
                        className={cn(
                          "flex items-center justify-between px-3 py-2.5 rounded-lg text-body-sm cursor-pointer transition-colors",
                          value === option.value
                            ? "bg-primary/10 text-foreground font-medium border border-primary/20"
                            : index === highlightedIndex
                              ? "bg-muted text-foreground"
                              : "text-foreground hover:bg-muted/50"
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelect(option.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            handleSelect(option.value);
                          }
                        }}
                      >
                        <div className="flex flex-col min-w-0 flex-1">
                          {customRender ?? (
                            <>
                              <span>{option.label}</span>
                              {option.subLabel && <span className="text-xs text-muted-foreground font-normal">{option.subLabel}</span>}
                            </>
                          )}
                        </div>
                        {value === option.value && <Check size={16} className="text-primary shrink-0" />}
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </AnimatePresence>,
          document.body
        )
      ) : (
        <AnimatePresence>
          {isOpen && !disabled && !portalMode && (
            <motion.div
              id={listboxId}
              role="listbox"
              data-combobox-dropdown
              initial={{ opacity: 0, y: 5, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute z-50 w-full mt-1 bg-card border border-border rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[320px]"
            >
              {searchable && (
                <div className="flex-none p-2 border-b border-border bg-card z-10">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      ref={inputRef}
                      type="text"
                      role="combobox"
                      aria-expanded={isOpen}
                      aria-controls={listboxId}
                      aria-autocomplete="list"
                      aria-activedescendant={filteredOptions[highlightedIndex] ? `${listboxId}-option-${highlightedIndex}` : undefined}
                      className="w-full pl-9 pr-3 py-2 text-body-sm text-foreground bg-muted border border-border rounded-lg placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                      placeholder={searchPlaceholder}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={handleListKeyDown}
                      // eslint-disable-next-line jsx-a11y/no-autofocus -- ô tìm kiếm trong dropdown vừa mở, focus ngay để gõ lọc
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                </div>
              )}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar p-1.5 space-y-1">
                {canCreateNew && (
                  <button
                    type="button"
                    className="w-full text-left flex items-center gap-2 px-3 py-2.5 rounded-lg text-body-sm cursor-pointer transition-colors text-primary hover:bg-primary/10 border border-primary/20"
                    onClick={(e) => { e.stopPropagation(); handleCreateNew(); }}
                  >
                    <Plus size={16} className="shrink-0" />
                    <span>{creatableLabel}: &quot;{searchTerm.trim()}&quot;</span>
                  </button>
                )}
                {filteredOptions.length === 0 && !canCreateNew ? (
                  <div className="py-8 text-center text-body-sm text-muted-foreground flex flex-col items-center">
                    <Search size={24} className="mb-2 opacity-20" />
                    {t('common.select.notFoundResult')}
                  </div>
                ) : (
                  filteredOptions.map((option, index) => {
                    const customRender = renderOption ? renderOption(option) : undefined;
                    return (
                      <div
                        key={option.value}
                        id={`${listboxId}-option-${index}`}
                        role="option"
                        tabIndex={-1}
                        aria-selected={value === option.value}
                        className={cn(
                          "flex items-center justify-between px-3 py-2.5 rounded-lg text-body-sm cursor-pointer transition-colors",
                          value === option.value
                            ? "bg-primary/10 text-foreground font-medium border border-primary/20"
                            : index === highlightedIndex
                              ? "bg-muted text-foreground"
                              : "text-foreground hover:bg-muted/50"
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelect(option.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            handleSelect(option.value);
                          }
                        }}
                      >
                        <div className="flex flex-col min-w-0 flex-1">
                          {customRender ?? (
                            <>
                              <span>{option.label}</span>
                              {option.subLabel && <span className="text-xs text-muted-foreground font-normal">{option.subLabel}</span>}
                            </>
                          )}
                        </div>
                        {value === option.value && <Check size={16} className="text-primary shrink-0" />}
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
};

export default Combobox;
