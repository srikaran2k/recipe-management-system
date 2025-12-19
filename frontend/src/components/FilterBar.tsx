import React, { useState, useEffect } from 'react';
import { recipeAPI } from '../services/api';
import '../styles/FilterBar.css';

interface FilterBarProps {
  onFilterResults?: (results: any[]) => void;
}

const FilterBar: React.FC<FilterBarProps> = ({ onFilterResults }) => {
  const [cultures, setCultures] = useState<any[]>([]);
  const [selectedCulture, setSelectedCulture] = useState('');
  const [selectedSpiceLevel, setSelectedSpiceLevel] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCultures = async () => {
      try {
        const response = await recipeAPI.getCultures();
        setCultures(response.data);
      } catch (error) {
        console.error('Failed to fetch cultures:', error);
      }
    };

    fetchCultures();
  }, []);

  const handleFilter = async () => {
    setLoading(true);
    try {
      const response = await recipeAPI.filterRecipes(
        selectedCulture || undefined,
        selectedSpiceLevel ? parseInt(selectedSpiceLevel) : undefined
      );
      onFilterResults?.(response.data);
    } catch (error) {
      console.error('Filter failed:', error);
      onFilterResults?.([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="filter-bar">
      <div className="filter-group">
        <label>Culture:</label>
        <select
          value={selectedCulture}
          onChange={(e) => setSelectedCulture(e.target.value)}
          className="filter-select"
        >
          <option value="">All Cultures</option>
          {cultures.map((c: any) => (
            <option key={c.culture} value={c.culture}>
              {c.culture}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label>Spice Level:</label>
        <select
          value={selectedSpiceLevel}
          onChange={(e) => setSelectedSpiceLevel(e.target.value)}
          className="filter-select"
        >
          <option value="">All Levels</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => (
            <option key={level} value={level}>
              {level} 🌶️
            </option>
          ))}
        </select>
      </div>

      <button onClick={handleFilter} disabled={loading} className="filter-button">
        {loading ? 'Filtering...' : 'Apply Filter'}
      </button>
    </div>
  );
};

export default FilterBar;
