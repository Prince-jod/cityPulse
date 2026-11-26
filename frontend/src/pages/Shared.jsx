import { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import api, { unwrap, errMsg } from "../api";
import { useAuth } from "../context";
import { MapView, Badge } from "../components";

export function IncidentDetails() {
  const { id } = useParams();
  const { user, socket } = useAuth();
  const [inc, setInc] = useState(null), [updates, setUpdates] = useState([]), [teams, setTeams] = useState([]), [dups, setDups] = useState([]);
  const [msg, setMsg] = useState(""), [text, setText] = useState(""), [files, setFiles] = useState([]);
  const load = useCallback(async () => {
    setInc(await unwrap(api.get(`/incidents/${id}`)));
    setUpdates(await unwrap(api.get(`/incidents/${id}/updates`)));
  }, [id]);
  useEffect(() => { load().catch((e) => setMsg(errMsg(e))); }, [load]);
  useEffect(() => {
    if (user.role !== "authority") return;
    unwrap(api.get("/authority/teams")).then(setTeams);
    unwrap(api.get(`/incidents/${id}/duplicates`)).then(setDups).catch(() => {});
  }, [id, user.role]);

  // Join the incident room (server authorizes) and listen for live changes.
  useEffect(() => {
    if (!socket) return;
    socket.emit("incident:join", id, () => {});
    const refresh = () => load();
    const evs = ["incident:updated", "incident:confirmed", "incident:progress"];
    evs.forEach((e) => socket.on(e, refresh));
    return () => { evs.forEach((e) => socket.off(e, refresh)); socket.emit("incident:leave", id); };
  }, [socket, id, load]);

  const run = async (fn, ok) => { try { await fn(); setMsg(ok); load(); } catch (e) { setMsg(errMsg(e)); } };
  if (!inc) return <p>{msg || "Loading…"}</p>;
  const [lng, lat] = inc.location.coordinates;
  const postUpdate = (e) => {
    e.preventDefault();
    const fd = new FormData(); fd.append("message", text); [...files].forEach((f) => fd.append("images", f));
    run(() => api.post(`/incidents/${id}/updates`, fd), "Progress posted").then(() => setText(""));
  };
  return (
    <>
      <h2>{inc.title} <Badge v={inc.status} /> <Badge v={inc.priority} /></h2>
      {msg && <p className="note">{msg}</p>}
      <div className="two">
        <div className="card">
          <p>{inc.description}</p>
          <p><b>Category:</b> {inc.category} · <b>Confirmations:</b> {inc.confirmationCount}</p>
          <p><b>Location:</b> {inc.address || "Address not given"} · <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`} target="_blank" rel="noreferrer">Open in map</a> · <a href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`} target="_blank" rel="noreferrer">Directions</a></p>
          <p><b>Reported by:</b> {inc.reporter?.name} on {new Date(inc.createdAt).toLocaleString()}</p>
          <div className="imgs">{inc.images.map((u) => <img key={u} src={u} alt="incident" />)}</div>
          {user.role === "citizen" && <button className="btn small" onClick={() => run(() => api.post(`/incidents/${id}/confirm`), "Confirmed ✔")}>Confirm this incident</button>}
        </div>
        <MapView center={[lat, lng]} items={[inc]} zoom={16} />
      </div>

      {user.role === "authority" && (
        <div className="card"><h3>Authority actions</h3>
          <div className="row">
            {inc.status === "pending" && <>
              <button className="btn small" onClick={() => run(() => api.patch(`/incidents/${id}`, { status: "verified" }), "Verified")}>Verify</button>
              <button className="btn small ghost" onClick={() => run(() => api.patch(`/incidents/${id}`, { status: "rejected" }), "Rejected")}>Reject</button></>}
            <select value={inc.priority} onChange={(e) => run(() => api.patch(`/incidents/${id}`, { priority: e.target.value }), "Priority updated")}>
              {["low", "medium", "high", "critical"].map((p) => <option key={p}>{p}</option>)}</select>
            {inc.status === "verified" && <select defaultValue="" onChange={(e) => e.target.value && run(() => api.post("/assignments", { incidentId: id, teamId: e.target.value }), "Team assigned")}>
              <option value="">Assign team…</option>{teams.filter((t) => t.isAvailable).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select>}
          </div>
          {dups.length > 0 && <><h4>Possible duplicates</h4>{dups.map((d) => <p key={d.incident._id}><a href={`/incident/${d.incident._id}`}>{d.incident.title}</a> (similarity {d.similarity})</p>)}</>}
        </div>)}

      <div className="card"><h3>Progress timeline</h3>
        {!updates.length && <p>No updates yet.</p>}
        {updates.map((u) => <div key={u._id} className="tl"><b>{u.author?.name}</b> <small>{new Date(u.createdAt).toLocaleString()}</small><p>{u.message}</p>
          <div className="imgs">{u.images.map((i) => <img key={i} src={i} alt="proof" />)}</div></div>)}
        {user.role === "team" && inc.status === "in_progress" && (
          <form onSubmit={postUpdate}><textarea placeholder="Progress update" value={text} onChange={(e) => setText(e.target.value)} required />
            <input type="file" accept="image/*" multiple onChange={(e) => setFiles(e.target.files)} /><button className="btn small">Post update</button></form>)}
      </div>
    </>
  );
}

export function Notifications() {
  const { setUnread } = useAuth();
  const [list, setList] = useState([]);
  useEffect(() => { unwrap(api.get("/notifications")).then(setList); }, []);
  const read = async (n) => {
    if (n.isRead) return;
    await api.patch(`/notifications/${n._id}/read`);
    setList((l) => l.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
    setUnread((u) => Math.max(0, u - 1));
  };
  return <><h2>Notifications</h2>{list.map((n) => (
    <div key={n._id} className={`card note-row ${n.isRead ? "" : "unread"}`} onClick={() => read(n)}>{n.message}<small>{new Date(n.createdAt).toLocaleString()}</small></div>))}
    {!list.length && <p>Nothing yet.</p>}</>;
}

export function Profile() {
  const { user, acceptSession } = useAuth();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setMessage("");
    if (form.newPassword !== form.confirm) return setError("New passwords do not match");
    try {
      const data = await unwrap(api.patch("/auth/change-password", { currentPassword: form.currentPassword, newPassword: form.newPassword }));
      acceptSession(data);
      setMessage("Password changed. A confirmation email was sent.");
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      setError(errMsg(err));
    }
  };
  const setField = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <h2>My profile</h2>
      <div className="card"><p><b>Name:</b> {user.name}</p><p><b>Email:</b> {user.email}</p><p><b>Account type:</b> {user.role}</p></div>
      <form className="card" onSubmit={submit}>
        <h3>Change password</h3>
        {error && <p className="error">{error}</p>}
        {message && <p className="note">{message}</p>}
        <input type="password" placeholder="Current password" value={form.currentPassword} onChange={setField("currentPassword")} required />
        <input type="password" placeholder="New password (min 8)" minLength={8} value={form.newPassword} onChange={setField("newPassword")} required />
        <input type="password" placeholder="Confirm new password" minLength={8} value={form.confirm} onChange={setField("confirm")} required />
        <button className="btn">Update password</button>
      </form>
    </>
  );
}
