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
    const firstDow = new Date(draftYear, draftMonth - 1, 1).getDay(); // 0=Sun..6=Sat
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

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 ml-1 block text-sm font-medium text-[#111111]"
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
        className={`flex w-full items-center justify-between border bg-white text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5232D] ${
          compact
            ? 'h-11 rounded-full border-[#DDE2E8] px-4 text-sm'
            : 'h-16 rounded-lg border-[#DDE2E8] px-4'
        } ${open ? 'border-[#F5232D] ring-2 ring-[#F5232D]/15' : 'hover:border-[#F5232D]/60'}`}
      >
        <div className="min-w-0 flex-1">
          {formattedDisplay ? (
            compact ? (
              <span className="flex items-center gap-2 font-medium text-[#111111] tabular-nums">
                <Calendar className="h-4 w-4 shrink-0 text-[#D60B15]" aria-hidden="true" />
                <span>{formattedDisplay.dateStr}</span>
              </span>
            ) : (
              <>
                <span className="block text-base font-medium text-[#111111] tabular-nums sm:text-lg">
                  {formattedDisplay.dateStr}
                </span>
                <span className="block text-xs text-[#637280]">{formattedDisplay.weekday}</span>
              </>
            )
          ) : (
            <span className="text-sm text-[#637280]">
              {placeholder || t('Chọn ngày', 'Select date')}
            </span>
          )}
        </div>

        {showChevron && (
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#637280] transition-transform ${open ? 'rotate-180 text-[#F5232D]' : ''}`}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className={`absolute z-50 mt-2 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_14px_38px_rgba(0,0,0,0.16)] ${
            align === 'right' ? 'right-0 left-auto' : 'left-0 right-auto'
          }`}
        >
          {/* Mode Switch + Quick Shortcuts */}
          <div className="border-b border-[#F3F4F6] bg-[#FFF7F5] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-white p-0.5 ring-1 ring-[#FFE4E0]">
                <button
                  type="button"
                  onClick={() => setMode('listview')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    mode === 'listview'
                      ? 'bg-[#F5232D] text-white'
                      : 'text-[#637280] hover:text-[#111111]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Danh sách', 'ListView')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('calendar')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    mode === 'calendar'
                      ? 'bg-[#F5232D] text-white'
                      : 'text-[#637280] hover:text-[#111111]'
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
                      className="rounded-full border border-[#FFCCC7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#D60B15] transition-colors hover:bg-[#F5232D] hover:text-white"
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
              <div className="mb-2 grid grid-cols-3 gap-2 text-center text-[11px] font-bold tracking-wide text-[#637280] uppercase">
                <span>{t('Ngày', 'Day')}</span>
                <span>{t('Tháng', 'Month')}</span>
                <span>{t('Năm', 'Year')}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {/* Day ListView */}
                <div
                  role="listbox"
                  aria-label={t('Danh sách ngày', 'Day list')}
                  className="relative h-52 space-y-1 overflow-y-auto rounded-xl border border-[#F3F4F6] bg-[#FAFAFA] p-1"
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
                        className={`w-full rounded-lg py-1.5 text-center text-sm font-medium tabular-nums transition-colors ${
                          disabled
                            ? 'cursor-not-allowed text-[#D1D5DB]'
                            : selected
                              ? 'bg-[#F5232D] font-bold text-white shadow-xs'
                              : 'text-[#111111] hover:bg-[#FFF1F0] hover:text-[#D60B15]'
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
                  className="relative h-52 space-y-1 overflow-y-auto rounded-xl border border-[#F3F4F6] bg-[#FAFAFA] p-1"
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
                        className={`w-full rounded-lg py-1.5 text-center text-sm font-medium transition-colors ${
                          disabled
                            ? 'cursor-not-allowed text-[#D1D5DB]'
                            : selected
                              ? 'bg-[#F5232D] font-bold text-white shadow-xs'
                              : 'text-[#111111] hover:bg-[#FFF1F0] hover:text-[#D60B15]'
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
                  className="relative h-52 space-y-1 overflow-y-auto rounded-xl border border-[#F3F4F6] bg-[#FAFAFA] p-1"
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
                        className={`w-full rounded-lg py-1.5 text-center text-sm font-medium tabular-nums transition-colors ${
                          selected
                            ? 'bg-[#F5232D] font-bold text-white shadow-xs'
                            : 'text-[#111111] hover:bg-[#FFF1F0] hover:text-[#D60B15]'
                        }`}
                      >
                        {y}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#F3F4F6] pt-2.5">
                <span className="text-xs font-semibold text-[#D60B15] tabular-nums">
                  {String(draftDay).padStart(2, '0')}/{String(draftMonth).padStart(2, '0')}/{draftYear}
                </span>
                <button
                  type="button"
                  onClick={() => commitDate(draftYear, draftMonth, draftDay, true)}
                  className="rounded-full bg-[#F5232D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#D60B15]"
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
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#111111] hover:bg-[#FFF1F0] hover:text-[#D60B15]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="text-sm font-bold text-[#111111]">
                  {monthLabel(draftMonth)} {draftYear}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label={t('Tháng sau', 'Next month')}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#111111] hover:bg-[#FFF1F0] hover:text-[#D60B15]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold text-[#637280]">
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
                      className={`flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors ${
                        disabled
                          ? 'cursor-not-allowed text-[#D1D5DB]'
                          : isSelected
                            ? 'bg-[#F5232D] font-bold text-white shadow-xs'
                            : 'text-[#111111] hover:bg-[#FFF1F0] hover:text-[#D60B15]'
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
