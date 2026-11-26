import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import api, { unwrap, errMsg } from "../api";
import { useAuth } from "../context";
import { Badge } from "../components";

export function AuthorityDashboard() {
  const { socket } = useAuth();
  const [d, setD] = useState(null);
  const load = useCallback(() => unwrap(api.get("/authority/dashboard")).then(setD), []);
  useEffect(() => { load(); }, [load]);
  // Live updates: refetch stats whenever an incident event arrives.
  useEffect(() => {
    if (!socket) return;
    const evs = ["incident:created", "incident:updated", "incident:confirmed", "assignment:updated"];
    evs.forEach((e) => socket.on(e, load));
    return () => evs.forEach((e) => socket.off(e, load));
  }, [socket, load]);
  if (!d) return <p>Loading…</p>;
  const cards = [["Total", d.total, "#5B6878"], ["Pending", d.pending, "#D99A00"], ["Verified", d.verified, "#1F5BFF"], ["Active", d.active, "#E8590C"], ["Resolved", d.resolved, "#17A34A"], ["Critical", d.critical, "#DC2626"]];
  const max = Math.max(1, ...d.byCategory.map((c) => c.n));
  return (
    <>
      <h2>City overview <span className="live">● live</span></h2>
      <div className="stats">{cards.map(([k, v, c]) => <div className="card stat" key={k} style={{ "--c": c }}><small>{k}</small><b>{v}</b></div>)}</div>
      <div className="two">
        <div className="card"><h3>By category</h3>{d.byCategory.map((c) => (
          <div key={c._id} className="bar"><span>{c._id}</span><i style={{ width: `${(c.n / max) * 100}%` }} /><em>{c.n}</em></div>))}</div>
        <div className="card"><h3>Recent reports</h3>{d.recent.map((i) => <p key={i._id}><Link to={`/incident/${i._id}`}>{i.title}</Link>{i.address && <small className="place"> · {i.address}</small>} <Badge v={i.status} /></p>)}</div>
      </div>
      <div className="card"><h3>Unresolved (oldest first)</h3>{d.unresolved.map((i) => (
        <p key={i._id}><Link to={`/incident/${i._id}`}>{i.title}</Link>{i.address && <small className="place"> · {i.address}</small>} <Badge v={i.status} /> <Badge v={i.priority} /></p>))}</div>
    </>
  );
}

export function AllIncidents() {
  const [f, setF] = useState({ status: "", category: "", priority: "", page: 1 });
  const [d, setD] = useState({ items: [], pages: 1 });
  const load = useCallback(() => unwrap(api.get("/incidents", { params: Object.fromEntries(Object.entries(f).filter(([, v]) => v)) })).then(setD), [f]);
  useEffect(() => { load(); }, [load]);
  const { socket } = useAuth();
  useEffect(() => { if (!socket) return; socket.on("incident:created", load); return () => socket.off("incident:created", load); }, [socket, load]);
  const sel = (k, opts) => (
    <select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value, page: 1 })}><option value="">All {k}</option>{opts.map((o) => <option key={o}>{o}</option>)}</select>);
  return (
    <>
      <h2>All incidents</h2>
      <div className="row">
        {sel("status", ["pending", "verified", "rejected", "assigned", "in_progress", "resolved"])}
        {sel("category", ["accident", "water_leak", "power_outage", "garbage", "damaged_road", "traffic", "other"])}
        {sel("priority", ["low", "medium", "high", "critical"])}
      </div>
      <table className="card"><thead><tr><th>Title</th><th>Category</th><th>Location</th><th>Status</th><th>Priority</th><th>👍</th><th>Reported</th></tr></thead>
        <tbody>{d.items.map((i) => (
          <tr key={i._id}><td><Link to={`/incident/${i._id}`}>{i.title}</Link></td><td>{i.category}</td><td>{i.address || "-"}</td><td><Badge v={i.status} /></td><td><Badge v={i.priority} /></td><td>{i.confirmationCount}</td><td>{new Date(i.createdAt).toLocaleString()}</td></tr>))}</tbody></table>
      <div className="row"><button className="btn small ghost" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Prev</button>
        <span>Page {f.page} / {d.pages || 1}</span>
        <button className="btn small ghost" disabled={f.page >= d.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</button></div>
    </>
  );
}

export function Teams() {
  const [teams, setTeams] = useState([]), [f, setF] = useState({ name: "", email: "", password: "", role: "team" }), [msg, setMsg] = useState("");
  const load = () => unwrap(api.get("/authority/teams")).then(setTeams);
  useEffect(() => { load(); }, []);
  const create = async (e) => {
    e.preventDefault();
    try { await api.post("/authority/users", f); setMsg("Account created"); setF({ ...f, name: "", email: "", password: "" }); load(); } catch (x) { setMsg(errMsg(x)); }
  };
  return (
    <>
      <h2>Response teams</h2>
      <div className="grid">{teams.map((t) => <div className="card" key={t._id}><b>{t.name}</b><p>{t.email}</p><span className={`pill ${t.isAvailable ? "resolved" : "high"}`}>{t.isAvailable ? "available" : "busy"}</span></div>)}</div>
      <form className="card" onSubmit={create}><h3>Create staff account</h3>{msg && <p className="note">{msg}</p>}
        <input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <input type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <input type="password" placeholder="Password" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
        <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="team">Response team</option><option value="authority">Authority</option></select>
        <button className="btn">Create</button></form>
    </>
  );
}
