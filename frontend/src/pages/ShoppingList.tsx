import React, { useEffect, useMemo, useState } from "react";
import {
  getShoppingList,
  setItemChecked,
  clearShoppingList,
  ShoppingListItem,
} from "../services/api";

const ShoppingList: React.FC = () => {
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // at the top of ShoppingList.tsx (below imports)
  const displayNameOf = (i: { ingredientName?: string; name?: string }) =>
    (i.ingredientName?.trim() || i.name?.trim() || "");


  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getShoppingList();
      setItems(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError("Could not load shopping list (404). Check server routes.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggle = async (id: number, next: boolean) => {
    setItems((cur) => cur.map((i) => (i.id === id ? { ...i, checked: next } : i)));
    try {
      await setItemChecked(id, next);
    } catch {
      // revert if server failed
      setItems((cur) => cur.map((i) => (i.id === id ? { ...i, checked: !next } : i)));
      alert("Could not update item. Please try again.");
    }
  };

  const copyToClipboard = async () => {
    const text = items
      .map((i) => {
        const qty  = i.quantity ?? "";
        const unit = i.unit ?? "";
        const name = displayNameOf(i);
        return `${qty} ${unit} ${name}`.trim();
      })
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      alert("Copied to clipboard!");
    } catch {
      alert("Copy failed. Select and copy manually.");
    }
  };

  const clearAll = async () => {
    if (!confirm("Clear the current shopping list?")) return;
    setBusy(true);
    try {
      await clearShoppingList();
      await load();
    } finally {
      setBusy(false);
    }
  };

  const checkedCount = useMemo(() => items.filter((i) => i.checked).length, [items]);

  return (
    <div style={{ padding: "32px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 32, fontWeight: 800 }}>Shopping List</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={copyToClipboard} className="btn">Copy</button>
          <button onClick={clearAll} disabled={busy} className="btn btn-danger">Clear</button>
        </div>
      </div>

      {loading && <div>Loading…</div>}
      {!loading && error && <div style={{ color: "#b42318" }}>{error}</div>}
      {!loading && !error && items.length === 0 && (
        <div style={{ color: "#667085" }}>
          Your list is empty. Add some recipes from the planner or recipe pages.
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <>
          <div style={{ color: "#667085", marginBottom: 12 }}>
            {checkedCount}/{items.length} checked
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            {items.map((i) => {
              const name = displayNameOf(i);
              return (
                <label
                  key={i.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    background: "#fff",
                    borderRadius: 10,
                    padding: "10px 12px",
                    boxShadow: "0 8px 18px rgba(0,0,0,.06)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={!!i.checked}
                    onChange={(e) => toggle(i.id, e.target.checked)}
                  />
                  <span style={{ flex: 1 }}>
                    <strong style={{ marginRight: 6 }}>{name}</strong>
                    <span style={{ color: "#667085" }}>
                      {i.quantity ?? ""} {i.unit ?? ""}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default ShoppingList;
