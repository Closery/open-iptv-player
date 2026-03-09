import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getVodCategories,
  getVodItems,
  getVodStreamUrl,
} from "@/api/xtream";
import VideoPlayer from "@/components/VideoPlayer";
import VirtualGrid from "@/components/VirtualGrid";
import type { XtreamCategory, XtreamVodItem } from "@/types/xtream";
import "./MoviesView.css";

export default function MoviesView() {
  const { credentials } = useAuth();
  const [categories, setCategories] = useState<XtreamCategory[]>([]);
  const [movies, setMovies] = useState<XtreamVodItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedMovie, setSelectedMovie] = useState<XtreamVodItem | null>(
    null,
  );
  const [playing, setPlaying] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!credentials) return;
    getVodCategories(credentials).then(setCategories).catch(console.error);
  }, [credentials]);

  useEffect(() => {
    if (!credentials) return;
    setLoading(true);
    getVodItems(credentials, selectedCategory ?? undefined)
      .then(setMovies)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [credentials, selectedCategory]);

  const filteredMovies = useMemo(() => {
    if (!search) return movies;
    const q = search.toLowerCase();
    return movies.filter((m) => m.name.toLowerCase().includes(q));
  }, [movies, search]);

  const streamUrl = useMemo(() => {
    if (!credentials || !selectedMovie) return "";
    return getVodStreamUrl(
      credentials,
      selectedMovie.stream_id,
      selectedMovie.container_extension || "mp4",
    );
  }, [credentials, selectedMovie]);

  return (
    <div className="movies-view">
      <div className="content-header">
        <h2>Movies</h2>
        <input
          type="text"
          className="search-input"
          placeholder="Search movies..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="movies-body">
        <div className="category-sidebar">
          <button
            className={`category-item ${selectedCategory === null ? "active" : ""}`}
            onClick={() => setSelectedCategory(null)}
          >
            All Movies
          </button>
          {categories.map((cat) => (
            <button
              key={cat.category_id}
              className={`category-item ${selectedCategory === cat.category_id ? "active" : ""}`}
              onClick={() => setSelectedCategory(cat.category_id)}
            >
              {cat.category_name}
            </button>
          ))}
        </div>

        <div className="movies-main">
          {playing && selectedMovie && (
            <div className="player-section">
              <VideoPlayer
                url={streamUrl}
                title={selectedMovie.name}
                onClose={() => setPlaying(false)}
              />
            </div>
          )}

          <VirtualGrid
            items={filteredMovies}
            getKey={(m) => m.stream_id}
            loading={loading}
            loadingText="Loading movies..."
            emptyText="No movies found"
            renderItem={(movie) => (
              <button
                className={`movie-card ${selectedMovie?.stream_id === movie.stream_id ? "selected" : ""}`}
                style={{ width: "100%" }}
                onClick={() => {
                  setSelectedMovie(movie);
                  setPlaying(true);
                }}
              >
                <div className="movie-poster">
                  {movie.stream_icon ? (
                    <img
                      src={movie.stream_icon}
                      alt={movie.name}
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="poster-placeholder">🎬</div>
                  )}
                  <div className="movie-overlay">
                    <span className="play-icon">▶</span>
                  </div>
                </div>
                <div className="movie-meta">
                  <span className="movie-title">{movie.name}</span>
                  {movie.rating && (
                    <span className="movie-rating">★ {movie.rating}</span>
                  )}
                </div>
              </button>
            )}
          />
        </div>
      </div>
    </div>
  );
}
