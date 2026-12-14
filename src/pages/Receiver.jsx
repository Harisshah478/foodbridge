import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { History as HistoryIcon, LocateFixed, PackageSearch, Search, Truck, UtensilsCrossed, PackageCheck, Undo2 } from 'lucide-react';
import { DonationCard, Empty, FOOD_TYPES, IconCircle, PageHead, StatCard, StatusBadge, StatusTimeline, foodType, fmtDate, timeLeft } from '../components.jsx';
import { effectiveStatus, useStore } from '../store.jsx';

const useOpen = () => {
  const { donations, users } = useStore();
  const donorName = (id) => users.find((u) => u.id === id)?.name || 'Donor';
  const open = donations.filter((d) => effectiveStatus(d) === 'posted' && !d.isFlagged);
  return { open, donorName, donations, users };
};

const useMyClaims = () => {
  const { claims, donations, user } = useStore();
  return claims.filter((c) => c.receiverId === user.id && c.status !== 'cancelled').map((c) => ({ ...c, donation: donations.find((d) => d.id === c.donationId) })).filter((c) => c.donation);
};

export function ReceiverDashboard() {
  const { user } = useStore();
  const { open, donorName } = useOpen();
  const mine = useMyClaims();
  const active = mine.filter((c) => c.status !== 'delivered');
  const done = mine.filter((c) => c.status === 'delivered');
  const nearby = [...open].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 4);
  return (
    <>
      <PageHead title={`Hello, ${user.name}`} subtitle="Find food nearby and track your pickups.">
        <Link to="/receiver/browse" className="btn btn-primary"><Search size={18} aria-hidden="true" /> Browse donations</Link>
      </PageHead>
      <div className="grid c3" style={{ marginBottom: 24 }}>
        <StatCard icon={PackageSearch} tone="blue" value={open.length} label="Donations available" />
        <StatCard icon={Truck} tone="orange" value={active.length} label="Active pickups" />
        <StatCard icon={UtensilsCrossed} tone="green" value={done.reduce((n, c) => n + c.donation.servings, 0)} label="Servings delivered" />
      </div>
      <h2 style={{ marginBottom: 14 }}>Active pickups</h2>
      {active.length === 0 ? (
        <div style={{ marginBottom: 24 }}><Empty icon={Truck} title="No active pickups" text="Claim a donation to start a pickup." /></div>
      ) : (
        <div className="grid c2" style={{ marginBottom: 24 }}>
          {active.map((c) => <DonationCard key={c.id} donation={c.donation} showDonor donorName={donorName(c.donation.donorId)} action={<Link className="btn btn-secondary btn-sm" to="/receiver/pickups">Manage pickup</Link>} />)}
        </div>
      )}
      <h2 style={{ marginBottom: 14 }}>Nearby donations</h2>
      {nearby.length === 0 ? <Empty title="Nothing nearby right now" text="Check back soon. New donations appear here as they are posted." /> : (
        <div className="grid c2">
          {nearby.map((d) => <DonationCard key={d.id} donation={d} showDonor donorName={donorName(d.donorId)} action={<Link className="btn btn-primary btn-sm" to={`/receiver/donations/${d.id}`}>View &amp; claim</Link>} />)}
        </div>
      )}
    </>
  );
}

