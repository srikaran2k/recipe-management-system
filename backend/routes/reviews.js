const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const pool = require('../db').pool || require('../db');

// GET /api/recipes/:id/reviews → [{ id, userName, rating, comment, createdAt }]
router.get('/recipes/:id/reviews', async (req, res) => {
  const recipeId = Number(req.params.id);
  if (!Number.isFinite(recipeId)) return res.status(400).json({ error: 'Bad recipe id' });

  try {
    const { rows } = await pool.query(
      `SELECT r.id,
              u.username AS "userName",
              r.rating,
              r.comment,
              r.created_at AS "createdAt"
         FROM reviews r
         JOIN users u ON u.id = r.user_id
        WHERE r.recipe_id = $1
        ORDER BY r.created_at DESC`,
      [recipeId]
    );
    res.json(rows);
  } catch (e) {
    console.error('GET reviews error', e);
    res.status(500).json({ error: 'Failed to load reviews' });
  }
});

// POST /api/reviews { recipeId, rating, comment }
router.post('/reviews', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const { recipeId, rating, comment } = req.body || {};
  if (!Number.isFinite(Number(recipeId)) || !Number.isFinite(Number(rating)) || !comment?.trim()) {
    return res.status(400).json({ error: 'Invalid payload' });
  }

  try {
    await pool.query(
      `INSERT INTO reviews (user_id, recipe_id, rating, comment)
       VALUES ($1, $2, $3, $4)`,
      [userId, Number(recipeId), Math.max(1, Math.min(5, Number(rating))), comment.trim()]
    );
    res.json({ ok: true });
  } catch (e) {
    console.error('POST review error', e);
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

module.exports = router;
