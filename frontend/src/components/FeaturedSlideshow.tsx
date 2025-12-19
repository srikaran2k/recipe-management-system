import React, { useState, useEffect } from 'react';
import { recipeAPI } from '../services/api';
import '../styles/FeaturedSlideshow.css';

interface Recipe {
  id: number;
  name: string;
  description: string;
  culture: string;
  image_url?: string;
}

const FeaturedSlideshow = () => {
  const [featured, setFeatured] = useState<Recipe[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const response = await recipeAPI.getAllRecipes();
        // Get first 3 recipes as featured
        setFeatured(response.data.slice(0, 3));
      } catch (error) {
        console.error('Failed to fetch featured recipes:', error);
        setFeatured([]);
      } finally {
        setLoading(false);
      }
    };

    fetchFeatured();
  }, []);

  // Auto-rotate carousel
  useEffect(() => {
    if (featured.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % featured.length);
    }, 5000); // Change every 5 seconds

    return () => clearInterval(interval);
  }, [featured.length]);

  if (loading) {
    return <div className="featured-slideshow">Loading featured recipes...</div>;
  }

  if (featured.length === 0) {
    return (
      <div className="featured-slideshow">
        <p>No featured recipes available</p>
      </div>
    );
  }

  const current = featured[currentIndex];

  return (
    <div className="featured-slideshow">
      <div className="slideshow-container">
        <div className="slide">
          {/*<div className="slide-image" style={{ backgroundColor: '#d4daf2ff' }}>
          <p style={{ margin: 0, textAlign: 'center', marginTop: '120px' }}>
            {current.name}
          </p>
          </div>*/}
          <div className="slide-content">
            <h2>{current.name}</h2>
            <p>{current.description}</p>
            <div className="culture-tag"><h4>{current.culture}</h4></div>
          </div>
        </div>

        {/* Carousel controls */}
        <button
          className="carousel-btn prev"
          onClick={() =>
            setCurrentIndex((prev) => (prev - 1 + featured.length) % featured.length)
          }
        >
          ❮
        </button>
        <button
          className="carousel-btn next"
          onClick={() => setCurrentIndex((prev) => (prev + 1) % featured.length)}
        >
          ❯
        </button>

        {/* Dots indicator */}
        <div className="dots">
          {featured.map((_, index) => (
            <span
              key={index}
              className={`dot ${index === currentIndex ? 'active' : ''}`}
              onClick={() => setCurrentIndex(index)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default FeaturedSlideshow;
