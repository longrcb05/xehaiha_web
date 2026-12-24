import { useMemo } from 'react';
import { COMPANY_INFO } from '../data/busData';
import type { BookingTicket } from '../types';
import { formatLunarDateDash, formatSolarDateDash } from '../utils/lunarCalendar';
import {
  formatNumberDots,
  formatPrintTimestamp,
  formatReceiptRouteTitle,
  getTicketPaymentBreakdown,
  resolvePlateNumber,
  resolveTicketQrUrl,
} from '../utils/printTemplates';

interface TicketReceiptCardProps {
  ticket: BookingTicket;
  plateNumber?: string;
  issuerName?: string;
}

/**
 * On-screen "PHIẾU ĐẶT CHỖ" thermal receipt card matching the exact printed
 * Hải Hà Limousine booking ticket template.
 */
export function TicketReceiptCard({
  ticket,
  plateNumber,
  issuerName = 'Hệ thống Online',
}: TicketReceiptCardProps) {
  const plate = plateNumber || resolvePlateNumber(ticket.tripId);
  const routeTitle = formatReceiptRouteTitle(ticket);
  const solarDash = formatSolarDateDash(ticket.travelDate);
  const lunarDash = formatLunarDateDash(ticket.travelDate);
  const { depositAmount, remainingAmount, statusLabel } = getTicketPaymentBreakdown(ticket);
  const qrSrc = resolveTicketQrUrl(ticket.ticketCode);
  const pickupDisplay = [ticket.pickupPoint, ticket.passengerNote].filter(Boolean).join(' — ');

  const printedTimestamp = useMemo(
    () => formatPrintTimestamp(ticket.paidAt ? new Date(ticket.paidAt) : new Date()),
    [ticket.paidAt, ticket.ticketCode],
  );

  return (
    <div className="mx-auto w-full max-w-[330px] border border-black bg-white text-left text-[13px] leading-[1.45] text-black shadow-md">
      {/* Top Centered Header + QR */}
      <div className="border-b border-black px-3.5 pt-3 pb-3 text-center">
        <img
          src={COMPANY_INFO.logoUrl}
          alt="Logo Hải Hà Limousine"
          className="mx-auto mb-1.5 h-20 w-auto object-contain"
        />
        <p className="text-[12.5px] leading-snug text-black">
          VP Quảng Bình: 79 Đội Cung, phường Đồng Thuận, tỉnh Quảng Trị
        </p>
        <p className="mt-1 text-[12.5px] text-black tabular-nums">
          Hotline: 0777.88.7777 - 0905.619.619
        </p>
        <h3 className="mt-2 text-[17px] font-extrabold tracking-wide text-black uppercase">
          PHIẾU ĐẶT CHỖ
        </h3>
        <img
          src={qrSrc}
          alt={`Mã QR vé ${ticket.ticketCode}`}
          className="mx-auto mt-2 mb-1.5 h-28 w-28"
        />
        <p className="text-[18px] font-extrabold tracking-wider text-black tabular-nums">
          {ticket.ticketCode}
        </p>
      </div>

      {/* Trip & Payment Section */}
      <div className="space-y-1 border-b border-black px-3.5 py-2.5">
        <p className="mb-1.5 text-center text-[15px] font-extrabold text-black uppercase">
          {routeTitle}
        </p>
        <p>
          Giường ({ticket.cabins.length}):{' '}
          <strong className="font-bold">{ticket.cabins.join(', ')}</strong>
        </p>
        <p>
          Ngày đi: <strong className="font-bold tabular-nums">{solarDash}</strong>
        </p>
        <p>
          Âm lịch: <strong className="font-bold tabular-nums">{lunarDash}</strong>
        </p>
        <p>
          Giờ: <strong className="font-bold tabular-nums">{ticket.departureTime}</strong>
        </p>
        <p>
          Xe: <strong className="font-bold">{plate}</strong>
        </p>
        <p>
          Giá vé:{' '}
          <strong className="font-bold tabular-nums">
            {formatNumberDots(ticket.totalPrice)}
          </strong>
        </p>
        <p>
          Cọc:{' '}
          <strong className="font-bold tabular-nums">
            {formatNumberDots(depositAmount)}đ
          </strong>
        </p>
        <p>
          Còn lại:{' '}
          <strong className="font-bold tabular-nums">
            {formatNumberDots(remainingAmount)}đ
          </strong>
        </p>
        <p>
          Trạng thái: <strong className="font-bold">{statusLabel}</strong>
        </p>
      </div>

      {/* Passenger & Notes Section */}
      <div className="space-y-1 px-3.5 py-2.5">
        <p>Ghi chú:</p>
        <p className="font-extrabold text-black uppercase">
          {ticket.passengerName} - <span className="tabular-nums">{ticket.passengerPhone}</span>
        </p>
        <p>Đón: {pickupDisplay}</p>
        <p>Trả: {ticket.dropoffPoint}</p>
        <p className="tabular-nums">
          In vé: {issuerName} - {printedTimestamp}
        </p>
      </div>

      {/* Policy Footer */}
      <div className="mx-3.5 mb-3 border-t border-gray-300 pt-2 text-[12px] leading-snug">
        <p className="mb-1 font-bold underline">Lưu ý:</p>
        <p className="italic">1. Vé đã đặt KHÔNG hoàn trả dưới mọi hình thức</p>
        <p className="mt-0.5 italic">
          2. Tiền bạc tư trang vật phẩm có giá trị cao quý khách tự bảo quản, KHÔNG bỏ chung trong
          hành lý!
        </p>
      </div>
    </div>
  );
}
