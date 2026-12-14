import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, Hourglass, PackageCheck, PlusCircle, ShieldCheck, UtensilsCrossed, List, Trash2 } from 'lucide-react';
import {
  DonationCard, Empty, FOOD_TYPES, IconCircle, PageHead, StatCard, StatusBadge, StatusTimeline, foodType, fmtDate, timeLeft,
} from '../components.jsx';
import { effectiveStatus, useStore } from '../store.jsx';
import { LIMITS } from '../rules.js';

const useMine = () => {
  const { user, donations, claims, users } = useStore();
  const mine = donations.filter((d) => d.donorId === user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return { mine, claims, users, user };
};

export function DonorDashboard() {
  const { mine, user } = useMine();
  const active = mine.filter((d) => ['posted', 'claimed', 'picked_up'].includes(effectiveStatus(d)));
  const delivered = mine.filter((d) => d.status === 'delivered');
  const meals = delivered.reduce((n, d) => n + d.servings, 0);
  return (
    <>
      <PageHead title={`Hello, ${user.name}`} subtitle="Here is what is happening with your donations.">
        <Link to="/donor/post" className="btn btn-primary"><PlusCircle size={18} aria-hidden="true" /> Post Food</Link>
      </PageHead>
      <div className="grid c3" style={{ marginBottom: 24 }}>
        <StatCard icon={Hourglass} tone="blue" value={active.length} label="Active donations" />
        <StatCard icon={PackageCheck} tone="green" value={delivered.length} label="Delivered" />
        <StatCard icon={UtensilsCrossed} tone="orange" value={meals} label="Meals saved" />
      </div>
      <h2 style={{ marginBottom: 14 }}>Active donations</h2>
      {active.length === 0 ? (
        <Empty title="No active donations" text="Post surplus food and nearby NGOs will be able to claim it." action={<Link to="/donor/post" className="btn btn-primary">Post Food</Link>} />
      ) : (
        <div className="grid c2">
          {active.map((d) => <DonationCard key={d.id} donation={d} action={<Link className="btn btn-secondary btn-sm" to={`/donor/donations/${d.id}`}>View details</Link>} />)}
        </div>
      )}
    </>
  );
}

const fmtTime = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};
const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function PostDonation() {
  const { postDonation, user } = useStore();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ foodType: 'meal', foodName: '', servings: 10, expiry: '', start: '18:00', end: '20:00', pickupAddress: user.address || '', notes: '', safe: false });
  const [err, setErr] = useState({});
  const [formError, setFormError] = useState('');
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const steps = ['What', 'When', 'Where', 'Review'];

  const validate = (s) => {
    const e = {};
    if (s === 0) {
      if (!f.foodName.trim()) e.foodName = 'Describe the food, for example "Chicken biryani trays".';
      if (f.servings < 1) e.servings = 'At least 1 serving.';
    }
    if (s === 1) {
      if (!f.expiry) e.expiry = 'Choose when this food expires.';
      else if (new Date(f.expiry) <= new Date()) e.expiry = 'Expiry time must be in the future.';
      if (f.end <= f.start) e.end = 'Pickup window must end after it starts.';
      else if (f.expiry && new Date(f.expiry).toDateString() === new Date().toDateString()) {
        const exp = new Date(f.expiry);
        const expTime = `${String(exp.getHours()).padStart(2, '0')}:${String(exp.getMinutes()).padStart(2, '0')}`;
        if (f.end > expTime) e.end = 'The pickup window cannot end after the food expires.';
      }
    }
    if (s === 2 && !f.pickupAddress.trim()) e.pickupAddress = 'Enter the pickup address.';
    if (s === 3 && !f.safe) e.safe = 'Please confirm the food safety checklist.';
    return e;
  };

  const next = () => { const e = validate(step); setErr(e); if (!Object.keys(e).length) setStep(step + 1); };
  const submit = () => {
    const e = validate(3); setErr(e);
    if (Object.keys(e).length) return;
    const r = postDonation({
      foodType: f.foodType, foodName: f.foodName.trim(), servings: Number(f.servings), expiryTime: new Date(f.expiry).toISOString(),
      pickupAddress: f.pickupAddress.trim(), pickupWindow: `${fmtTime(f.start)} to ${fmtTime(f.end)}`, notes: f.notes.trim(),
    });
    if (!r.ok) return setFormError(r.error);
    nav(`/donor/posted/${r.donation.id}`);
  };
  const Err = ({ k }) => (err[k] ? <span className="error-text" role="alert">{err[k]}</span> : null);

  return (
    <>
      <PageHead title="Post food" subtitle="Three quick steps, then review." />
      <div className="wizard-steps" aria-label="Progress">
        {steps.map((s, i) => <div key={s} className={`ws ${i === step ? 'on' : ''}`} aria-current={i === step ? 'step' : undefined}>{i + 1}. {s}</div>)}
      </div>
      <div className="card stack" style={{ maxWidth: 680 }}>
        {formError && <div className="alert error" role="alert">{formError}</div>}
        {step === 0 && (
          <>
            <div className="field">
              <label>Food type</label>
              <div className="row wrap">
                {FOOD_TYPES.map((t) => <button type="button" key={t.id} className={`chip-btn ${f.foodType === t.id ? 'active' : ''}`} aria-pressed={f.foodType === t.id} onClick={() => set('foodType', t.id)}>{t.label}</button>)}
              </div>
            </div>
            <div className="field"><label htmlFor="fn">Food name</label><input id="fn" maxLength={LIMITS.foodName} className={`input ${err.foodName ? 'invalid' : ''}`} value={f.foodName} onChange={(e) => set('foodName', e.target.value)} /><Err k="foodName" /></div>
            <div className="field">
              <label>Servings</label>
              <div className="stepper">
                <button type="button" aria-label="Fewer servings" onClick={() => set('servings', Math.max(1, f.servings - 5))}>&minus;</button>
                <span aria-live="polite">{f.servings}</span>
                <button type="button" aria-label="More servings" onClick={() => set('servings', Math.min(LIMITS.servingsMax, f.servings + 5))}>+</button>
              </div>
              <Err k="servings" />
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <div className="field"><label htmlFor="ex">Expiry time</label><input id="ex" type="datetime-local" min={toLocalInput(new Date())} className={`input ${err.expiry ? 'invalid' : ''}`} value={f.expiry} onChange={(e) => set('expiry', e.target.value)} /><Err k="expiry" /></div>
            <div className="grid c2">
              <div className="field"><label htmlFor="ps">Pickup window starts</label><input id="ps" type="time" className="input" value={f.start} onChange={(e) => set('start', e.target.value)} /></div>
              <div className="field"><label htmlFor="pe">Pickup window ends</label><input id="pe" type="time" className={`input ${err.end ? 'invalid' : ''}`} value={f.end} onChange={(e) => set('end', e.target.value)} /><Err k="end" /></div>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <div className="field"><label htmlFor="pa">Pickup address</label><input id="pa" maxLength={LIMITS.address} className={`input ${err.pickupAddress ? 'invalid' : ''}`} value={f.pickupAddress} onChange={(e) => set('pickupAddress', e.target.value)} /><Err k="pickupAddress" /></div>
            <div className="field"><label htmlFor="nt">Notes (optional)</label><textarea id="nt" maxLength={LIMITS.notes} className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Allergens, packaging, who to ask for at pickup" /></div>
          </>
        )}
        {step === 3 && (
          <>
            <h3>Review your donation</h3>
            <dl style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '8px 12px', margin: 0 }}>
              <dt className="muted">Food</dt><dd style={{ margin: 0 }}>{f.foodName} ({foodType(f.foodType).label})</dd>
              <dt className="muted">Servings</dt><dd style={{ margin: 0 }}>{f.servings}</dd>
              <dt className="muted">Expires</dt><dd style={{ margin: 0 }}>{fmtDate(f.expiry)}</dd>
              <dt className="muted">Pickup window</dt><dd style={{ margin: 0 }}>{fmtTime(f.start)} to {fmtTime(f.end)}</dd>
              <dt className="muted">Address</dt><dd style={{ margin: 0 }}>{f.pickupAddress}</dd>
              {f.notes && <><dt className="muted">Notes</dt><dd style={{ margin: 0 }}>{f.notes}</dd></>}
            </dl>
            <label className="row" style={{ alignItems: 'flex-start' }}>
              <input type="checkbox" checked={f.safe} onChange={(e) => set('safe', e.target.checked)} style={{ width: 22, height: 22, marginTop: 2 }} />
              <span><ShieldCheck size={16} aria-hidden="true" style={{ verticalAlign: -3 }} /> I confirm this food was prepared hygienically, is stored safely, and is not past its expiry time.</span>
            </label>
            <Err k="safe" />
          </>
        )}
        <div className="row between">
          <button className="btn btn-secondary" type="button" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft size={18} aria-hidden="true" /> Back</button>
          {step < 3 ? <button className="btn btn-primary" type="button" onClick={next}>Next</button> : <button className="btn btn-primary" type="button" onClick={submit}>Submit donation</button>}
        </div>
      </div>
    </>
  );
}

