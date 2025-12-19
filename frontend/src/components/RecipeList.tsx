import React from 'react';
import '../styles/RecipeCard.css';
import '../styles/RecipeList.css';
import RecipeCard from './RecipeCard';

interface Recipe {
  id: number;
  name: string;
  description: string;
  culture: string;
  spice_level: number;
  cooking_time?: number;
  difficulty?: string;
}

interface RecipeListProps {
  recipes: Recipe[];
  onViewRecipeDetail?: (id: number) => void;
}

const RecipeList: React.FC<RecipeListProps> = ({ recipes, onViewRecipeDetail }) => {
  if (recipes.length === 0) {
    return (
      <div className="recipe-list-empty">
        <p>No recipes found. Try searching or filtering!</p>
      </div>
    );
  }

  return (
    <div className="recipe-list">
      {recipes.map((recipe) => (
        <RecipeCard
          key={recipe.id}
          recipe={recipe}
          onViewDetails={() => onViewRecipeDetail?.(recipe.id)}
        />
      ))}
    </div>
  );
};

export default RecipeList;
