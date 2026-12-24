import { Router } from 'express';
import { ENV } from '../config/env.js';
import {
  appendActivityLog,
  getOccupiedCabinsForTrip,
  readDb,
  writeDb,
} from '../store/jsonStore.js';

export const paymentsRouter = Router();

interface NormalizedTransfer {
  content: string;
  amount: number;
  ref: string;
  isIncoming: boolean;
}

/**
 * Normalizes webhook payloads from SePay (sepay.vn) and Casso (casso.vn)
 * as well as direct generic JSON webhook calls.
 */
function extractTransfers(body: unknown): NormalizedTransfer[] {
  if (!body || typeof body !== 'object') return [];
  const obj = body as Record<string, unknown>;

  // Casso format: { error: 0, data: [{ description, amount, tid, id }] }
  if (Array.isArray(obj.data)) {
    return obj.data
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const amount = Number(item.amount ?? 0);
        return {
          content: String(item.description ?? item.content ?? ''),
          amount,
          ref: String(item.tid ?? item.referenceCode ?? item.id ?? `TX${Date.now()}`),
          isIncoming: amount > 0,
        };
      });
  }

  // SePay format: { id, gateway, transferType: 'in', transferAmount, content, referenceCode }
  const amount = Number(obj.transferAmount ?? obj.amount ?? 0);
  const transferType = typeof obj.transferType === 'string' ? obj.transferType.toLowerCase() : 'in';
  const content = String(obj.content ?? obj.description ?? '');
  if (!content && amount <= 0) return [];

  return [
    {
      content,
      amount,
      ref: String(obj.referenceCode ?? obj.transactionRef ?? obj.id ?? `SEPAY${Date.now()}`),
      isIncoming: transferType === 'in' && amount > 0,
    },
  ];
}

function isAuthorizedWebhook(reqHeaders: Record<string, string | string[] | undefined>): boolean {
  const expected = ENV.paymentWebhookKey;
  if (!expected) return true;

  const authHeader = String(reqHeaders.authorization || '').trim();
  const secureToken = String(reqHeaders['secure-token'] || reqHeaders['x-api-key'] || '').trim();

  // SePay sends: "Authorization: Apikey <KEY>" (or Bearer <KEY>)
  const fromAuth = authHeader
    .replace(/^Apikey\s+/i, '')
    .replace(/^Bearer\s+/i, '')
    .trim();

  return fromAuth === expected || secureToken === expected;
}

// POST /api/payments/webhook
// Receives instant bank balance notifications from SePay / Casso for MB Bank 0777887777
paymentsRouter.post('/webhook', (req, res) => {
  if (!isAuthorizedWebhook(req.headers)) {
    res.status(401).json({ success: false, error: 'Invalid webhook API key.' });
    return;
  }

  const transfers = extractTransfers(req.body);
  if (transfers.length === 0) {
    res.status(200).json({ success: true, matched: [], message: 'No transfers in payload.' });
    return;
  }

  const db = readDb();
  const matchedCodes: string[] = [];

  for (const tx of transfers) {
    if (!tx.isIncoming || tx.amount <= 0) continue;

    // Extract Hải Hà ticket code pattern (HH followed by 6 digits) from transfer memo
    const match = tx.content.toUpperCase().match(/\b(HH\d{6})\b/);
    if (!match) continue;

    const ticketCode = match[1];
    const booking = db.bookings.find((b) => b.ticketCode === ticketCode);
    if (!booking || booking.status === 'cancelled') continue;

    // Require transfer amount to cover ticket totalPrice
    if (tx.amount < booking.totalPrice) {
      appendActivityLog(
        db,
        'payment.underpaid',
        `Nhận thiếu tiền cho vé ${ticketCode}: nhận ${tx.amount.toLocaleString('vi-VN')}đ / cần ${booking.totalPrice.toLocaleString('vi-VN')}đ (${tx.ref})`,
        'vietqr-webhook',
      );
      continue;
    }

    if (booking.paymentStatus !== 'paid') {
      // If hold already expired before bank transfer arrived, ensure cabins aren't double-booked
      if (booking.status === 'expired') {
        const occupiedNow = new Set(
          getOccupiedCabinsForTrip(db, booking.tripId, booking.travelDate, booking.ticketCode),
        );
        const conflicts = booking.cabins.filter((c) => occupiedNow.has(c));
        if (conflicts.length > 0) {
          appendActivityLog(
            db,
            'payment.conflict_after_expiry',
            `Tiền vào muộn sau khi hết hạn giữ chỗ ${ticketCode} (${tx.amount.toLocaleString('vi-VN')}đ · ${tx.ref}) nhưng cabin ${conflicts.join(', ')} đã có khách khác — cần CSKH xử lý đổi ghế/hoàn tiền`,
            'vietqr-webhook',
          );
          continue;
        }
      }

      booking.status = 'confirmed';
      booking.paymentMethod = 'vietqr';
      booking.paymentStatus = 'paid';
      booking.holdExpiresAt = undefined;
      booking.paidAt = new Date().toISOString();
      booking.transactionRef = tx.ref;
      matchedCodes.push(ticketCode);

      appendActivityLog(
        db,
        'payment.auto_confirmed',
        `Tự động xác nhận thanh toán VietQR & xuất vé ${ticketCode} (${tx.amount.toLocaleString('vi-VN')}đ · Mã GD: ${tx.ref})`,
        'vietqr-webhook',
      );
    }
  }

  if (matchedCodes.length > 0 || transfers.length > 0) {
    writeDb(db);
  }

  res.status(200).json({
    success: true,
    matched: matchedCodes,
    count: matchedCodes.length,
  });
});
