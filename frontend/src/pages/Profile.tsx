import React from "react";
import { useAuth } from "../hooks/useAuth";
import "../styles/Profile.css";

/** Safely pick a "member since" date off whatever field exists. */
function getJoinedDate(u: unknown): string | undefined {
  if (!u || typeof u !== "object") return undefined;
  const anyU = u as any;
  const raw =
    anyU.created_at ??
    anyU.createdAt ??
    anyU.member_since ??
    anyU.memberSince ??
    anyU.joined ??
    anyU.joinedAt;

  if (!raw) return undefined;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? undefined : d.toLocaleDateString();
}

const Profile: React.FC = () => {
  const { user, logout } = useAuth();

  const joined = getJoinedDate(user) ?? "--";

  return (
    <div className="profile-page">
      <div className="container">
        <div className="profile-card">
          <h1 className="page-title">User Profile</h1>

          <div className="profile-grid">
            <div className="label">Username</div>
            <div className="value">{user?.username}</div>

            <div className="label">Email</div>
            <div className="value">{user?.email}</div>

            {/*<div className="label">Member Since</div>
            <div className="value">{user?.created_at}</div>*/}
          </div>

          <div className="profile-actions">
            <button className="btn btn-ghost" onClick={logout}>
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
