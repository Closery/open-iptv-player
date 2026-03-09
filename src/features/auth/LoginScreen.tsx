import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import type { XtreamCredentials } from "@/types/xtream";
import "./LoginScreen.css";

export default function LoginScreen() {
  const { signIn, isLoading, error } = useAuth();
  const [form, setForm] = useState<XtreamCredentials>({
    host: "",
    port: "80",
    username: "",
    password: "",
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await signIn(form);
    } catch {
      // error is set in context
    }
  };

  const update = (field: keyof XtreamCredentials, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">▶</div>
          <h1>Open IPTV Player</h1>
          <span className="login-subtitle">by closery</span>
          <p>Connect to your IPTV provider with Xtream Codes API</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-row">
            <div className="form-group flex-grow">
              <label htmlFor="host">Server Host</label>
              <input
                id="host"
                type="text"
                placeholder="example.com or IP address"
                value={form.host}
                onChange={(e) => update("host", e.target.value)}
                required
              />
            </div>
            <div className="form-group port-field">
              <label htmlFor="port">Port</label>
              <input
                id="port"
                type="text"
                placeholder="80"
                value={form.port}
                onChange={(e) => update("port", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              placeholder="Your username"
              value={form.username}
              onChange={(e) => update("username", e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Your password"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              required
            />
          </div>

          {error && <div className="login-error">{error}</div>}

          <button type="submit" className="login-btn" disabled={isLoading}>
            {isLoading ? "Connecting..." : "Connect"}
          </button>
        </form>
      </div>
    </div>
  );
}
