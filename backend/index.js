import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pkg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';

const { Pool } = pkg;

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Test database connection
pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

pool.connect((err, client, release) => {
  if (err) {
    console.error('Error connecting to database:', err.stack);
  } else {
    console.log('✓ Connected to PostgreSQL database');
    release();
  }
});

// ========== AUTHENTICATION MIDDLEWARE ==========
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

const optionalAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
      if (!err) {
        req.user = user;
      }
    });
  }
  next();
};

// ========== PHASE 1-6: BASIC RECIPE ENDPOINTS ==========

// GET ALL RECIPES
app.get('/api/recipes', optionalAuth, async (req, res) => {
  try {
    // When authenticated, also compute is_favorited in the same SELECT
    if (req.user) {
      const result = await pool.query(
        `
        SELECT
          r.*,
          COALESCE(AVG(rev.rating), 0)::float    AS average_rating,
          COUNT(DISTINCT rev.id)::int            AS review_count,
          COALESCE(BOOL_OR(f.user_id IS NOT NULL), false) AS is_favorited
        FROM recipes r
        LEFT JOIN reviews   rev ON rev.recipe_id = r.id
        LEFT JOIN favorites f   ON f.recipe_id   = r.id AND f.user_id = $1
        GROUP BY r.id
        ORDER BY r.name
        `,
        [req.user.userId]
      );
      return res.json(result.rows);
    }

    // Public view (no user) – include rating stats; is_favorited = false
    const result = await pool.query(
      `
      SELECT
        r.*,
        COALESCE(AVG(rev.rating), 0)::float AS average_rating,
        COUNT(DISTINCT rev.id)::int         AS review_count,
        false                               AS is_favorited
      FROM recipes r
      LEFT JOIN reviews rev ON rev.recipe_id = r.id
      GROUP BY r.id
      ORDER BY r.name
      `
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching recipes:', error);
    res.status(500).json({ error: 'Failed to fetch recipes' });
  }
});

// FILTER RECIPES
app.get('/api/recipes/filter', async (req, res) => {
  try {
    const { culture, spiceLevel, difficulty } = req.query;
    let query = 'SELECT * FROM recipes WHERE 1=1';
    const params = [];

    if (culture) {
      query += ` AND culture = $${params.length + 1}`;
      params.push(culture);
    }
    if (spiceLevel && !isNaN(Number(spiceLevel))) {
      query += ` AND spice_level = $${params.length + 1}`;
      params.push(parseInt(spiceLevel));
    }
    if (difficulty) {
      query += ` AND difficulty = $${params.length + 1}`;
      params.push(difficulty);
    }
    query += ' ORDER BY name';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error filtering recipes:', error);
    res.status(500).json({ error: 'Failed to filter recipes' });
  }
});


// ========== INGREDIENT LIST FOR INGREDIENT SEARCH ==========

app.get('/api/ingredients-list', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `
      SELECT DISTINCT LOWER(name) AS name
      FROM ingredients
      WHERE name IS NOT NULL AND TRIM(name) <> ''
      ORDER BY LOWER(name)
      `
    );

    // Return simple array of ingredient names
    res.json(rows.map((r) => r.name));
  } catch (error) {
    console.error('Error fetching ingredients list:', error);
    res.status(500).json({ error: 'Failed to fetch ingredients list' });
  }
});



