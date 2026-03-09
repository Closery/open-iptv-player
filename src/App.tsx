import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import Layout from "@/components/Layout";
import LoginScreen from "@/features/auth/LoginScreen";
import LiveView from "@/features/live/LiveView";
import MoviesView from "@/features/movies/MoviesView";
import SeriesView from "@/features/series/SeriesView";
import TestPlayer from "@/features/test/TestPlayer";
import "./App.css";

function AppRoutes() {
  const { credentials, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="splash-screen">
        <div className="splash-logo">▶</div>
        <p>Connecting...</p>
      </div>
    );
  }

  if (!credentials) {
    return <LoginScreen />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/live" element={<LiveView />} />
          <Route path="/movies" element={<MoviesView />} />
          <Route path="/series" element={<SeriesView />} />
          <Route path="/test" element={<TestPlayer />} />
          <Route path="*" element={<Navigate to="/live" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return <AppRoutes />;
}
