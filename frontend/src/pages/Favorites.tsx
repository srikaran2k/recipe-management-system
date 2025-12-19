import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { favoritesAPI } from "../services/api";
import "../styles/Favorites.css";

type FavoriteRecipe = {
  id: number;
  name: string;
  description: string;
  culture: string;
  spice_level: number;
  cooking_time: number;
  difficulty: string;
};

const Favorites: React.FC = () => {
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState<FavoriteRecipe[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        // keep existing backend contract — this matches typical shape in your app
        const res = await favoritesAPI.getFavorites();
        setFavorites(res.data || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleRemove = async (recipeId: number) => {
    try {
      await favoritesAPI.removeFavorite(recipeId);
      setFavorites((prev) => prev.filter((r) => r.id !== recipeId));
    } catch (e) {
      console.error("Failed to remove favorite", e);
    }
  };

  if (loading) {
    return <div className="favorites-page"><div className="loading">Loading…</div></div>;
  }

  return (
    <div className="favorites-page">
      <div className="container">
        <h1 className="page-title">My Favorite Recipes</h1>

        {favorites.length === 0 ? (
          <p className="empty">No favorites yet.</p>
        ) : (
          <div className="favorite-list">
            {favorites.map((r) => (
              <article key={r.id} className="favorite-card">
                <header className="favorite-header">
                  <h2 className="favorite-name">{r.name}</h2>
                </header>

                <p className="favorite-desc">{r.description}</p>

                <div className="meta-grid">
                  <p>Culture</p>
                  <p className="value">{r.culture}</p>

                  <p>Spice Level</p>
                  <p className="value with-icon">🌶 {r.spice_level}/10</p>

                  <p>Time</p>
                  <p className="value with-icon">⏱ {r.cooking_time} min</p>

                  <p>Difficulty</p>
                  <p className="value">{r.difficulty}</p>
                </div>

                <div className="card-actions">
                  <button
                    className="btn btn-primary"
                    onClick={() => navigate(`/recipes/${r.id}`)}
                  >
                    View Recipe
                  </button>
                  <button
                    className="btn btn-ghost danger"
                    onClick={() => handleRemove(r.id)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Favorites;
