import { Router } from 'express';
import { readDb, writeDb } from '../store/jsonStore.js';
import type { ContactMessage } from '../types/index.js';

export const contactsRouter = Router();

// GET /api/contacts
contactsRouter.get('/', (_req, res) => {
  const db = readDb();
  res.json({ data: db.contacts });
});

// POST /api/contacts
contactsRouter.post('/', (req, res) => {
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
  const branch = typeof body.branch === 'string' && body.branch.trim()
    ? body.branch.trim()
    : 'Văn phòng 79 Đội Cung, P. Đồng Thuận – Quảng Trị';
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim() : undefined;
  const subject =
    typeof body.subject === 'string' && body.subject.trim() ? body.subject.trim() : undefined;

  if (name.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập họ và tên (tối thiểu 2 ký tự).' });
    return;
  }
  if (!/^0\d{9,10}$/.test(phone)) {
    res.status(400).json({ error: 'Số điện thoại không hợp lệ (VD: 0905.619.619).' });
    return;
  }
  if (message.length < 8) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung ghi chú (tối thiểu 8 ký tự).' });
    return;
  }

  const db = readDb();
  const entry: ContactMessage = {
    id: `CT${Date.now()}`,
    branch,
    name,
    email,
    phone,
    subject,
    message,
    createdAt: new Date().toISOString(),
  };

  db.contacts.unshift(entry);
  writeDb(db);

  res.status(201).json({ data: entry });
});
