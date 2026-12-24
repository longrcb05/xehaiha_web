import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface DatePickerFieldProps {
  id: string;
  label: string;
  value: string; // YYYY-MM-DD or ''
  minDate?: string; // YYYY-MM-DD
  placeholder?: string;
  onChange: (isoDate: string) => void;
  compact?: boolean;
  variant?: 'default' | 'hero';
  align?: 'left' | 'right';
  showChevron?: boolean;
}

function parseIso(iso: string): { year: number; month: number; day: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m, day: d };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function addDays(baseIso: string, delta: number): string {
  const parsed = parseIso(baseIso);
  const d = parsed
    ? new Date(parsed.year, parsed.month - 1, parsed.day)
    : new Date();
  d.setDate(d.getDate() + delta);
  return toIso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function DatePickerField({
  id,
  label,
  value,
  minDate,
  placeholder,
  onChange,
  compact = false,
  variant = 'default',
  align = 'left',
  showChevron = true,
}: DatePickerFieldProps) {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'listview' | 'calendar'>('listview');
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const todayIso = useMemo(() => {
    const now = new Date();
    return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);

  const effectiveMin = minDate || todayIso;
  const parsedMin = parseIso(effectiveMin) ?? parseIso(todayIso)!;
  const parsedValue = parseIso(value) ?? parsedMin;

  const [draftYear, setDraftYear] = useState(parsedValue.year);
  const [draftMonth, setDraftMonth] = useState(parsedValue.month);
  const [draftDay, setDraftDay] = useState(parsedValue.day);

  // Sync draft when external value changes or popover opens
  useEffect(() => {
    if (!open) return;
    const base = parseIso(value) ?? parsedMin;
    setDraftYear(base.year);
    setDraftMonth(base.month);
    setDraftDay(base.day);
  }, [open, value, effectiveMin]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll selected Day / Month / Year options into view when ListView opens
  useEffect(() => {
    if (!open || mode !== 'listview') return;
    const rafId = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      panel.querySelectorAll<HTMLElement>('[role="listbox"]').forEach((listbox) => {
        const selected = listbox.querySelector<HTMLElement>('[aria-selected="true"]');
        if (selected) {
          listbox.scrollTop = Math.max(
            0,
            selected.offsetTop - listbox.clientHeight / 2 + selected.clientHeight / 2,
          );
        }
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [open, mode]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const years = useMemo(() => {
    const startYear = parsedMin.year;
    return [startYear, startYear + 1, startYear + 2];
  }, [parsedMin.year]);

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);
  const maxDays = getDaysInMonth(draftYear, draftMonth);
  const days = useMemo(() => Array.from({ length: maxDays }, (_, i) => i + 1), [maxDays]);

  const isDateDisabled = (y: number, m: number, d: number) => toIso(y, m, d) < effectiveMin;

  const commitDate = (y: number, m: number, d: number, closeAfter = false) => {
    const safeDay = Math.min(d, getDaysInMonth(y, m));
    let candidate = toIso(y, m, safeDay);
    if (candidate < effectiveMin) {
      candidate = effectiveMin;
      const minP = parseIso(effectiveMin)!;
      setDraftYear(minP.year);
      setDraftMonth(minP.month);
      setDraftDay(minP.day);
    } else {
      setDraftYear(y);
      setDraftMonth(m);
      setDraftDay(safeDay);
    }
    onChange(candidate);
    if (closeAfter) setOpen(false);
  };

  const formattedDisplay = useMemo(() => {
    const p = parseIso(value);
    if (!p) return null;
    const dateObj = new Date(p.year, p.month - 1, p.day);
    const viDays = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const enDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return {
      dateStr: `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}/${p.year}`,
      weekday: lang === 'en' ? enDays[dateObj.getDay()] : viDays[dateObj.getDay()],
    };
  }, [value, lang]);

  // Calendar grid helper
  const calendarCells = useMemo(() => {
    const firstDow = new Date(draftYear, draftMonth - 1, 1).getDay();
    const mondayOffset = firstDow === 0 ? 6 : firstDow - 1;
    const cells: (number | null)[] = [];
    for (let i = 0; i < mondayOffset; i++) cells.push(null);
    for (let d = 1; d <= maxDays; d++) cells.push(d);
    return cells;
  }, [draftYear, draftMonth, maxDays]);

  const monthLabel = (m: number) =>
    lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]
      : `Tháng ${m}`;

  const weekHeaders =
    lang === 'en'
      ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
      : ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  const shiftMonth = (delta: number) => {
    let nextMonth = draftMonth + delta;
    let nextYear = draftYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    if (nextYear < parsedMin.year || nextYear > parsedMin.year + 2) return;
    setDraftYear(nextYear);
    setDraftMonth(nextMonth);
  };

  const isHero = variant === 'hero';

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label
          htmlFor={id}
          className={
            isHero
              ? 'mb-1.5 ml-1 block text-[11px] font-extrabold tracking-wider text-gray-500 uppercase'
              : 'mb-1.5 ml-1 block text-sm font-semibold text-gray-800'
          }
        >
          {label}
        </label>
      )}

      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between border bg-white text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] ${
          compact
            ? 'h-11 rounded-xl border-gray-200 px-3.5 text-sm'
            : isHero
              ? 'h-[60px] rounded-2xl border-gray-200 bg-gray-50/70 px-4 hover:bg-white'
              : 'h-14 rounded-xl border-gray-200 px-4'
        } ${
          open
            ? 'border-[#b91c1c] bg-white ring-2 ring-[#b91c1c]/20'
            : 'border-stone-200 hover:border-stone-300'
        }`}
      >
        <div className="min-w-0 flex-1">
          {formattedDisplay ? (
            compact ? (
              <span className="flex items-center gap-2 font-semibold text-gray-900 tabular-nums">
                <Calendar className="h-4 w-4 shrink-0 text-[#b91c1c]" aria-hidden="true" />
                <span>{formattedDisplay.dateStr}</span>
              </span>
            ) : (
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 shrink-0 text-[#b91c1c]" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block truncate text-[15px] font-bold text-[#1c1917] tabular-nums">
                    {formattedDisplay.dateStr}
                  </span>
                  <span className="block text-[11px] font-medium text-gray-500">
                    {formattedDisplay.weekday}
                  </span>
                </div>
              </div>
            )
          ) : (
            <span className="flex items-center gap-2 text-sm font-medium text-gray-400">
              <Calendar className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
              <span className="truncate">{placeholder || t('Chọn ngày', 'Select date')}</span>
            </span>
          )}
        </div>

        {showChevron && (
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${
              open ? 'rotate-180 text-[#b91c1c]' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className={`absolute z-50 mt-2 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_16px_42px_rgba(28,25,27,0.14)] ${
            align === 'right' ? 'right-0 left-auto' : 'left-0 right-auto'
          }`}
        >
          {/* Mode Switch + Quick Shortcuts */}
          <div className="border-b border-stone-200 bg-stone-50 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-white p-0.5 ring-1 ring-stone-200">
                <button
                  type="button"
                  onClick={() => setMode('listview')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    mode === 'listview'
                      ? 'bg-[#b91c1c] text-white'
                      : 'text-gray-600 hover:text-[#1c1917]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Danh sách', 'ListView')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('calendar')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    mode === 'calendar'
                      ? 'bg-[#b91c1c] text-white'
                      : 'text-gray-600 hover:text-[#1c1917]'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Lịch', 'Calendar')}</span>
                </button>
              </div>

              {/* Quick chips */}
              <div className="flex items-center gap-1">
                {[
                  { offset: 0, label: t('Hôm nay', 'Today') },
                  { offset: 1, label: t('Ngày mai', 'Tomorrow') },
                ].map((q) => {
                  const targetIso = addDays(effectiveMin, q.offset);
                  return (
                    <button
                      key={q.offset}
                      type="button"
                      onClick={() => {
                        onChange(targetIso);
                        setOpen(false);
                      }}
                      className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#991b1b] transition-colors hover:border-[#b91c1c] hover:bg-[#b91c1c] hover:text-white"
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* MODE 1: 3-Column Scrollable ListView (Ngày / Tháng / Năm) */}
          {mode === 'listview' ? (
            <div className="p-3">
              <div className="mb-2 grid grid-cols-3 gap-2 text-center text-[11px] font-extrabold tracking-wide text-gray-500 uppercase">
                <span>{t('Ngày', 'Day')}</span>
                <span>{t('Tháng', 'Month')}</span>
                <span>{t('Năm', 'Year')}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {/* Day ListView */}
                <div
                  role="listbox"
                  aria-label={t('Danh sách ngày', 'Day list')}
                  className="relative h-52 space-y-1 overflow-y-auto rounded-xl border border-gray-100 bg-gray-50/70 p-1"
                >
                  {days.map((d) => {
                    const disabled = isDateDisabled(draftYear, draftMonth, d);
                    const selected = d === draftDay;
                    return (
                      <button
                        key={d}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={disabled}
                        onClick={() => commitDate(draftYear, draftMonth, d, false)}
                        className={`w-full rounded-lg py-1.5 text-center text-sm font-semibold tabular-nums transition-colors ${
                          disabled
                            ? 'cursor-not-allowed text-gray-300'
                            : selected
                              ? 'bg-[#b91c1c] font-bold text-white shadow-xs'
                              : 'text-gray-800 hover:bg-red-50 hover:text-[#991b1b]'
                        }`}
                      >
                        {String(d).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>

                {/* Month ListView */}
                <div
                  role="listbox"
                  aria-label={t('Danh sách tháng', 'Month list')}
                  className="relative h-52 space-y-1 overflow-y-auto rounded-xl border border-gray-100 bg-gray-50/70 p-1"
                >
                  {months.map((m) => {
                    const disabled =
                      draftYear === parsedMin.year && m < parsedMin.month;
                    const selected = m === draftMonth;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={disabled}
                        onClick={() => commitDate(draftYear, m, draftDay, false)}
                        className={`w-full rounded-lg py-1.5 text-center text-sm font-semibold transition-colors ${
                          disabled
                            ? 'cursor-not-allowed text-gray-300'
                            : selected
                              ? 'bg-[#b91c1c] font-bold text-white shadow-xs'
                              : 'text-gray-800 hover:bg-red-50 hover:text-[#991b1b]'
                        }`}
                      >
                        {monthLabel(m)}
                      </button>
                    );
                  })}
                </div>

                {/* Year ListView */}
                <div
                  role="listbox"
                  aria-label={t('Danh sách năm', 'Year list')}
                  className="relative h-52 space-y-1 overflow-y-auto rounded-xl border border-gray-100 bg-gray-50/70 p-1"
                >
                  {years.map((y) => {
                    const selected = y === draftYear;
                    return (
                      <button
                        key={y}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => commitDate(y, draftMonth, draftDay, false)}
                        className={`w-full rounded-lg py-1.5 text-center text-sm font-semibold tabular-nums transition-colors ${
                          selected
                            ? 'bg-[#b91c1c] font-bold text-white shadow-xs'
                            : 'text-gray-800 hover:bg-red-50 hover:text-[#991b1b]'
                        }`}
                      >
                        {y}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5">
                <span className="text-xs font-bold text-[#b91c1c] tabular-nums">
                  {String(draftDay).padStart(2, '0')}/{String(draftMonth).padStart(2, '0')}/{draftYear}
                </span>
                <button
                  type="button"
                  onClick={() => commitDate(draftYear, draftMonth, draftDay, true)}
                  className="tl-btn-sky rounded-xl px-4 py-1.5 text-xs font-bold text-white"
                >
                  {t('Xác nhận', 'Apply')}
                </button>
              </div>
            </div>
          ) : (
            /* MODE 2: Visual Month Calendar */
            <div className="p-3.5">
              <div className="mb-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label={t('Tháng trước', 'Previous month')}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-gray-700 hover:bg-red-50 hover:text-[#991b1b]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="text-sm font-extrabold text-[#1c1917]">
                  {monthLabel(draftMonth)} {draftYear}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label={t('Tháng sau', 'Next month')}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-gray-700 hover:bg-red-50 hover:text-[#991b1b]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-bold text-gray-500">
                {weekHeaders.map((wh) => (
                  <span key={wh} className="py-1">
                    {wh}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((dayNum, idx) => {
                  if (dayNum === null) {
                    return <span key={`empty-${idx}`} />;
                  }
                  const disabled = isDateDisabled(draftYear, draftMonth, dayNum);
                  const isSelected = toIso(draftYear, draftMonth, dayNum) === value;
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      disabled={disabled}
                      onClick={() => commitDate(draftYear, draftMonth, dayNum, true)}
                      className={`flex h-9 w-full items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                        disabled
                          ? 'cursor-not-allowed text-gray-300'
                          : isSelected
                            ? 'bg-[#b91c1c] font-bold text-white shadow-xs'
                            : 'text-gray-800 hover:bg-red-50 hover:text-[#991b1b]'
                      }`}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
