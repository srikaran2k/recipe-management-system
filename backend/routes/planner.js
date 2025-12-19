const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const pool = require('../db').pool || require('../db');

function formatDate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
function mondayOfWeek(d = new Date()) {
  const day = d.getDay();            // Sun=0..Sat=6
  const diff = (day === 0 ? -6 : 1 - day);
  const m = new Date(d);
  m.setDate(d.getDate() + diff);
  return new Date(m.getFullYear(), m.getMonth(), m.getDate());
}
function sundayOfWeek(d = new Date()) {
  const m = mondayOfWeek(d);
  const s = new Date(m);
  s.setDate(m.getDate() + 6);
  return s;
}

// GET /api/planner?start=YYYY-MM-DD&end=YYYY-MM-DD
router.get('/planner', requireAuth, async (req, res) => {
  const userId = req.user.id;
  // default to current week
  const start = req.query.start || formatDate(mondayOfWeek());
  const end   = req.query.end   || formatDate(sundayOfWeek());

  try {
    const { rows } = await pool.query(
      `SELECT mp.id,
              mp.meal_date   AS "mealDate",
              mp.meal_type   AS "mealType",
              mp.servings,
              mp.recipe_id   AS "recipeId",
              r.name         AS "recipeName",
              r.image_url    AS "recipeImage"
         FROM meal_plans mp
    LEFT JOIN recipes r ON r.id = mp.recipe_id
        WHERE mp.user_id = $1
          AND mp.meal_date BETWEEN $2 AND $3
        ORDER BY mp.meal_date, mp.meal_type NULLS FIRST`,
      [userId, start, end]
    );
    res.json(rows);
  } catch (e) {
    console.error('GET planner error', e);
    res.status(500).json({ error: 'Failed to load planner' });
  }
});

// PUT /api/planner  body: { meal_date, recipe_id, meal_type?, servings? }
router.put('/planner', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const { meal_date, recipe_id, meal_type = null, servings = null } = req.body || {};
  if (!meal_date || !Number.isFinite(Number(recipe_id))) {
    return res.status(400).json({ error: 'meal_date and recipe_id required' });
  }

  try {
    // upsert on (user_id, meal_date, meal_type)
    const { rows: existing } = await pool.query(
      `SELECT id FROM meal_plans
        WHERE user_id = $1 AND meal_date = $2 AND (
              ($3 IS NULL AND meal_type IS NULL) OR meal_type = $3
        )`,
      [userId, meal_date, meal_type]
    );

    if (existing.length) {
      await pool.query(
        `UPDATE meal_plans
            SET recipe_id = $1, servings = COALESCE($2, servings)
          WHERE id = $3`,
        [Number(recipe_id), servings, existing[0].id]
      );
      return res.json({ ok: true, updated: 1, id: existing[0].id });
    }

    const ins = await pool.query(
      `INSERT INTO meal_plans (user_id, recipe_id, meal_date, meal_type, servings)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [userId, Number(recipe_id), meal_date, meal_type, servings]
    );
    res.json({ ok: true, created: 1, id: ins.rows[0].id });
  } catch (e) {
    console.error('PUT planner error', e);
    res.status(500).json({ error: 'Failed to save plan' });
  }
});

// DELETE /api/planner/:id
router.delete('/planner/:id', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'Bad id' });

  try {
    const r = await pool.query(`DELETE FROM meal_plans WHERE id = $1 AND user_id = $2`, [id, userId]);
    if (!r.rowCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) {
    console.error('DELETE planner error', e);
    res.status(500).json({ error: 'Failed to delete plan' });
  }
});

// helper: ensure current shopping list, return its id
async function getOrCreateCurrentList(userId) {
  // pick the most recent list or create one named "Current"
  const q = await pool.query(
    `SELECT id FROM shopping_lists WHERE user_id = $1 ORDER BY id DESC LIMIT 1`, [userId]
  );
  if (q.rowCount) return q.rows[0].id;
  const ins = await pool.query(
    `INSERT INTO shopping_lists (user_id, name) VALUES ($1, 'Current') RETURNING id`, [userId]
  );
  return ins.rows[0].id;
}

// POST /api/planner/generate-shopping-list?start=...&end=...
router.post('/planner/generate-shopping-list', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const start = req.query.start || formatDate(mondayOfWeek());
  const end   = req.query.end   || formatDate(sundayOfWeek());

  try {
    // 1) gather all planned recipe ids in window
    const { rows: planned } = await pool.query(
      `SELECT recipe_id FROM meal_plans
        WHERE user_id = $1 AND meal_date BETWEEN $2 AND $3 AND recipe_id IS NOT NULL`,
      [userId, start, end]
    );
    if (!planned.length) return res.json({ ok: true, inserted: 0 });

    const ids = planned.map(r => r.recipe_id);

    // 2) aggregate ingredients across those recipes
    const { rows: agg } = await pool.query(
      `SELECT LOWER(TRIM(name)) AS name,
              COALESCE(unit,'') AS unit,
              SUM(quantity)     AS quantity
         FROM ingredients
        WHERE recipe_id = ANY($1)
        GROUP BY LOWER(TRIM(name)), COALESCE(unit,'')`,
      [ids]
    );

    // 3) upsert into user's current shopping list
    const listId = await getOrCreateCurrentList(userId);
    let inserted = 0;
    for (const row of agg) {
      const { name, unit, quantity } = row;

      const upd = await pool.query(
        `UPDATE shopping_list_items
            SET quantity = quantity + $1, checked = FALSE
          WHERE shopping_list_id = $2
            AND ingredient_name = $3
            AND COALESCE(unit,'') = $4
          RETURNING id`,
        [quantity, listId, name, unit]
      );

      if (!upd.rowCount) {
        await pool.query(
          `INSERT INTO shopping_list_items (shopping_list_id, ingredient_name, quantity, unit, checked)
           VALUES ($1, $2, $3, NULLIF($4,''), FALSE)`,
          [listId, name, quantity, unit]
        );
        inserted++;
      }
    }

    res.json({ ok: true, inserted });
  } catch (e) {
    console.error('planner→list error', e);
    res.status(500).json({ error: 'Failed to generate shopping list' });
  }
});

module.exports = router;
