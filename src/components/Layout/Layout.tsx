import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import "./Layout.css";

const NAV_ITEMS = [
  { to: "/live", label: "Live TV", icon: "📡" },
  { to: "/movies", label: "Movies", icon: "🎬" },
  { to: "/series", label: "Series", icon: "📺" },
  { to: "/test", label: "Test Player", icon: "🧪" },
];

export default function Layout() {
  const { authData, signOut } = useAuth();

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">▶</div>
          <div className="sidebar-title-container">
            <span className="sidebar-title">Open IPTV Player</span>
            <span className="sidebar-subtitle">by closery</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {authData && (
            <div className="user-info">
              <span className="user-name">{authData.user_info.username}</span>
              <span className="user-status">{authData.user_info.status}</span>
            </div>
          )}
          <button className="logout-btn" onClick={signOut}>
            Disconnect
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
