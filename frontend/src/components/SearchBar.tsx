import React, { useState } from 'react';
import { recipeAPI } from '../services/api';
import '../styles/SearchBar.css';

interface SearchBarProps {
  onSearchResults?: (results: any[]) => void;
}

const SearchBar: React.FC<SearchBarProps> = ({ onSearchResults }) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      onSearchResults?.([]);
      return;
    }

    setLoading(true);
    try {
      const response = await recipeAPI.searchRecipes(query);
      onSearchResults?.(response.data);
    } catch (error) {
      console.error('Search failed:', error);
      onSearchResults?.([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSearch} className="search-bar">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search recipes..."
        className="search-input"
      />
      <button type="submit" disabled={loading} className="search-button">
        {loading ? 'Searching...' : 'Search'}
      </button>
    </form>
  );
};

export default SearchBar;
