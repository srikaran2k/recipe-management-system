import React from 'react';

const ShoppingListPlaceholder: React.FC = () => {
  return (
    <div style={{ padding: '40px', textAlign: 'center' }}>
      <h2>🛒 Shopping List</h2>
      <p style={{ fontSize: '18px', color: '#666' }}>
        Shopping list feature is coming soon!
      </p>
      <p>You'll be able to:</p>
      <ul style={{ textAlign: 'left', display: 'inline-block' }}>
        <li>Add recipe ingredients to your shopping list</li>
        <li>Automatically aggregate ingredient quantities</li>
        <li>Check off items as you shop</li>
        <li>Copy your list to clipboard</li>
      </ul>
    </div>
  );
};

export default ShoppingListPlaceholder;