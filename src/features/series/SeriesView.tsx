import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getSeriesCategories,
  getSeriesList,
  getSeriesInfo,
  getSeriesStreamUrl,
} from "@/api/xtream";
import VideoPlayer from "@/components/VideoPlayer";
import VirtualGrid from "@/components/VirtualGrid";
import type {
  XtreamCategory,
  XtreamSeriesItem,
  XtreamSeriesInfo,
  XtreamEpisode,
} from "@/types/xtream";
import "./SeriesView.css";

export default function SeriesView() {
  const { credentials } = useAuth();
  const [categories, setCategories] = useState<XtreamCategory[]>([]);
  const [seriesList, setSeriesList] = useState<XtreamSeriesItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSeries, setSelectedSeries] = useState<XtreamSeriesItem | null>(
    null,
  );
  const [seriesInfo, setSeriesInfo] = useState<XtreamSeriesInfo | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const [playingEpisode, setPlayingEpisode] = useState<XtreamEpisode | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingInfo, setLoadingInfo] = useState(false);

  useEffect(() => {
    if (!credentials) return;
    getSeriesCategories(credentials).then(setCategories).catch(console.error);
  }, [credentials]);

  useEffect(() => {
    if (!credentials) return;
    setLoading(true);
    getSeriesList(credentials, selectedCategory ?? undefined)
      .then(setSeriesList)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [credentials, selectedCategory]);

  useEffect(() => {
    if (!credentials || !selectedSeries) return;
    setLoadingInfo(true);
    setSeriesInfo(null);
    setSelectedSeason(null);
    setPlayingEpisode(null);
    getSeriesInfo(credentials, selectedSeries.series_id)
      .then((info) => {
        console.log("series info:", info);
        setSeriesInfo(info);
        const seasons = Object.keys(info.episodes);
        if (seasons.length > 0) setSelectedSeason(seasons[0]);
      })
      .catch(console.error)
      .finally(() => setLoadingInfo(false));
  }, [credentials, selectedSeries]);

  const filteredSeries = useMemo(() => {
    if (!search) return seriesList;
    const q = search.toLowerCase();
    return seriesList.filter((s) => s.name.toLowerCase().includes(q));
  }, [seriesList, search]);

  const currentEpisodes = useMemo(() => {
    if (!seriesInfo || !selectedSeason) return [];
    return seriesInfo.episodes[selectedSeason] || [];
  }, [seriesInfo, selectedSeason]);

  const streamUrl = useMemo(() => {
    if (!credentials || !playingEpisode) return "";
    return getSeriesStreamUrl(
      credentials,
      playingEpisode.id,
      playingEpisode.container_extension || "mp4",
    );
  }, [credentials, playingEpisode]);

  useEffect(() => {
    console.log("streamUrl:", streamUrl);
  }, [streamUrl]);

  if (selectedSeries && seriesInfo) {
    return (
      <div className="series-view">
        <div className="content-header">
          <button className="back-btn" onClick={() => setSelectedSeries(null)}>
            ← Back
          </button>
          <h2>{seriesInfo.info.name}</h2>
        </div>

        <div className="series-detail">
          {playingEpisode && (
            <div className="player-section" style={{ padding: 16 }}>
              <VideoPlayer
                url={streamUrl}
                title={`${seriesInfo.info.name} - ${playingEpisode.title}`}
                onClose={() => setPlayingEpisode(null)}
              />
            </div>
          )}

          <div className="series-info-panel">
            {seriesInfo.info.cover && (
              <img
                src={seriesInfo.info.cover}
                alt=""
                className="series-cover"
              />
            )}
            <div className="series-meta-text">
              <span className="series-title">{seriesInfo.info.name}</span>
              {seriesInfo.info.genre && (
                <span className="series-genre">{seriesInfo.info.genre}</span>
              )}
              {seriesInfo.info.cast && (
                <span className="series-cast">
                  Cast: {seriesInfo.info.cast}
                </span>
              )}
              {seriesInfo.info.rating && (
                <span className="series-rating">
                  ★ {seriesInfo.info.rating}
                </span>
              )}
              {seriesInfo.info.plot && (
                <p className="series-plot">{seriesInfo.info.plot}</p>
              )}
            </div>
          </div>

          <div className="season-tabs">
            {Object.keys(seriesInfo.episodes).map((season) => (
              <button
                key={season}
                className={`season-tab ${selectedSeason === season ? "active" : ""}`}
                onClick={() => setSelectedSeason(season)}
              >
                Season {season}
              </button>
            ))}
          </div>

          <div className="episode-list">
            {currentEpisodes.map((ep) => (
              <button
                key={ep.id}
                className={`episode-item ${playingEpisode?.id === ep.id ? "active" : ""}`}
                onClick={() => setPlayingEpisode(ep)}
              >
                <span className="episode-num">E{ep.episode_num}</span>
                <div className="episode-info">
                  <span className="episode-title">{ep.title}</span>
                  {ep.info.duration && (
                    <span className="episode-duration">{ep.info.duration}</span>
                  )}
                </div>
                <span className="episode-play">▶</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="series-view">
      <div className="content-header">
        <h2>Series</h2>
        <input
          type="text"
          className="search-input"
          placeholder="Search series..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="series-body">
        <div className="category-sidebar">
          <button
            className={`category-item ${selectedCategory === null ? "active" : ""}`}
            onClick={() => setSelectedCategory(null)}
          >
            All Series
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

        <VirtualGrid
          items={filteredSeries}
          getKey={(s) => s.series_id}
          loading={loading || loadingInfo}
          loadingText="Loading series..."
          emptyText="No series found"
          renderItem={(s) => (
            <button
              className="series-card"
              style={{ width: "100%" }}
              onClick={() => setSelectedSeries(s)}
            >
              <div className="series-poster">
                {s.cover ? (
                  <img
                    src={s.cover}
                    alt={s.name}
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <div className="poster-placeholder">📺</div>
                )}
              </div>
              <div className="series-card-meta">
                <span className="series-card-title">{s.name}</span>
                {s.rating && (
                  <span className="series-card-rating">★ {s.rating}</span>
                )}
              </div>
            </button>
          )}
        />
      </div>
    </div>
  );
}
