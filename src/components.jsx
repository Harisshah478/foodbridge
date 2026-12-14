import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell, Bookmark, Check, ClipboardCheck, Croissant, Apple, UtensilsCrossed, Package, HeartHandshake,
  History, LayoutDashboard, List, LogOut, PackageCheck, PlusCircle, Search, ShieldCheck, Truck, User, Users, Flag, Package2, Clock, MapPin,
} from 'lucide-react';
import { effectiveStatus, useStore } from './store.jsx';

/* ---------- helpers ---------- */
export const STATUS_LABEL = { posted: 'Posted', claimed: 'Claimed', picked_up: 'Picked Up', delivered: 'Delivered', expired: 'Expired' };
export const FOOD_TYPES = [
  { id: 'meal', label: 'Meal', icon: UtensilsCrossed, tone: 'orange' },
  { id: 'bakery', label: 'Bakery', icon: Croissant, tone: 'purple' },
  { id: 'fruit', label: 'Fruit', icon: Apple, tone: 'green' },
  { id: 'packaged', label: 'Packaged', icon: Package, tone: 'blue' },
];
export const foodType = (id) => FOOD_TYPES.find((f) => f.id === id) || FOOD_TYPES[0];

export function timeLeft(expiry) {
  const ms = new Date(expiry) - Date.now();
  if (ms <= 0) return { text: 'Expired', urgent: false, expired: true };
  const h = ms / 3600000;
  if (h < 1) return { text: `${Math.max(1, Math.round(ms / 60000))} min left`, urgent: true };
  if (h < 24) return { text: `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m left`, urgent: h < 2 };
  return { text: `${Math.floor(h / 24)}d left`, urgent: false };
}
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export const homeFor = (role) => ({ donor: '/donor', receiver: '/receiver', admin: '/admin' }[role] || '/login');

/* ---------- small building blocks ---------- */
export const Avatar = ({ name, size }) => <span className={`avatar ${size || ''}`} aria-hidden="true">{initials(name)}</span>;

export function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{STATUS_LABEL[status] || status}</span>;
}

export function IconCircle({ icon: Icon, tone = 'green', size = 22 }) {
  return <span className={`icon-circle ${tone}`}><Icon size={size} aria-hidden="true" /></span>;
}

export function StatCard({ icon, tone, value, label }) {
  return (
    <div className="card stat">
      <IconCircle icon={icon} tone={tone} />
      <div><div className="num">{value}</div><div className="muted small">{label}</div></div>
    </div>
  );
}

export function Empty({ icon: Icon = Package2, title, text, action }) {
  return (
    <div className="card empty">
      <span className="icon-circle green"><Icon size={28} aria-hidden="true" /></span>
      <h3>{title}</h3>
      <p className="muted">{text}</p>
      {action}
    </div>
  );
}

export function Modal({ title, children, onClose }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

const TL = [
  { id: 'posted', label: 'Posted', icon: PlusCircle },
  { id: 'claimed', label: 'Claimed', icon: Bookmark },
  { id: 'picked_up', label: 'Picked Up', icon: Truck },
  { id: 'delivered', label: 'Delivered', icon: PackageCheck },
];

/** Status timeline: Posted, Claimed, Picked Up, Delivered. */
export function StatusTimeline({ status, claim, donation }) {
  const idx = status === 'expired' ? 0 : TL.findIndex((s) => s.id === status);
  const when = { posted: donation?.createdAt, claimed: claim?.claimedAt, picked_up: claim?.pickedUpAt, delivered: claim?.deliveredAt };
  return (
    <div className="timeline" role="list" aria-label="Donation status">
      {TL.map((s, i) => (
        <div key={s.id} role="listitem" className={`tl-step ${i <= idx ? 'done' : ''} ${i === idx ? 'current' : ''}`}>
          <span className="tl-dot">{i <= idx ? <Check size={20} aria-hidden="true" /> : <s.icon size={18} aria-hidden="true" />}</span>
          <strong>{s.label}</strong>
          <span className="when">{when[s.id] && i <= idx ? fmtDate(when[s.id]) : ''}</span>
        </div>
      ))}
    </div>
  );
}

/** Donation card: icon, title, servings, expiry badge, distance, pickup window, one primary action. */
export function DonationCard({ donation, action, showDonor, donorName }) {
  const ft = foodType(donation.foodType);
  const status = effectiveStatus(donation);
  const t = timeLeft(donation.expiryTime);
  return (
    <article className="card dcard">
      <div className="row">
        <IconCircle icon={ft.icon} tone={ft.tone} />
        <div className="grow">
          <h3>{donation.foodName}</h3>
          {showDonor && <p className="muted small">{donorName}</p>}
        </div>
        <StatusBadge status={status} />
      </div>
      <div className="meta">
        <span className="chip"><UtensilsCrossed size={14} aria-hidden="true" /> {donation.servings} servings</span>
        <span className={`chip ${t.urgent ? 'urgent' : ''}`}><Clock size={14} aria-hidden="true" /> {t.text}</span>
        <span className="chip"><MapPin size={14} aria-hidden="true" /> {donation.distanceKm} km</span>
        {donation.isFlagged && <span className="badge flagged">Flagged</span>}
      </div>
      <p className="muted small">Pickup {donation.pickupWindow}, {donation.pickupAddress}</p>
      {action}
    </article>
  );
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
      <div className="row wrap">{children}</div>
    </div>
  );
}

