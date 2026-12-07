const { onRequest } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();
const feedback = db.collection('websiteFeedback');
const published = db.collection('websiteTestimonials');
const limits = db.collection('websiteFeedbackLimits');
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const fail = (status, code) => Object.assign(new Error(code), { status });
const stamp = () => FieldValue.serverTimestamp();

function clean(value, maximum, minimum = 0) {
  if (typeof value !== 'string') throw fail(400, 'invalid-input');
  const text = value.trim();
  if (text.length < minimum || text.length > maximum) throw fail(400, 'invalid-input');
  return text;
}

async function signedIn(req) {
  const token = req.get('Authorization')?.match(/^Bearer ([^ ]+)$/)?.[1];
  if (!token) throw fail(401, 'sign-in-required');
  try { return await getAuth().verifyIdToken(token, true); }
  catch { throw fail(401, 'sign-in-required'); }
}

async function submit(user, body) {
  if (!user.email_verified) throw fail(403, 'verify-email');
  const id = body.id;
  if (typeof id !== 'string' || !uuid.test(id) || typeof body.consent !== 'boolean') throw fail(400, 'invalid-input');
  const name = clean(body.name, 80);
  const message = clean(body.message, 1200, 10);
  const ref = feedback.doc(id);
  const limit = limits.doc(user.uid);
  await db.runTransaction(async tx => {
    const [existing, last] = await Promise.all([tx.get(ref), tx.get(limit)]);
    if (existing.exists) {
      if (existing.get('uid') !== user.uid || existing.get('name') !== name || existing.get('message') !== message || existing.get('consent') !== body.consent) throw fail(409, 'request-conflict');
      return;
    }
    const previous = last.get('submittedAt')?.toMillis();
    if (previous && Date.now() - previous < 60 * 60 * 1000) throw fail(429, 'try-later');
    tx.create(ref, { uid: user.uid, name, message, consent: body.consent, status: 'pending', submittedAt: stamp() });
    tx.set(limit, { submittedAt: stamp() });
  });
  return { received: true };
}

async function requireOfficeRole(user, code = 'office-role-required') {
  const profile = (await db.collection('adminUsers').doc(user.uid).get()).data();
  if (profile?.status !== 'active' || !['owner', 'admin'].includes(profile.role)) {
    throw fail(403, code);
  }
}

async function review(user, body) {
  if (body.action === 'queue') {
    const batch = await feedback.where('status', '==', 'pending').limit(100).get();
    return { items: batch.docs.map(doc => ({ id: doc.id, name: doc.get('name'), message: doc.get('message'), consent: doc.get('consent') })) };
  }
  if (typeof body.id !== 'string' || !uuid.test(body.id)) throw fail(400, 'invalid-input');
  const ref = feedback.doc(body.id);
  const testimonial = published.doc(body.id);
  await db.runTransaction(async tx => {
    const record = await tx.get(ref);
    if (!record.exists) throw fail(404, 'not-found');
    const status = body.action === 'approve' ? 'approved' : 'declined';
    if (record.get('status') === status) return;
    if (record.get('status') !== 'pending') throw fail(409, 'already-reviewed');
    if (status === 'approved') {
      if (record.get('consent') !== true) throw fail(403, 'no-publication-consent');
      tx.set(testimonial, { name: record.get('name'), message: record.get('message'), publishedAt: stamp() });
    }
    tx.update(ref, { status, reviewedAt: stamp(), reviewerUid: user.uid });
  });
  return { reviewed: true };
}

exports.publicFeedback = onRequest({ region: 'us-central1', maxInstances: 3, timeoutSeconds: 15 }, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const latest = await published.orderBy('publishedAt', 'desc').limit(12).get();
      res.set('Cache-Control', 'public, max-age=60, s-maxage=60');
      return res.json({ testimonials: latest.docs.map(doc => ({ name: doc.get('name'), message: doc.get('message') })) });
    }
    if (req.method !== 'POST') throw fail(405, 'method-not-allowed');
    if ((req.rawBody?.length || 0) > 8192 || !req.is('application/json')) throw fail(400, 'invalid-input');
    const body = req.body || {};
    const user = await signedIn(req);
    if (body.action === 'submit') return res.json(await submit(user, body));
    if (['queue','approve','decline'].includes(body.action)) {
      if (!user.email_verified) throw fail(403, 'office-only');
      await requireOfficeRole(user, 'office-only');
      return res.json(await review(user, body));
    }
    throw fail(400, 'invalid-input');
  } catch (error) {
    if (!error.status) console.error('Feedback request failed', error.code || 'internal');
    return res.status(error.status || 500).json({ error: error.status ? error.message : 'unavailable' });
  }
});
exports.publicSiteChat = require("./chat").publicSiteChat;
exports.websiteDesk = require("./website-desk")({ signedIn, requireOfficeRole, review });
