# 🍽️ PlanEats Recipe Management System
A full-stack web application for discovering recipes, planning meals, and generating shopping lists.

---

## ✨ **Features**

### 🔍 **Recipe Discovery**
- Browse recipes from various cuisines  
- Filter by culture, spice level, and more  
- Full-text search for instant results  
- Detailed recipe pages (ingredients, steps, ratings)

### ⭐ **Favorites & Reviews**
- Add/remove favorites  
- Submit ratings and comments  
- View review count and average rating  

### 🗓️ **Weekly Meal Planner**
- Interactive weekly calendar  
- Assign recipes to specific days  
- Auto-generate shopping list from planned meals  

### 🛒 **Smart Shopping List**
- Aggregates ingredients from all planned recipes  
- Check/uncheck items  
- Clear entire list  

### 🧪 **Ingredient-Based Search**
- Select ingredients you have  
- View all matching recipes  

### 🔐 **Authentication**
- Register/Login  
- JWT-based authentication  
- Protected routes  

---

## 🛠️ **Tech Stack**

### **Frontend**
- React  
- TypeScript  
- Vite  
- React Router  
- Axios  

### **Backend**
- Node.js  
- Express  
- PostgreSQL  
- JWT  
- bcryptjs  
- express-validator  

---

## 📁 **Project Structure**

```bash
recipe-management-system/
│
├── backend/
│   ├── index.js
│   ├── create_tables.sql
│   ├── insert_data.sql
│   ├── routes/
│   │   ├── planner.js
│   │   └── reviews.js
│   ├── middleware/
│   │   └── auth.js
│   ├── package.json
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   ├── components/
│   │   │   ├── Navbar.tsx
│   │   │   ├── RecipeCard.tsx
│   │   │   ├── FeaturedSlideshow.tsx
│   │   │   ├── FilterBar.tsx
│   │   │   ├── SearchBar.tsx
│   │   │   └── Auth/
│   │   │       ├── Login.tsx
│   │   │       └── Register.tsx
│   │   ├── pages/
│   │   │   ├── Home.tsx
│   │   │   ├── RecipeDetail.tsx
│   │   │   ├── Favorites.tsx
│   │   │   ├── MealPlanner.tsx
│   │   │   └── ShoppingList.tsx
│   │   ├── services/
│   │   │   ├── api.ts
│   │   │   └── authService.ts
│   │   ├── context/
│   │   │   └── AuthContext.tsx
│   │   ├── hooks/
│   │   │   └── useAuth.ts
│   │   └── types/
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
└── README.md
```

---

## 🚀 **Getting Started**

### 1️⃣ **Prerequisites**
- Node.js (v18+)  
- PostgreSQL  
- npm or yarn  

---

## 2️⃣ **Installation**

### Clone the project:
```bash
git clone <your-repo-url>
cd recipe-management-system
```

### Backend Setup
```bash
cd backend
npm install
```

Create database:
```sql
CREATE DATABASE recipes_db;
```

Import schema & sample data:
```bash
psql -U <user> -d recipes_db -f create_tables.sql
psql -U <user> -d recipes_db -f insert_data.sql
```

Backend `.env`:
```env
DATABASE_URL=postgres://<user>:<pass>@localhost:5432/recipes_db
PORT=5000
JWT_SECRET=your_jwt_secret
```

Run backend:
```bash
npm run dev
```

---

### Frontend Setup
```bash
cd frontend
npm install
```

Frontend `.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

Run frontend:
```bash
npm run dev
```

---

## 🔌 **API Overview**
```
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/profile
GET  /api/recipes
GET  /api/recipes/:id
GET  /api/search
GET  /api/recipes/filter
POST /api/favorites
DELETE /api/favorites/:id
POST /api/reviews
GET  /api/meal-plans
POST /api/meal-plans
GET  /api/shopping-list
PATCH /api/shopping-list/:id
DELETE /api/shopping-list
```

---

## 👨‍🍳 **User Workflow**
1. Register/Login  
2. Browse recipes  
3. View ingredients + steps  
4. Favorite recipes  
5. Plan your weekly meals  
6. Generate shopping list  
7. Search by ingredients  

---