export function DonationPosted() {
  const { id } = useParams();
  const { donations } = useStore();
  const d = donations.find((x) => x.id === id);
  return (
    <div className="center-screen">
      <span className="icon-circle green"><CheckCircle2 size={44} aria-hidden="true" /></span>
      <h1>Donation posted!</h1>
      <p className="muted">{d ? `"${d.foodName}" is now visible to nearby NGOs and volunteers.` : 'Your donation is now visible to nearby NGOs and volunteers.'} You will be notified when it is claimed.</p>
      <div className="row wrap" style={{ justifyContent: 'center' }}>
        <Link to="/donor/donations" className="btn btn-primary">My donations</Link>
        <Link to="/donor/post" className="btn btn-secondary">Post another</Link>
      </div>
    </div>
  );
}

export function MyDonations() {
  const { mine } = useMine();
  const [tab, setTab] = useState('active');
  const groups = {
    active: mine.filter((d) => ['posted', 'claimed', 'picked_up'].includes(effectiveStatus(d))),
    completed: mine.filter((d) => d.status === 'delivered'),
    expired: mine.filter((d) => effectiveStatus(d) === 'expired'),
  };
  const list = groups[tab];
  return (
    <>
      <PageHead title="My donations"><Link to="/donor/post" className="btn btn-primary"><PlusCircle size={18} aria-hidden="true" /> Post Food</Link></PageHead>
      <div className="tabs" role="tablist">
        {[['active', 'Active'], ['completed', 'Completed'], ['expired', 'Expired']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>{label} ({groups[id].length})</button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty icon={List} title={`No ${tab} donations`} text="Donations will appear here as they move through the pipeline." />
      ) : (
        <div className="grid c2">
          {list.map((d) => <DonationCard key={d.id} donation={d} action={<Link className="btn btn-secondary btn-sm" to={`/donor/donations/${d.id}`}>View details</Link>} />)}
        </div>
      )}
    </>
  );
}

