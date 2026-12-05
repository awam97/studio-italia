import type { MessageKey, Translate } from "./translate";

// Notifications are stored in English. This translates them for display and for
// emails by matching each sentence against a known English template, so the
// values inside ({name}, {phase}…) can be translated or kept on their own.

const TEMPLATES: MessageKey[] = [
  "{student} booked a call on {when} (Rome time).",
  "Your call with {advisor} on {when} (Rome time) is confirmed.",
  "{advisor} scheduled a call with you on {when} (Rome time).",
  "{title} was archived.",
  "{title} is active again.",
  "Your call with {advisor} on {when} (Rome time) now has a video link.",
  "{phase} pricing was updated for your application.",
  "Your advisor shared the price for {phase}: {amount}.",
  "{title} is ready for your review.",
  "{name} was removed by the student.",
  "Every phase of {title} is complete.",
  "{student} started {title}.",
  "{student} updated the study destination for {title}.",
  "{name} was approved.",
  "{name} was rejected.",
  "{phase} is now the active phase.",
  "{phase} is now locked.",
  "{phase} is now current.",
  "{phase} is now completed.",
  "{phase} was updated by your advisor.",
  "Your advisor asked you to upload {name}.",
  "{name} is ready for review.",
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PATTERNS = TEMPLATES.map((key) => ({ key, pattern: new RegExp(`^${escape(key).replace(/\\\{(\w+)\\\}/g, "(?<$1>.+?)")}$`) }));

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Call times are stored like "Wed 2 Dec, 10:30" (see formatCallTime).
const CALL_TIME = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec),? (\d{2}:\d{2})$/;

function translateCallTime(t: Translate, value: string) {
  const match = value.match(CALL_TIME);
  if (!match) return null;
  const [, weekday, day, month, time] = match;
  // 1 January 2024 was a Monday, so these dates give the right day and month names.
  const weekdayName = t.date(Date.UTC(2024, 0, 1 + WEEKDAYS.indexOf(weekday)), { weekday: "long", timeZone: "UTC" });
  const monthName = t.date(Date.UTC(2024, MONTHS.indexOf(month), 15), { month: "long", timeZone: "UTC" });
  return t("{day} at {time}", { day: `${weekdayName} ${t.number(Number(day))} ${monthName}`, time });
}

/** The default application name ("Italy study application") in the reader's language; other names stay as written. */
export function translateApplicationTitle(t: Translate, title: string) {
  const match = title.match(/^(.+) study application$/);
  return match ? t("{destination} study application", { destination: t.dynamic(match[1]) }) : title;
}

function translateValue(t: Translate, value: string) {
  const callTime = translateCallTime(t, value);
  if (callTime) return callTime;
  if (/ study application$/.test(value)) return translateApplicationTitle(t, value);
  return t.dynamic(value);
}

function translateSentence(t: Translate, sentence: string) {
  for (const { key, pattern } of PATTERNS) {
    const match = sentence.match(pattern);
    if (match?.groups) return t(key, Object.fromEntries(Object.entries(match.groups).map(([name, value]) => [name, translateValue(t, value)])));
  }
  return t.dynamic(sentence);
}

const MEET_SUFFIX = /\s*Join on Google Meet:\s*(https:\/\/\S+)/;

/** A notification message in the reader's language, keeping any Google Meet link. */
export function translateNotificationMessage(t: Translate, message: string, { withMeetLink = true } = {}) {
  const meet = message.match(MEET_SUFFIX);
  const body = meet ? message.replace(MEET_SUFFIX, "").trim() : message;
  if (t.locale === "en") return withMeetLink || !meet ? message : body;
  const translated = body.split(/(?<=[.!])\s+(?=[A-Z])/).map((sentence) => translateSentence(t, sentence)).join(" ");
  return meet && withMeetLink ? `${translated} ${t("Join on Google Meet: {url}", { url: meet[1] })}` : translated;
}

export function translateNotification<T extends { title: string; message: string }>(t: Translate, notification: T): T {
  if (t.locale === "en") return notification;
  return { ...notification, title: translateSentence(t, notification.title), message: translateNotificationMessage(t, notification.message) };
}
