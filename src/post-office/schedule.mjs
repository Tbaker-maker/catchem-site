// A calendar file for 9:00 AM America/Vancouver the next day. Download only. Nothing is sent.

function pad(n) {
  return String(n).padStart(2, "0");
}

export function buildSchedule(text, nowIso) {
  function parts(date) {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Vancouver",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const out = {};
    for (const part of fmt.formatToParts(date)) out[part.type] = part.value;
    return {
      year: Number(out.year),
      month: Number(out.month),
      day: Number(out.day),
      hour: Number(out.hour),
      minute: Number(out.minute),
      second: Number(out.second),
    };
  }
  function offsetMinutes(date) {
    const p = parts(date);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return Math.round((asUtc - date.getTime()) / 60000);
  }
  function vancouverToUtc(year, month, day, hour, minute) {
    let utc = Date.UTC(year, month - 1, day, hour, minute, 0);
    for (let i = 0; i < 3; i++) {
      const off = offsetMinutes(new Date(utc));
      utc = Date.UTC(year, month - 1, day, hour, minute, 0) - off * 60000;
    }
    return new Date(utc);
  }
  const now = nowIso ? new Date(nowIso) : new Date();
  const today = parts(now);
  const next = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
  const year = next.getUTCFullYear();
  const month = next.getUTCMonth() + 1;
  const day = next.getUTCDate();
  const startDate = vancouverToUtc(year, month, day, 9, 0);
  const endDate = new Date(startDate.getTime() + 15 * 60000);
  function stamp(date) {
    return date.getUTCFullYear() + pad(date.getUTCMonth() + 1) + pad(date.getUTCDate()) + "T" + pad(date.getUTCHours()) + pad(date.getUTCMinutes()) + pad(date.getUTCSeconds()) + "Z";
  }
  const start = stamp(startDate);
  const end = stamp(endDate);
  const escaped = String(text || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const local = year + "-" + pad(month) + "-" + pad(day) + " 09:00";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Catchem//Post Office//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:" + start + "@catchemtcg.com",
    "DTSTAMP:" + start,
    "DTSTART:" + start,
    "DTEND:" + end,
    "SUMMARY:Post Office reminder",
    "DESCRIPTION:" + escaped,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return { ics, start, local, download: "post-office.ics" };
}

export function scheduleClientJs() {
  return buildSchedule.toString();
}
