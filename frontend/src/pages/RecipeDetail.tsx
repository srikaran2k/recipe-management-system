import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { recipeAPI, favoritesAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import '../styles/RecipeDetail.css';
import ReviewsSection from "../components/Reviews/ReviewsSection";

interface Recipe {
  id: number;
  name: string;
  description: string;
  culture: string;
  spice_level: number;
  cooking_time: number;
  difficulty: string;
  servings: number;
  image_url: string;
  average_rating: number;
  review_count: number;
  is_favorited: boolean;
}

interface Ingredient {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  order_index: number;
}

interface Instruction {
  id: number;
  step_number: number;
  instruction: string;
}

const RecipeDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [servings, setServings] = useState(4);
  const [isFavorited, setIsFavorited] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchRecipe = async () => {
      try {
        const response = await recipeAPI.getRecipeById(Number(id));
        const recipeData = response.data;
        setRecipe(recipeData);
        setIngredients(recipeData.ingredients || []);
        setInstructions(recipeData.instructions || []);
        setServings(recipeData.servings || 4);
        setIsFavorited(recipeData.is_favorited || false);
      } catch (err) {
        setError('Failed to load recipe');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchRecipe();
  }, [id]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    try {
      if (isFavorited) {
        await favoritesAPI.removeFavorite(Number(id));
      } else {
        await favoritesAPI.addFavorite(Number(id));
      }
      setIsFavorited(!isFavorited);
    } catch (err) {
      console.error('Failed to toggle favorite:', err);
    }
  };

  const scaledQuantity = (originalQuantity: number) => {
    return ((originalQuantity * servings) / (recipe?.servings || 4)).toFixed(2);
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty?.toLowerCase()) {
      case 'easy':
        return 'bg-green-100 text-green-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'hard':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-screen">Loading...</div>;
  }

  if (error || !recipe) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600">Error</h1>
          <p className="text-gray-600">{error}</p>
          <button
            onClick={() => navigate('/')}
            className="mt-4 bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="recipe-detail min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-4xl mx-auto px-6 py-6 flex flex-col items-center gap-3">
          {/* back aligned to left across full width */}
          <div className="w-full">
            <button
              onClick={() => navigate('/')}
              className="text-indigo-600 hover:text-indigo-800 font-medium"
            >
              ← Back
            </button>
          </div>

          {/* title centered */}
          <h1 className="text-3xl md:text-4xl font-bold text-gray-800 text-center">
            {recipe.name}
          </h1>

          {/* favorite centered under title */}
          <button
            onClick={handleToggleFavorite}
            className={`favorite-toggle px-4 py-2 rounded-lg font-medium ${
              isFavorited
                ? 'bg-red-500 text-white hover:bg-red-600'
                : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
            }`}
          >
            {isFavorited ? '❤️ Favorited' : '🤍 Add to Favorites'}
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Recipe Info */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <p className="text-gray-600 mb-6 text-lg">{recipe.description}</p>

          {/* Meta Information (aligned two-column grid) */}
          <div className="meta-grid">
            <p>Culture</p>
            <p className="font-semibold">{recipe.culture}</p>

            <p>Spice Level</p>
            <p className="with-icon">🌶️ {recipe.spice_level}/10</p>

            <p>Cooking Time</p>
            <p className="with-icon">⏱️ {recipe.cooking_time} min</p>

            <p>Difficulty</p>
            <p>
              <span
                className={`px-3 py-1 rounded-full font-bold inline-block mt-1 ${getDifficultyColor(
                  recipe.difficulty
                )}`}
              >
                {recipe.difficulty}
              </span>
            </p>

            <p>Rating</p>
            <p className="with-icon">
              <span className="text-indigo-600 font-bold">
                {Number(recipe.average_rating || 0).toFixed(1)}/5
              </span>
              <span className="text-gray-600 ml-2">
                ({Number(recipe.review_count || 0)} reviews)
              </span>
            </p>
          </div>
        </div>

        {/* Ingredients (unchanged) */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Ingredients</h2>

          {/* Servings Adjustment */}
          <div className="mb-6 p-4 bg-blue-50 rounded-lg">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Adjust Servings
            </label>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setServings(Math.max(1, servings - 1))}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                −
              </button>
              <span className="text-2xl font-bold min-w-12 text-center">{servings}</span>
              <button
                onClick={() => setServings(servings + 1)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                +
              </button>
              <span className="text-sm text-gray-600 ml-4">
                (Original recipe: {recipe.servings} servings)
              </span>
            </div>
          </div>

          {/* Ingredients List */}
          <ul className="space-y-3">
            {ingredients.map((ing) => (
              <li key={ing.id} className="ingredient-row">
                <label className="ingredient-left">
                  <input type="checkbox" />
                  <span className="ingredient-name">{ing.name}</span>
                </label>
                <span className="ingredient-qty">
                  {scaledQuantity(ing.quantity)}
                  {ing.unit}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Instructions (unchanged) */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Instructions</h2>

          <ol className="instructions-list space-y-4">
            {instructions.map((step) => {
              const text = (step.instruction || '').replace(/^\s*\d+[.)-]?\s*/, '');
              return (
                <li key={step.id} className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold">
                    {step.step_number}
                  </div>
                  <div className="pt-2 text-gray-700">{text}</div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* NEW: Ratings & Reviews (added below instructions) */}
        <ReviewsSection recipeId={recipe.id} />
      </div>
    </div>
  );
};

export default RecipeDetail;
