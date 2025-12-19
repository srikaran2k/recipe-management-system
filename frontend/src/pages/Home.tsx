import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import FeaturedSlideshow from '../components/FeaturedSlideshow';
import FilterBar from '../components/FilterBar';
import SearchBar from '../components/SearchBar';
import RecipeList from '../components/RecipeList';
import { recipeAPI } from '../services/api';
import '../styles/Home.css';

interface Recipe {
  id: number;
  name: string;
  description: string;
  culture: string;
  spice_level: number;
  cooking_time?: number;
  difficulty?: string;
}

const Home: React.FC = () => {
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedCulture, setSelectedCulture] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch all recipes on mount
  useEffect(() => {
    const fetchRecipes = async () => {
      try {
        const response = await recipeAPI.getAllRecipes();
        setRecipes(response.data);
      } catch (error) {
        console.error('Failed to fetch recipes:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecipes();
  }, []);

  const handleViewRecipeDetail = (id: number) => {
    navigate(`/recipes/${id}`);
  };

  const handleSearchResults = (results: Recipe[]) => {
    setRecipes(results);
    setSelectedCulture(null);
  };

  const handleFilterResults = (results: Recipe[]) => {
    setRecipes(results);
  };

  const handleCultureChange = (culture: string | null) => {
    setSelectedCulture(culture);
  };

  if (loading) {
    return (
      <div className="home">
        <Navbar onCultureChange={handleCultureChange} />
        <div className="loading">Loading recipes...</div>
      </div>
    );
  }

  return (
    <div className="home">
      <Navbar onCultureChange={handleCultureChange} />
      <FeaturedSlideshow />

      {/* Top actions: existing search + new Ingredient Search button */}
      <div className="home-actions">
        <SearchBar onSearchResults={handleSearchResults} />
        <button
          className="ingredient-search-button"
          onClick={() => navigate('/ingredient-search')}
        >
          Ingredient Search
        </button>
      </div>

      <FilterBar onFilterResults={handleFilterResults} />
      <RecipeList
        recipes={recipes}
        onViewRecipeDetail={handleViewRecipeDetail}
      />
    </div>
  );
};

export default Home;
