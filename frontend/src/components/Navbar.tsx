import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import '../styles/Navbar.css';

interface NavbarProps {
  onCultureChange?: (culture: string | null) => void;
}

const Navbar: React.FC<NavbarProps> = ({ onCultureChange }) => {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();
  const [showMenu, setShowMenu] = useState(false);

  const handleLogout = () => {
    logout();
    setShowMenu(false);
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        {/* Logo */}
        <div className="navbar-logo" onClick={() => navigate('/')}>
          🍳 PlanEats
        </div>

        {/* Menu */}
        <div className="navbar-menu">
          <button onClick={() => navigate('/')} className="nav-button">
            Home
          </button>

          {isAuthenticated && (
            <>
              {/* NEW: Planner & Shopping List */}
              <button onClick={() => navigate('/meal-planner')} className="nav-button">
                🗓️ Meal Planner
              </button>
              <button onClick={() => navigate('/shopping-list')} className="nav-button">
                🛒 Shopping List
              </button>

              <button onClick={() => navigate('/favorites')} className="nav-button">
                ❤️ Favorites
              </button>

              {/* Profile dropdown */}
              <div className="profile-menu" style={{ position: 'relative', display: 'grid' }}>
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  className="nav-button"
                  aria-expanded={showMenu}
                  aria-haspopup="menu"
                >
                  👤 {user?.username}
                </button>

                {showMenu && (
                  <div className="dropdown-menu" role="menu">
                    <button
                      onClick={() => {
                        navigate('/profile');
                        setShowMenu(false);
                      }}
                      className="dropdown-item"
                      role="menuitem"
                    >
                      Profile
                    </button>
                    <button onClick={handleLogout} className="dropdown-item" role="menuitem">
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {!isAuthenticated && (
            <>
              <button onClick={() => navigate('/login')} className="nav-button">
                Login
              </button>
              <button
                onClick={() => navigate('/register')}
                className="nav-button nav-button-primary"
              >
                Register
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
