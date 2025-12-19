import axios from "axios";
import authService from "./authService";

// Base URL
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const client = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT automatically
client.interceptors.request.use((config) => {
  let token: string | undefined;
  try {
    token = (authService as any)?.getToken?.();
  } catch {}
  if (!token) token = localStorage.getItem("token") || undefined;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---------------- Recipes ----------------
export const recipeAPI = {
  getAllRecipes: () => client.get("/recipes"),
  getRecipeById: (id: number) => client.get(`/recipes/${id}`),
  getCultures: () => client.get("/cultures"),
  filterRecipes: (culture?: string, spiceLevel?: number, difficulty?: string) =>
    client.get("/recipes/filter", { params: { culture, spiceLevel, difficulty } }),
  searchRecipes: (query: string) => client.get("/search", { params: { query } }),
};

// ------------- Ingredient-based search -------------
export const ingredientAPI = {
  // Get all distinct ingredients
  getAllIngredients: async (): Promise<string[]> => {
    const { data } = await client.get("/ingredients-list");
    return Array.isArray(data) ? data : [];
  },

  // Get recipes that match the selected ingredients
  searchRecipesByIngredients: async (ingredients: string[]): Promise<any[]> => {
    if (!ingredients.length) {
      const { data } = await client.get("/recipes/by-ingredients");
      return Array.isArray(data) ? data : [];
    }

    const query = encodeURIComponent(ingredients.join(","));
    const { data } = await client.get(
      `/recipes/by-ingredients?ingredients=${query}`
    );
    return Array.isArray(data) ? data : [];
  },
};


// ---------------- Favorites ----------------
export const favoritesAPI = {
  getFavorites: () => client.get("/favorites"),
  addFavorite: (recipeId: number) => client.post("/favorites", { recipeId }),
  removeFavorite: (recipeId: number) => client.delete(`/favorites/${recipeId}`),
};

// ---------------- Reviews ----------------
export type Review = {
  id: number;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
};

export const reviewsAPI = {
  getReviews: async (recipeId: number): Promise<Review[]> => {
    const { data } = await client.get(`/recipes/${recipeId}/reviews`);
    return data;
  },
  addReview: async (recipeId: number, rating: number, comment?: string) => {
    const { data } = await client.post("/reviews", { recipeId, rating, comment });
    return data;
  },
};

export async function getReviews(recipeId: number) {
  return reviewsAPI.getReviews(recipeId);
}
export async function addReview(recipeId: number, rating: number, comment: string) {
  await reviewsAPI.addReview(recipeId, rating, comment);
  return { ok: true as const };
}

// ---------- Meal Planner ----------
function startOfWeekMonday(d = new Date()) {
  const day = d.getDay(); // 0..6
  const diff = day === 0 ? -6 : 1 - day;
  const m = new Date(d);
  m.setDate(d.getDate() + diff);
  m.setHours(0, 0, 0, 0);
  return m;
}
function fmt(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}
export function getCurrentWeekRange() {
  const mon = startOfWeekMonday(new Date());
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return { startDate: fmt(mon), endDate: fmt(sun) };
}

const MEAL_PLANS = "/meal-plans";

export async function getPlanner(params?: { startDate?: string; endDate?: string }) {
  const def = getCurrentWeekRange();
  const start = params?.startDate ?? def.startDate;
  const end = params?.endDate ?? def.endDate;

  const tryGet = async (p: any) => {
    try {
      const { data } = await client.get(MEAL_PLANS, { params: p });
      if (Array.isArray(data)) return data;
      if (Array.isArray((data as any)?.plans)) return (data as any).plans;
    } catch {}
    return null;
  };

  let rows =
    (await tryGet({ startDate: start, endDate: end })) ??
    (await tryGet({ start_date: start, end_date: end })) ??
    (await tryGet({ from: start, to: end })) ??
    [];

  rows = rows.map((r: any) => {
    const iso = String(r.meal_date ?? r.mealDate ?? r.date ?? "").slice(0, 10);
    const recipe = r.recipe ?? null;

    return {
      id: r.id,
      meal_date: iso,
      meal_type: r.meal_type ?? r.mealType ?? null,
      servings: r.servings ?? null,
      recipe_id: r.recipe_id ?? r.recipeId ?? recipe?.id,
      recipe_name:
        r.recipe_name ?? r.recipeName ?? recipe?.name ?? r.name ?? "Recipe",
      image_url:
        r.image_url ?? r.imageUrl ?? recipe?.image_url ?? recipe?.imageUrl ?? null,
    };
  });

  return rows;
}

export async function setPlannerDay(
  mealDate: string,
  recipeId: number,
  mealType?: string,
  servings?: number
) {
  try {
    const { data } = await client.post(MEAL_PLANS, { mealDate, recipeId, mealType, servings });
    return data;
  } catch {
    const { data } = await client.post(MEAL_PLANS, {
      meal_date: mealDate,
      recipe_id: recipeId,
      meal_type: mealType,
      servings,
    });
    return data;
  }
}
export async function removePlannerEntry(id: number) {
  const { data } = await client.delete(`${MEAL_PLANS}/${id}`);
  return data;
}

export async function generateShoppingListFromPlanner(
  startDate?: string,
  endDate?: string,
  listName?: string
) {
  const def = getCurrentWeekRange();
  const s = startDate ?? def.startDate;
  const e = endDate ?? def.endDate;

  const attempts = [
    { url: `${MEAL_PLANS}/shopping-list`, body: { startDate: s, endDate: e, listName } },
    { url: `/shopping-list/generate`,      body: { startDate: s, endDate: e, name: listName } },
    { url: `/shopping-list/from-planner`,  body: { from: s, to: e, name: listName } },
    { url: `/shopping-list`,               body: { start_date: s, end_date: e, source: "planner", name: listName } },
  ];

  let lastErr: any;
  for (const a of attempts) {
    try {
      const { data } = await client.post(a.url, a.body);
      return data;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error("Unable to generate shopping list");
}

// ---------------- Shopping List (robust fallbacks) ----------------
export type ShoppingListItem = {
  id: number;
  name?: string;
  ingredientName?: string;
  unit: string | null;
  quantity: number;
  checked: boolean;
};

function normalizeListPayload(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function normalizeItem(raw: any): ShoppingListItem {
  return {
    id: Number(raw.id),
    name:
      raw.ingredient_name ??
      raw.ingredientName ??
      raw.name ??
      "",
    ingredientName:
      raw.ingredient_name ??
      raw.ingredientName ??
      raw.name ??
      "",
    unit: raw.unit ?? null,
    quantity: Number(raw.quantity ?? 0),
    checked: Boolean(raw.checked ?? raw.is_checked),
  };
}

export async function getShoppingList(): Promise<ShoppingListItem[]> {
  // Try the likely working routes first to avoid 404 noise
  const bases = ["/shopping-lists", "/shopping_list", "/shopping-list"];
  let lastErr: any;

  for (const base of bases) {
    try {
      // Do not throw on 404; we’ll just try the next base
      const resp = await client.get(base, { validateStatus: () => true });
      if (resp.status === 404) continue;

      const data = resp.data;

      // Case A: already items (array) or payload with items[]
      const maybeItems = normalizeListPayload(data);
      if (
        maybeItems.length &&
        (typeof maybeItems[0]?.ingredient_name !== "undefined" ||
          typeof maybeItems[0]?.quantity !== "undefined" ||
          typeof maybeItems[0]?.unit !== "undefined")
      ) {
        return maybeItems.map(normalizeItem);
      }

      // Case B: list-of-lists → fetch latest list’s items
      const lists =
        Array.isArray(data) ? data :
        Array.isArray(data?.lists) ? data.lists :
        Array.isArray(data?.data) ? data.data :
        [];

      if (lists.length) {
        const latest = lists[0];
        const listId = latest?.id ?? latest?.list_id;
        if (listId) {
          const detailEndpoints = [
            `${base}/${listId}/items`,
            `${base}/${listId}`,
            `/shopping-list/items?listId=${listId}`,
          ];

          for (const url of detailEndpoints) {
            const r2 = await client.get(url, { validateStatus: () => true });
            if (r2.status === 404) continue;

            const items = normalizeListPayload(r2.data);
            if (items.length) return items.map(normalizeItem);
            if (Array.isArray(r2.data?.items)) return r2.data.items.map(normalizeItem);
            if (Array.isArray(r2.data?.list?.items)) return r2.data.list.items.map(normalizeItem);
          }
        }
      }

      // Case C: single list object with inline items
      if (Array.isArray((data as any)?.items)) {
        return (data as any).items.map(normalizeItem);
      }
      if (Array.isArray((data as any)?.list?.items)) {
        return (data as any).list.items.map(normalizeItem);
      }
      if (resp.status >= 200 && resp.status < 300) {
        return [];
      }
    } catch (e) {
      lastErr = e;
      // keep trying other bases
    }
  }
  throw lastErr ?? new Error("Shopping list not found");
}


export async function setItemChecked(id: number, checked: boolean) {
  const attempts = [
    `/shopping-list/items/${id}`,
    `/shopping-lists/items/${id}`,
    `/shopping_list/items/${id}`,
    `/shopping-list/${id}`,
    `/shopping-lists/${id}`,
    `/shopping_list/${id}`,
  ];
  let lastErr: any;
  for (const url of attempts) {
    try {
      const { data } = await client.patch(url, { checked });
      return data;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

export async function clearShoppingList() {
  const attempts = [
    "/shopping-list/clear",
    "/shopping-lists/clear",
    "/shopping_list/clear",
    "/shopping-list",
    "/shopping-lists",
    "/shopping_list",
  ];
  let lastErr: any;
  for (const url of attempts) {
    try {
      const { data } = await client.request({ url, method: "delete" });
      return data;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}


// ---------------- Search helper used by planner ----------------
export type RecipeSummary = { id: number; name: string; image?: string };

export async function searchRecipesCompat(query: string): Promise<RecipeSummary[]> {
  const q = (query ?? "").trim();
  if (!q) return [];

  const tryGet = async (url: string, params: any) => {
    try {
      const { data } = await client.get(url, { params });
      if (Array.isArray(data)) return data;
      if (Array.isArray((data as any)?.results)) return (data as any).results;
      if (Array.isArray((data as any)?.items)) return (data as any).items;
      if (Array.isArray((data as any)?.recipes)) return (data as any).recipes;
    } catch {}
    return null;
  };

  return (
    (await tryGet("/search", { query: q })) ??
    (await tryGet("/search", { q })) ??
    (await tryGet("/recipes/search", { query: q })) ??
    (await tryGet("/recipes", { query: q })) ??
    []
  );
}

export default client;
