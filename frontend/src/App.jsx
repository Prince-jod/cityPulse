import { Routes, Route, Navigate } from "react-router-dom";
import { RequireRole } from "./components";
import { Landing, Login, Register, ForgotPassword, ResetPassword } from "./pages/Public";
import { CitizenHome, Report, MyReports, Confirmed } from "./pages/Citizen";
import { AuthorityDashboard, AllIncidents, Teams } from "./pages/Authority";
import { TeamAssignments } from "./pages/Team";
import { IncidentDetails, Notifications, Profile } from "./pages/Shared";
import { useAuth } from "./context";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center">Loading…</p>;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<RequireRole role="citizen" />}>
        <Route path="/citizen" element={<CitizenHome />} />
        <Route path="/citizen/report" element={<Report />} />
        <Route path="/citizen/mine" element={<MyReports />} />
        <Route path="/citizen/confirmed" element={<Confirmed />} />
      </Route>
      <Route element={<RequireRole role="authority" />}>
        <Route path="/authority" element={<AuthorityDashboard />} />
        <Route path="/authority/incidents" element={<AllIncidents />} />
        <Route path="/authority/teams" element={<Teams />} />
      </Route>
      <Route element={<RequireRole role="team" />}>
        <Route path="/team" element={<TeamAssignments />} />
      </Route>
      {/* shared pages render inside the role layout via a wrapper per role */}
      <Route path="/incident/:id" element={<Protected><SharedShell><IncidentDetails /></SharedShell></Protected>} />
      <Route path="/notifications" element={<Protected><SharedShell><Notifications /></SharedShell></Protected>} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/profile" element={<Protected><SharedShell><Profile /></SharedShell></Protected>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

import { Link } from "react-router-dom";
import { home } from "./components";
function SharedShell({ children }) {
  const { user, logout, unread } = useAuth();
  return (
    <>
      <header className="nav">
        <Link to={home[user.role]} className="brand"><span className="dot" />City<b>Pulse</b></Link>
        <nav><Link to={home[user.role]}>← Dashboard</Link><Link to="/profile">Profile</Link><Link to="/notifications">🔔{unread > 0 && <span className="badge">{unread}</span>}</Link></nav>
        <span className="who">{user.name} <button className="ghost" onClick={logout}>Logout</button></span>
      </header>
      <main className="container">{children}</main>
    </>
  );
}
