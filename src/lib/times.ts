import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from "adhan";
import { PRAYERS, TOTAL_DAYS, addDays, dayNumber, isDay, type Prayer } from "./challenge";

const IST_MS = 5.5 * 3_600_000;
const MIN = 60_000;

export type Offsets = Partial<Record<Prayer | "sunrise", number>>;
export type Place = { lat: number; lng: number; offsets: Offsets };
/** start and end of each prayer, epoch ms */
export type Windows = Record<Prayer, { start: number; end: number }>;

export const istDay = (ms: number) => new Date(ms + IST_MS).toISOString().slice(0, 10);

export function clock(ms: number): string {
  const d = new Date(ms + IST_MS);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = (day: string) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

function raw(day: string, place: Place) {
  const [y, m, d] = day.split("-").map(Number);
  const params = CalculationMethod.Karachi();
  params.madhab = Madhab.Shafi;
  const t = new PrayerTimes(new Coordinates(place.lat, place.lng), new Date(y, m - 1, d), params);
  const at = (k: Prayer | "sunrise") => t[k].getTime() + (place.offsets[k] ?? 0) * MIN;
  return {
    fajr: at("fajr"), sunrise: at("sunrise"), dhuhr: at("dhuhr"),
    asr: at("asr"), maghrib: at("maghrib"), isha: at("isha"),
  };
}

export function prayerWindows(day: string, place: Place): Windows {
  const t = raw(day, place);
  return {
    fajr: { start: t.fajr, end: t.sunrise },
    dhuhr: { start: t.dhuhr, end: t.asr },
    asr: { start: t.asr, end: t.maghrib },
    maghrib: { start: t.maghrib, end: t.isha },
    isha: { start: t.isha, end: raw(addDays(day, 1), place).fajr },
  };
}

/** The prayer day rolls over at Subhi, not at midnight: 1 AM still belongs to last night's Isha. */
export function currentDay(now: number, place: Place): string {
  const day = istDay(now);
  return now < prayerWindows(day, place).fajr.start ? addDays(day, -1) : day;
}

export type MarkRules = { startDate: string; editDays: number; allowExcused: boolean } & Place;

/** Why a student may not mark this prayer, or null when they may. */
export function markError(
  rules: MarkRules, now: number, day: string, prayer: Prayer, status: string | null,
): string | null {
  if (!isDay(day)) return "തീയതി ശരിയല്ല.";
  const n = dayNumber(rules.startDate, day);
  if (n < 1 || n > TOTAL_DAYS) return "ഈ ദിവസം ചലഞ്ചിൽ ഇല്ല.";
  const today = currentDay(now, rules);
  if (day > today || now < prayerWindows(day, rules)[prayer].start) return "ഈ നിസ്കാരത്തിന്റെ സമയം ആയിട്ടില്ല.";
  if (day < addDays(today, -rules.editDays)) return "ഈ ദിവസം ഇനി മാറ്റാൻ പറ്റില്ല. ഉസ്താദിനോട് പറയൂ.";
  if (status === "excused" && !rules.allowExcused) return "ഇത് തിരഞ്ഞെടുക്കാൻ പറ്റില്ല.";
  return null;
}

export type PushEvent = { key: string; kind: "adhan" | "remind" | "report"; day: string; prayer?: Prayer; at: number };

export const REMIND_BEFORE_MIN = 25;
const GRACE_MS = 10 * MIN;

export function eventsFor(day: string, place: Place): PushEvent[] {
  const w = prayerWindows(day, place);
  const out: PushEvent[] = PRAYERS.map((p) => ({ key: `${day}:${p}:adhan`, kind: "adhan", day, prayer: p, at: w[p].start }));
  for (const p of PRAYERS.slice(0, 4)) {
    out.push({ key: `${day}:${p}:remind`, kind: "remind", day, prayer: p, at: w[p].end - REMIND_BEFORE_MIN * MIN });
  }
  // 9:15 PM IST, when families are home and Isha has begun everywhere in Kerala
  out.push({ key: `${day}:report`, kind: "report", day, at: Date.parse(`${day}T21:15:00+05:30`) });
  return out.sort((a, b) => a.at - b.at);
}

/** Events that should go out now. The grace period covers a missed or slow cron minute. */
export function dueEvents(now: number, startDate: string, place: Place): PushEvent[] {
  const day = istDay(now);
  const n = dayNumber(startDate, day);
  if (n < 1 || n > TOTAL_DAYS) return [];
  return eventsFor(day, place).filter((e) => e.at <= now && now < e.at + GRACE_MS);
}

export const PLACES: { name: string; lat: number; lng: number }[] = [
  { name: "കാസർഗോഡ്", lat: 12.4996, lng: 74.9869 },
  { name: "കണ്ണൂർ", lat: 11.8745, lng: 75.3704 },
  { name: "വയനാട്", lat: 11.6103, lng: 76.083 },
  { name: "കോഴിക്കോട്", lat: 11.2588, lng: 75.7804 },
  { name: "മലപ്പുറം", lat: 11.051, lng: 76.0711 },
  { name: "പാലക്കാട്", lat: 10.7867, lng: 76.6548 },
  { name: "തൃശ്ശൂർ", lat: 10.5276, lng: 76.2144 },
  { name: "എറണാകുളം", lat: 9.9816, lng: 76.2999 },
  { name: "ഇടുക്കി", lat: 9.8494, lng: 76.9681 },
  { name: "കോട്ടയം", lat: 9.5916, lng: 76.5222 },
  { name: "ആലപ്പുഴ", lat: 9.4981, lng: 76.3388 },
  { name: "പത്തനംതിട്ട", lat: 9.2648, lng: 76.787 },
  { name: "കൊല്ലം", lat: 8.8932, lng: 76.6141 },
  { name: "തിരുവനന്തപുരം", lat: 8.5241, lng: 76.9366 },
];
