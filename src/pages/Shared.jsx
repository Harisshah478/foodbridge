import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, LogOut } from 'lucide-react';
import { Avatar, Empty, IconCircle, PageHead, fmtDate } from '../components.jsx';
import { useStore } from '../store.jsx';
import { LIMITS } from '../rules.js';

export function Profile() {
  const { user, updateProfile, logout, resetDemo } = useStore();
  const nav = useNavigate();
  const [f, setF] = useState({ name: user.name, phone: user.phone, address: user.address, registrationNo: user.registrationNo });
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setSaved(false); };

  const save = (e) => { e.preventDefault(); updateProfile(f); setSaved(true); };

  return (
    <>
      <PageHead title="Profile and settings" subtitle="Keep your contact details up to date." />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 300px) 1fr' }}>
        <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Avatar name={user.name} size="lg" />
          <div><h3>{user.name}</h3><p className="muted small" style={{ textTransform: 'capitalize' }}>{user.role}</p></div>
          <span className={`badge ${user.isVerified ? 'verified' : 'pending'}`}>{user.isVerified ? 'Verified' : 'Pending verification'}</span>
          <p className="muted small">{user.email}</p>
          <button className="btn btn-secondary btn-block" onClick={() => { logout(); nav('/login'); }}><LogOut size={18} aria-hidden="true" /> Logout</button>
        </div>
        <form className="card stack" onSubmit={save}>
          <h3>Contact details</h3>
          {saved && <div className="alert ok" role="status">Profile saved.</div>}
          <div className="field"><label htmlFor="pn">Name or organization</label><input id="pn" maxLength={LIMITS.name} className="input" value={f.name} onChange={set('name')} required /></div>
          <div className="grid c2">
            <div className="field"><label htmlFor="ph">Phone</label><input id="ph" maxLength={LIMITS.phone} className="input" value={f.phone} onChange={set('phone')} /></div>
            <div className="field"><label htmlFor="rg">Registration or ID number</label><input id="rg" maxLength={LIMITS.registrationNo} className="input" value={f.registrationNo} onChange={set('registrationNo')} /><span className="hint">Used by admins to verify NGOs and businesses.</span></div>
          </div>
          <div className="field"><label htmlFor="ad">Default address</label><input id="ad" maxLength={LIMITS.address} className="input" value={f.address} onChange={set('address')} /></div>
          <div className="row"><button className="btn btn-primary" type="submit">Save changes</button></div>
          <hr style={{ border: 0, borderTop: '1px solid var(--line)', width: '100%' }} />
          <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { resetDemo(); nav('/login'); }}>Reset demo data</button>
        </form>
      </div>
    </>
  );
}

export function Notifications() {
  const { user, notifications, markAllRead } = useStore();
  const mine = notifications.filter((n) => n.userId === user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const hasUnread = mine.some((n) => !n.isRead);
  return (
    <>
      <PageHead title="Notifications" subtitle="Claims, pickups and approval updates.">
        <button className="btn btn-secondary btn-sm" disabled={!hasUnread} onClick={markAllRead}><CheckCheck size={16} aria-hidden="true" /> Mark all as read</button>
      </PageHead>
      {mine.length === 0 ? (
        <Empty icon={Bell} title="You're all caught up" text="New claim, pickup and approval updates will show up here." />
      ) : (
        <div className="card">
          {mine.map((n) => (
            <div key={n.id} className={`notif ${n.isRead ? '' : 'unread'}`}>
              <IconCircle icon={Bell} tone={n.isRead ? 'blue' : 'orange'} size={18} />
              <div className="grow"><p>{n.message}</p><p className="muted small" style={{ fontWeight: 400 }}>{fmtDate(n.createdAt)}</p></div>
              {!n.isRead && <span className="chip urgent">New</span>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