export function DonorDonationDetail() {
  const { id } = useParams();
  const { mine, claims, users } = useMine();
  const { removeDonation } = useStore();
  const nav = useNavigate();
  const d = mine.find((x) => x.id === id);
  if (!d) return <Empty title="Donation not found" text="It may have been removed." action={<Link className="btn btn-primary" to="/donor/donations">My donations</Link>} />;
  const claim = claims.find((c) => c.donationId === d.id && c.status !== 'cancelled');
  const receiver = claim && users.find((u) => u.id === claim.receiverId);
  const status = effectiveStatus(d);
  const ft = foodType(d.foodType);
  const t = timeLeft(d.expiryTime);
  return (
    <>
      <PageHead title={d.foodName}><StatusBadge status={status} /></PageHead>
      <div className="stack">
        <div className="card"><h3 style={{ marginBottom: 18 }}>Status timeline</h3><StatusTimeline status={status} claim={claim} donation={d} /></div>
        <div className="grid c2">
          <div className="card stack">
            <div className="row"><IconCircle icon={ft.icon} tone={ft.tone} /><h3>Donation details</h3></div>
            <p><strong>Type:</strong> {ft.label}</p>
            <p><strong>Servings:</strong> {d.servings}</p>
            <p><strong>Expires:</strong> {fmtDate(d.expiryTime)} <span className={`chip ${t.urgent ? 'urgent' : ''}`}>{t.text}</span></p>
            <p><strong>Pickup:</strong> {d.pickupWindow}, {d.pickupAddress}</p>
            {d.notes && <p><strong>Notes:</strong> {d.notes}</p>}
          </div>
          <div className="card stack">
            <h3>Claimed by</h3>
            {receiver ? (<><p><strong>{receiver.name}</strong> {receiver.isVerified && <span className="badge verified">Verified</span>}</p><p className="muted">{receiver.phone}</p><p className="muted">{receiver.address}</p></>) : <p className="muted">No one has claimed this yet.</p>}
          </div>
        </div>
        {status === 'posted' && <div><button className="btn btn-danger" onClick={() => { removeDonation(d.id); nav('/donor/donations'); }}><Trash2 size={16} aria-hidden="true" /> Withdraw donation</button></div>}
      </div>
    </>
  );
}
