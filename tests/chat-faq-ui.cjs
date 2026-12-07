const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const url=process.argv[2];
 const output=process.argv[3];
 const browser=await chromium.launch({channel:'chrome'});
 try{
  if(output)fs.mkdirSync(output,{recursive:true});
  for(const [width,lang] of [[320,'hi'],[390,'hi'],[1440,'en']]){
    const page=await browser.newPage({viewport:{width,height:width===1440?900:780},reducedMotion:'reduce'});
    await page.goto(new URL(lang==='hi'?'hi/':'',url).href);
    const trigger=page.getByRole('button',{name:lang==='hi'?'ज्योतिष एआई से पूछें':'Ask Astro AI'});
    assert.ok(await trigger.isVisible());
    const box=await trigger.boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=width);
    if(output && width===1440)await page.screenshot({path:output+'/chat-launcher-desktop.png'});
    await trigger.click();
    assert.equal(await trigger.getAttribute('aria-expanded'),'true');
    const panel=page.getByRole('dialog');
    assert.equal(await panel.locator('.help-faq-item').count(),6);
    await panel.getByText(lang==='hi'?'परामर्श कैसे बुक करूँ?':'How do I book a consultation?',{exact:true}).click();
    const link=panel.getByRole('link',{name:lang==='hi'?'परामर्श बुक करें →':'Book a consultation →'});
    assert.equal(await link.getAttribute('href'),lang==='hi'?'/hi/consultation/':'/consultation/');
    if(output && width===390)await page.screenshot({path:output+'/chat-faq-mobile.png'});
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    await page.waitForFunction(() => document.querySelector('.help-launcher').getAttribute('aria-expanded') === 'false');
    assert.ok(await trigger.evaluate(e=>e===document.activeElement));
    await page.close();
  }
  console.log('Launcher, bilingual FAQs, consultation URLs and keyboard focus passed at 320, 390 and 1440px.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
