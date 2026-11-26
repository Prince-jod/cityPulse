import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import api, { unwrap, errMsg } from "../api";
import { useAuth } from "../context";
import { Badge } from "../components";

export function TeamAssignments() {
  const { socket } = useAuth();
  const [list, setList] = useState([]), [msg, setMsg] = useState("");
  const load = useCallback(() => unwrap(api.get("/assignments")).then(setList), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!socket) return; socket.on("assignment:new", load); return () => socket.off("assignment:new", load); }, [socket, load]);
  const act = async (id, action) => { try { await api.patch(`/assignments/${id}/${action}`); setMsg(`Done: ${action}`); load(); } catch (e) { setMsg(errMsg(e)); } };
  const active = list.filter((a) => ["pending", "accepted"].includes(a.status)), done = list.filter((a) => !["pending", "accepted"].includes(a.status));
  const row = (a) => (
    <div className="card" key={a._id}>
      <Link to={`/incident/${a.incident?._id}`}><b>{a.incident?.title}</b></Link>
      <p className="place">📍 {a.incident?.address || "Location on map"} {a.incident?.location && <a href={`https://www.google.com/maps/dir/?api=1&destination=${a.incident.location.coordinates[1]},${a.incident.location.coordinates[0]}`} target="_blank" rel="noreferrer">· Directions</a>}</p>
      <p>{a.incident?.category} · <Badge v={a.status} /> {a.incident && <Badge v={a.incident.priority} />}</p>
      {a.status === "pending" && <div className="row"><button className="btn small" onClick={() => act(a._id, "accept")}>Accept</button><button className="btn small ghost" onClick={() => act(a._id, "reject")}>Reject</button></div>}
      {a.status === "accepted" && <div className="row"><Link className="btn small ghost" to={`/incident/${a.incident?._id}`}>Post update</Link><button className="btn small" onClick={() => act(a._id, "complete")}>Mark resolved</button></div>}
    </div>);
  return <><h2>My assignments</h2>{msg && <p className="note">{msg}</p>}<div className="grid">{active.map(row)}{!active.length && <p>No active assignments.</p>}</div>
    <h3>Completed / history</h3><div className="grid">{done.map(row)}</div></>;
}
