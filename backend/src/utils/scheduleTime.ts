import type { ScheduleTrip } from '../types/index.js';

/**
 * Returns current date (YYYY-MM-DD) and minutes since midnight in Vietnam timezone (UTC+7),
 * independent of server OS timezone (safe on both Windows local & Vercel UTC serverless).
 */
export function getVietnamNowParts(nowMs: number = Date.now()): {
  todayIso: string;
  currentMinutes: number;
} {
  const vn = new Date(nowMs + 7 * 60 * 60 * 1000);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  return {
    todayIso: `${y}-${m}-${d}`,
    currentMinutes: vn.getUTCHours() * 60 + vn.getUTCMinutes(),
  };
}

export function extractTimeMinutesList(timeStr: string): number[] {
  const results: number[] = [];
  const regex = /(\d{1,2}):(\d{2})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(timeStr)) !== null) {
    const hh = Number(match[1]);
    const mm = Number(match[2]);
    if (!Number.isNaN(hh) && !Number.isNaN(mm) && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      results.push(hh * 60 + mm);
    }
  }
  return results;
}

/**
 * Returns true when `travelDate` is in the past, or when `travelDate` is today (Vietnam UTC+7)
 * and all departure times in `departureTime` (single "11:00" or multi-stop "11:50 / 12:20")
 * have already passed.
 */
export function isDeparturePastInVietnam(
  travelDate: string,
  departureTime: string,
  nowMs: number = Date.now(),
): boolean {
  if (!travelDate) return false;
  const { todayIso, currentMinutes } = getVietnamNowParts(nowMs);
  if (travelDate < todayIso) return true;
  if (travelDate > todayIso) return false;

  const minsList = extractTimeMinutesList(departureTime);
  if (minsList.length === 0) return false;
  const latestDepartureMin = Math.max(...minsList);
  return latestDepartureMin <= currentMinutes;
}

/**
 * Resolves the exact stop departure time & label for any origin on a trip
 * (Quang Phú, Nhân Trạch, Đồng Hới, Lệ Thủy, Hồ Xá, Đông Hà, Quảng Trị, Đà Nẵng, Huế).
 */
export function resolveStopDepartureForTrip(
  trip: ScheduleTrip,
  originRaw?: string,
  travelDate?: string,
  nowMs: number = Date.now(),
): { time: string; pickupLabel: string } {
  const stops = trip.pickupStops ?? [];
  const q = (originRaw || '').trim().toLowerCase();

  if (q && stops.length > 0) {
    const matched = stops.find((s) => {
      const sl = s.location.toLowerCase();
      return sl.includes(q) || q.includes(sl);
    });
    if (matched) {
      return { time: matched.time, pickupLabel: matched.location };
    }

    if (q.includes('quảng trị') || q.includes('quang tri')) {
      const qtStops = stops.filter(
        (s) => s.location === 'Hồ Xá' || s.location === 'Đông Hà',
      );
      if (qtStops.length > 0) {
        const upcomingQt = travelDate
          ? qtStops.filter((s) => !isDeparturePastInVietnam(travelDate, s.time, nowMs))
          : qtStops;
        const effectiveStops = upcomingQt.length > 0 ? upcomingQt : qtStops;
        return {
          time: effectiveStops.map((s) => s.time).join(' / '),
          pickupLabel:
            effectiveStops.length === 1
              ? effectiveStops[0].location
              : 'Hồ Xá / Đông Hà (Quảng Trị)',
        };
      }
    }
  }

  return { time: trip.departureTime, pickupLabel: trip.pickupPoint };
}
