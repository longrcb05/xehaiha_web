import { Router } from 'express';
import { readDb } from '../store/jsonStore.js';

export const newsRouter = Router();

// GET /api/news
newsRouter.get('/', (_req, res) => {
  const db = readDb();
  res.json({ data: db.news });
});

// GET /api/news/:id
newsRouter.get('/:id', (req, res) => {
  const db = readDb();
  const article = db.news.find((n) => n.id === req.params.id);
  if (!article) {
    res.status(404).json({ error: 'Không tìm thấy bài viết.' });
    return;
  }
  res.json({ data: article });
});