export function Browse() {
  const { open, donorName } = useOpen();
  const [q, setQ] = useState('');
  const [types, setTypes] = useState([]);
  const [maxKm, setMaxKm] = useState(0);
  const [soon, setSoon] = useState(false);
  const [near, setNear] = useState(false);
  const toggle = (id) => setTypes((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  const list = open
    .filter((d) => !q || `${d.foodName} ${d.pickupAddress} ${donorName(d.donorId)}`.toLowerCase().includes(q.toLowerCase()))
    .filter((d) => !types.length || types.includes(d.foodType))
    .filter((d) => !maxKm || d.distanceKm <= maxKm)
    .filter((d) => !soon || new Date(d.expiryTime) - Date.now() < 2 * 3600000)
    .sort((a, b) => (near ? a.distanceKm - b.distanceKm : new Date(a.expiryTime) - new Date(b.expiryTime)));

  const reset = () => { setQ(''); setTypes([]); setMaxKm(0); setSoon(false); };
  return (
    <>
      <PageHead title="Browse donations" subtitle={`${list.length} available`} />
      <div className="card stack" style={{ marginBottom: 20 }}>
        <div className="row wrap">
          <div className="field grow" style={{ minWidth: 220 }}>
            <label htmlFor="q" className="small">Search</label>
            <input id="q" maxLength={80} className="input" placeholder="Food, donor or area" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="km" className="small">Distance</label>
            <select id="km" className="input" value={maxKm} onChange={(e) => setMaxKm(Number(e.target.value))}>
              <option value={0}>Any distance</option><option value={3}>Within 3 km</option><option value={5}>Within 5 km</option><option value={10}>Within 10 km</option>
            </select>
          </div>
          <button type="button" className={`btn btn-sm ${near ? 'btn-primary' : 'btn-secondary'}`} style={{ alignSelf: 'flex-end' }} aria-pressed={near} onClick={() => setNear(!near)}><LocateFixed size={16} aria-hidden="true" /> Use my location</button>
        </div>
        <div className="row wrap">
          {FOOD_TYPES.map((t) => <button type="button" key={t.id} className={`chip-btn ${types.includes(t.id) ? 'active' : ''}`} aria-pressed={types.includes(t.id)} onClick={() => toggle(t.id)}>{t.label}</button>)}
          <button type="button" className={`chip-btn ${soon ? 'active' : ''}`} aria-pressed={soon} onClick={() => setSoon(!soon)}>Expiring soon</button>
          <button type="button" className="chip-btn" onClick={reset}>Clear filters</button>
        </div>
        {near && <p className="hint">Sorted by distance from your saved address.</p>}
      </div>
      {list.length === 0 ? (
        <Empty icon={PackageSearch} title="No donations match" text="Try removing a filter or widening the distance." action={<button className="btn btn-secondary" onClick={reset}>Clear filters</button>} />
      ) : (
        <div className="grid c2">
          {list.map((d) => <DonationCard key={d.id} donation={d} showDonor donorName={donorName(d.donorId)} action={<Link className="btn btn-primary btn-sm" to={`/receiver/donations/${d.id}`}>View details</Link>} />)}
        </div>
      )}
    </>
  );
}

export function ReceiverDonationDetail() {
  const { id } = useParams();
  const { donations, users } = useStore();
  const d = donations.find((x) => x.id === id);
  if (!d) return <Empty title="Donation not found" text="It may have been claimed or removed." action={<Link className="btn btn-primary" to="/receiver/browse">Browse donations</Link>} />;
  const donor = users.find((u) => u.id === d.donorId);
  const status = effectiveStatus(d);
  const ft = foodType(d.foodType);
  const t = timeLeft(d.expiryTime);
  return (
    <>
      <PageHead title={d.foodName}><StatusBadge status={status} /></PageHead>
      <div className="grid c2">
        <div className="card stack">
          <div className="row"><IconCircle icon={ft.icon} tone={ft.tone} /><h3>Pickup details</h3></div>
          <p><strong>Type:</strong> {ft.label}</p>
          <p><strong>Servings:</strong> {d.servings}</p>
          <p><strong>Expires:</strong> {fmtDate(d.expiryTime)} <span className={`chip ${t.urgent ? 'urgent' : ''}`}>{t.text}</span></p>
          <p><strong>Pickup window:</strong> {d.pickupWindow}</p>
          <p><strong>Address:</strong> {d.pickupAddress} <span className="chip">{d.distanceKm} km</span></p>
          {d.notes && <p><strong>Notes:</strong> {d.notes}</p>}
        </div>
        <div className="card stack">
          <h3>Donor</h3>
          <p><strong>{donor?.name}</strong> {donor?.isVerified && <span className="badge verified">Verified</span>}</p>
          <p className="muted">{donor?.phone}</p>
          {status === 'posted' && !d.isFlagged ? (
            <Link to={`/receiver/claim/${d.id}`} className="btn btn-primary btn-block">Claim this donation</Link>
          ) : <button className="btn btn-primary btn-block" disabled>Not available to claim</button>}
          <Link to="/receiver/browse" className="btn btn-secondary btn-block">Back to browse</Link>
        </div>
      </div>
    </>
  );
}

export function ClaimConfirm() {
  const { id } = useParams();
  const { donations, claimDonation } = useStore();
  const nav = useNavigate();
  const [error, setError] = useState('');
  const d = donations.find((x) => x.id === id);
  if (!d || effectiveStatus(d) !== 'posted' || d.isFlagged) return <Empty title="This donation is no longer available" text="Someone else may have claimed it." action={<Link className="btn btn-primary" to="/receiver/browse">Browse donations</Link>} />;
  const confirm = () => {
    const r = claimDonation(d.id);
    if (!r.ok) return setError(r.error);
    nav('/receiver/pickups', { state: { undo: r.claim.id } });
  };
  return (
    <div className="center-screen" style={{ minHeight: '60vh' }}>
      <div className="card stack" style={{ maxWidth: 480, width: '100%', textAlign: 'left' }}>
        <h2>Confirm your claim</h2>
        {error && <div className="alert error" role="alert">{error}</div>}
        <div className="alert info small">You can undo this for 10 seconds after confirming.</div>
        <p><strong>{d.foodName}</strong></p>
        <p className="muted">{d.servings} servings &middot; pickup {d.pickupWindow}</p>
        <p className="muted">{d.pickupAddress}</p>
        <div className="row"><button className="btn btn-primary grow" onClick={confirm}>Confirm claim</button><Link to={`/receiver/donations/${d.id}`} className="btn btn-secondary grow">Cancel</Link></div>
      </div>
    </div>
  );
}

function UndoBanner({ claimId, onDone }) {
  const { cancelClaim } = useStore();
  const [secs, setSecs] = useState(10);
  useEffect(() => {
    if (secs <= 0) { onDone(); return undefined; }
    const t = setTimeout(() => setSecs((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secs, onDone]);
  return (
    <div className="alert ok row between" role="status" style={{ marginBottom: 18 }}>
      <span>Donation claimed. Undo available for {secs}s.</span>
      <button className="btn btn-secondary btn-sm" onClick={() => { cancelClaim(claimId); onDone(); }}><Undo2 size={16} aria-hidden="true" /> Undo</button>
    </div>
  );
}

export function MyPickups() {
  const { advanceClaim } = useStore();
  const { donorName } = useOpen();
  const mine = useMyClaims();
  const loc = useLocation();
  const nav = useNavigate();
  const [undoId, setUndoId] = useState(loc.state?.undo || null);
  const active = mine.filter((c) => c.status !== 'delivered');
  const stillClaimed = undoId && mine.some((c) => c.id === undoId && c.status === 'claimed');
  const clear = () => { setUndoId(null); nav('.', { replace: true, state: null }); };
  return (
    <>
      <PageHead title="My pickups" subtitle="Update the status as you collect and deliver." />
      {stillClaimed && <UndoBanner claimId={undoId} onDone={clear} />}
      {active.length === 0 ? (
        <Empty icon={Truck} title="No pickups in progress" text="Claim a donation to see it here." action={<Link className="btn btn-primary" to="/receiver/browse">Browse donations</Link>} />
      ) : (
        <div className="stack">
          {active.map((c) => (
            <div className="card stack" key={c.id}>
              <div className="row between wrap">
                <div><h3>{c.donation.foodName}</h3><p className="muted small">{donorName(c.donation.donorId)} &middot; {c.donation.servings} servings &middot; {c.donation.pickupWindow}, {c.donation.pickupAddress}</p></div>
                <StatusBadge status={c.status} />
              </div>
              <StatusTimeline status={c.status} claim={c} donation={c.donation} />
              <div className="row">
                {c.status === 'claimed' && <button className="btn btn-primary" onClick={() => advanceClaim(c.id, 'picked_up')}><Truck size={18} aria-hidden="true" /> Mark Picked Up</button>}
                {c.status === 'picked_up' && <button className="btn btn-primary" onClick={() => advanceClaim(c.id, 'delivered')}><PackageCheck size={18} aria-hidden="true" /> Mark Delivered</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function History() {
  const mine = useMyClaims().filter((c) => c.status === 'delivered').sort((a, b) => new Date(b.deliveredAt) - new Date(a.deliveredAt));
  const { donorName } = useOpen();
  return (
    <>
      <PageHead title="History" subtitle="Your completed pickups." />
      {mine.length === 0 ? (
        <Empty icon={HistoryIcon} title="No completed pickups yet" text="Delivered pickups will be listed here with dates and servings." />
      ) : (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Food</th><th>Donor</th><th>Servings</th><th>Delivered</th></tr></thead>
            <tbody>
              {mine.map((c) => <tr key={c.id}><td><strong>{c.donation.foodName}</strong></td><td>{donorName(c.donation.donorId)}</td><td>{c.donation.servings}</td><td>{fmtDate(c.deliveredAt)}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
