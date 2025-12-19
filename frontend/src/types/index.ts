// Define all data types used throughout the app

export interface Recipe {
  id: number;
  name: string;
  description: string;
  culture: string;
  spice_level: number;
  created_at?: string;
}

export interface Culture {
  culture: string;
}

export interface FilterOptions {
  culture: string | null;
  spiceLevel: number | null;
  searchQuery: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  dietary_preferences?: string[];
  allergies?: string[];
}

export interface ShoppingListItem {
  id: number;
  ingredient_name: string;
  quantity: number;
  unit: string;
  is_checked: boolean;
  recipe_source_id?: number;
}

export interface MealPlanItem {
  id: number;
  recipe_id: number;
  day_of_week: string;
  meal_type: string; // 'breakfast' | 'lunch' | 'dinner'
}

export interface Review {
  id: number;
  user_id: number;
  recipe_id: number;
  rating: number;
  review_text: string;
  created_at: string;
}