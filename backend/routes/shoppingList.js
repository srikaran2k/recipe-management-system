const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const pool = require('../db').pool || require('../db');

// helper: get or create "current" list
async function getOrCreateCurrentList(userId) {
  const q = await pool.query(
    `SELECT id FROM shopping_lists WHERE user_id = $1 ORDER BY id DESC LIMIT 1`, [userId]
  );
  if (q.rowCount) return q.rows[0].id;
  const ins = await pool.query(
    `INSERT INTO shopping_lists (user_id, name) VALUES ($1, 'Current') RETURNING id`, [userId]
  );
  return ins.rows[0].id;
}

// GET /api/shopping-list → items of current list
router.get('/shopping-list', requireAuth, async (req, res) => {
  const userId = req.user.id;
  try {
    const listId = await getOrCreateCurrentList(userId);
    const { rows } = await pool.query(
      `SELECT id, ingredient_name AS "ingredientName", quantity, unit, checked
         FROM shopping_list_items
        WHERE shopping_list_id = $1
        ORDER BY checked, ingredient_name ASC`,
      [listId]
    );
    res.json(rows);
  } catch (e) {
    console.error('GET list error', e);
    res.status(500).json({ error: 'Failed to load shopping list' });
  }
});

// PATCH /api/shopping-list/items/:id {checked}
router.patch('/shopping-list/items/:id', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const itemId = Number(req.params.id);
  const { checked } = req.body || {};
  if (!Number.isFinite(itemId)) return res.status(400).json({ error: 'Bad item id' });

  try {
    // ownership check: item belongs to user's list
    const own = await pool.query(
      `SELECT 1
         FROM shopping_list_items sli
         JOIN shopping_lists sl ON sl.id = sli.shopping_list_id
        WHERE sli.id = $1 AND sl.user_id = $2`,
      [itemId, userId]
    );
    if (!own.rowCount) return res.status(404).json({ error: 'Item not found' });

    await pool.query(`UPDATE shopping_list_items SET checked = $1 WHERE id = $2`, [!!checked, itemId]);
    res.json({ ok: true });
  } catch (e) {
    console.error('PATCH item error', e);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// DELETE /api/shopping-list/clear
router.delete('/shopping-list/clear', requireAuth, async (req, res) => {
  const userId = req.user.id;
  try {
    const listId = await getOrCreateCurrentList(userId);
    await pool.query(`DELETE FROM shopping_list_items WHERE shopping_list_id = $1`, [listId]);
    res.json({ ok: true });
  } catch (e) {
    console.error('CLEAR list error', e);
    res.status(500).json({ error: 'Failed to clear shopping list' });
  }
});

module.exports = router;
