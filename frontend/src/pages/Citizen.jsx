import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { unwrap, errMsg } from "../api";
import { MapView, Badge } from "../components";

const CATS = ["accident", "water_leak", "power_outage", "garbage", "damaged_road", "traffic", "other"];
const DEFAULT = [30.3165, 78.0322]; // [lat, lng]

function useLocation() {
  const [pos, setPos] = useState(DEFAULT);
  useEffect(() => { navigator.geolocation?.getCurrentPosition((p) => setPos([p.coords.latitude, p.coords.longitude]), () => {}); }, []);
  return [pos, setPos];
}

export function CitizenHome() {
  const [pos] = useLocation();
  const [radius, setRadius] = useState(3000), [category, setCategory] = useState(""), [items, setItems] = useState([]), [msg, setMsg] = useState("");
  const load = useCallback(() =>
    unwrap(api.get("/incidents/nearby", { params: { lng: pos[1], lat: pos[0], radius, category: category || undefined } })).then(setItems).catch((e) => setMsg(errMsg(e))), [pos, radius, category]);
  useEffect(() => { load(); }, [load]);
  const confirm = async (id) => { try { await api.post(`/incidents/${id}/confirm`); setMsg("Confirmed ✔"); load(); } catch (e) { setMsg(errMsg(e)); } };
  return (
    <>
      <h2>Incidents near you</h2>
      <div className="row">
        <select value={radius} onChange={(e) => setRadius(e.target.value)}>{[1000, 3000, 5000, 10000].map((r) => <option key={r} value={r}>{r / 1000} km</option>)}</select>
        <select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
        {msg && <span className="note">{msg}</span>}
      </div>
      <MapView center={pos} items={items} />
      <div className="grid">{items.map((i) => (
        <div className="card" key={i._id}>
          <Link to={`/incident/${i._id}`}><b>{i.title}</b></Link><p className="place">📍 {i.address || "Location on map"}</p>
          <p>{i.category} · <Badge v={i.status} /> · 👍 {i.confirmationCount}</p>
          <button className="btn small" onClick={() => confirm(i._id)}>Confirm</button>
        </div>))}
        {!items.length && <p>No incidents in this area.</p>}
      </div>
    </>
  );
}

export function Report() {
  const [pos] = useLocation();
  const [picked, setPicked] = useState(null);
  const [f, setF] = useState({ title: "", description: "", category: "garbage" });
  const [files, setFiles] = useState([]), [err, setErr] = useState(""), [dups, setDups] = useState(null);
  const nav = useNavigate();
  const at = picked || pos;
  const [address, setAddress] = useState("");
  // Turn the map point into a readable address (OpenStreetMap Nominatim, no key needed).
  useEffect(() => {
    const timer = setTimeout(() => {
      fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${at[0]}&lon=${at[1]}`)
        .then((r) => r.json())
        .then((d) => d.display_name && setAddress(d.display_name.split(", ").slice(0, 4).join(", ")))
        .catch(() => {});
    }, 700);
    return () => clearTimeout(timer);
  }, [at[0], at[1]]);
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    fd.append("address", address); fd.append("latitude", at[0]); fd.append("longitude", at[1]);
    [...files].forEach((x) => fd.append("images", x));
    try {
      const d = await unwrap(api.post("/incidents", fd));
      if (d.possibleDuplicates.length) setDups(d); else nav(`/incident/${d.incident._id}`);
    } catch (x) { setErr(errMsg(x)); }
  };
  if (dups) return (
    <div className="card"><h3>Reported ✔ — similar incidents already exist nearby</h3>
      {dups.possibleDuplicates.map((d) => <p key={d.incident._id}><Link to={`/incident/${d.incident._id}`}>{d.incident.title}</Link> (similarity {d.similarity}) — consider confirming it instead.</p>)}
      <Link className="btn" to={`/incident/${dups.incident._id}`}>View my report</Link></div>);
  return (
    <form className="card" onSubmit={submit}>
      <h2>Report an incident</h2>{err && <p className="error">{err}</p>}
      <input placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={120} />
      <textarea placeholder="Describe the problem" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} required />
      <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
      <p className="note">Click the map to set the exact location (defaults to your position).</p>
      <MapView center={pos} picked={at} onPick={(a, b) => setPicked([a, b])} />
      <input placeholder="Address or landmark (filled from the map, you can edit it)" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} />
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => setFiles(e.target.files)} />
      <button className="btn">Submit report</button>
    </form>
  );
}

const useList = (url) => { const [l, setL] = useState([]); useEffect(() => { unwrap(api.get(url)).then(setL); }, [url]); return l; };

export function MyReports() {
  const list = useList("/incidents/mine");
  return <><h2>My reports</h2><div className="grid">{list.map((i) => (
    <div className="card" key={i._id}><Link to={`/incident/${i._id}`}><b>{i.title}</b></Link><p className="place">📍 {i.address || "Location on map"}</p><p>{i.category} · <Badge v={i.status} /> · 👍 {i.confirmationCount}</p></div>))}</div></>;
}
export function Confirmed() {
  const list = useList("/incidents/my-confirmations");
  return <><h2>Incidents I confirmed</h2><div className="grid">{list.map((c) => c.incident && (
    <div className="card" key={c._id}><Link to={`/incident/${c.incident._id}`}><b>{c.incident.title}</b></Link><p className="place">📍 {c.incident.address || "Location on map"}</p><p><Badge v={c.incident.status} /> · {new Date(c.createdAt).toLocaleDateString()}</p></div>))}</div></>;
}