/* ---------- layouts ---------- */
const NAV = {
  donor: [
    ['/donor', 'Dashboard', LayoutDashboard, true],
    ['/donor/post', 'Post Food', PlusCircle],
    ['/donor/donations', 'My Donations', List],
  ],
  receiver: [
    ['/receiver', 'Dashboard', LayoutDashboard, true],
    ['/receiver/browse', 'Browse Donations', Search],
    ['/receiver/pickups', 'My Pickups', Truck],
    ['/receiver/history', 'History', History],
  ],
  admin: [
    ['/admin', 'Dashboard', LayoutDashboard, true],
    ['/admin/users', 'User Verification', ShieldCheck],
    ['/admin/donations', 'Donations', ClipboardCheck],
  ],
};

export function AppShell() {
  const { user, notifications, logout } = useStore();
  const nav = useNavigate();
  const unread = notifications.filter((n) => n.userId === user.id && !n.isRead).length;
  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main navigation">
        <Link to={homeFor(user.role)} className="brand"><HeartHandshake aria-hidden="true" /> FoodBridge</Link>
        {NAV[user.role].map(([to, label, Icon, end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Icon size={20} aria-hidden="true" /> {label}
          </NavLink>
        ))}
        <div className="grow" />
        <NavLink to="/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><User size={20} aria-hidden="true" /> Profile</NavLink>
        <button className="nav-link" style={{ border: 0, background: 'none', cursor: 'pointer', font: 'inherit', textAlign: 'left' }} onClick={() => { logout(); nav('/login'); }}>
          <LogOut size={20} aria-hidden="true" /> Logout
        </button>
      </aside>
      <div className="main">
        <header className="topbar">
          <Link to="/notifications" className="bell" aria-label={`Notifications, ${unread} unread`}>
            <Bell size={22} aria-hidden="true" />
            {unread > 0 && <span className="dot">{unread}</span>}
          </Link>
          <Link to="/profile" className="row" style={{ color: 'inherit', textDecoration: 'none' }}>
            <Avatar name={user.name} />
            <div><strong>{user.name}</strong><div className="muted small" style={{ textTransform: 'capitalize' }}>{user.role}</div></div>
          </Link>
        </header>
        <div className="page"><Outlet /></div>
      </div>
    </div>
  );
}

export function PublicNav() {
  const { user } = useStore();
  return (
    <header className="pub-nav">
      <Link to="/" className="brand" style={{ padding: 0 }}><HeartHandshake aria-hidden="true" /> FoodBridge</Link>
      <div className="row">
        {user ? <Link className="btn btn-primary" to={homeFor(user.role)}>Go to dashboard</Link> : (
          <>
            <Link className="btn btn-secondary" to="/login">Login</Link>
            <Link className="btn btn-primary" to="/signup">Sign up</Link>
          </>
        )}
      </div>
    </header>
  );
}

export function RequireRole({ role }) {
  const { user } = useStore();
  if (!user) return <Navigate to="/login" replace />;
  if (role && !(Array.isArray(role) ? role : [role]).includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <AppShell />;
}

export { ShieldCheck, Users, Flag, Package2 };
