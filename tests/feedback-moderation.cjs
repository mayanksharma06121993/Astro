const assert = require('node:assert/strict');
const Module = require('node:module');
const fs = require('node:fs');
const path = require('node:path');

const documents = new Map();
const doc = key => ({
  key, id: key.split('/').pop(),
  get: async () => snapshot(key)
});
const snapshot = key => ({
  exists: documents.has(key), id: key.split('/').pop(),
  data: () => documents.get(key), get: property => documents.get(key)?.[property]
});
const db = {
  collection(name) {
    const read = filter => ({limit:()=>({get:async()=>({
      docs:[...documents.keys()].filter(key => key.startsWith(name+'/') && filter(documents.get(key))).map(snapshot)
    })})});
    return { doc:id=>doc(name+'/'+id), where:(_field,_equals,value)=>read(data=>data.status===value), orderBy:()=>read(()=>true) };
  },
  async runTransaction(handler) {
    const changes=[];
    const set=(ref,data)=>changes.push(()=>documents.set(ref.key,data));
    await handler({get:ref=>ref.get(),set,create:set,update:(ref,data)=>set(ref,{...documents.get(ref.key),...data})});
    changes.forEach(change=>change());
  }
};
const handlers = {
  './website-desk': ()=>()=>{},
  './chat': {publicSiteChat() {}},
  'firebase-functions/v2/https': {onRequest:(_options, handler)=>handler},
  'firebase-admin/app': {initializeApp(){}},
  'firebase-admin/auth': {getAuth:()=>({verifyIdToken:async uid=>({uid,email_verified:uid!=='unverified'})})},
  'firebase-admin/firestore': {getFirestore:()=>db,FieldValue:{serverTimestamp:()=>({toMillis:()=>Date.now()})}}
};
const file = path.resolve(__dirname,'../functions-site/index.js');
const loaded = new Module(file,module);
loaded.require = name => handlers[name];
loaded._compile(fs.readFileSync(file,'utf8'),file);
const handler = loaded.exports.publicFeedback;
async function request(method,uid,body) {
  let response;
  const req={method,body,is:()=>true,get:()=>uid?'Bearer '+uid:undefined};
  const res={code:200,set(){},status(code){this.code=code;return this;},json(data){response={code:this.code,data};return this;}};
  await handler(req,res);
  return response;
}
(async()=>{
  documents.set('adminUsers/office',{status:'active',role:'admin'});
  const id='28f249a0-319c-4f0c-ba56-d0f4de199e52';
  const privateId='70fcbe5f-0b09-4b9a-9952-ec60745fef71';
  const feedback={action:'submit',id,name:'Reviewer',message:'Feedback from a local test only.',consent:true};
  assert.equal((await request('POST',undefined,feedback)).code,401);
  assert.equal((await request('POST','unverified',feedback)).code,403);
  assert.equal((await request('POST','customer',feedback)).code,200);
  assert.equal((await request('POST','customer',feedback)).code,200);
  assert.equal((await request('POST','customer',{...feedback,id:privateId})).code,429);
  assert.deepEqual((await request('GET')).data.testimonials,[]);
  assert.equal((await request('POST','customer',{action:'approve',id})).code,403);
  assert.equal((await request('POST','office',{action:'queue'})).data.items.length,1);
  assert.equal((await request('POST','office',{action:'approve',id})).code,200);
  assert.deepEqual((await request('GET')).data.testimonials,[{name:feedback.name,message:feedback.message}]);
  assert.equal((await request('POST','other',{...feedback,id:privateId,consent:false})).code,200);
  assert.equal((await request('POST','office',{action:'approve',id:privateId})).code,403);
  assert.equal((await request('GET')).data.testimonials.length,1);
  console.log('Server moderation tests passed: authentication, replay, rate limit, role and publication consent.');
})().catch(error=>{console.error(error);process.exitCode=1;});
