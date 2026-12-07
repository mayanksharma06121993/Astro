const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
 const [publicBase,officeBase,output]=process.argv.slice(2);
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(new URL('#zodiac',publicBase).href);
  for(let i=0;i<12;i++){
    const button=page.locator('[data-sign]').nth(i);
    await button.hover();
    const read=page.locator('.rashi-popup:visible').getByRole('link',{name:'Read more'});
    const href=await read.getAttribute('href');
    assert.match(href,/^\/rashi\/[a-z]+\/$/);
    for (const prefix of ['', '/hi']) {
      const response=await page.request.get(new URL(prefix+href,publicBase).href);
      assert.equal(response.status(),200);
      assert.match(await response.text(),prefix?/स्वभाव.*मुख्य शक्तियाँ.*पारंपरिक विशेषताएँ/:/Swabhav.*Strengths.*Traditional traits/);
    }
  }
  await page.locator('[data-sign]').last().hover();
  await page.locator('.rashi-popup:visible').getByRole('link',{name:'Read more'}).click();
  await page.waitForURL('**/rashi/pisces/');
  await page.getByRole('heading',{name:'Swabhav'}).waitFor();

  let received, blog, published=false;
  await page.route('**/api/website*',route=>{
    if(route.request().method()==='POST'){
      received=route.request().postDataJSON();
      return route.fulfill({json:{reference:'TEST1234'}});
    }
    const slug=new URL(route.request().url()).searchParams.get('slug');
    return route.fulfill({json:slug?{post:blog}:{posts:published?[blog]:[]}});
  });
  await page.goto(new URL('contact/',publicBase).href);
  if(output){
    require('node:fs').mkdirSync(output,{recursive:true});
    await page.screenshot({path:output+'/contact.png'});
  }
  assert.equal(await page.locator('a[href^="tel:"]').count(),0);
  await page.getByRole('link',{name:'Call Bharat Patni'}).click();
  await page.waitForURL('**/contact/?type=callback#contact-form');
  const contact=page.locator('#contact-form');
  await contact.getByRole('button',{name:'Continue'}).click();
  assert.ok(await contact.getByLabel('Full name').isVisible());
  await contact.getByLabel('Full name').fill('QA Customer');
  await contact.getByLabel('Email address').fill('qa@example.invalid');
  await contact.getByLabel('Phone number').fill('+91 90000 00000');
  await contact.getByRole('button',{name:'Continue'}).click();
  assert.equal(await contact.locator('[name=kind]').inputValue(),'callback');
  await contact.getByLabel(/Preferred callback time/).fill('Weekday lunchtime');
  await contact.getByText('The office may contact me about this request.',{exact:true}).click();
  await contact.getByRole('button',{name:'Send request'}).click();
  await contact.getByText(/Request received.*TEST1234/).waitFor();
  assert.equal(received.kind,'callback');
  assert.equal(received.confirm,true);

  const dashboard = await page.request.get(new URL('dashboard.html',officeBase).href);
  const dashboardHtml = await dashboard.text();
  assert.match(dashboardHtml, /id="website-management"[^>]*showSection/);
  assert.match(dashboardHtml, /id="quick-website-management"[^>]*showSection/);
  assert.match(dashboardHtml, /id="website-management-panel"[^>]*>.*src="\/website-desk-panel\.html"/);
  const legacy = await page.request.get(new URL('website.html',officeBase).href);
  assert.match(await legacy.text(), /dashboard\.html#website-management-panel/);
  await page.route(new URL('dashboard.html',officeBase).href, route=>route.fulfill({
    contentType:'text/html',
    body:'<iframe title="Website Management tools" src="/website-desk-panel.html"></iframe>'
  }));
  await page.route('**/firebase-auth.js',route=>route.fulfill({contentType:'text/javascript',body:`
    const u={uid:'test-office',getIdToken:async()=> 'test-only'};
    firebase.auth=()=>({currentUser:u,onAuthStateChanged(cb){queueMicrotask(()=>cb(u));}});
  `}));
  let disposition=false, approved=false;
  await page.route('**/websiteDesk',route=>{
    const body=route.request().postDataJSON();
    const replies={
      staff:()=>({authorized:true}),
      enquiries:()=>({items:disposition?[]:[{...received,id:'mock-request-TEST1234',status:'new'}]}),
      updateEnquiry:()=>{disposition=body.status==='closed';return {saved:true};},
      blogs:()=>({posts:blog?[blog]:[]}),
      saveBlog:()=>{published=body.status==='published';blog={...body,version:body.version+1,publishedAt:new Date().toISOString()};return {version:blog.version};},
      queue:()=>({items:approved?[]:[{id:'test-feedback',name:'QA Reviewer',message:'Test testimonial',consent:true}]}),
      approve:()=>{approved=true;return {reviewed:true};}
    };
    return route.fulfill({json:replies[body.action]()});
  });
  await page.goto(new URL('website.html',officeBase).href);
  const desk=page.frameLocator('iframe[title="Website Management tools"]');
  const row=desk.getByText(/Callback · QA Customer/);
  await row.click();
  assert.ok(await desk.getByText('+91 90000 00000',{exact:true}).isVisible());
  await desk.getByLabel('Request status').selectOption('closed');
  await desk.getByRole('button',{name:'Save request update'}).click();
  await desk.getByText('Request updated.').waitFor();
  await desk.getByRole('button',{name:'Blog posts'}).click();
  await desk.getByRole('button',{name:'New article'}).click();
  await desk.getByLabel('Title',{exact:true}).first().fill('Testing the blog workspace');
  await desk.getByLabel('Article text',{exact:true}).first().fill('This text should appear only after the article has been published.');
  await desk.getByRole('button',{name:'Save draft'}).click();
  await desk.getByText('Draft saved.').waitFor();
  assert.equal(published,false);
  await desk.getByRole('button',{name:'Edit article'}).click();
  page.once('dialog',dialog=>dialog.accept());
  await desk.getByRole('button',{name:'Publish article'}).click();
  await desk.getByText('Article published.').waitFor();
  assert.equal(published,true);
  await desk.getByRole('button',{name:'Testimonials'}).click();
  if(output)await page.screenshot({path:output+'/website-desk.png'});
  page.once('dialog',dialog=>dialog.accept());
  await desk.getByRole('button',{name:'Approve and publish'}).click();
  await desk.getByText('Review saved.').waitFor();
  await page.goto(new URL('blog/',publicBase).href);
  await page.getByRole('link',{name:'Testing the blog workspace'}).click();
  await page.getByText('This text should appear only after the article has been published.').waitFor();
  assert.deepEqual(errors,[]);
  console.log('24 Rashi readings, guest callback form, office queue, blog draft and publication, and testimonial review passed.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
