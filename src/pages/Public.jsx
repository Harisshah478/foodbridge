import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, ClipboardList, FileQuestion, HandHeart, HeartHandshake, MapPinned, PackageCheck, Truck, UtensilsCrossed, Users } from 'lucide-react';
import { IconCircle, PublicNav, homeFor } from '../components.jsx';
import { useStore } from '../store.jsx';
import { LIMITS, passwordError, validEmail } from '../rules.js';

export function Landing() {
  const { donations, users } = useStore();
  const delivered = donations.filter((d) => d.status === 'delivered');
  const meals = delivered.reduce((n, d) => n + d.servings, 0);
  const activeDonors = new Set(donations.filter((d) => d.status !== 'expired').map((d) => d.donorId)).size;
  const steps = [
    { icon: ClipboardList, tone: 'green', title: 'Post', text: 'Donors list surplus food with type, servings, expiry time and pickup location.' },
    { icon: MapPinned, tone: 'blue', title: 'Claim', text: 'NGOs and volunteers browse nearby donations and claim what they can collect.' },
    { icon: Truck, tone: 'purple', title: 'Pick up', text: 'Receivers collect from the donor in the pickup window and mark it picked up.' },
    { icon: PackageCheck, tone: 'orange', title: 'Deliver', text: 'Food reaches people in need, and everyone can trace it from start to finish.' },
  ];
  return (
    <>
      <PublicNav />
      <section className="hero">
        <span className="chip"><HeartHandshake size={14} aria-hidden="true" /> Food rescue made simple</span>
        <h1>Turn surplus food into meals for people who need them</h1>
        <p>FoodBridge connects restaurants, hostels and households with NGOs and volunteers, so good food gets eaten instead of wasted.</p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <Link to="/signup?role=donor" className="btn btn-primary"><Building2 size={18} aria-hidden="true" /> Donate food</Link>
          <Link to="/signup?role=receiver" className="btn btn-secondary"><HandHeart size={18} aria-hidden="true" /> I need food for my NGO</Link>
        </div>
      </section>

      <section className="section">
        <h2>How it works</h2>
        <div className="grid c4">
          {steps.map((s, i) => (
            <div className="card stack" key={s.title} style={{ gap: 10 }}>
              <IconCircle icon={s.icon} tone={s.tone} />
              <h3>{i + 1}. {s.title}</h3>
              <p className="muted small">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="grid c3">
          <div className="card stat"><IconCircle icon={UtensilsCrossed} /><div><div className="num">{meals.toLocaleString()}</div><div className="muted small">Meals saved</div></div></div>
          <div className="card stat"><IconCircle icon={Building2} tone="blue" /><div><div className="num">{activeDonors}</div><div className="muted small">Active donors</div></div></div>
          <div className="card stat"><IconCircle icon={Users} tone="purple" /><div><div className="num">{users.filter((u) => u.role === 'receiver' && u.isVerified).length}</div><div className="muted small">Verified receivers</div></div></div>
        </div>
        <p className="muted small" style={{ textAlign: 'center', marginTop: 10 }}>Updated {new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</p>
      </section>

      <footer className="footer">
        FoodBridge, Web Engineering project &middot; <Link to="/login">Admin login</Link>
      </footer>
    </>
  );
}

export function Login() {
  const { login } = useStore();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const r = login(email, password);
    if (!r.ok) return setError(r.error);
    nav(homeFor(r.user.role)); // role-based redirect
  };

  const fill = (e, p) => { setEmail(e); setPassword(p); setError(''); };

  return (
    <>
      <PublicNav />
      <div className="auth-wrap">
        <form className="card auth-card" onSubmit={submit} noValidate>
          <h2>Welcome back</h2>
          <p className="muted">Log in to continue to your dashboard.</p>
          {error && <div className="alert error" role="alert">{error}</div>}
          <div className="field"><label htmlFor="email">Email</label><input id="email" maxLength={LIMITS.email} className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
          <div className="field"><label htmlFor="pw">Password</label><input id="pw" maxLength={LIMITS.password} className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></div>
          <button className="btn btn-primary btn-block" type="submit">Log in</button>
          <p className="small muted" style={{ textAlign: 'center' }}>New here? <Link to="/signup">Create an account</Link></p>
          <div className="alert info small">
            <strong>Demo accounts</strong> (click to fill)
            <div className="row wrap" style={{ marginTop: 8 }}>
              <button type="button" className="chip-btn" onClick={() => fill('donor@foodbridge.pk', 'donor123')}>Donor</button>
              <button type="button" className="chip-btn" onClick={() => fill('ngo@foodbridge.pk', 'ngo12345')}>Receiver</button>
              <button type="button" className="chip-btn" onClick={() => fill('admin@foodbridge.pk', 'admin123')}>Admin</button>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}

export function Signup() {
  const { signup } = useStore();
  const nav = useNavigate();
  const initialRole = new URLSearchParams(window.location.search).get('role') === 'receiver' ? 'receiver' : 'donor';
  const [f, setF] = useState({ name: '', email: '', password: '', role: initialRole });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Please enter your name or organization.';
    if (!validEmail(f.email)) er.email = 'Enter a valid email address.';
    const pw = passwordError(f.password);
    if (pw) er.password = pw;
    setErrors(er);
    if (Object.keys(er).length) return;
    const r = signup(f);
    if (!r.ok) return setServerError(r.error);
    nav('/login');
  };

  const Err = ({ k }) => (errors[k] ? <span className="error-text" role="alert">{errors[k]}</span> : null);
  return (
    <>
      <PublicNav />
      <div className="auth-wrap">
        <form className="card auth-card" onSubmit={submit} noValidate>
          <h2>Create your account</h2>
          {serverError && <div className="alert error" role="alert">{serverError}</div>}
          <div className="field">
            <label>I am a</label>
            <div className="role-pick" role="radiogroup" aria-label="Account type">
              {[['donor', 'Donor', Building2], ['receiver', 'Receiver', HandHeart]].map(([id, label, Icon]) => (
                <button type="button" key={id} role="radio" aria-checked={f.role === id} className={`role-opt ${f.role === id ? 'active' : ''}`} onClick={() => setF({ ...f, role: id })}>
                  <Icon size={22} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
            <span className="hint">{f.role === 'donor' ? 'Restaurants, hostels and households with surplus food.' : 'NGOs and volunteers who distribute food.'}</span>
          </div>
          <div className="field"><label htmlFor="name">Name or organization</label><input id="name" maxLength={LIMITS.name} className={`input ${errors.name ? 'invalid' : ''}`} value={f.name} onChange={set('name')} /><Err k="name" /></div>
          <div className="field"><label htmlFor="em">Email</label><input id="em" type="email" maxLength={LIMITS.email} className={`input ${errors.email ? 'invalid' : ''}`} value={f.email} onChange={set('email')} /><Err k="email" /></div>
          <div className="field"><label htmlFor="pw2">Password</label><input id="pw2" type="password" maxLength={LIMITS.password} autoComplete="new-password" className={`input ${errors.password ? 'invalid' : ''}`} value={f.password} onChange={set('password')} /><Err k="password" /></div>
          <button className="btn btn-primary btn-block" type="submit">Sign up</button>
          <p className="small muted" style={{ textAlign: 'center' }}>Already registered? <Link to="/login">Log in</Link></p>
        </form>
      </div>
    </>
  );
}

export function NotFound() {
  return (
    <>
      <PublicNav />
      <div className="center-screen">
        <span className="icon-circle orange"><FileQuestion size={40} aria-hidden="true" /></span>
        <h1>404: Page not found</h1>
        <p className="muted">The page you are looking for does not exist or has been moved.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </div>
    </>
  );
}
