import { useEffect, useRef } from "react";
import { Link, NavLink, Navigate, Outlet } from "react-router-dom";
import L from "leaflet";
import { useAuth } from "./context";

export const home = { citizen: "/citizen", authority: "/authority", team: "/team" };

export function RequireRole({ role }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={home[user.role]} replace />;
  return <Layout />;
}

const links = {
  citizen: [["/citizen", "Nearby"], ["/citizen/report", "Report"], ["/citizen/mine", "My reports"], ["/citizen/confirmed", "Confirmed"]],
  authority: [["/authority", "Dashboard"], ["/authority/incidents", "Incidents"], ["/authority/teams", "Teams"]],
  team: [["/team", "My assignments"]],
};

function Layout() {
  const { user, logout, unread } = useAuth();
  return (
    <>
      <header className="nav">
        <Link to={home[user.role]} className="brand"><span className="dot" />City<b>Pulse</b></Link>
        <nav>{links[user.role].map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
          <NavLink to="/profile">Profile</NavLink><NavLink to="/notifications">🔔{unread > 0 && <span className="badge">{unread}</span>}</NavLink></nav>
        <span className="who">{user.name} · {user.role} <button className="ghost" onClick={logout}>Logout</button></span>
      </header>
      <main className="container"><Outlet /></main>
    </>
  );
}

export const Badge = ({ v }) => <span className={`pill ${v}`}>{String(v).replace("_", " ")}</span>;

const esc = (t) => String(t || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Leaflet map. NOTE: GeoJSON is [lng, lat], Leaflet wants [lat, lng].
// A real map pin (teardrop). Color "red" is used for the spot the citizen picks.
const pinIcon = (color) => L.divIcon({ className: `pin ${color}`, html: "<span></span>", iconSize: [30, 42], iconAnchor: [15, 40], popupAnchor: [0, -36] });

export function MapView({ center, items = [], onPick, picked, height = 320, zoom = 14 }) {
  const el = useRef(), map = useRef(), layer = useRef();
  useEffect(() => {
    map.current = L.map(el.current).setView(center, zoom);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    if (onPick) map.current.on("click", (e) => onPick(e.latlng.lat, e.latlng.lng));
    return () => map.current.remove();
  }, []);
  useEffect(() => { map.current.setView(center); }, [center[0], center[1]]);
  useEffect(() => {
    layer.current.clearLayers();
    items.forEach((i) => {
      const [lng, lat] = i.location.coordinates;
      const marker = L.marker([lat, lng], { icon: pinIcon("") })
        .bindPopup(`<a href="/incident/${i._id}">${esc(i.title)}</a>${i.address ? "<br/>" + esc(i.address) : ""}<br/>${esc(i.status)}`)
        .addTo(layer.current);
      if (items.length === 1) marker.openPopup(); // single incident: show its address right on the pin
    });
    if (picked) L.marker(picked, { icon: pinIcon("red") }).addTo(layer.current);
  }, [items, picked]);
  return <div ref={el} style={{ height }} className="map" />;
}
