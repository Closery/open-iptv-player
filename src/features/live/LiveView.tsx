import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getLiveCategories,
  getLiveChannels,
  getLiveStreamUrl,
} from "@/api/xtream";
import VideoPlayer from "@/components/VideoPlayer";
import type { XtreamCategory, XtreamLiveChannel } from "@/types/xtream";
import "./LiveView.css";

export default function LiveView() {
  const { credentials } = useAuth();
  const [categories, setCategories] = useState<XtreamCategory[]>([]);
  const [channels, setChannels] = useState<XtreamLiveChannel[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedChannel, setSelectedChannel] =
    useState<XtreamLiveChannel | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!credentials) return;
    getLiveCategories(credentials).then(setCategories).catch(console.error);
  }, [credentials]);

  useEffect(() => {
    if (!credentials) return;
    setLoading(true);
    getLiveChannels(credentials, selectedCategory ?? undefined)
      .then(setChannels)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [credentials, selectedCategory]);

  const filteredChannels = useMemo(() => {
    if (!search) return channels;
    const q = search.toLowerCase();
    return channels.filter((ch) => ch.name.toLowerCase().includes(q));
  }, [channels, search]);

  const streamUrl = useMemo(() => {
    if (!credentials || !selectedChannel) return "";
    return getLiveStreamUrl(credentials, selectedChannel.stream_id);
  }, [credentials, selectedChannel]);

  return (
    <div className="live-view">
      <div className="content-header">
        <h2>Live TV</h2>
        <input
          type="text"
          className="search-input"
          placeholder="Search channels..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="live-body">
        <div className="category-sidebar">
          <button
            className={`category-item ${selectedCategory === null ? "active" : ""}`}
            onClick={() => setSelectedCategory(null)}
          >
            All Channels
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

        <div className="live-main">
          <div className="channel-list">
            {loading ? (
              <div className="loading-state">Loading channels...</div>
            ) : filteredChannels.length === 0 ? (
              <div className="empty-state">No channels found</div>
            ) : (
              filteredChannels.map((ch) => (
                <button
                  key={ch.stream_id}
                  className={`channel-item ${selectedChannel?.stream_id === ch.stream_id ? "active" : ""}`}
                  onClick={() => setSelectedChannel(ch)}
                >
                  <img
                    src={ch.stream_icon || ""}
                    alt=""
                    className="channel-icon"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                  <div className="channel-info">
                    <span className="channel-name">{ch.name}</span>
                    <span className="channel-num">#{ch.num}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          {selectedChannel && (
            <div className="player-section">
              <VideoPlayer
                url={streamUrl}
                title={selectedChannel.name}
                onClose={() => setSelectedChannel(null)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
