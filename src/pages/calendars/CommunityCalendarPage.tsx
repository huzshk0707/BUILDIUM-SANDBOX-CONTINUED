import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, X } from 'lucide-react';
import { Button } from '../../components/primitives/Button';
import { SelectDropdown } from '../../components/primitives/Dropdowns';
import { useAppStore } from '../../store/useAppStore';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const TODAY_YEAR = 2026;
const TODAY_MONTH = 11; // December (0-indexed)
const TODAY_DAY = 11;

type CalendarViewMode = 'Day' | 'Week' | 'Month';

interface CalendarGridCell {
  year: number;
  month: number; // 0-indexed
  day: number;
  inCurrentMonth: boolean;
  dateKey: string;
}

function buildMonthGrid(year: number, month: number): CalendarGridCell[] {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthYear = month === 0 ? year - 1 : year;
  const prevMonthIndex = month === 0 ? 11 : month - 1;
  const daysInPrevMonth = new Date(prevMonthYear, prevMonthIndex + 1, 0).getDate();

  const cells: CalendarGridCell[] = [];

  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    cells.push({
      year: prevMonthYear,
      month: prevMonthIndex,
      day,
      inCurrentMonth: false,
      dateKey: `${prevMonthIndex + 1}/${day}/${prevMonthYear}`,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      year,
      month,
      day,
      inCurrentMonth: true,
      dateKey: `${month + 1}/${day}/${year}`,
    });
  }

  const nextMonthYear = month === 11 ? year + 1 : year;
  const nextMonthIndex = month === 11 ? 0 : month + 1;
  let trailingDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push({
      year: nextMonthYear,
      month: nextMonthIndex,
      day: trailingDay,
      inCurrentMonth: false,
      dateKey: `${nextMonthIndex + 1}/${trailingDay}/${nextMonthYear}`,
    });
    trailingDay += 1;
  }

  return cells;
}

