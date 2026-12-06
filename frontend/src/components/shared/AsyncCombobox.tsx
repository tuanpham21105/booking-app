import * as React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLinkIcon, Loader2Icon, SearchIcon, XIcon } from 'lucide-react';
import { cn } from 'cn';

import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from '@/components/ui/combobox';
import { InputGroupAddon } from '@/components/ui/input-group';
import { Skeleton } from '@/components/ui/skeleton';

export interface AsyncComboboxOption<TData = unknown> {
  value: string;
  label: string;
  disabled?: boolean;
  data?: TData;
}

export interface AsyncComboboxFetchParams {
  search: string;
  page: number;
  limit: number;
  signal?: AbortSignal;
}

export interface AsyncComboboxFetchResult<TData = unknown> {
  items: AsyncComboboxOption<TData>[];
  hasNextPage: boolean;
  total?: number;
}

export interface AsyncComboboxProps<TData = unknown> {
  /** Giá trị đang được chọn */
  value?: string | null;
  /** Callback khi người dùng chọn hoặc xóa giá trị */
  onValueChange?: (
    value: string | null,
    option: AsyncComboboxOption<TData> | null
  ) => void;
  /** Hàm gọi API lấy danh sách phân trang theo từ khóa tìm kiếm */
  fetchOptions: (
    params: AsyncComboboxFetchParams
  ) => Promise<AsyncComboboxFetchResult<TData>>;
  /**
   * Thông tin option đang được chọn sẵn (dùng khi edit hoặc giá trị ban đầu
   * chưa nằm trong trang dữ liệu vừa tải).
   */
  selectedOption?: AsyncComboboxOption<TData> | null;
  /** Các lựa chọn tĩnh hiển thị ở đầu danh sách khi chưa nhập từ khóa tìm kiếm */
  staticOptions?: AsyncComboboxOption<TData>[];
  /** Placeholder khi chưa chọn giá trị */
  placeholder?: string;
  /** Placeholder cho ô tìm kiếm bên trong dropdown */
  searchPlaceholder?: string;
  /** Nội dung hiển thị khi không tìm thấy kết quả */
  emptyText?: string;
  /** Số lượng phần tử mỗi trang (mặc định: 15) */
  pageSize?: number;
  /** Thời gian debounce tìm kiếm tính bằng ms (mặc định: 300) */
  searchDebounceMs?: number;
  /** Tự động tải trang tiếp theo khi scroll tới cuối danh sách (mặc định: true) */
  autoLoadMore?: boolean;
  /** Đường dẫn tới trang danh sách đầy đủ của đối tượng (ví dụ: "/providers") */
  listPageHref?: string;
  /** Nhãn nút chuyển hướng sang trang danh sách */
  listPageLabel?: string;
  /** Dòng thông báo khi vẫn còn dữ liệu ở các trang sau */
  hasMoreText?: string;
  /** Cho phép xóa lựa chọn hiện tại trực tiếp trên trigger */
  allowClear?: boolean;
  /** Vô hiệu hóa component */
  disabled?: boolean;
  /** Trạng thái lỗi validation */
  'aria-invalid'?: boolean;
  /** ID cho trigger button */
  id?: string;
  /** Custom className cho trigger */
  className?: string;
  /** Custom className cho popup content */
  contentClassName?: string;
  /** Kích thước trigger */
  size?: 'sm' | 'default';
  /** Tùy biến hiển thị cho từng item trong danh sách */
  renderOption?: (option: AsyncComboboxOption<TData>) => React.ReactNode;
}

const SCROLL_THRESHOLD_PX = 24;

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === 'ERR_CANCELED')
  );
}

/**
 * Shared Combobox hỗ trợ tìm kiếm phía server (debounced), phân trang vô hạn khi scroll
 * và tùy chọn điều hướng sang trang danh sách đầy đủ của đối tượng.
 */
