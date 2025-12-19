import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getPlanner,
  setPlannerDay,
  removePlannerEntry,
  generateShoppingListFromPlanner,
  getCurrentWeekRange,
  searchRecipesCompat,
  getShoppingList,
} from "../services/api";

type PlanRow = {
  id: number;
  meal_date: string;        // YYYY-MM-DD
  meal_type: string | null; // optional
  servings: number | null;
  recipe_id: number;
  recipe_name: string;
  image_url?: string | null;
};

type DayCell = {
  date: string;             // YYYY-MM-DD
  plan?: PlanRow;
  open?: boolean;           // search open?
};

const DayCard: React.FC<{
  day: DayCell;
  onAssign: (date: string, recipeId: number) => Promise<void>;
  onRemove: (planId: number) => Promise<void>;
}> = ({ day, onAssign, onRemove }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => setOpen(!!day.open), [day.open]);

  const search = async () => {
    setSearching(true);
    setErr(null);
    try {
      const data = await searchRecipesCompat(q);
      setResults(Array.isArray(data) ? data : []);
    } catch {
      setErr("Search failed. Please try another term.");
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const safeResults = Array.isArray(results) ? results : [];

  return (
    <div style={{
      background: "#fff",
      borderRadius: 12,
      boxShadow: "0 8px 18px rgba(0,0,0,.06)",
      padding: 16,
      minHeight: 160,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between"
    }}>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>
        {new Date(day.date).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
      </div>

      {day.plan ? (
        <div>
          <div style={{ fontSize: 16, marginBottom: 8 }}>{day.plan.recipe_name}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => setOpen((v) => !v)}
              className="btn"
              style={{ padding: "6px 10px", borderRadius: 8 }}
            >
              Change
            </button>
            <button
              onClick={async () => onRemove(day.plan!.id)}
              className="btn btn-danger"
              style={{ padding: "6px 10px", borderRadius: 8 }}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="btn btn-primary"
          style={{ padding: "8px 12px", borderRadius: 8 }}
        >
          Assign Recipe
        </button>
      )}

      {open && (
        <div style={{ marginTop: 12 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search recipes..."
              style={{ flex: 1, padding: 8, borderRadius: 8, border: "1px solid #e5e7eb" }}
            />
            <button onClick={search} className="btn" style={{ borderRadius: 8 }}>Search</button>
          </div>

          <div style={{ maxHeight: 140, overflow: "auto", display: "grid", gap: 6 }}>
            {searching && <div style={{ color: "#667085" }}>Searching…</div>}
            {!searching && err && <div style={{ color: "#b42318" }}>{err}</div>}
            {!searching && !err && safeResults.length === 0 && (
              <div style={{ color: "#667085" }}>No results</div>
            )}

            {!searching && !err && safeResults.map((r) => (
              <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>{r.name}</span>
                <button
                  disabled={busy}
                  onClick={async () => {
                    try {
                      setBusy(true);
                      await onAssign(day.date, r.id);
                      // clear and close
                      setResults([]);
                      setQ("");
                      setOpen(false);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="btn btn-primary"
                  style={{ padding: "6px 10px", borderRadius: 8 }}
                >
                  Assign
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const MealPlanner: React.FC = () => {
  const navigate = useNavigate();
  const [days, setDays] = useState<DayCell[]>([]);
  const [loading, setLoading] = useState(true);

  const range = useMemo(() => getCurrentWeekRange(), []);
  const plannedCount = days.filter((d) => !!d.plan).length;

  const buildWeek = (plans: PlanRow[]) => {
    const start = new Date(range.startDate);
    const arr: DayCell[] = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const date = d.toISOString().slice(0, 10);
      const row = plans.find((p) => p.meal_date === date);
      return { date, plan: row };
    });
    setDays(arr);
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await getPlanner({ startDate: range.startDate, endDate: range.endDate });
      buildWeek(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.error("planner load failed", e?.response?.data || e.message);
      setDays([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); /* eslint-disable */ }, []);

  const assign = async (date: string, recipeId: number) => {
    await setPlannerDay(date, recipeId);
    await refresh();
  };
  const remove = async (planId: number) => {
    await removePlannerEntry(planId);
    await refresh();
  };

  const toList = async () => {
    try {
      await generateShoppingListFromPlanner(range.startDate, range.endDate, "Weekly Shopping List");
      // Optional sanity check so you don't navigate to an empty page if the server returns a different shape
      await getShoppingList().catch(() => null);
      navigate("/shopping-list");
    } catch (e: any) {
      console.error("Generate shopping list failed:", e?.response?.data || e.message);
      alert("Could not generate shopping list. Please check the server logs/endpoints.");
    }
  };

  return (
    <div style={{ padding: "32px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 32, fontWeight: 800 }}>Meal Planner</h1>
        <button
          onClick={toList}
          className="btn btn-primary"
          style={{ borderRadius: 10, padding: "10px 14px" }}
        >
          Add Week to Shopping List ({plannedCount}/7)
        </button>
      </div>

      {loading ? (
        <div>Loading…</div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 16,
          }}
        >
          {days.map((d) => (
            <DayCard key={d.date} day={d} onAssign={assign} onRemove={remove} />
          ))}
        </div>
      )}
    </div>
  );
};

export default MealPlanner;
