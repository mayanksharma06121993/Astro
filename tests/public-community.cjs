const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function run() {
  const base = new URL(process.argv[2]);
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const sitemap = await (await page.request.get(new URL('/sitemap.xml', base).href)).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]).pathname);
    const external = new Set(['www.facebook.com','www.instagram.com','x.com','www.google.com']);
    const links = new Set();
    for (const path of [...paths, '/account/', '/pay/']) {
      const response = await page.goto(new URL(path, base).href);
      assert.equal(response.status(), 200, path);
      assert.equal(new URL(page.url()).origin, base.origin);
      for (const href of await page.locator('a[href]').evaluateAll(nodes=>nodes.map(node=>node.href))) {
        const url = new URL(href);
        if (url.protocol !== 'https:') continue;
        if (url.origin === base.origin) links.add(url.pathname);
        else assert.ok(external.has(url.hostname), path + ' unexpectedly links to ' + url.hostname);
      }
    }
    for(const path of links) assert.equal((await page.request.get(new URL(path,base).href)).status(), 200, path);
    await page.goto(base.href);
    await page.getByRole('button',{name:'Ask Astro AI'}).click();
    await page.getByText('How do I create an account?',{exact:true}).click();
    assert.ok(await page.getByRole('link',{name:'Create an account →'}).isVisible());
    await page.getByRole('button',{name:'Close chat'}).click();
    await page.goto(new URL('/hi/',base).href);
    await page.getByRole('button',{name:'ज्योतिष एआई से पूछें'}).click();
    await page.getByLabel('वेबसाइट या वैदिक ज्योतिष के बारे में पूछें').fill('ईमेल सत्यापित कैसे करें?');
    await page.getByRole('button',{name:'भेजें', exact:true}).click();
    await page.getByText('अपना प्रश्न Gemini को भेजने के लिए सहमति दें।',{exact:true}).waitFor();
    await page.getByRole('button',{name:'चैट बंद करें'}).click();
    assert.equal(await page.locator('.social-links a').count(),3);
    await page.getByRole('link',{name:'अपनी प्रतिक्रिया दें'}).click();
    await page.getByRole('heading',{name:'ग्राहक प्रतिक्रिया'}).waitFor();
    assert.equal(new URL(page.url()).origin,base.origin);
    assert.ok(await page.getByLabel('ईमेल पता',{exact:true}).isVisible());

    const anonymous = await page.request.post(new URL('/api/feedback',base).href,{data:{action:'queue'}});
    assert.equal(anonymous.status(),401);
    const publicList = await page.request.get(new URL('/api/feedback',base).href);
    assert.equal(publicList.status(),200);
    assert.ok(Array.isArray((await publicList.json()).testimonials));

    let submitted;
    const reviewed = [];
    await page.route('**/firebase-auth.js',route=>route.fulfill({contentType:'text/javascript',body:`
      const user = {uid:'preview-account',emailVerified:true,getIdToken:async()=> 'test-only',reload:async()=>{}};
      firebase.auth=()=>({currentUser:user,onAuthStateChanged(cb){queueMicrotask(()=>cb(user));}});
    `}));
    await page.route('**/customerApi', route=>route.fulfill({json:{profile:{},bookings:[],reports:[],payments:[]}}));
    await page.route('**/api/feedback',route=>{
      const req=route.request();
      if(req.method()==='GET') return route.fulfill({json:{testimonials:reviewed}});
      const body=req.postDataJSON();
      if(body.action==='submit'){submitted=body;return route.fulfill({json:{received:true}});}
      if(body.action==='queue')return route.fulfill({json:{items:[{...submitted,id:'preview',consent:true}]}});
      if(body.action==='approve'){reviewed.push({name:submitted.name,message:submitted.message});return route.fulfill({json:{reviewed:true}});}
      return route.fulfill({status:400,json:{error:'invalid-input'}});
    });
    await page.goto(new URL('/account/#feedback',base).href);
    await page.getByLabel('Your feedback',{exact:true}).fill('A review used only in an intercepted browser test.');
    await page.getByText('The office may publish this text and display name after review.',{exact:true}).click();
    await page.getByRole('button',{name:'Submit feedback'}).click();
    await page.getByText('Feedback received and sent to the office for review.').waitFor();
    assert.equal(submitted.consent,true);
    await page.goto(base.href);
    await page.getByText('Approved testimonials will appear here.').waitFor();
    await page.goto(new URL('/account/#feedback-review',base).href);
    page.once('dialog',dialog => dialog.accept());
    await page.getByRole('button',{name:'Approve and publish'}).click();
    await page.getByText('Review saved.').waitFor();
    await page.goto(base.href);
    await page.locator('#testimonial-list blockquote').waitFor();
    assert.equal(await page.locator('#testimonial-list blockquote').textContent(),submitted.message);
    assert.deepEqual(errors,[]);
    console.log('Audited '+paths.length+' public pages and '+links.size+' internal paths. Chat, social links, live feedback API and simulated submission/approval passed.');
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
