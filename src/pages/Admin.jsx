import { useState } from 'react';
import { Check, ClipboardCheck, Flag, PackageCheck, ShieldCheck, Trash2, UtensilsCrossed, Users, X } from 'lucide-react';
import { Empty, Modal, PageHead, StatCard, StatusBadge, fmtDate } from '../components.jsx';
import { effectiveStatus, useStore } from '../store.jsx';

export function AdminDashboard() {
  const { users, donations } = useStore();
  const delivered = donations.filter((d) => d.status === 'delivered');
  const meals = delivered.reduce((n, d) => n + d.servings, 0); // sum of servings across delivered donations
  const activeDonors = new Set(donations.filter((d) => ['posted', 'claimed', 'picked_up'].includes(effectiveStatus(d))).map((d) => d.donorId)).size;
  const pending = users.filter((u) => !u.isVerified && u.role !== 'admin').length;
  const byStatus = ['posted', 'claimed', 'picked_up', 'delivered', 'expired'].map((s) => ({ s, n: donations.filter((d) => effectiveStatus(d) === s).length }));
  const max = Math.max(1, ...byStatus.map((x) => x.n));
  return (
    <>
      <PageHead title="Impact dashboard" subtitle={`Updated ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`} />
      <div className="grid c4" style={{ marginBottom: 24 }}>
        <StatCard icon={Users} tone="blue" value={users.length} label="Total users" />
        <StatCard icon={PackageCheck} tone="purple" value={donations.length} label="Total donations" />
        <StatCard icon={UtensilsCrossed} tone="green" value={meals.toLocaleString()} label="Meals saved" />
        <StatCard icon={ShieldCheck} tone="orange" value={activeDonors} label="Active donors" />
      </div>
      <div className="grid c2">
        <div className="card stack">
          <h3>Donations by status</h3>
          {byStatus.map(({ s, n }) => (
            <div key={s} className="row">
              <div style={{ width: 110 }}><StatusBadge status={s} /></div>
              <div className="progress grow" aria-hidden="true"><span style={{ width: `${(n / max) * 100}%` }} /></div>
              <strong style={{ width: 24, textAlign: 'right' }}>{n}</strong>
            </div>
          ))}
        </div>
        <div className="card stack">
          <h3>Needs attention</h3>
          <p><span className="chip urgent">{pending}</span> accounts waiting for verification</p>
          <p><span className="chip urgent">{donations.filter((d) => d.isFlagged).length}</span> flagged donations</p>
        </div>
      </div>
    </>
  );
}

export function UserVerification() {
  const { users, verifyUser } = useStore();
  const [rej, setRej] = useState(null);
  const pending = users.filter((u) => !u.isVerified && u.role !== 'admin');
  const verified = users.filter((u) => u.isVerified && u.role !== 'admin');
  return (
    <>
      <PageHead title="User verification" subtitle="Approve or reject new donors and receivers." />
      <h2 style={{ marginBottom: 12 }}>Pending ({pending.length})</h2>
      {pending.length === 0 ? <Empty icon={ShieldCheck} title="No pending requests" text="New registrations will appear here for review." /> : (
        <div className="card table-wrap" style={{ marginBottom: 28 }}>
          <table>
            <thead><tr><th>Name</th><th>Role</th><th>Registration / ID no.</th><th>Contact</th><th>Actions</th></tr></thead>
            <tbody>
              {pending.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong><div className="muted small">{u.email}</div></td>
                  <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                  <td>{u.registrationNo || <span className="muted">Not provided</span>}</td>
                  <td>{u.phone || <span className="muted">-</span>}</td>
                  <td><div className="row">
                    <button className="btn btn-primary btn-sm" onClick={() => verifyUser(u.id, true)}><Check size={16} aria-hidden="true" /> Approve</button>
                    <button className="btn btn-danger btn-sm" onClick={() => setRej(u)}><X size={16} aria-hidden="true" /> Reject</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2 style={{ marginBottom: 12 }}>Verified ({verified.length})</h2>
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Registration / ID no.</th><th>Status</th></tr></thead>
          <tbody>{verified.map((u) => <tr key={u.id}><td><strong>{u.name}</strong></td><td style={{ textTransform: 'capitalize' }}>{u.role}</td><td>{u.registrationNo}</td><td><span className="badge verified">Verified</span></td></tr>)}</tbody>
        </table>
      </div>
      {rej && (
        <Modal title={`Reject ${rej.name}?`} onClose={() => setRej(null)}>
          <p className="muted">Their registration will be removed. This cannot be undone.</p>
          <div className="row"><button className="btn btn-danger grow" onClick={() => { verifyUser(rej.id, false); setRej(null); }}>Reject</button><button className="btn btn-secondary grow" onClick={() => setRej(null)}>Keep reviewing</button></div>
        </Modal>
      )}
    </>
  );
}

export function DonationsManagement() {
  const { donations, users, toggleFlag, removeDonation } = useStore();
  const [del, setDel] = useState(null);
  const [filter, setFilter] = useState('all');
  const rows = donations.filter((d) => filter === 'all' || (filter === 'flagged' ? d.isFlagged : effectiveStatus(d) === filter));
  const donor = (id) => users.find((u) => u.id === id)?.name || 'Unknown';
  return (
    <>
      <PageHead title="Donations management" subtitle="View, flag or remove donations.">
        <select className="input" aria-label="Filter donations" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 190 }}>
          <option value="all">All donations</option><option value="flagged">Flagged</option><option value="posted">Posted</option><option value="claimed">Claimed</option><option value="picked_up">Picked up</option><option value="delivered">Delivered</option><option value="expired">Expired</option>
        </select>
      </PageHead>
      {rows.length === 0 ? <Empty icon={ClipboardCheck} title="No donations found" text="Try a different filter." /> : (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Food</th><th>Donor</th><th>Servings</th><th>Expiry</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.foodName}</strong> {d.isFlagged && <span className="badge flagged">Flagged</span>}</td>
                  <td>{donor(d.donorId)}</td><td>{d.servings}</td><td>{fmtDate(d.expiryTime)}</td>
                  <td><StatusBadge status={effectiveStatus(d)} /></td>
                  <td><div className="row">
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleFlag(d.id)}><Flag size={16} aria-hidden="true" /> {d.isFlagged ? 'Unflag' : 'Flag'}</button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDel(d)}><Trash2 size={16} aria-hidden="true" /> Remove</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {del && (
        <Modal title="Remove this donation?" onClose={() => setDel(null)}>
          <p className="muted">"{del.foodName}" will be permanently removed, along with any claims on it.</p>
          <div className="row"><button className="btn btn-danger grow" onClick={() => { removeDonation(del.id); setDel(null); }}>Remove</button><button className="btn btn-secondary grow" onClick={() => setDel(null)}>Cancel</button></div>
        </Modal>
      )}
    </>
  );
}
