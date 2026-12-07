const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const base=process.argv[2];
 const browser=await chromium.launch({channel:'chrome'});
 try {
  const p=await browser.newPage({viewport:{width:390,height:844}});
  await p.clock.setFixedTime(new Date('2026-12-03T18:20:00Z'));
  await p.goto(base);
  await p.locator('.panchang-tile').first().waitFor();
  assert.equal(await p.locator('.panchang-tile').count(),6);
  assert.match(await p.locator('#panchang-grid').innerText(),/06:58:31/);
  assert.match(await p.locator('#panchang-grid').innerText(),/23:04/);
  assert.equal(await p.getByRole('link',{name:'Share your feedback'}).getAttribute('href'),'/account/#feedback');
  await p.goto(new URL('hi/',base).href);
  await p.getByRole('heading',{name:'आज का पंचांग'}).waitFor();
  await p.getByRole('heading',{name:'सूर्योदय'}).waitFor();
  await p.goto(new URL('services/',base).href);
  assert.deepEqual(await p.locator('.cards h3').allTextContents(),['Astrological Consultation','Match Making','Muhurat Guidance','Marriage & Relationship','Birth Time Rectification','Critical Illness Support','Child-birth Time Enquiry','Personal Kundli']);
  await p.goto(new URL('pay/',base).href);
  await p.getByText('Payment token missing.').waitFor();
  assert.ok(await p.locator('.brand-mark').isVisible());
  await p.route('**/firebase-firestore.js',route=>route.fulfill({contentType:'text/javascript',body:`
    firebase.firestore=()=>({collection:()=>({doc:()=>({get:async()=>({id:'test',exists:true,data:()=>({token:'preview-token',status:'pending',clientName:'Preview',paymentMethod:'idfc'})})})})});
  `}));
  await p.goto(new URL('pay/?requestId=preview&token=preview-token',base).href);
  await p.getByRole('heading',{name:/Payment QR/}).waitFor();
  await p.getByRole('button',{name:'Copy UPI ID'}).waitFor();
  assert.ok(await p.getByRole('button',{name:'Submit for Verification'}).isVisible());
  assert.equal(await p.locator('[onclick]').count(),0);
  console.log('Eight services, both Panchang layouts, feedback fields and the same-domain payment page passed.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