export function AsyncCombobox<TData = unknown>({
  value,
  onValueChange,
  fetchOptions,
  selectedOption,
  staticOptions = [],
  placeholder = 'Chọn...',
  searchPlaceholder = 'Tìm kiếm theo tên...',
  emptyText = 'Không tìm thấy kết quả',
  pageSize = 15,
  searchDebounceMs = 300,
  autoLoadMore = true,
  listPageHref,
  listPageLabel = 'Xem trang danh sách',
  hasMoreText = 'Còn thêm kết quả khác',
  allowClear = false,
  disabled = false,
  'aria-invalid': ariaInvalid,
  id,
  className,
  contentClassName,
  size = 'default',
  renderOption,
}: AsyncComboboxProps<TData>) {
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');

  const [items, setItems] = React.useState<AsyncComboboxOption<TData>[]>([]);
  const [page, setPage] = React.useState(1);
  const [hasNextPage, setHasNextPage] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Lưu lại option đã chọn gần nhất để trigger luôn hiển thị đúng nhãn ngay cả khi search đổi danh sách
  const [cachedSelected, setCachedSelected] =
    React.useState<AsyncComboboxOption<TData> | null>(null);

  const fetchOptionsRef = React.useRef(fetchOptions);
  React.useEffect(() => {
    fetchOptionsRef.current = fetchOptions;
  }, [fetchOptions]);

  const abortControllerRef = React.useRef<AbortController | null>(null);
  const requestIdRef = React.useRef(0);

  // Debounce từ khóa tìm kiếm
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, searchDebounceMs);

    return () => window.clearTimeout(timer);
  }, [searchQuery, searchDebounceMs]);

  const executeFetch = React.useCallback(
    async (
      targetPage: number,
      search: string,
      options: { append: boolean }
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const currentRequestId = ++requestIdRef.current;

      try {
        const result = await fetchOptionsRef.current({
          search,
          page: targetPage,
          limit: pageSize,
          signal: controller.signal,
        });

        if (currentRequestId !== requestIdRef.current) {
          return;
        }

        setPage(targetPage);
        setHasNextPage(result.hasNextPage);
        setItems((prev) => {
          if (!options.append) {
            return result.items;
          }
          const existingValues = new Set(prev.map((item) => item.value));
          const uniqueNextItems = result.items.filter(
            (item) => !existingValues.has(item.value)
          );
          return [...prev, ...uniqueNextItems];
        });
      } catch (err) {
        if (isAbortError(err) || currentRequestId !== requestIdRef.current) {
          return;
        }
        setError('Không thể tải dữ liệu. Vui lòng thử lại.');
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [pageSize]
  );

  // Tải trang đầu tiên khi mở dropdown hoặc khi từ khóa tìm kiếm thay đổi
  React.useEffect(() => {
    if (!open) {
      return;
    }

    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setError(null);
      void executeFetch(1, debouncedSearch, { append: false });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      abortControllerRef.current?.abort();
    };
  }, [open, debouncedSearch, executeFetch]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      abortControllerRef.current?.abort();
      setSearchQuery('');
      setDebouncedSearch('');
      setError(null);
    }
  };

  const handleInputValueChange = (
    nextInputValue: string,
    eventDetails: { reason: string }
  ) => {
    // Bỏ qua sự kiện item-press để không ghi đè ô tìm kiếm bằng nhãn của item vừa chọn
    if (eventDetails.reason === 'item-press') {
      return;
    }
    setSearchQuery(nextInputValue);
  };

  const findOptionByValue = (
    targetValue: string | null | undefined
  ): AsyncComboboxOption<TData> | null => {
    if (!targetValue) {
      return null;
    }
    const fromStatic = staticOptions.find((opt) => opt.value === targetValue);
    if (fromStatic) {
      return fromStatic;
    }
    const fromItems = items.find((opt) => opt.value === targetValue);
    if (fromItems) {
      return fromItems;
    }
    if (selectedOption && selectedOption.value === targetValue) {
      return selectedOption;
    }
    if (cachedSelected && cachedSelected.value === targetValue) {
      return cachedSelected;
    }
    return null;
  };

  const handleSelectValue = (nextValue: string | null) => {
    const matchedOption = findOptionByValue(nextValue);
    setCachedSelected(matchedOption);
    onValueChange?.(nextValue, matchedOption);
    setOpen(false);
  };

  const handleClearSelection = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setCachedSelected(null);
    onValueChange?.(null, null);
  };

  const handleListScroll = (event: React.UIEvent<HTMLDivElement>) => {
    if (!autoLoadMore || !hasNextPage || isLoading || isLoadingMore || error) {
      return;
    }
    const target = event.currentTarget;
    const distanceToBottom =
      target.scrollHeight - target.scrollTop - target.clientHeight;
    if (distanceToBottom <= SCROLL_THRESHOLD_PX) {
      setIsLoadingMore(true);
      setError(null);
      void executeFetch(page + 1, debouncedSearch, { append: true });
    }
  };

  const visibleStaticOptions =
    debouncedSearch.length === 0 ? staticOptions : [];
  const hasAnyVisibleItems =
    visibleStaticOptions.length > 0 || items.length > 0;

  const currentSelectedOption = findOptionByValue(value);
  const displayLabel = currentSelectedOption?.label ?? (value || '');
  const showClearButton = allowClear && Boolean(value) && !disabled;

  return (
    <Combobox
      open={open}
      onOpenChange={handleOpenChange}
      value={value ?? null}
      onValueChange={handleSelectValue}
      inputValue={searchQuery}
      onInputValueChange={handleInputValueChange}
      filter={null}
      disabled={disabled}
    >
      <div className="relative w-full">
        <ComboboxTrigger
          id={id}
          data-size={size}
          aria-invalid={ariaInvalid}
          disabled={disabled}
          className={cn(
            'flex w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
            showClearButton && 'pr-7',
            className
          )}
        >
          <span
            className={cn(
              'truncate text-left',
              !displayLabel && 'text-muted-foreground'
            )}
          >
            {displayLabel || placeholder}
          </span>
        </ComboboxTrigger>

        {showClearButton && (
          <button
            type="button"
            onClick={handleClearSelection}
            aria-label="Xóa lựa chọn"
            className="absolute top-1/2 right-7 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <XIcon className="size-3.5" />
          </button>
        )}
      </div>

      <ComboboxContent className={contentClassName}>
        <ComboboxInput
          placeholder={searchPlaceholder}
          showTrigger={false}
          showClear={Boolean(searchQuery)}
          autoFocus
        >
          <InputGroupAddon align="inline-start">
            <SearchIcon className="size-4 text-muted-foreground" />
          </InputGroupAddon>
        </ComboboxInput>

        <ComboboxList onScroll={handleListScroll}>
          {isLoading && items.length === 0 ? (
            <div className="space-y-1 p-1">
              <Skeleton className="h-7 w-full rounded-md" />
              <Skeleton className="h-7 w-full rounded-md" />
              <Skeleton className="h-7 w-full rounded-md" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 px-2 py-4 text-center text-xs text-muted-foreground">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  const shouldAppend = items.length > 0;
                  if (shouldAppend) {
                    setIsLoadingMore(true);
                  } else {
                    setIsLoading(true);
                  }
                  setError(null);
                  void executeFetch(
                    shouldAppend ? page + 1 : 1,
                    debouncedSearch,
                    { append: shouldAppend }
                  );
                }}
                className="font-medium text-primary hover:underline"
              >
                Thử lại
              </button>
            </div>
          ) : (
            <>
              {visibleStaticOptions.map((option) => (
                <ComboboxItem
                  key={`static-${option.value}`}
                  value={option.value}
                  disabled={option.disabled}
                >
                  {renderOption ? (
                    renderOption(option)
                  ) : (
                    <span className="truncate">{option.label}</span>
                  )}
                </ComboboxItem>
              ))}

              {items.map((option) => (
                <ComboboxItem
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                >
                  {renderOption ? (
                    renderOption(option)
                  ) : (
                    <span className="truncate">{option.label}</span>
                  )}
                </ComboboxItem>
              ))}

              {!hasAnyVisibleItems && (
                <div className="py-5 text-center text-sm text-muted-foreground">
                  {emptyText}
                </div>
              )}

              {isLoadingMore && (
                <div className="flex items-center justify-center gap-1.5 py-2 text-xs text-muted-foreground">
                  <Loader2Icon className="size-3.5 animate-spin" />
                  <span>Đang tải thêm...</span>
                </div>
              )}

              {!isLoadingMore && !autoLoadMore && hasNextPage && (
                <div className="px-2 py-1.5 text-center text-xs text-muted-foreground">
                  {hasMoreText}
                </div>
              )}
            </>
          )}
        </ComboboxList>

        {listPageHref && (
          <div className="border-t border-border p-1">
            <Link
              to={listPageHref}
              onClick={() => setOpen(false)}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <span className="truncate">
                {hasNextPage ? `${hasMoreText} · ${listPageLabel}` : listPageLabel}
              </span>
              <ExternalLinkIcon className="size-3.5 shrink-0" />
            </Link>
          </div>
        )}
      </ComboboxContent>
    </Combobox>
  );
}
