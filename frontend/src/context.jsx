import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { io } from "socket.io-client";
import api, { unwrap } from "./api";

const Ctx = createContext();
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem("token"));
  const [socket, setSocket] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [unread, setUnread] = useState(0);

  const loadMe = useCallback(async () => {
    try { setUser((await unwrap(api.get("/auth/me"))).user); }
    catch { localStorage.removeItem("token"); setUser(null); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if (localStorage.getItem("token")) loadMe(); }, [loadMe]);

  // One authenticated socket per logged-in user.
  useEffect(() => {
    if (!user) return;
    const s = io(import.meta.env.VITE_SOCKET_URL || "http://localhost:5000", { auth: { token: localStorage.getItem("token") } });
    s.on("notification:new", (n) => {
      setUnread((u) => u + 1);
      const id = n._id;
      setToasts((t) => [...t, { id, message: n.message }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
    });
    setSocket(s);
    unwrap(api.get("/notifications")).then((l) => setUnread(l.filter((n) => !n.isRead).length)).catch(() => {});
    return () => s.disconnect();
  }, [user]);

  const authenticate = async (path, body) => {
    const d = await unwrap(api.post(path, body));
    localStorage.setItem("token", d.token);
    setUser(d.user);
    return d.user;
  };
  const logout = () => { localStorage.removeItem("token"); setUser(null); setSocket(null); };
  // Used after reset-password and change-password, which return a fresh token.
  const acceptSession = (data) => { localStorage.setItem("token", data.token); setUser(data.user); };

  return (
    <Ctx.Provider value={{ user, loading, socket, unread, setUnread, login: (b) => authenticate("/auth/login", b), register: (b) => authenticate("/auth/register", b), logout, acceptSession }}>
      {children}
      <div className="toasts">{toasts.map((t) => <div key={t.id} className="toast">🔔 {t.message}</div>)}</div>
    </Ctx.Provider>
  );
}
