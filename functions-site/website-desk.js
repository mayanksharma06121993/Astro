const { onRequest } = require('firebase-functions/v2/https');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { createHash } = require('node:crypto');

const db = getFirestore();
const posts = db.collection('websiteBlog');
const enquiries = db.collection('websiteEnquiries');
const feedback = db.collection('websiteFeedback');
const testimonials = db.collection('websiteTestimonials');
const stamp = () => FieldValue.serverTimestamp();
const error = (status, code) => Object.assign(new Error(code), { status });
const validId = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const validSlug = value => typeof value === 'string' && /^(?=.{1,80}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const services = new Set(['personal-consultation','match-making','muhurt','marriage-relationship','birth-time-suggestion','critical-illness-support','child-birth-time-enquiry','birth-chart-reading','general']);

function text(value, max, min = 0) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (result.length < min || result.length > max) throw error(400, 'invalid-input');
  return result;
}
const date = value => value?.toDate()?.toISOString() || null;
function displayPost(doc, includeDraft = false) {
  const data = doc.data();
  return { slug: doc.id, en: data.en, hi: data.hi, publishedAt: date(data.publishedAt),
    ...(includeDraft ? { status: data.status, version: data.version || 1 } : {}) };
}
async function publicBlog(slug) {
  if (slug) {
    if (!validSlug(slug)) throw error(404, 'not-found');
    const doc = await posts.doc(slug).get();
    if (doc.get('status') !== 'published') throw error(404, 'not-found');
    return { post: displayPost(doc) };
  }
  const batch = await posts.where('status', '==', 'published').limit(120).get();
  return { posts: batch.docs.map(doc => displayPost(doc)).sort((a,b) => String(b.publishedAt).localeCompare(String(a.publishedAt))) };
}
async function submit(body) {
  if (!validId(body.id) || !validId(body.visitor) || body.confirm !== true || body.website) throw error(400, 'invalid-input');
  const name = text(body.name,100,2), email = text(body.email,254,5).toLowerCase();
  const phone = text(body.phone,24), service = body.service, kind = body.kind;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !services.has(service) || !['enquiry','callback'].includes(kind)) throw error(400,'invalid-input');
  if ((phone && (!/^[+0-9() .-]+$/.test(phone) || phone.replace(/\D/g,'').length < 7 || phone.replace(/\D/g,'').length > 15)) || (kind==='callback' && !phone)) throw error(400,'invalid-input');
  const record = { name,email,phone,service,kind,message:text(body.message,1200,kind==='enquiry'?10:0),preferred:text(body.preferred,100),language:body.language==='hi'?'hi':'en' };
  const digest = createHash('sha256').update(JSON.stringify(record)).digest('hex');
  const day = new Date().toISOString().slice(0,10);
  const ref = enquiries.doc(body.id);
  const counter = db.doc('websiteEnquiryLimits/total-'+day);
  const visitor = db.doc('websiteEnquiryLimits/'+day+'-'+body.visitor);
  await db.runTransaction(async tx => {
    const [existing,total,recent] = await Promise.all([tx.get(ref),tx.get(counter),tx.get(visitor)]);
    if (existing.exists) {
      if (existing.get('digest') !== digest) throw error(409,'request-conflict');
      return;
    }
    if ((total.get('count')||0)>=100 || (recent.get('count')||0)>=3) throw error(429,'try-later');
    tx.create(ref,{...record,digest,status:'new',createdAt:stamp()});
    tx.set(counter,{count:(total.get('count')||0)+1});
    tx.set(visitor,{count:(recent.get('count')||0)+1});
  });
  return { reference:body.id.slice(-8).toUpperCase() };
}
async function saveBlog(user,body) {
  if (!validSlug(body.slug) || !['draft','published'].includes(body.status) || !Number.isInteger(body.version) || body.version<0) throw error(400,'invalid-input');
  const language = value => ({title:text(value?.title,120),body:text(value?.body,20000)});
  const en=language(body.en), hi=language(body.hi);
  if (!(en.title||hi.title) || (body.status==='published' && (!(en.title&&en.body||hi.title&&hi.body) || (!!en.title!==!!en.body) || (!!hi.title!==!!hi.body)))) throw error(400,'invalid-input');
  const ref=posts.doc(body.slug);
  await db.runTransaction(async tx=>{
    const doc=await tx.get(ref);
    if ((doc.get('version')||0)!==body.version) throw error(409,'version-conflict');
    const publishedAt=doc.get('publishedAt')||(body.status==='published'?stamp():null);
    tx.set(ref,{en,hi,status:body.status,publishedAt,version:body.version+1,updatedAt:stamp(),updatedBy:user.uid});
  });
  return { version:body.version+1 };
}
async function listEnquiries(body) {
  if (!['new','in-progress','closed'].includes(body.status)) throw error(400,'invalid-input');
  // Single-field query avoids a new project-wide index.
  const batch=await enquiries.where('status','==',body.status).limit(150).get();
  return {items:batch.docs.map(doc=>{
    const {digest,updatedBy, ...data}=doc.data();
    return {...data,id:doc.id,createdAt:date(data.createdAt),updatedAt:date(data.updatedAt)};
  }).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))};
}