// Get recipes that match selected ingredients (available with or without login)
app.get('/api/recipes/by-ingredients', optionalAuth, async (req, res) => {
  try {
    const raw = (req.query.ingredients || '').toString().trim();

    const selected = raw
      ? raw
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      : [];

    const userId = req.user?.userId || null;

    // CASE 1: no ingredients selected → return ALL recipes with ingredients & stats
    if (selected.length === 0) {
      if (userId) {
        const { rows } = await pool.query(
          `
          SELECT
            r.*,
            COALESCE(AVG(rev.rating), 0)::float             AS average_rating,
            COUNT(DISTINCT rev.id)::int                     AS review_count,
            COALESCE(BOOL_OR(f.user_id IS NOT NULL), false) AS is_favorited,
            ARRAY_AGG(DISTINCT ing.name ORDER BY ing.name)  AS ingredients
          FROM recipes r
          LEFT JOIN ingredients ing ON ing.recipe_id = r.id
          LEFT JOIN reviews   rev ON rev.recipe_id = r.id
          LEFT JOIN favorites f   ON f.recipe_id   = r.id AND f.user_id = $1
          GROUP BY r.id
          ORDER BY r.name;
          `,
          [userId]
        );
        return res.json(rows);
      } else {
        const { rows } = await pool.query(
          `
          SELECT
            r.*,
            COALESCE(AVG(rev.rating), 0)::float             AS average_rating,
            COUNT(DISTINCT rev.id)::int                     AS review_count,
            false                                           AS is_favorited,
            ARRAY_AGG(DISTINCT ing.name ORDER BY ing.name)  AS ingredients
          FROM recipes r
          LEFT JOIN ingredients ing ON ing.recipe_id = r.id
          LEFT JOIN reviews   rev ON rev.recipe_id = r.id
          GROUP BY r.id
          ORDER BY r.name;
          `
        );
        return res.json(rows);
      }
    }

    // CASE 2: ingredients selected → recipes that contain ALL selected ingredients
    if (userId) {
      const { rows } = await pool.query(
        `
        SELECT
          r.*,
          COALESCE(AVG(rev.rating), 0)::float             AS average_rating,
          COUNT(DISTINCT rev.id)::int                     AS review_count,
          COALESCE(BOOL_OR(f.user_id IS NOT NULL), false) AS is_favorited,
          ARRAY_AGG(DISTINCT ing2.name ORDER BY ing2.name) AS ingredients
        FROM recipes r
        JOIN (
          SELECT recipe_id
          FROM ingredients
          WHERE LOWER(name) = ANY($1)
          GROUP BY recipe_id
          HAVING COUNT(DISTINCT LOWER(name)) = $2
        ) m ON m.recipe_id = r.id
        LEFT JOIN ingredients ing2 ON ing2.recipe_id = r.id
        LEFT JOIN reviews    rev  ON rev.recipe_id = r.id
        LEFT JOIN favorites  f    ON f.recipe_id   = r.id AND f.user_id = $3
        GROUP BY r.id
        ORDER BY r.name;
        `,
        [selected, selected.length, userId]
      );
      return res.json(rows);
    } else {
      const { rows } = await pool.query(
        `
        SELECT
          r.*,
          COALESCE(AVG(rev.rating), 0)::float             AS average_rating,
          COUNT(DISTINCT rev.id)::int                     AS review_count,
          false                                           AS is_favorited,
          ARRAY_AGG(DISTINCT ing2.name ORDER BY ing2.name) AS ingredients
        FROM recipes r
        JOIN (
          SELECT recipe_id
          FROM ingredients
          WHERE LOWER(name) = ANY($1)
          GROUP BY recipe_id
          HAVING COUNT(DISTINCT LOWER(name)) = $2
        ) m ON m.recipe_id = r.id
        LEFT JOIN ingredients ing2 ON ing2.recipe_id = r.id
        LEFT JOIN reviews    rev  ON rev.recipe_id = r.id
        GROUP BY r.id
        ORDER BY r.name;
        `,
        [selected, selected.length]
      );
      return res.json(rows);
    }
  } catch (error) {
    console.error('Error searching recipes by ingredients:', error);
    res.status(500).json({ error: 'Failed to search recipes by ingredients' });
  }
});




// GET RECIPE BY ID (with ingredients, instructions, rating stats, is_favorited)
app.get('/api/recipes/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // Single SELECT returns base fields + rating stats + is_favorited
    const recipeResult = await pool.query(
      `
      SELECT
        r.*,
        COALESCE(AVG(rev.rating), 0)::float AS average_rating,
        COUNT(DISTINCT rev.id)::int         AS review_count,
        COALESCE(BOOL_OR(f.user_id IS NOT NULL), false) AS is_favorited
      FROM recipes r
      LEFT JOIN reviews   rev ON rev.recipe_id = r.id
      LEFT JOIN favorites f   ON f.recipe_id   = r.id AND f.user_id = $2
      WHERE r.id = $1
      GROUP BY r.id
      `,
      [id, req.user?.userId || null]
    );

    if (recipeResult.rows.length === 0) {
      return res.status(404).json({ error: 'Recipe not found' });
    }

    const recipe = recipeResult.rows[0];

    // Ingredients
    const ingredientsResult = await pool.query(
      'SELECT * FROM ingredients WHERE recipe_id = $1 ORDER BY order_index',
      [id]
    );

    // Instructions
    const instructionsResult = await pool.query(
      'SELECT * FROM instructions WHERE recipe_id = $1 ORDER BY step_number',
      [id]
    );

    recipe.ingredients = ingredientsResult.rows;
    recipe.instructions = instructionsResult.rows;

    res.json(recipe);
  } catch (error) {
    console.error('Error fetching recipe:', error);
    res.status(500).json({ error: 'Failed to fetch recipe' });
  }
});

