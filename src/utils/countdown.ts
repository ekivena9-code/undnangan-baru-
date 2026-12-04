export const COUNTDOWN_TIME_ZONE = 'Asia/Jakarta';

export function countdownInputValue(timestamp: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: COUNTDOWN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(timestamp * 1000));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value])) as Record<string, string>;
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

export function countdownTimestamp(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const requestedUtc = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: COUNTDOWN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  let timestamp = requestedUtc;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = formatter.formatToParts(new Date(timestamp));
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value])) as Record<string, string>;
    const representedUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    timestamp += requestedUtc - representedUtc;
  }

  return Math.floor(timestamp / 1000);
}

function isoDateFromText(text: string): string | null {
  const normalized = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const monthNumbers: Record<string, number> = {
    januari: 1,
    january: 1,
    jan: 1,
    februari: 2,
    february: 2,
    feb: 2,
    maret: 3,
    march: 3,
    mar: 3,
    april: 4,
    apr: 4,
    mei: 5,
    may: 5,
    juni: 6,
    june: 6,
    jun: 6,
    juli: 7,
    july: 7,
    jul: 7,
    agustus: 8,
    august: 8,
    agu: 8,
    agt: 8,
    september: 9,
    sep: 9,
    oktober: 10,
    october: 10,
    okt: 10,
    november: 11,
    nov: 11,
    desember: 12,
    december: 12,
    des: 12,
    dec: 12,
  };

  let year: number;
  let month: number;
  let day: number;
  const isoMatch = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(normalized);
  const numericMatch = /(?:^|\D)(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?!\d)/.exec(normalized);
  const namedMatch = /\b(\d{1,2})\s+([a-z]+)\s+(\d{4})\b/.exec(normalized);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (numericMatch) {
    day = Number(numericMatch[1]);
    month = Number(numericMatch[2]);
    year = Number(numericMatch[3]);
  } else if (namedMatch && monthNumbers[namedMatch[2]]) {
    day = Number(namedMatch[1]);
    month = monthNumbers[namedMatch[2]];
    year = Number(namedMatch[3]);
  } else {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function countdownTimestampFromDateText(text: string, fallbackTimestamp: number): number | null {
  const date = isoDateFromText(text);
  if (!date) return null;
  const fallbackTime = countdownInputValue(fallbackTimestamp).slice(11) || '08:00';
  return countdownTimestamp(`${date}T${fallbackTime}`);
}