import { useState } from "react";
import { Link, useNavigate, useParams, Navigate } from "react-router-dom";
import { useAuth } from "../context";
import { home } from "../components";
import api, { errMsg, unwrap } from "../api";

export function Landing() {
  const { user } = useAuth();
  if (user) return <Navigate to={home[user.role]} />;
  const feed = [["Water main leak", "Main St and 4th", "verified"], ["Streetlight out", "Station crossing", "assigned"], ["Pothole on the bypass", "Ring Road", "resolved"], ["Garbage pile-up", "Market lane", "pending"]];
  const pings = [[22, 30], [58, 18], [70, 62], [35, 70]];
  return (
    <div className="land">
      <header className="land-nav">
        <span className="brand"><span className="dot" />City<b>Pulse</b></span>
        <div className="row"><Link className="link-l" to="/login">Log in</Link><Link className="btn" to="/register">Report a problem</Link></div>
      </header>
      <section className="hero2">
        <div>
          <h1>Spot it. Report it. Watch the city respond.</h1>
          <p>CityPulse puts residents, city officers and field crews on one live map, so a broken pipe or a dark street gets fixed instead of forgotten.</p>
          <div className="row"><Link className="btn big" to="/register">Create a free account</Link><Link className="link-l" to="/login">I already have one</Link></div>
        </div>
        <div className="radar" aria-hidden="true">
          <div className="radar-map">{pings.map(([x, y], i) => <span key={i} className="ping" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.6}s` }} />)}</div>
          <ul className="feed">{feed.map(([t, w, s]) => <li key={t}><div><b>{t}</b><small>{w}</small></div><span className={`pill ${s}`}>{s}</span></li>)}</ul>
        </div>
      </section>
      <section className="steps">
        {[["Residents report", "Drop a pin, add a photo, done. Neighbours can confirm it so real problems rise to the top."],
          ["Officers verify and assign", "Authorities check each report, set priority and send the right crew, with duplicates flagged."],
          ["Crews fix and update", "Teams post progress with proof photos, and everyone who cares gets a live notification."]].map(([h, t], i) => (
          <div key={h} className="step"><span className="num">{i + 1}</span><h3>{h}</h3><p>{t}</p></div>))}
      </section>
    </div>
  );
}

const ROLE_TABS = [["citizen", "Citizen"], ["authority", "Admin"], ["team", "Response team"]];

function AuthForm({ mode }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [role, setRole] = useState("citizen");
  const [error, setError] = useState("");
  const isLogin = mode === "login";
  const setField = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const user = await (isLogin ? login({ email: form.email, password: form.password, role }) : register(form));
      nav(home[user.role]);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h2>{isLogin ? "Log in" : "Create citizen account"}</h2>
      {isLogin && (
        <>
          <p className="note">I am a...</p>
          <div className="tabs">
            {ROLE_TABS.map(([value, label]) => (
              <button type="button" key={value} className={role === value ? "tab on" : "tab"} onClick={() => setRole(value)}>{label}</button>
            ))}
          </div>
          {role !== "citizen" && <p className="note">{role === "authority" ? "Admin" : "Response team"} accounts are created by the city admin. Use the login you were given.</p>}
        </>
      )}
      {error && <p className="error">{error}</p>}
      {!isLogin && <input placeholder="Full name" value={form.name} onChange={setField("name")} required />}
      <input type="email" placeholder="Email" value={form.email} onChange={setField("email")} required />
      <input type="password" placeholder="Password (min 8)" minLength={8} value={form.password} onChange={setField("password")} required />
      <button className="btn">{isLogin ? "Log in" : "Register"}</button>
      <p>
        {isLogin && <Link to="/forgot-password">Forgot password?</Link>}
        {isLogin && role === "citizen" && <> &nbsp;|&nbsp; <Link to="/register">Create account</Link></>}
        {!isLogin && <Link to="/login">Already registered?</Link>}
      </p>
    </form>
  );
}
export const Login = () => <AuthForm mode="login" />;
export const Register = () => <AuthForm mode="register" />;

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/auth/forgot-password", { email });
      setMessage("If this email is registered, a reset link has been sent. Please check your inbox.");
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h2>Forgot password</h2>
      <p className="note">Enter your email and we will send you a link to set a new password.</p>
      {error && <p className="error">{error}</p>}
      {message && <p className="note">{message}</p>}
      <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <button className="btn">Send reset link</button>
      <p><Link to="/login">Back to login</Link></p>
    </form>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const { acceptSession } = useAuth();
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const data = await unwrap(api.post(`/auth/reset-password/${token}`, { password }));
      acceptSession(data);
      nav(home[data.user.role]);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h2>Set a new password</h2>
      {error && <p className="error">{error}</p>}
      <input type="password" placeholder="New password (min 8)" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button className="btn">Save password</button>
    </form>
  );
}
