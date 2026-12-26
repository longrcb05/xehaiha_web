import { Router } from 'express';
import { appendActivityLog, readDb, writeDb } from '../store/jsonStore.js';
import { createRateLimiter } from '../middleware/security.js';
import type { ContactMessage } from '../types/index.js';

export const contactsRouter = Router();

const contactRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  message: 'Bạn gửi yêu cầu quá nhiều lần. Vui lòng thử lại sau ít phút hoặc gọi 0905.619.619.',
});

// POST /api/contacts (public submission; viewing all contacts is restricted to /api/admin/overview)
contactsRouter.post('/', contactRateLimit, (req, res) => {
  const body = req.body as {
    branch?: string;
    name?: string;
    email?: string;
    phone?: string;
    subject?: string;
    message?: string;
  };

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.replace(/[\s.-]/g, '').trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const branch =
    typeof body.branch === 'string' && body.branch.trim()
      ? body.branch.trim().slice(0, 160)
      : 'Văn phòng 79 Đội Cung, P. Đồng Thuận – Quảng Trị';
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim().slice(0, 120) : undefined;
  const subject =
    typeof body.subject === 'string' && body.subject.trim()
      ? body.subject.trim().slice(0, 160)
      : undefined;

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    return;
  }

  if (name.length < 2 || name.length > 100) {
    res.status(400).json({ error: 'Vui lòng nhập họ và tên hợp lệ (2–100 ký tự).' });
    return;
  }
  if (!/^0\d{9,10}$/.test(phone)) {
    res.status(400).json({ error: 'Số điện thoại không hợp lệ (VD: 0905.619.619).' });
    return;
  }
  if (message.length < 8 || message.length > 1500) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung ghi chú (8–1500 ký tự).' });
    return;
  }

  const db = readDb();
  const entry: ContactMessage = {
    id: `CT${Date.now()}${Math.floor(10 + Math.random() * 90)}`,
    branch,
    name,
    email,
    phone,
    subject,
    message,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  db.contacts.unshift(entry);
  appendActivityLog(db, 'contact.created', `Khách ${name} (${phone}) gửi liên hệ CSKH`, 'khách hàng');
  writeDb(db);

  res.status(201).json({ data: entry });
});
