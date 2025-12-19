import React from 'react';

const MealPlannerPlaceholder: React.FC = () => {
  return (
    <div style={{ padding: '40px', textAlign: 'center' }}>
      <h2>📅 Meal Planner</h2>
      <p style={{ fontSize: '18px', color: '#666' }}>
        Meal planner feature is coming soon!
      </p>
      <p>You'll be able to:</p>
      <ul style={{ textAlign: 'left', display: 'inline-block' }}>
        <li>Plan your meals for the entire week</li>
        <li>Drag and drop recipes to specific days</li>
        <li>Generate shopping lists from your meal plan</li>
        <li>Save and share meal plans</li>
      </ul>
    </div>
  );
};

export default MealPlannerPlaceholder;