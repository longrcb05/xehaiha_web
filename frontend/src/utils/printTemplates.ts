import { COMPANY_INFO, SCHEDULE_TRIPS } from '../data/busData';
import type { AdminTripStatus, BookingTicket, ScheduleTrip } from '../types';
import { formatLunarDateDash, formatSolarDateDash } from './lunarCalendar';

const LEFT_MANIFEST_ROWS: [string, string][] = [
  ['A1', 'B1'],
  ['A3', 'B3'],
  ['A5', 'B5'],
  ['A7', 'B7'],
  ['A9', 'B9'],
  ['A11', 'B11'],
];

const RIGHT_MANIFEST_ROWS: [string, string][] = [
  ['A2', 'B2'],
  ['A4', 'B4'],
  ['A6', 'B6'],
  ['A8', 'B8'],
  ['A10', 'B10'],
  ['A12', 'B12'],
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatNumberDots(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatPrintTimestamp(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${hh}:${mi}:${ss} - ${dd}/${mm}/${yyyy}`;
}

export function resolvePlateNumber(
  tripId: string,
  tripsList?: ScheduleTrip[],
): string {
  const pool = tripsList && tripsList.length > 0 ? tripsList : SCHEDULE_TRIPS;
  const found = pool.find((t) => t.id === tripId);
  if (found?.plateNumber) return found.plateNumber;
  if (tripId === 'qb-dn-2100' || tripId === 'dn-qb-1045') return '73H-013.72';
  return '74H-022.22';
}

export function resolveTicketQrUrl(ticketCode: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=0&data=${encodeURIComponent(ticketCode)}`;
}

export function formatReceiptRouteTitle(ticket: BookingTicket): string {
  const raw = ticket.routeLabel?.trim();
  if (!raw) {
    return ticket.direction === 'qb-dn'
      ? 'QUẢNG BÌNH → ĐÀ NẴNG'
      : 'ĐÀ NẴNG → QUẢNG BÌNH';
  }
  return raw
    .replace(/\s*[–—-]\s*/g, ' → ')
    .replace(/\s*->\s*/g, ' → ')
    .toUpperCase();
}

export function getTicketPaymentBreakdown(ticket: BookingTicket): {
  depositAmount: number;
  remainingAmount: number;
  statusLabel: string;
} {
  if (ticket.paymentStatus === 'paid') {
    return {
      depositAmount: ticket.totalPrice,
      remainingAmount: 0,
      statusLabel: 'Đã thanh toán',
    };
  }
  if (ticket.paymentStatus === 'pending_verification') {
    return {
      depositAmount: 0,
      remainingAmount: ticket.totalPrice,
      statusLabel: 'Chờ đối soát CK',
    };
  }
  return {
    depositAmount: 0,
    remainingAmount: ticket.totalPrice,
    statusLabel: 'Chưa thanh toán',
  };
}

function openPrintPopup(html: string, title: string, width = 1050, height = 760): boolean {
  const win = window.open('', '_blank', `width=${width},height=${height},noopener=no`);
  if (!win) {
    window.alert('Trình duyệt đang chặn cửa sổ in popup. Vui lòng cho phép popup rồi bấm In lại.');
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.title = title;
  win.document.close();
  return true;
}

const AUTO_PRINT_SCRIPT = `
<script>
  (function () {
    function triggerPrint() {
      setTimeout(function () {
        window.focus();
        window.print();
      }, 220);
    }
    var imgs = Array.prototype.slice.call(document.images || []);
    if (imgs.length === 0) {
      window.addEventListener('load', triggerPrint);
      return;
    }
    var remaining = imgs.length;
    var fired = false;
    function done() {
      remaining -= 1;
      if (remaining <= 0 && !fired) {
        fired = true;
        triggerPrint();
      }
    }
    imgs.forEach(function (img) {
      if (img.complete) {
        done();
      } else {
        img.addEventListener('load', done);
        img.addEventListener('error', done);
      }
    });
    setTimeout(function () {
      if (!fired) {
        fired = true;
        triggerPrint();
      }
    }, 3500);
  })();
</script>
`;

export interface ManifestPrintOptions {
  trip: AdminTripStatus | ScheduleTrip;
  travelDate: string;
  bookings: BookingTicket[];
  adminLockedCabins?: string[];
  driverName?: string;
  assistantName?: string;
}

/**
 * Opens an A4 Landscape printable manifest ("In phơi xe") matching the exact
 * NHÀ XE HẢI HÀ LIMOUSINE 24-cabin BookingSheet template.
 */
export function printManifestSheet({
  trip,
  travelDate,
  bookings,
  adminLockedCabins = [],
  driverName = 'Tổng đài',
  assistantName = '',
}: ManifestPrintOptions): boolean {
  const routeTitle =
    trip.direction === 'qb-dn' ? 'Quảng Bình - Đà Nẵng' : 'Đà Nẵng - Quảng Bình';
  const plate = trip.plateNumber || resolvePlateNumber(trip.id);
  const dateDash = formatSolarDateDash(travelDate);
  const sheetTitle = `BookingSheet${Date.now()}`;

  // Strictly include ONLY settled/confirmed tickets on driver manifest (never unpaid temporary holds!)
  const confirmedBookings = bookings.filter(
    (b) => b.status === 'confirmed' && b.paymentStatus !== 'unpaid',
  );
  const bookingByCabin = new Map<string, BookingTicket>();
  for (const booking of confirmedBookings) {
    for (const cabin of booking.cabins) {
      bookingByCabin.set(cabin.toUpperCase(), booking);
    }
  }
  const lockedSet = new Set(adminLockedCabins.map((c) => c.toUpperCase()));

  const renderCell = (cabin: string): string => {
    const booking = bookingByCabin.get(cabin);
    const isLocked = lockedSet.has(cabin);

    if (booking) {
      const perCabinPrice = Math.round(
        booking.totalPrice / Math.max(booking.cabins.length, 1),
      );
      const payTag =
        booking.paymentStatus === 'paid'
          ? 'Đã TT'
          : `Thu ${formatNumberDots(perCabinPrice)}đ`;
      const pickupText = [booking.pickupPoint, booking.passengerNote]
        .filter(Boolean)
        .join(' — ');
      const dropoffText = booking.dropoffPoint || '';

      return `
        <td>
          <div class="cell-inner">
            <div class="cell-top">
              <span class="cabin-id">${escapeHtml(cabin)}.</span>
              <span class="pax-name">${escapeHtml(booking.passengerName)}</span>
              <span class="pax-phone">${escapeHtml(booking.passengerPhone)}</span>
              <span class="pay-badge">(${escapeHtml(payTag)})</span>
            </div>
            <div class="cell-meta">
              <div class="meta-line"><strong>Đón:</strong> ${escapeHtml(pickupText)}</div>
              <div class="meta-line"><strong>Trả:</strong> ${escapeHtml(dropoffText)}</div>
            </div>
          </div>
        </td>
      `;
    }

    if (isLocked) {
      return `
        <td>
          <div class="cell-inner">
            <div class="cell-top">
              <span class="cabin-id">${escapeHtml(cabin)}.</span>
              <span class="locked-tag">(Đã khóa quầy)</span>
            </div>
            <div class="cell-meta">
              <div class="meta-line"><strong>Đón:</strong></div>
              <div class="meta-line"><strong>Trả:</strong></div>
            </div>
          </div>
        </td>
      `;
    }

    return `
      <td>
        <div class="cell-inner">
          <div class="cell-top">
            <span class="cabin-id">${escapeHtml(cabin)}.</span>
          </div>
          <div class="cell-meta">
            <div class="meta-line"><strong>Đón:</strong></div>
            <div class="meta-line"><strong>Trả:</strong></div>
          </div>
        </div>
      </td>
    `;
  };

  const renderHalfTable = (rows: [string, string][]): string => `
    <table class="seat-table">
      <tbody>
        ${rows
          .map(
            ([leftCabin, rightCabin]) => `
          <tr>
            ${renderCell(leftCabin)}
            ${renderCell(rightCabin)}
          </tr>
        `,
          )
          .join('')}
      </tbody>
    </table>
  `;

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(sheetTitle)}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 7mm 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
      font-family: "Times New Roman", Times, serif;
      font-size: 11pt;
      line-height: 1.25;
    }
    .sheet {
      width: 100%;
      padding: 2mm 1mm;
    }
    .brand-title {
      margin: 0 0 4px 0;
      text-align: center;
      font-size: 16pt;
      font-weight: 700;
      letter-spacing: 0.3px;
      text-transform: uppercase;
    }
    .header-grid {
      display: grid;
      grid-template-columns: 50% 30% 20%;
      align-items: end;
      margin-bottom: 4px;
      font-size: 11.5pt;
    }
    .route-bold {
      font-weight: 700;
    }
    .header-col div {
      margin-bottom: 1px;
    }
    .tables-wrap {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      width: 100%;
    }
    .seat-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .seat-table td {
      border: 1px solid #000;
      width: 50%;
      height: 25.8mm;
      vertical-align: top;
      padding: 3px 5px;
      overflow: hidden;
    }
    .cell-inner {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
      min-height: 23.5mm;
    }
    .cell-top {
      font-size: 10.5pt;
      line-height: 1.2;
      word-break: break-word;
    }
    .cabin-id {
      font-weight: 700;
      margin-right: 3px;
    }
    .pax-name {
      font-weight: 700;
      text-transform: uppercase;
      font-size: 9.5pt;
    }
    .pax-phone {
      display: inline-block;
      margin-left: 3px;
      font-size: 9.5pt;
    }
    .pay-badge {
      display: inline-block;
      margin-left: 3px;
      font-size: 8.5pt;
      font-style: italic;
    }
    .locked-tag {
      font-size: 9pt;
      font-style: italic;
      color: #444;
    }
    .cell-meta {
      margin-top: auto;
      padding-top: 2px;
      font-size: 8.8pt;
      line-height: 1.3;
    }
    .meta-line {
      min-height: 12px;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
    .no-print-bar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 8px 12px;
      background: #f1f5f9;
      border-bottom: 1px solid #cbd5e1;
      font-family: system-ui, sans-serif;
    }
    .no-print-btn {
      background: #b91c1c;
      color: #fff;
      border: none;
      border-radius: 6px;
      padding: 6px 14px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      .no-print-bar {
        display: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <button class="no-print-btn" onclick="window.print()">In phơi xe (A4 Ngang)</button>
  </div>
  <div class="sheet">
    <h1 class="brand-title">NHÀ XE HẢI HÀ LIMOUSINE</h1>
    <div class="header-grid">
      <div class="header-col">
        <div class="route-bold">${escapeHtml(routeTitle)}</div>
        <div>Chuyến: ${escapeHtml(trip.departureTime)} - Ngày ${escapeHtml(dateDash)}</div>
      </div>
      <div class="header-col">
        <div>Tài xế: ${escapeHtml(driverName.trim() || 'Tổng đài')}</div>
        <div>Số xe: ${escapeHtml(plate)}</div>
      </div>
      <div class="header-col">
        <div>&nbsp;</div>
        <div>Phụ xe: ${escapeHtml(assistantName.trim())}</div>
      </div>
    </div>
    <div class="tables-wrap">
      ${renderHalfTable(LEFT_MANIFEST_ROWS)}
      ${renderHalfTable(RIGHT_MANIFEST_ROWS)}
    </div>
  </div>
  ${AUTO_PRINT_SCRIPT}
</body>
</html>`;

  return openPrintPopup(html, sheetTitle, 1180, 800);
}

export interface TicketReceiptPrintOptions {
  ticket: BookingTicket;
  plateNumber?: string;
  issuerName?: string;
  printedAt?: Date;
}

/**
 * Opens an 80mm thermal receipt printable window ("PHIẾU ĐẶT CHỖ") matching the
 * exact Hải Hà Limousine ticket layout with Logo, QR Code, Lunar Date, and Policy.
 */
export function printTicketReceipt({
  ticket,
  plateNumber,
  issuerName = 'Hệ thống Online',
  printedAt = new Date(),
}: TicketReceiptPrintOptions): boolean {
  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const logoSrc = `${originUrl}${COMPANY_INFO.logoUrl}`;
  const qrSrc = resolveTicketQrUrl(ticket.ticketCode);
  const plate = plateNumber || resolvePlateNumber(ticket.tripId);
  const routeTitle = formatReceiptRouteTitle(ticket);
  const solarDash = formatSolarDateDash(ticket.travelDate);
  const lunarDash = formatLunarDateDash(ticket.travelDate);
  const { depositAmount, remainingAmount, statusLabel } = getTicketPaymentBreakdown(ticket);
  const printTimeText = formatPrintTimestamp(printedAt);
  const pickupDisplay = [ticket.pickupPoint, ticket.passengerNote]
    .filter(Boolean)
    .join(' — ');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Phiếu đặt chỗ - ${escapeHtml(ticket.ticketCode)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 3mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #f8fafc;
      color: #000;
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      font-size: 13px;
      line-height: 1.45;
    }
    .page-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 14px 8px;
    }
    .no-print-bar {
      margin-bottom: 12px;
      display: flex;
      gap: 8px;
    }
    .no-print-btn {
      background: #b91c1c;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .ticket-box {
      width: 74mm;
      max-width: 100%;
      background: #fff;
      border: 1px solid #000;
      color: #000;
    }
    .section-top {
      padding: 8px 10px 10px;
      text-align: center;
      border-bottom: 1px solid #000;
    }
    .logo {
      display: block;
      margin: 0 auto 6px;
      height: 76px;
      width: auto;
      object-fit: contain;
    }
    .office-line {
      font-size: 12.5px;
      line-height: 1.35;
      margin: 0;
    }
    .hotline-line {
      font-size: 12.5px;
      margin: 3px 0 6px;
    }
    .doc-title {
      font-size: 16.5px;
      font-weight: 800;
      letter-spacing: 0.3px;
      margin: 2px 0 8px;
      text-transform: uppercase;
    }
    .qr-img {
      display: block;
      margin: 0 auto 6px;
      width: 112px;
      height: 112px;
      image-rendering: pixelated;
    }
    .ticket-code {
      font-size: 17px;
      font-weight: 800;
      letter-spacing: 0.6px;
      margin: 0;
    }
    .section-trip {
      padding: 8px 10px 9px;
      border-bottom: 1px solid #000;
    }
    .route-title {
      text-align: center;
      font-size: 15px;
      font-weight: 800;
      margin: 0 0 6px;
      text-transform: uppercase;
    }
    .info-line {
      margin: 2.5px 0;
      font-size: 13px;
    }
    .section-notes {
      padding: 7px 10px 9px;
    }
    .pax-bold {
      font-weight: 800;
      text-transform: uppercase;
      margin: 2px 0 3px;
      font-size: 13px;
    }
    .section-policy {
      margin: 0 10px 10px;
      padding-top: 8px;
      border-top: 1px solid #d1d5db;
      font-size: 12px;
      line-height: 1.4;
    }
    .policy-heading {
      font-weight: 700;
      text-decoration: underline;
      margin: 0 0 3px;
    }
    .policy-item {
      font-style: italic;
      margin: 2px 0;
    }
    @media print {
      html, body {
        background: #fff;
      }
      .page-center {
        padding: 0;
      }
      .no-print-bar {
        display: none !important;
      }
      .ticket-box {
        width: 74mm;
      }
    }
  </style>
</head>
<body>
  <div class="page-center">
    <div class="no-print-bar">
      <button class="no-print-btn" onclick="window.print()">In phiếu đặt chỗ</button>
    </div>
    <div class="ticket-box">
      <div class="section-top">
        <img class="logo" src="${escapeHtml(logoSrc)}" alt="Logo Hải Hà Limousine" />
        <p class="office-line">VP Quảng Bình: 79 Đội Cung, phường Đồng Thuận, tỉnh Quảng Trị</p>
        <p class="hotline-line">Hotline: 0777.88.7777 - 0905.619.619</p>
        <div class="doc-title">PHIẾU ĐẶT CHỖ</div>
        <img class="qr-img" src="${escapeHtml(qrSrc)}" alt="QR mã vé ${escapeHtml(ticket.ticketCode)}" />
        <div class="ticket-code">${escapeHtml(ticket.ticketCode)}</div>
      </div>

      <div class="section-trip">
        <div class="route-title">${escapeHtml(routeTitle)}</div>
        <div class="info-line">Giường (${ticket.cabins.length}): <strong>${escapeHtml(ticket.cabins.join(', '))}</strong></div>
        <div class="info-line">Ngày đi: <strong>${escapeHtml(solarDash)}</strong></div>
        <div class="info-line">Âm lịch: <strong>${escapeHtml(lunarDash)}</strong></div>
        <div class="info-line">Giờ: <strong>${escapeHtml(ticket.departureTime)}</strong></div>
        <div class="info-line">Xe: <strong>${escapeHtml(plate)}</strong></div>
        <div class="info-line">Giá vé: <strong>${escapeHtml(formatNumberDots(ticket.totalPrice))}</strong></div>
        <div class="info-line">Cọc: <strong>${escapeHtml(formatNumberDots(depositAmount))}đ</strong></div>
        <div class="info-line">Còn lại: <strong>${escapeHtml(formatNumberDots(remainingAmount))}đ</strong></div>
        <div class="info-line">Trạng thái: <strong>${escapeHtml(statusLabel)}</strong></div>
      </div>

      <div class="section-notes">
        <div class="info-line">Ghi chú:</div>
        <div class="pax-bold">${escapeHtml(ticket.passengerName)} - ${escapeHtml(ticket.passengerPhone)}</div>
        <div class="info-line">Đón: ${escapeHtml(pickupDisplay)}</div>
        <div class="info-line">Trả: ${escapeHtml(ticket.dropoffPoint)}</div>
        <div class="info-line">In vé: ${escapeHtml(issuerName)} - ${escapeHtml(printTimeText)}</div>
      </div>

      <div class="section-policy">
        <div class="policy-heading">Lưu ý:</div>
        <p class="policy-item">1. Vé đã đặt KHÔNG hoàn trả dưới mọi hình thức</p>
        <p class="policy-item">2. Tiền bạc tư trang vật phẩm có giá trị cao quý khách tự bảo quản, KHÔNG bỏ chung trong hành lý!</p>
      </div>
    </div>
  </div>
  ${AUTO_PRINT_SCRIPT}
</body>
</html>`;

  return openPrintPopup(html, `PhieuDatCho-${ticket.ticketCode}`, 460, 820);
}
