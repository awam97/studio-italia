function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export const consultationTimes = Array.from({ length: 18 }, (_, index) => {
  const startMinutes = 9 * 60 + index * 30;
  const endMinutes = startMinutes + 30;
  const start = formatTime(startMinutes);
  const end = formatTime(endMinutes);
  return { label: `${start} – ${end}`, start, end };
});

export type ConsultationSlot = {
  label: string;
  startsAt: string;
  endsAt: string;
};

export type BookedConsultation = Pick<ConsultationSlot, "startsAt" | "endsAt">;

export type CalendarDay = {
  dateKey: string;
  dayNumber: number;
  available: boolean;
  today: boolean;
};

function getRomeParts(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date).reduce<Record<string, string>>((parts, part) => ({ ...parts, [part.type]: part.value }), {});
}

export function getRomeDateKey(date: Date) {
  const parts = getRomeParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function getRomeOffset(date: Date) {
  const label = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", timeZoneName: "longOffset" }).formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? "GMT+01:00";
  return label.replace("GMT", "") || "+00:00";
}

export function getNextAvailableDate(now = new Date()) {
  const parts = getRomeParts(now);
  const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 12));
  date.setUTCDate(date.getUTCDate() + 1);
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}

export function getSlotsForDate(dateKey: string): ConsultationSlot[] {
  const [year, month, day] = dateKey.split("-").map(Number);
  const offset = getRomeOffset(new Date(Date.UTC(year, month - 1, day, 12)));
  return consultationTimes.map((time) => ({
    label: time.label,
    startsAt: `${dateKey}T${time.start}:00${offset}`,
    endsAt: `${dateKey}T${time.end}:00${offset}`,
  }));
}

export function isPublishedConsultationSlot(startsAt: string, endsAt: string) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
  if (start <= new Date() || end.getTime() - start.getTime() !== 30 * 60 * 1000) return false;

  const formatter = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const startParts = formatter.formatToParts(start).reduce<Record<string, string>>((parts, part) => ({ ...parts, [part.type]: part.value }), {});
  const endParts = formatter.formatToParts(end).reduce<Record<string, string>>((parts, part) => ({ ...parts, [part.type]: part.value }), {});
  if (startParts.weekday === "Sat" || startParts.weekday === "Sun" || startParts.weekday !== endParts.weekday) return false;

  return consultationTimes.some((time) => `${startParts.hour}:${startParts.minute}` === time.start && `${endParts.hour}:${endParts.minute}` === time.end);
}

function overlaps(first: BookedConsultation, second: ConsultationSlot) {
  const firstStart = new Date(first.startsAt).getTime();
  const firstEnd = new Date(first.endsAt).getTime();
  const secondStart = new Date(second.startsAt).getTime();
  const secondEnd = new Date(second.endsAt).getTime();
  return Number.isFinite(firstStart) && Number.isFinite(firstEnd) && firstStart < secondEnd && firstEnd > secondStart;
}

export function buildConsultationCalendar(initialDate: Date, bookedAppointments: BookedConsultation[] = [], monthDate = initialDate) {
  const initialDateKey = getRomeDateKey(initialDate);
  const romeParts = getRomeParts(monthDate);
  const year = Number(romeParts.year);
  const month = Number(romeParts.month);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayOfMonth = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const todayKey = getRomeDateKey(new Date());
  const calendarDays: Array<CalendarDay | null> = Array.from({ length: firstDayOfMonth }, () => null);

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const availableSlots = getSlotsForDate(dateKey).filter((slot) => !bookedAppointments.some((appointment) => overlaps(appointment, slot)));
    calendarDays.push({ dateKey, dayNumber: day, available: weekday !== 0 && weekday !== 6 && dateKey >= initialDateKey && availableSlots.length > 0, today: dateKey === todayKey });
  }

  const firstAvailableDateKey = calendarDays.find((day): day is CalendarDay => Boolean(day?.available))?.dateKey ?? initialDateKey;
  return {
    monthLabel: new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", month: "long", year: "numeric" }).format(monthDate),
    initialDateKey: firstAvailableDateKey,
    calendarDays,
    slotsByDate: Object.fromEntries(calendarDays.filter((day): day is CalendarDay => Boolean(day?.available)).map((day) => [day.dateKey, getSlotsForDate(day.dateKey).filter((slot) => !bookedAppointments.some((appointment) => overlaps(appointment, slot)))])),
  };
}