export const CommunityCalendarPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const calendarEvents = useAppStore((s) => s.calendarEvents);

  const [viewYear, setViewYear] = useState<number>(TODAY_YEAR);
  const [viewMonth, setViewMonth] = useState<number>(TODAY_MONTH);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('Month');

  // Supports selecting up to 15 properties via dropdown + removable chips while preserving
  // single-select 'all' compatibility for Phase 5 E2E tests (`calendars.community.propertyFilter`).
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);

  // Preview-only modal fields (canceled cleanly — never creates real resident invitations or mutates tasks)
  const [draftTitle, setDraftTitle] = useState('');
  const [draftPropertyId, setDraftPropertyId] = useState('');
  const [draftInvitees, setDraftInvitees] = useState('All residents at selected property');
  const [draftStartDate, setDraftStartDate] = useState('12/11/2026');
  const [draftStartHour, setDraftStartHour] = useState('12');
  const [draftStartMinute, setDraftStartMinute] = useState('00');
  const [draftStartPeriod, setDraftStartPeriod] = useState<'AM' | 'PM'>('PM');
  const [draftEndDate, setDraftEndDate] = useState('12/11/2026');
  const [draftEndHour, setDraftEndHour] = useState('01');
  const [draftEndMinute, setDraftEndMinute] = useState('00');
  const [draftEndPeriod, setDraftEndPeriod] = useState<'AM' | 'PM'>('PM');
  const [draftAllDay, setDraftAllDay] = useState(false);
  const [draftRepeat, setDraftRepeat] = useState('Does not repeat');
  const [draftLocation, setDraftLocation] = useState('');
  const [cancelBanner, setCancelBanner] = useState<string | null>(null);

  const monthCells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const activePropertyFilterValue =
    selectedPropertyIds.length === 1 ? selectedPropertyIds[0] : 'all';

  const handlePropertyDropdownChange = (value: string) => {
    if (value === 'all') {
      setSelectedPropertyIds([]);
      return;
    }
    setSelectedPropertyIds((prev) => {
      if (prev.includes(value)) return prev;
      if (prev.length >= 15) return prev;
      return [...prev, value];
    });
  };

  const handleRemovePropertyChip = (propertyId: string) => {
    setSelectedPropertyIds((prev) => prev.filter((id) => id !== propertyId));
  };

  const visibleEvents = useMemo(() => {
    return calendarEvents.filter((ev) => {
      if (
        selectedPropertyIds.length > 0 &&
        (!ev.propertyId || !selectedPropertyIds.includes(ev.propertyId))
      ) {
        return false;
      }
      return true;
    });
  }, [calendarEvents, selectedPropertyIds]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof visibleEvents>();
    for (const ev of visibleEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [visibleEvents]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    setViewYear(TODAY_YEAR);
    setViewMonth(TODAY_MONTH);
  };

  const handleCloseCreateModal = (reason: 'cancel' | 'preview-blocked') => {
    setShowCreateEventModal(false);
    setDraftTitle('');
    setDraftLocation('');
    setCancelBanner(
      reason === 'cancel'
        ? 'Event creation canceled. No resident-facing event was created.'
        : 'Preview boundary: Community calendar publishing and resident invitations are disabled in this offline training sandbox.'
    );
  };

  const monthHeading = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
  const selectedProperties = selectedPropertyIds
    .map((id) => properties.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const todayWeekCells = useMemo(() => {
    // Show week containing day 11 (or first week of viewed month)
    const targetIdx = monthCells.findIndex(
      (c) => c.inCurrentMonth && c.day === (viewYear === TODAY_YEAR && viewMonth === TODAY_MONTH ? TODAY_DAY : 1)
    );
    const weekStart = targetIdx >= 0 ? Math.floor(targetIdx / 7) * 7 : 0;
    return monthCells.slice(weekStart, weekStart + 7);
  }, [monthCells, viewMonth, viewYear]);

  const activeDayKey =
    viewYear === TODAY_YEAR && viewMonth === TODAY_MONTH
      ? `${TODAY_MONTH + 1}/${TODAY_DAY}/${TODAY_YEAR}`
      : `${viewMonth + 1}/1/${viewYear}`;
  const activeDayEvents = eventsByDate.get(activeDayKey) ?? [];

  return (
    <div className="p-6" data-testid="calendars.community.page">
      {/* Header matching 09-calendar-after-task-reload.png */}
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-[#22292f]">
            Community calendar
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#6d7a87]">
            Create and manage events to display to residents at selected properties.
          </p>
        </div>

        <Button
          variant="primary"
          data-testid="calendars.community.createEventBtn"
          onClick={() => {
            setCancelBanner(null);
            setDraftPropertyId(selectedPropertyIds[0] ?? properties[0]?.id ?? '');
            setShowCreateEventModal(true);
          }}
        >
          Create event
        </Button>
      </div>

      {/* Resident-facing disclosure matching Lesson 16 */}
      <div
        data-testid="calendars.community.disclosure"
        className="mb-4 flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-4 py-2.5 text-[12px] text-[#355269]"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
        <div>
          <span className="font-semibold">
            This calendar displays events to residents at selected properties.
          </span>{' '}
          Internal staff tasks, due dates, work orders, and projects do not appear on the Community
          calendar.
        </div>
      </div>

      {cancelBanner && (
        <div
          data-testid="calendars.community.statusBanner"
          className="mb-4 rounded-[3px] border border-[#dce1e5] bg-[#fafbfc] px-4 py-2.5 text-[12px] text-[#45505a]"
        >
          {cancelBanner}
        </div>
      )}

      {/* Two-column Buildium layout: Left property selector card + Right calendar card */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* Left: ADD PROPERTIES (UP TO 15) */}
        <aside
          data-testid="calendars.community.propertyPanel"
          className="w-full shrink-0 rounded-[4px] border border-[#dce1e5] bg-white p-4 lg:min-h-[540px] lg:w-[250px]"
        >
          <div className="mb-2 text-[10.5px] font-bold tracking-wider text-[#5c6873] uppercase">
            ADD PROPERTIES (UP TO 15)
          </div>

          <SelectDropdown
            testId="calendars.community.propertyFilter"
            value={activePropertyFilterValue}
            onChange={handlePropertyDropdownChange}
            options={[
              { value: 'all', label: 'All properties' },
              ...properties.map((p) => ({ value: p.id, label: p.name })),
            ]}
            className="w-full"
          />

          <div className="mt-3 space-y-2" data-testid="calendars.community.selectedProperties">
            {selectedProperties.map((prop) => (
              <div
                key={prop.id}
                data-testid={`calendars.community.chip.${prop.id}`}
                className="flex items-center justify-between gap-2 rounded-[3px] border border-[#f0ad95] bg-[#fde6dc] px-2.5 py-1.5 text-[12px] font-medium text-[#22292f]"
              >
                <span className="truncate">{prop.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${prop.name}`}
                  data-testid={`calendars.community.chip.remove.${prop.id}`}
                  onClick={() => handleRemovePropertyChip(prop.id)}
                  className="shrink-0 text-[#45505a] hover:text-[#111820]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {selectedProperties.length === 0 && (
              <p className="text-[11.5px] text-[#7b8794]">
                Showing all properties ({visibleEvents.length} resident{' '}
                {visibleEvents.length === 1 ? 'event' : 'events'}).
              </p>
            )}
          </div>
        </aside>

        {/* Right: Calendar toolbar + Grid */}
        <section
          className="min-w-0 flex-1 overflow-hidden rounded-[4px] border border-[#dce1e5] bg-white"
          data-testid="calendars.community.grid"
        >
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce1e5] px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="calendars.community.action.today"
                onClick={handleToday}
                className="rounded-[3px] border border-[#cfd5da] bg-white px-3 py-1.5 text-[12px] font-medium text-[#45505a] hover:bg-[#f4f6f8]"
              >
                Today
              </button>
              <div className="inline-flex overflow-hidden rounded-[3px] border border-[#cfd5da]">
                <button
                  type="button"
                  aria-label="Previous month"
                  data-testid="calendars.community.action.prev"
                  onClick={handlePrevMonth}
                  className="border-r border-[#cfd5da] bg-white px-2.5 py-1.5 text-[#5c6873] hover:bg-[#f4f6f8]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  data-testid="calendars.community.action.next"
                  onClick={handleNextMonth}
                  className="bg-white px-2.5 py-1.5 text-[#5c6873] hover:bg-[#f4f6f8]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <h2
              data-testid="calendars.community.monthHeading"
              className="text-[17px] font-bold text-[#22292f]"
            >
              {monthHeading}
            </h2>

            <div
              className="inline-flex overflow-hidden rounded-[3px] border border-[#cfd5da]"
              role="group"
              aria-label="Calendar view mode"
            >
              {(['Day', 'Week', 'Month'] as CalendarViewMode[]).map((mode) => {
                const active = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`calendars.community.view.${mode.toLowerCase()}`}
                    onClick={() => setViewMode(mode)}
                    className={`border-r border-[#cfd5da] px-3 py-1.5 text-[12px] font-medium last:border-r-0 ${
                      active
                        ? 'bg-[#f4fbf5] font-semibold text-[#1f3b26] ring-1 ring-inset ring-[#559960]'
                        : 'bg-white text-[#5c6873] hover:bg-[#f7f9fa]'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          {viewMode === 'Month' && (
            <>
              <div className="grid grid-cols-7 border-b border-[#dce1e5] bg-white">
                {WEEKDAYS.map((dayName) => (
                  <div
                    key={dayName}
                    className="border-r border-[#eceff2] px-2.5 py-2 text-center text-[11.5px] font-semibold text-[#333d47] last:border-r-0"
                  >
                    {dayName}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {monthCells.map((cell, idx) => {
                  const cellEvents = eventsByDate.get(cell.dateKey) ?? [];
                  const isToday =
                    cell.inCurrentMonth &&
                    cell.year === TODAY_YEAR &&
                    cell.month === TODAY_MONTH &&
                    cell.day === TODAY_DAY;

                  return (
                    <div
                      key={`${cell.dateKey}-${idx}`}
                      data-testid={
                        cell.inCurrentMonth
                          ? `calendars.community.day.${cell.day}`
                          : undefined
                      }
                      className="min-h-[92px] border-b border-r border-[#eceff2] bg-white p-2 last:border-r-0"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[12px] ${
                            isToday
                              ? 'inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#559960] bg-[#e9f5eb] font-semibold text-[#1f3b26]'
                              : cell.inCurrentMonth
                                ? 'font-medium text-[#22292f]'
                                : 'text-[#a3adb7]'
                          }`}
                        >
                          {cell.day}
                        </span>
                      </div>
                      <div className="mt-1 space-y-1">
                        {cellEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="truncate rounded bg-[#e8f4fc] px-1.5 py-0.5 text-[11px] font-medium text-[#215b85]"
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === 'Week' && (
            <div data-testid="calendars.community.weekView">
              <div className="grid grid-cols-7 border-b border-[#dce1e5] bg-[#f7f9fa]">
                {todayWeekCells.map((cell, idx) => (
                  <div
                    key={cell.dateKey}
                    className="border-r border-[#eceff2] px-2 py-2.5 text-center last:border-r-0"
                  >
                    <div className="text-[11px] font-semibold text-[#5c6873]">{WEEKDAYS[idx]}</div>
                    <div className="mt-0.5 text-[13px] font-bold text-[#22292f]">{cell.day}</div>
                  </div>
                ))}
              </div>
              <div className="grid min-h-[260px] grid-cols-7">
                {todayWeekCells.map((cell) => {
                  const cellEvents = eventsByDate.get(cell.dateKey) ?? [];
                  return (
                    <div
                      key={cell.dateKey}
                      className="border-r border-[#eceff2] p-2 last:border-r-0"
                    >
                      {cellEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="mb-1 truncate rounded bg-[#e8f4fc] px-1.5 py-0.5 text-[11px] font-medium text-[#215b85]"
                        >
                          {ev.title}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'Day' && (
            <div className="p-6" data-testid="calendars.community.dayView">
              <div className="text-[13px] font-semibold text-[#22292f]">
                Resident events for {activeDayKey}
              </div>
              {activeDayEvents.length === 0 ? (
                <p className="mt-2 text-[12.5px] text-[#6d7a87]">
                  No resident-facing events are scheduled for {activeDayKey}. Staff tasks and work
                  orders are intentionally excluded from Community calendar.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {activeDayEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-3 py-2 text-[12.5px] text-[#22292f]"
                    >
                      <div className="font-semibold">{ev.title}</div>
                      {ev.description && (
                        <div className="mt-0.5 text-[12px] text-[#5c6873]">{ev.description}</div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Cancelable Create event preview modal matching 10-resident-event-preview.png */}
      {showCreateEventModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create event"
          data-testid="calendars.community.createEventModal"
        >
          <div className="max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-[4px] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e4e8ec] px-6 py-4">
              <h2 className="text-[16px] font-semibold text-[#22292f]">Create event</h2>
              <button
                type="button"
                aria-label="Close Create event"
                onClick={() => handleCloseCreateModal('cancel')}
                className="rounded border border-[#cfd5da] p-1 text-[#5c6873] hover:bg-[#f4f6f8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              <div className="rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-3.5 py-2 text-[12px] text-[#355269]">
                Preview only — events created here target residents at the selected property.
                Publishing resident calendar events and sending calendar invitations are disabled
                in this offline training sandbox.
              </div>

              {/* Property */}
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Property
                </label>
                <select
                  value={draftPropertyId}
                  onChange={(e) => setDraftPropertyId(e.target.value)}
                  data-testid="calendars.community.modal.property"
                  className="h-[36px] w-full max-w-[360px] rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
                >
                  <option value="">Select property...</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Invitees */}
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Invitees
                </label>
                <input
                  type="text"
                  value={draftInvitees}
                  onChange={(e) => setDraftInvitees(e.target.value)}
                  data-testid="calendars.community.modal.invitees"
                  className="h-[36px] w-full max-w-[360px] rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px] text-[#22292f]"
                />
              </div>

              {/* Event name */}
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Event name
                </label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="New event"
                  data-testid="calendars.community.modal.title"
                  className="h-[36px] w-full max-w-[360px] rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px] text-[#22292f]"
                />
              </div>

              {/* Start date + Time + All day */}
              <div className="flex flex-wrap items-end gap-4">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                    Start date
                  </label>
                  <input
                    type="text"
                    value={draftStartDate}
                    onChange={(e) => setDraftStartDate(e.target.value)}
                    data-testid="calendars.community.modal.startDate"
                    className="h-[36px] w-[140px] rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                  />
                </div>

                {!draftAllDay && (
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                      Time
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Start hour"
                        value={draftStartHour}
                        onChange={(e) => setDraftStartHour(e.target.value)}
                        className="h-[36px] rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                      >
                        {['12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'].map(
                          (h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          )
                        )}
                      </select>
                      <span>:</span>
                      <select
                        aria-label="Start minute"
                        value={draftStartMinute}
                        onChange={(e) => setDraftStartMinute(e.target.value)}
                        className="h-[36px] rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                      >
                        {['00', '15', '30', '45'].map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Start AM/PM"
                        value={draftStartPeriod}
                        onChange={(e) => setDraftStartPeriod(e.target.value as 'AM' | 'PM')}
                        className="h-[36px] rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                      >
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                      </select>
                    </div>
                  </div>
                )}

                <label className="mb-1.5 inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-[#45505a]">
                  <input
                    type="checkbox"
                    checked={draftAllDay}
                    onChange={(e) => setDraftAllDay(e.target.checked)}
                    data-testid="calendars.community.modal.allDay"
                    className="h-4 w-4 accent-[#559960]"
                  />
                  All day
                </label>
              </div>

              {/* End date + Time */}
              <div className="flex flex-wrap items-end gap-4">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                    End date
                  </label>
                  <input
                    type="text"
                    value={draftEndDate}
                    onChange={(e) => setDraftEndDate(e.target.value)}
                    data-testid="calendars.community.modal.endDate"
                    className="h-[36px] w-[140px] rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                  />
                </div>

                {!draftAllDay && (
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                      Time
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="End hour"
                        value={draftEndHour}
                        onChange={(e) => setDraftEndHour(e.target.value)}
                        className="h-[36px] rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                      >
                        {['12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'].map(
                          (h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          )
                        )}
                      </select>
                      <span>:</span>
                      <select
                        aria-label="End minute"
                        value={draftEndMinute}
                        onChange={(e) => setDraftEndMinute(e.target.value)}
                        className="h-[36px] rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                      >
                        {['00', '15', '30', '45'].map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="End AM/PM"
                        value={draftEndPeriod}
                        onChange={(e) => setDraftEndPeriod(e.target.value as 'AM' | 'PM')}
                        className="h-[36px] rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                      >
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
              <div className="text-[11px] text-[#7b8794]">Eastern Time (US and Canada)</div>

              {/* Repeat */}
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Repeat
                </label>
                <select
                  value={draftRepeat}
                  onChange={(e) => setDraftRepeat(e.target.value)}
                  data-testid="calendars.community.modal.repeat"
                  className="h-[36px] w-full max-w-[220px] rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
                >
                  <option value="Does not repeat">Does not repeat</option>
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                </select>
              </div>

              {/* Location */}
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Location
                </label>
                <input
                  type="text"
                  value={draftLocation}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  placeholder="Optional event location"
                  data-testid="calendars.community.modal.location"
                  className="h-[36px] w-full max-w-[360px] rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-[#e4e8ec] bg-[#fafbfc] px-6 py-4">
              <Button
                type="button"
                variant="primary"
                data-testid="calendars.community.modal.previewOnly"
                onClick={() => handleCloseCreateModal('preview-blocked')}
              >
                Create (Preview only)
              </Button>
              <Button
                type="button"
                variant="secondary"
                data-testid="calendars.community.modal.cancel"
                onClick={() => handleCloseCreateModal('cancel')}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
