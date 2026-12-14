import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDonation, canAdvance, canCancelClaim, canClaim, canModerate, canRemoveDonation, canVerify, cleanText,
  passwordError, pickProfilePatch, recordFailure, throttle, validEmail, SELF_SIGNUP_ROLES,
} from './rules.js';

const donor = { id: 'd1', role: 'donor' };
const other = { id: 'd2', role: 'donor' };
const recv = { id: 'r1', role: 'receiver' };
const admin = { id: 'a1', role: 'admin' };
const future = () => new Date(Date.now() + 3600e3).toISOString();
const good = () => ({ foodType: 'meal', foodName: 'Biryani', servings: 10, expiryTime: future(), pickupAddress: 'Karachi', pickupWindow: '6 PM to 8 PM', notes: '' });
const posted = { id: 'x', donorId: 'd1', status: 'posted', isFlagged: false, expiryTime: future() };

test('#1/#8 admin can never be self-selected at signup', () => assert.deepEqual(SELF_SIGNUP_ROLES, ['donor', 'receiver']));

test('#29/#8 mass assignment: profile patch keeps only allowlisted fields', () => {
  const out = pickProfilePatch({ name: 'Ayesha', role: 'admin', isVerified: true, id: 'evil', password: 'x', email: 'a@b.c', phone: '0300', __proto__: { polluted: 1 }, constructor: 'x' });
  assert.deepEqual(Object.keys(out).sort(), ['name', 'phone']);
  assert.equal({}.polluted, undefined); // #24 no prototype pollution
});

test('#5 negative / zero / fractional / huge / NaN servings rejected', () => {
  for (const bad of [-5, 0, 2.5, 5001, 1e9, NaN, 'abc', null, undefined, Infinity]) {
    assert.equal(buildDonation({ ...good(), servings: bad }, donor, 'id').ok, false, `servings=${bad}`);
  }
  assert.equal(buildDonation({ ...good(), servings: 1 }, donor, 'id').ok, true);
  assert.equal(buildDonation({ ...good(), servings: 5000 }, donor, 'id').ok, true);
});

test('#29 donation: server-controlled fields cannot be injected', () => {
  const r = buildDonation({ ...good(), status: 'delivered', isFlagged: true, donorId: 'victim', id: 'hijack', distanceKm: 0 }, donor, 'new-id');
  assert.equal(r.ok, true);
  assert.equal(r.donation.status, 'posted');
  assert.equal(r.donation.isFlagged, false);
  assert.equal(r.donation.donorId, 'd1');
  assert.equal(r.donation.id, 'new-id');
});

test('#1 only donors can post; receivers/admins/anonymous cannot', () => {
  for (const u of [recv, admin, null]) assert.equal(buildDonation(good(), u, 'id').ok, false);
});

test('donation validation: past expiry, bad type, empty fields, oversize text', () => {
  assert.equal(buildDonation({ ...good(), expiryTime: new Date(Date.now() - 1000).toISOString() }, donor, 'i').ok, false);
  assert.equal(buildDonation({ ...good(), expiryTime: 'garbage' }, donor, 'i').ok, false);
  assert.equal(buildDonation({ ...good(), foodType: 'poison' }, donor, 'i').ok, false);
  assert.equal(buildDonation({ ...good(), foodName: ' ' }, donor, 'i').ok, false);
  assert.equal(buildDonation({ ...good(), pickupAddress: '' }, donor, 'i').ok, false);
  assert.equal(buildDonation({ ...good(), foodName: 'x'.repeat(500) }, donor, 'i').donation.foodName.length, 80);
});

test('#11 XSS payloads are stored as inert text (React escapes on render)', () => {
  const r = buildDonation({ ...good(), foodName: '<img src=x onerror=alert(1)>', notes: '<script>alert(1)</script>' }, donor, 'i');
  assert.equal(r.donation.foodName, '<img src=x onerror=alert(1)>'); // kept as text, never rendered as HTML
  assert.equal(cleanText('a\u0000b\u001fc', 10), 'a b c');
});

test('#2 IDOR / ownership: claim, cancel, advance only for the owning receiver', () => {
  const claim = { id: 'c', receiverId: 'r1', status: 'claimed' };
  assert.equal(canAdvance(claim, recv, 'picked_up').ok, true);
  assert.equal(canAdvance(claim, { id: 'r2', role: 'receiver' }, 'picked_up').ok, false);
  assert.equal(canAdvance(claim, recv, 'delivered').ok, false); // cannot skip a step
  assert.equal(canAdvance({ ...claim, status: 'delivered' }, recv, 'picked_up').ok, false); // cannot go back
  assert.equal(canCancelClaim(claim, recv), true);
  assert.equal(canCancelClaim(claim, { id: 'r2', role: 'receiver' }), false);
  assert.equal(canCancelClaim({ ...claim, status: 'picked_up' }, recv), false);
});

test('#1 claim rules: receivers only; not flagged, expired or already claimed', () => {
  assert.equal(canClaim(posted, recv).ok, true);
  assert.equal(canClaim(posted, donor).ok, false);
  assert.equal(canClaim(posted, admin).ok, false);
  assert.equal(canClaim(posted, null).ok, false);
  assert.equal(canClaim({ ...posted, isFlagged: true }, recv).ok, false);
  assert.equal(canClaim({ ...posted, status: 'claimed' }, recv).ok, false);
  assert.equal(canClaim({ ...posted, expiryTime: new Date(Date.now() - 1000).toISOString() }, recv).ok, false);
  assert.equal(canClaim(undefined, recv).ok, false);
});

test('#1/#8 admin-only actions', () => {
  assert.equal(canModerate(admin), true);
  assert.equal(canModerate(donor), false);
  assert.equal(canModerate(null), false);
  assert.equal(canVerify(recv, admin), true);
  assert.equal(canVerify(recv, donor), false);
  assert.equal(canVerify(admin, admin), false); // cannot verify/reject an admin
});

test('#2 removing a donation: admin any; donor only own + still posted', () => {
  assert.equal(canRemoveDonation(posted, admin), true);
  assert.equal(canRemoveDonation(posted, donor), true);
  assert.equal(canRemoveDonation(posted, other), false);
  assert.equal(canRemoveDonation({ ...posted, status: 'claimed' }, donor), false);
  assert.equal(canRemoveDonation(posted, recv), false);
});

test('#9 password policy', () => {
  assert.ok(passwordError('short1'));
  assert.ok(passwordError('allletters'));
  assert.ok(passwordError('12345678'));
  assert.ok(passwordError('a1'.repeat(70)));
  assert.equal(passwordError('goodpass1'), null);
});

test('#25 email validation is linear-time on hostile input', () => {
  const t = Date.now();
  assert.equal(validEmail('a'.repeat(100000) + '@' + 'b.'.repeat(50000)), false);
  assert.equal(validEmail('@'.repeat(100000)), false);
  assert.ok(Date.now() - t < 100, 'must not backtrack');
  assert.equal(validEmail('name@example.pk'), true);
  assert.equal(validEmail('no-at.example.pk'), false);
  assert.equal(validEmail('a@@b.c'), false);
  assert.equal(validEmail('a@b'), false);
});

test('#9/#16 login throttle: locks after 5 failures, then expires', () => {
  let rec;
  for (let i = 0; i < 4; i++) { rec = recordFailure(rec, 1000); assert.equal(throttle(rec, 1000), 0); }
  rec = recordFailure(rec, 1000);
  assert.ok(throttle(rec, 1000) > 0);
  assert.equal(throttle(rec, 1000 + 31000), 0);
});
