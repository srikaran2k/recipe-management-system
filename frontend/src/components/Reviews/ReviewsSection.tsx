import React, { useEffect, useMemo, useState } from "react";
import { addReview, getReviews, Review } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";

type Props = { recipeId: number };

function Stars({ value, onChange, readOnly = false }: {
  value: number; onChange?: (v: number) => void; readOnly?: boolean;
}) {
  const stars = [1,2,3,4,5];
  return (
    <div className="stars" aria-label={readOnly ? `Rating ${value} of 5` : "Rate this recipe"}>
      {stars.map(s => (
        <button
          key={s}
          type="button"
          className={`star ${s <= value ? "filled" : ""}`}
          onClick={() => !readOnly && onChange?.(s)}
          disabled={readOnly}
          aria-pressed={s <= value}
        >
          ★
        </button>
      ))}
      <style>{`
        .stars { display:flex; gap:6px; }
        .star { font-size:20px; line-height:1; background:none; border:none; cursor:pointer; }
        .star.filled { color:#f5a524; }
        .star:disabled { cursor:default; opacity:0.6; }
      `}</style>
    </div>
  );
}

export default function ReviewsSection({ recipeId }: Props) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [myRating, setMyRating] = useState(0);
  const [myComment, setMyComment] = useState("");
  const canSubmit = useMemo(() => myRating >= 1 && myComment.trim().length >= 2, [myRating, myComment]);

  async function load() {
    setLoading(true);
    try {
      const data = await getReviews(recipeId);
      setReviews(data);
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    await addReview(recipeId, myRating, myComment.trim());
    setMyRating(0);
    setMyComment("");
    await load();
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [recipeId]);

  return (
    <section className="reviews-section">
      <h3 className="section-title">Ratings & Reviews</h3>

      {loading ? <p>Loading reviews…</p> : (
        reviews.length === 0
          ? <p>No reviews yet. Be the first to review!</p>
          : (
            <ul className="reviews-list">
              {reviews.map((r) => (
                <li key={r.id} className="review-item">
                  <div className="review-head">
                    <strong>{r.userName}</strong>
                    <span className="date">{new Date(r.createdAt).toLocaleDateString()}</span>
                  </div>
                  <Stars value={r.rating} readOnly />
                  <p className="comment">{r.comment}</p>
                </li>
              ))}
            </ul>
          )
      )}

      {user && (
        <form className="review-form" onSubmit={onSubmit}>
          <label className="label">Your rating</label>
          <Stars value={myRating} onChange={setMyRating} />
          <label className="label">Your review</label>
          <textarea
            value={myComment}
            onChange={(e) => setMyComment(e.target.value)}
            rows={3}
            placeholder="What did you think?"
          />
          <button type="submit" disabled={!canSubmit} className="btn-primary">
            Submit Review
          </button>
        </form>
      )}

      {!user && <p className="muted">Log in to leave a review.</p>}

      <style>{`
        .reviews-section { margin-top:24px; border-top:1px solid #e6eaf2; padding-top:16px; }
        .section-title { margin:0 0 12px; font-size:18px; }
        .reviews-list { list-style:none; padding:0; margin:0 0 16px; display:grid; gap:12px; }
        .review-item { background:#f8faff; border:1px solid #e6eaf2; border-radius:10px; padding:12px; }
        .review-head { display:flex; gap:8px; align-items:center; justify-content:space-between; }
        .date { color:#6b7280; font-size:12px; }
        .comment { margin:6px 0 0; }
        .review-form { display:grid; gap:8px; margin-top:12px; }
        .label { font-weight:600; }
        textarea { resize:vertical; padding:8px; border-radius:8px; border:1px solid #d1d5db; }
        .btn-primary { padding:8px 12px; border-radius:10px; border:1px solid #3b82f6; background:#3b82f6; color:white; }
        .btn-primary:disabled { opacity:0.6; }
        .muted { color:#6b7280; font-size:13px; margin-top:8px; }
      `}</style>
    </section>
  );
}