// GET ALL CULTURES
app.get('/api/cultures', async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT culture FROM recipes ORDER BY culture');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching cultures:', error);
    res.status(500).json({ error: 'Failed to fetch cultures' });
  }
});

// SEARCH RECIPES
app.get('/api/search', async (req, res) => {
  try {
    const { query: searchQuery } = req.query;
    if (!searchQuery || searchQuery.trim() === '') {
      return res.status(400).json({ error: 'Search query is required' });
    }
    const searchTerm = `%${searchQuery}%`;
    const result = await pool.query(
      'SELECT * FROM recipes WHERE name ILIKE $1 OR description ILIKE $1 ORDER BY name',
      [searchTerm]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error searching recipes:', error);
    res.status(500).json({ error: 'Failed to search recipes' });
  }
});



// ========== PHASE 8: AUTHENTICATION ENDPOINTS ==========

// REGISTER
app.post(
  '/api/auth/register',
  [
    body('username').isLength({ min: 3 }).trim(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { username, email, password } = req.body;

      // Check if user exists
      const userCheck = await pool.query(
        'SELECT id FROM users WHERE username = $1 OR email = $2',
        [username, email]
      );
      if (userCheck.rows.length > 0) {
        return res.status(400).json({ error: 'Username or email already exists' });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Insert user
      const result = await pool.query(
        'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
        [username, email, hashedPassword]
      );

      const user = result.rows[0];

      // Generate token
      const token = jwt.sign(
        { userId: user.id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.status(201).json({
        message: 'User registered successfully',
        token,
        user: { id: user.id, username: user.username, email: user.email },
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Failed to register user' });
    }
  }
);

// LOGIN
app.post(
  '/api/auth/login',
  [body('email').isEmail().normalizeEmail(), body('password').notEmpty()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { email, password } = req.body;

      // Find user
      const result = await pool.query(
        'SELECT id, username, email, password_hash FROM users WHERE email = $1',
        [email]
      );
      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = result.rows[0];

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Generate token
      const token = jwt.sign(
        { userId: user.id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.json({
        message: 'Login successful',
        token,
        user: { id: user.id, username: user.username, email: user.email },
      });
    } catch (error) {
      console.error('Error logging in:', error);
      res.status(500).json({ error: 'Failed to login' });
    }
  }
);

// GET USER PROFILE
app.get('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, email, created_at FROM users WHERE id = $1',
      [req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// ========== PHASE 8: FAVORITES ENDPOINTS ==========

app.get('/api/favorites', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT r.*, f.created_at as favorited_at
      FROM recipes r
      JOIN favorites f ON r.id = f.recipe_id
      WHERE f.user_id = $1
      ORDER BY f.created_at DESC
      `,
      [req.user.userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching favorites:', error);
    res.status(500).json({ error: 'Failed to fetch favorites' });
  }
});

app.post('/api/favorites', authenticateToken, async (req, res) => {
  try {
    const { recipeId } = req.body;

    const result = await pool.query(
      'INSERT INTO favorites (user_id, recipe_id) VALUES ($1, $2) RETURNING *',
      [req.user.userId, recipeId]
    );

    res.status(201).json({ message: 'Recipe added to favorites', favorite: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Recipe already in favorites' });
    }
    console.error('Error adding favorite:', error);
    res.status(500).json({ error: 'Failed to add favorite' });
  }
});

app.delete('/api/favorites/:recipeId', authenticateToken, async (req, res) => {
  try {
    const { recipeId } = req.params;

    await pool.query('DELETE FROM favorites WHERE user_id = $1 AND recipe_id = $2', [
      req.user.userId,
      recipeId,
    ]);

    res.json({ message: 'Recipe removed from favorites' });
  } catch (error) {
    console.error('Error removing favorite:', error);
    res.status(500).json({ error: 'Failed to remove favorite' });
  }
});

// ========== PHASE 8: REVIEWS ENDPOINTS ==========

app.get('/api/recipes/:id/reviews', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `
      SELECT r.*, u.username
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.recipe_id = $1
      ORDER BY r.created_at DESC
      `,
      [id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

app.post(
  '/api/reviews',
  authenticateToken,
  [body('recipeId').isInt(), body('rating').isInt({ min: 1, max: 5 }), body('comment').optional().trim()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { recipeId, rating, comment } = req.body;
      const result = await pool.query(
        `INSERT INTO reviews (user_id, recipe_id, rating, comment)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [req.user.userId, recipeId, rating, comment]
      );
      res.status(201).json({ message: 'Review added successfully', review: result.rows[0] });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(400).json({ error: 'You have already reviewed this recipe' });
      }
      console.error('Error adding review:', error);
      res.status(500).json({ error: 'Failed to add review' });
    }
  }
);


// Clear the latest shopping list for the current user
app.delete('/api/shopping-list/clear', authenticateToken, async (req, res) => {
  try {
    // Find the most recent shopping list for this user
    const listResult = await pool.query(
      `
      SELECT id
      FROM shopping_lists
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [req.user.userId]
    );

    if (listResult.rows.length === 0) {
      // Nothing to clear
      return res.status(200).json({ message: 'No shopping list to clear' });
    }

    const listId = listResult.rows[0].id;

    // Delete all items for that list
    await pool.query(
      'DELETE FROM shopping_list_items WHERE shopping_list_id = $1',
      [listId]
    );

    return res.status(200).json({ message: 'Shopping list cleared', listId });
  } catch (error) {
    console.error('Error clearing shopping list:', error);
    res.status(500).json({ error: 'Failed to clear shopping list' });
  }
});



// ========== PHASE 9: SHOPPING LIST ENDPOINTS ==========

app.get('/api/shopping-lists', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM shopping_lists WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching shopping lists:', error);
    res.status(500).json({ error: 'Failed to fetch shopping lists' });
  }
});

app.post('/api/shopping-lists', authenticateToken, async (req, res) => {
  try {
    const { name } = req.body;
    const result = await pool.query(
      'INSERT INTO shopping_lists (user_id, name) VALUES ($1, $2) RETURNING *',
      [req.user.userId, name]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating shopping list:', error);
    res.status(500).json({ error: 'Failed to create shopping list' });
  }
});

app.get('/api/shopping-lists/:id/items', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Verify ownership
    const listCheck = await pool.query('SELECT id FROM shopping_lists WHERE id = $1 AND user_id = $2', [
      id,
      req.user.userId,
    ]);
    if (listCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Shopping list not found' });
    }

    const result = await pool.query('SELECT * FROM shopping_list_items WHERE shopping_list_id = $1', [id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching shopping list items:', error);
    res.status(500).json({ error: 'Failed to fetch items' });
  }
});

app.post('/api/shopping-lists/:id/items', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { ingredientName, quantity, unit } = req.body;

    const result = await pool.query(
      `INSERT INTO shopping_list_items (shopping_list_id, ingredient_name, quantity, unit)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, ingredientName, quantity, unit]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error adding item:', error);
    res.status(500).json({ error: 'Failed to add item' });
  }
});

app.patch('/api/shopping-lists/items/:itemId', authenticateToken, async (req, res) => {
  try {
    const { itemId } = req.params;
    const { checked } = req.body;

    const result = await pool.query(
      'UPDATE shopping_list_items SET checked = $1 WHERE id = $2 RETURNING *',
      [checked, itemId]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating item:', error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// PATCH /api/shopping-list/items/:id
app.patch("/api/shopping-list/items/:id", async (req, res) => {
  const { id } = req.params;

  // Accept both `name` and `ingredient_name` in case the client sends either
  const { checked, quantity, unit, name, ingredient_name } = req.body;

  const fields = [];
  const values = [];
  let i = 1;

  if (typeof checked === "boolean") {
    fields.push(`checked = $${i++}`);
    values.push(checked);
  }
  if (quantity !== undefined) {
    fields.push(`quantity = $${i++}`);
    values.push(quantity);
  }
  if (unit !== undefined) {
    fields.push(`unit = $${i++}`);
    values.push(unit);
  }
  if (name !== undefined || ingredient_name !== undefined) {
    fields.push(`ingredient_name = $${i++}`);
    values.push(name ?? ingredient_name);
  }

  if (fields.length === 0) {
    return res.status(400).json({ error: "No fields to update" });
  }

  values.push(id);
  const sql = `UPDATE shopping_list_items SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`;

  try {
    const { rows } = await pool.query(sql, values);
    if (!rows.length) return res.sendStatus(404);
    res.json(rows[0]);
  } catch (err) {
    console.error("PATCH /shopping-list/items/:id failed", err);
    res.status(500).json({ error: "Internal server error" });
  }
});


// Generate a shopping list from a single recipe
app.post('/api/shopping-lists/from-recipe', authenticateToken, async (req, res) => {
  try {
    const { recipeId, listName } = req.body;

    // Create shopping list
    const listResult = await pool.query(
      'INSERT INTO shopping_lists (user_id, name) VALUES ($1, $2) RETURNING *',
      [req.user.userId, listName || 'Shopping List']
    );
    const listId = listResult.rows[0].id;

    // Get recipe ingredients
    const ingredientsResult = await pool.query('SELECT * FROM ingredients WHERE recipe_id = $1', [recipeId]);

    // Add ingredients
    for (const ingredient of ingredientsResult.rows) {
      await pool.query(
        `INSERT INTO shopping_list_items (shopping_list_id, ingredient_name, quantity, unit)
         VALUES ($1, $2, $3, $4)`,
        [listId, ingredient.name, ingredient.quantity, ingredient.unit]
      );
    }

    res.status(201).json({ message: 'Shopping list created from recipe', list: listResult.rows[0] });
  } catch (error) {
    console.error('Error generating shopping list:', error);
    res.status(500).json({ error: 'Failed to generate shopping list' });
  }
});

// ========== PHASE 9: MEAL PLANNER ENDPOINTS ==========

app.get('/api/meal-plans', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let query = `
      SELECT mp.*, r.name AS recipe_name, r.image_url, r.cooking_time
      FROM meal_plans mp
      JOIN recipes r ON mp.recipe_id = r.id
      WHERE mp.user_id = $1
    `;
    const params = [req.user.userId];

    if (startDate) {
      query += ` AND mp.meal_date >= $${params.length + 1}`;
      params.push(startDate);
    }
    if (endDate) {
      query += ` AND mp.meal_date <= $${params.length + 1}`;
      params.push(endDate);
    }

    query += ' ORDER BY mp.meal_date, mp.meal_type';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    res.status(500).json({ error: 'Failed to fetch meal plans' });
  }
});

app.post('/api/meal-plans', authenticateToken, async (req, res) => {
  try {
    const { recipeId, mealDate, mealType, servings } = req.body;

    const result = await pool.query(
      `INSERT INTO meal_plans (user_id, recipe_id, meal_date, meal_type, servings)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.userId, recipeId, mealDate, mealType, servings || 4]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error adding meal plan:', error);
    res.status(500).json({ error: 'Failed to add meal plan' });
  }
});

app.delete('/api/meal-plans/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query('DELETE FROM meal_plans WHERE id = $1 AND user_id = $2', [id, req.user.userId]);

    res.json({ message: 'Meal removed from plan' });
  } catch (error) {
    console.error('Error deleting meal plan:', error);
    res.status(500).json({ error: 'Failed to delete meal plan' });
  }
});

app.post('/api/meal-plans/shopping-list', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate, listName } = req.body;

    // Create shopping list
    const listResult = await pool.query(
      'INSERT INTO shopping_lists (user_id, name) VALUES ($1, $2) RETURNING *',
      [req.user.userId, listName || 'Weekly Shopping List']
    );
    const listId = listResult.rows[0].id;

    // Meals in range
    const mealsResult = await pool.query(
      `
      SELECT mp.recipe_id, mp.servings, r.servings AS default_servings
      FROM meal_plans mp
      JOIN recipes r ON mp.recipe_id = r.id
      WHERE mp.user_id = $1 AND mp.meal_date >= $2 AND mp.meal_date <= $3
      `,
      [req.user.userId, startDate, endDate]
    );

    const ingredientsMap = new Map();

    for (const meal of mealsResult.rows) {
      const ingResult = await pool.query('SELECT * FROM ingredients WHERE recipe_id = $1', [
        meal.recipe_id,
      ]);
      const scaleFactor = (meal.servings || r.servings) / meal.default_servings;

      for (const ing of ingResult.rows) {
        const key = `${ing.name}-${ing.unit || ''}`;
        const qty = Number(ing.quantity) * (isFinite(scaleFactor) ? scaleFactor : 1);

        if (ingredientsMap.has(key)) {
          ingredientsMap.set(key, {
            ...ingredientsMap.get(key),
            quantity: ingredientsMap.get(key).quantity + qty,
          });
        } else {
          ingredientsMap.set(key, { name: ing.name, quantity: qty, unit: ing.unit });
        }
      }
    }

    for (const ing of ingredientsMap.values()) {
      await pool.query(
        `INSERT INTO shopping_list_items (shopping_list_id, ingredient_name, quantity, unit)
         VALUES ($1, $2, $3, $4)`,
        [listId, ing.name, ing.quantity, ing.unit]
      );
    }

    res
      .status(201)
      .json({ message: 'Shopping list created from meal plan', list: listResult.rows[0], itemCount: ingredientsMap.size });
  } catch (error) {
    console.error('Error generating shopping list from meal plan:', error);
    res.status(500).json({ error: 'Failed to generate shopping list' });
  }
});

// ========== START SERVER ==========
app.listen(PORT, () => {
  console.log(`\n✓ Backend server running on http://localhost:${PORT}`);
  console.log(`✓ API base URL: http://localhost:${PORT}/api\n`);
});
