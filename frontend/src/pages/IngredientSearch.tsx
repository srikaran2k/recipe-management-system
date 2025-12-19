import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { ingredientAPI } from '../services/api';
import '../styles/IngredientSearch.css';

interface IngredientSearchRecipe {
  id: number;
  name: string;
  description: string;
  culture: string;
  spice_level: number;
  cooking_time?: number;
  difficulty?: string;
  image_url?: string;
  average_rating?: number;
  review_count?: number;
  ingredients?: string[];
}

const IngredientSearch: React.FC = () => {
  const [allIngredients, setAllIngredients] = useState<string[]>([]);
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<IngredientSearchRecipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();

  // Load ingredient list on mount
  useEffect(() => {
    const fetchIngredients = async () => {
      try {
        setError(null);
        const ingredients = await ingredientAPI.getAllIngredients();
        setAllIngredients(ingredients);
      } catch (err) {
        console.error(err);
        setError('Failed to load ingredients.');
      }
    };

    fetchIngredients();
  }, []);

  // Load recipes whenever selection changes
  useEffect(() => {
    const fetchRecipes = async () => {
      try {
        setLoading(true);
        setError(null);
        const results = await ingredientAPI.searchRecipesByIngredients(
          selectedIngredients
        );
        setRecipes(results as IngredientSearchRecipe[]);
      } catch (err) {
        console.error(err);
        setError('Failed to load recipes.');
      } finally {
        setLoading(false);
      }
    };

    fetchRecipes();
  }, [selectedIngredients]);

  const toggleIngredient = (name: string) => {
    setSelectedIngredients((prev) =>
      prev.includes(name)
        ? prev.filter((i) => i !== name)
        : [...prev, name]
    );
  };

  const clearSelection = () => {
    setSelectedIngredients([]);
  };

  const handleViewRecipe = (id: number) => {
    navigate(`/recipes/${id}`);
  };

  return (
    <div className="ingredient-search-page">
      <Navbar />
      <div className="ingredient-search-content">
        <div className="ingredient-search-header">
          <h1>Ingredient Search</h1>
          <p>Select ingredients to find recipes that use all of them.</p>
        </div>

        <div className="ingredient-search-layout">
          {/* Ingredient list panel */}
          <div className="ingredient-filter-panel">
            <div className="ingredient-filter-header">
              <h2>Ingredients</h2>
              <button
                onClick={clearSelection}
                disabled={!selectedIngredients.length}
              >
                Clear selection
              </button>
            </div>

            <div className="ingredient-list">
              {allIngredients.map((name) => (
                <label key={name} className="ingredient-item">
                  <input
                    type="checkbox"
                    checked={selectedIngredients.includes(name)}
                    onChange={() => toggleIngredient(name)}
                  />
                  <span>{name}</span>
                </label>
              ))}

              {!allIngredients.length && (
                <p className="muted">No ingredients found.</p>
              )}
            </div>
          </div>

          {/* Recipe results panel */}
          <div className="ingredient-result-panel">
            <h2>
              Matching Recipes{' '}
              {selectedIngredients.length
                ? `(${selectedIngredients.join(', ')})`
                : ''}
            </h2>

            {loading && <p>Loading recipes...</p>}
            {error && <p className="error">{error}</p>}

            {!loading && !recipes.length && !error && (
              <p>No recipes match the selected ingredients.</p>
            )}

            <div className="ingredient-recipes-grid">
              {recipes.map((recipe) => {
                const ingList = recipe.ingredients || [];

                return (
                  <div key={recipe.id} className="ingredient-recipe-card">
                    <h3>{recipe.name}</h3>
                    {recipe.image_url && (
                      <img
                        src={recipe.image_url}
                        alt={recipe.name}
                        className="ingredient-recipe-image"
                      />
                    )}
                    <p className="ingredient-recipe-desc">
                      {recipe.description}
                    </p>

                    {ingList.length > 0 && (
                      <ul className="recipe-ingredients">
                        {ingList.map((ing) => {
                          const lower = ing.toLowerCase();
                          const selected =
                            selectedIngredients.includes(lower);
                          return (
                            <li
                              key={ing}
                              className={
                                selected ? 'selected-ingredient' : ''
                              }
                            >
                              <input
                                type="checkbox"
                                readOnly
                                checked={selected}
                              />
                              <span>{ing}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <button
                      className="view-recipe-btn"
                      onClick={() => handleViewRecipe(recipe.id)}
                    >
                      View Recipe
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IngredientSearch;
