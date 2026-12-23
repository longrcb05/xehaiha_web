import type { RouteDirection } from '../types';
import type { Language } from '../context/LanguageContext';

export const VEXERE_COMPANY_ID = '53821';
export const VEXERE_OPERATOR_URL = 'https://vexere.com/vi-VN/xe-hai-ha-limousine';
export const VEXERE_TICKET_LOOKUP_URL = 'https://vexere.com/vi-VN/booking/ticketinfo';

/**
 * Converts YYYY-MM-DD (ISO date) to DD-MM-YYYY expected by Vexere's ?date= parameter.
 */
export function formatVexereDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = now.getFullYear();
    return `${d}-${m}-${y}`;
  }
  const [y, m, d] = isoDate.split('-');
  return `${d}-${m}-${y}`;
}

/**
 * Builds the official pre-filtered Vexere booking URL locked strictly to Hải Hà Limousine (ID 53821),
 * matching the selected corridor, departure date, and UI language (VI / EN).
 */
export function buildVexereBookingUrl(options: {
  direction: RouteDirection;
  travelDate?: string;
  lang?: Language;
}): string {
  const { direction, travelDate = '', lang = 'vi' } = options;
  const dateParam = formatVexereDate(travelDate);
  const query = `date=${encodeURIComponent(dateParam)}&lf=1&lt=1`;

  if (lang === 'en') {
    const slug =
      direction === 'dn-qb'
        ? `hai-ha-limousine-bus-ticket-booking-from-da-nang-to-quang-binh-115t1461-${VEXERE_COMPANY_ID}.html`
        : `hai-ha-limousine-bus-ticket-booking-from-quang-binh-to-da-nang-146t1151-${VEXERE_COMPANY_ID}.html`;
    return `https://vexere.com/en-US/${slug}?${query}`;
  }

  const slug =
    direction === 'dn-qb'
      ? `ve-xe-khach-hai-ha-limousine-tu-da-nang-di-quang-binh-115t1461-${VEXERE_COMPANY_ID}.html`
      : `ve-xe-khach-hai-ha-limousine-tu-quang-binh-di-da-nang-146t1151-${VEXERE_COMPANY_ID}.html`;
  return `https://vexere.com/vi-VN/${slug}?${query}`;
}