module.exports = function websiteDesk({ signedIn, requireOfficeRole, review }) {
  return onRequest({region:'us-central1',maxInstances:4,timeoutSeconds:20,cors:['https://app.bharatpatni.com', /^https:\/\/astrology-automation--website-desk-[a-z0-9]+\.web\.app$/]},async(req,res)=>{
    res.set('Cache-Control','no-store');
    try {
      if(req.method==='GET') return res.json(await publicBlog(typeof req.query.slug==='string'?req.query.slug:''));
      if(req.method!=='POST') throw error(405,'method-not-allowed');
      if(!req.is('application/json') || (req.rawBody?.length||0)>135000) throw error(400,'invalid-input');
      const body=req.body||{};
      if(body.action==='submitEnquiry') return res.json(await submit(body));
      const user=await signedIn(req);
      await requireOfficeRole(user);
      if(body.action==='staff') return res.json({authorized:true});
      if(body.action==='blogs') {
        const batch=await posts.orderBy('updatedAt','desc').limit(120).get();
        return res.json({posts:batch.docs.map(doc=>displayPost(doc,true))});
      }
      if(body.action==='saveBlog') return res.json(await saveBlog(user,body));
      if(body.action==='enquiries') return res.json(await listEnquiries(body));
      if(body.action==='updateEnquiry') {
        if(!validId(body.id)||!['new','in-progress','closed'].includes(body.status)) throw error(400,'invalid-input');
        await enquiries.doc(body.id).update({status:body.status,officeNote:text(body.note,1000),updatedAt:stamp(),updatedBy:user.uid});
        return res.json({saved:true});
      }
      if(['queue','approve','decline'].includes(body.action)) return res.json(await review(user,body));
      if(body.action==='publishedTestimonials'){
        const batch=await testimonials.orderBy('publishedAt','desc').limit(120).get();
        return res.json({items:batch.docs.map(doc=>({id:doc.id,name:doc.get('name'),message:doc.get('message')}))});
      }
      if(body.action==='unpublishTestimonial'){
        if(!validId(body.id)) throw error(400,'invalid-input');
        await db.runTransaction(async tx=>{
          const ref=feedback.doc(body.id),doc=await tx.get(ref);
          if(doc.get('status')!=='approved') throw error(409,'not-published');
          tx.delete(testimonials.doc(body.id));
          tx.update(ref,{status:'pending',reviewedAt:stamp(),reviewerUid:user.uid});
        });
        return res.json({saved:true});
      }
      throw error(400,'invalid-input');
    }catch(e){
      if(!e.status) console.error('Website desk request failed',e.code||'internal');
      return res.status(e.status||500).json({error:e.status?e.message:'unavailable'});
    }
  });
};
