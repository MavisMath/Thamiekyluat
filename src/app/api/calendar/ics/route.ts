import { NextRequest, NextResponse } from "next/server";

export interface IcsCalendarEventItem {
  id: string;
  summary: string;
  startIso: string;
  endIso: string;
  startLabel: string;
  endLabel: string;
  dateLabel?: string;
  durationMinutes: number;
  isAllDay: boolean;
}

function isSafePublicHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, " ")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

function parseIcsDateValue(
  rawVal: string,
  params: string
): { iso: string; ms: number; isAllDay: boolean } | null {
  const val = rawVal.trim();

  // All-day format: YYYYMMDD
  if (/^\d{8}$/.test(val) || /VALUE=DATE/i.test(params)) {
    const y = val.slice(0, 4);
    const m = val.slice(4, 6);
    const d = val.slice(6, 8);
    if (y.length === 4 && m.length === 2 && d.length === 2) {
      const iso = `${y}-${m}-${d}T08:00:00+07:00`;
      const ms = Date.parse(iso);
      return Number.isNaN(ms) ? null : { iso, ms, isAllDay: true };
    }
    return null;
  }

  // DateTime format: YYYYMMDDTHHMMSS(Z)?
  const match = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!match) return null;
  const [, y, m, d, hh, mm, ss, z] = match;
  const iso = z
    ? `${y}-${m}-${d}T${hh}:${mm}:${ss}Z`
    : `${y}-${m}-${d}T${hh}:${mm}:${ss}+07:00`;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return { iso, ms, isAllDay: false };
}

function formatTimeVN(ms: number): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ms));
}

function formatDateKeyVN(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
}

function formatShortDateVN(ms: number, todayKey: string): string {
  const key = formatDateKeyVN(ms);
  if (key === todayKey) return "Hôm nay";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(ms));
}

function parseIcsEvents(icsText: string): IcsCalendarEventItem[] {
  // RFC 5545 line unfolding (CRLF/LF followed by space or tab)
  const unfolded = icsText.replace(/\r?\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);

  const now = Date.now();
  const todayKey = formatDateKeyVN(now);
  const windowStartMs = Date.parse(`${todayKey}T00:00:00+07:00`);
  const windowEndMs = windowStartMs + 8 * 24 * 60 * 60 * 1000 - 1; // Today + next 7 days

  const events: IcsCalendarEventItem[] = [];
  let inEvent = false;
  let uid = "";
  let summary = "";
  let status = "";
  let startParsed: { iso: string; ms: number; isAllDay: boolean } | null = null;
  let endParsed: { iso: string; ms: number; isAllDay: boolean } | null = null;

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      inEvent = true;
      uid = "";
      summary = "";
      status = "";
      startParsed = null;
      endParsed = null;
      continue;
    }

    if (line === "END:VEVENT" && inEvent) {
      inEvent = false;
      if (status.toUpperCase() === "CANCELLED" || !startParsed) continue;
      if (startParsed.ms < windowStartMs || startParsed.ms > windowEndMs) {
        continue;
      }

      const endMs =
        endParsed && endParsed.ms > startParsed.ms
          ? endParsed.ms
          : startParsed.ms + 60 * 60 * 1000;
      const endIso =
        endParsed && endParsed.ms > startParsed.ms
          ? endParsed.iso
          : new Date(endMs).toISOString();
      const durationMinutes = Math.max(
        5,
        Math.round((endMs - startParsed.ms) / 60000)
      );

      events.push({
        id: uid || `ics-${startParsed.ms}-${events.length}`,
        summary: summary || "Sự kiện không tiêu đề",
        startIso: startParsed.iso,
        endIso,
        startLabel: startParsed.isAllDay ? "Cả ngày" : formatTimeVN(startParsed.ms),
        endLabel: startParsed.isAllDay ? "" : formatTimeVN(endMs),
        dateLabel: formatShortDateVN(startParsed.ms, todayKey),
        durationMinutes,
        isAllDay: startParsed.isAllDay,
      });
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx <= 0) continue;
    const rawKey = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const semiIdx = rawKey.indexOf(";");
    const keyName = (semiIdx >= 0 ? rawKey.slice(0, semiIdx) : rawKey).toUpperCase();
    const params = semiIdx >= 0 ? rawKey.slice(semiIdx + 1) : "";

    if (keyName === "UID") uid = value.trim();
    else if (keyName === "SUMMARY") summary = unescapeIcsText(value);
    else if (keyName === "STATUS") status = value.trim();
    else if (keyName === "DTSTART") startParsed = parseIcsDateValue(value, params);
    else if (keyName === "DTEND") endParsed = parseIcsDateValue(value, params);
  }

  return events.sort((a, b) => Date.parse(a.startIso) - Date.parse(b.startIso));
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { icsUrl?: string };
    const icsUrl = (body?.icsUrl || "").trim();

    if (!icsUrl || !isSafePublicHttpUrl(icsUrl)) {
      return NextResponse.json(
        { error: "Link lịch (.ics) không hợp lệ. Vui lòng dán URL https://... kết thúc bằng .ics." },
        { status: 400 }
      );
    }

    const res = await fetch(icsUrl, {
      cache: "no-store",
      headers: { Accept: "text/calendar, text/plain, */*" },
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            "Không tải được file lịch từ link này. Hãy kiểm tra lại 'Địa chỉ bí mật ở định dạng iCal'.",
        },
        { status: 400 }
      );
    }

    const icsText = await res.text();
    if (!icsText.includes("BEGIN:VCALENDAR")) {
      return NextResponse.json(
        { error: "Link vừa dán không phải định dạng lịch iCal (.ics) hợp lệ." },
        { status: 400 }
      );
    }

    const events = parseIcsEvents(icsText);
    return NextResponse.json({ events });
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi đọc link lịch .ics. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
