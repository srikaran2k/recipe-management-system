import React from 'react';
import '../styles/RecipeCard.css';

interface Recipe {
  id: number;
  name: string;
  description: string;
  culture: string;
  spice_level: number;
  cooking_time?: number;
  difficulty?: string;
}

interface RecipeCardProps {
  recipe: Recipe;
  onViewDetails?: () => void;
}

const RecipeCard: React.FC<RecipeCardProps> = ({ recipe, onViewDetails }) => {
  return (
    <div className="recipe-card">
      <div className="recipe-card-header">
        <h3>{recipe.name}</h3>
        <span className="culture-badge">{recipe.culture}</span>
      </div>

      <p className="recipe-description">{recipe.description}</p>

      <div className="recipe-meta">
        <span>Spice: 🌶️ {recipe.spice_level}/10</span>
        {recipe.cooking_time && <span>⏱️ {recipe.cooking_time} min</span>}
        {recipe.difficulty && <span>Difficulty: {recipe.difficulty}</span>}
      </div>

      <button onClick={onViewDetails} className="view-recipe-btn">
        View Recipe
      </button>
    </div>
  );
};

export default RecipeCard;
