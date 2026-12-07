const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

(async () => {
  const base = new URL(process.argv[2]);
  const output = process.argv[3];
  if (output) fs.mkdirSync(output,{recursive:true});
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const desktop = await browser.newPage({viewport:{width:1440,height:900}});
    await desktop.goto(base.href);
    const grid = desktop.locator('.zodiac-grid');
    await grid.scrollIntoViewIfNeeded();
    assert.equal(await grid.locator('.rashi-icon svg path').count(),12);
    assert.equal(new Set(await grid.locator('svg path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d')))).size,12);
    const buttons = grid.locator('button');
    for (let index=0;index<12;index++){
      const button=buttons.nth(index);
      await button.hover();
      const panel=desktop.locator('#rashi-detail-'+index);
      await panel.waitFor();
      assert.equal(await button.getAttribute('aria-expanded'),'true');
      assert.equal(await panel.locator('dt').count(),3);
      assert.equal(await desktop.locator('.rashi-popup:visible').count(),1);
    }
    if (output) await desktop.screenshot({path:output+'/rashi-desktop.png'});
    await desktop.keyboard.press('Escape');
    assert.equal(await desktop.locator('.rashi-popup:visible').count(),0);
    await buttons.first().evaluate(button=>button.focus());
    await desktop.keyboard.press('Tab');
    await desktop.locator('#rashi-detail-1').waitFor();
    await desktop.keyboard.press('Escape');
    assert.equal(await desktop.locator('.rashi-popup:visible').count(),0);
    const services=await desktop.goto(new URL('services/',base).href);
    assert.equal(services.status(),200);
    const artwork=await desktop.locator('.service-card svg path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d')));
    assert.equal(new Set(artwork).size,8);
    if(output)await desktop.screenshot({path:output+'/service-icons.png'});
    await desktop.locator('.service-card').first().click();
    assert.ok(await desktop.locator('.service-emblem svg').isVisible());
    for(const width of [320,390]){
      const phone=await browser.newPage({viewport:{width,height:820},hasTouch:true,isMobile:true});
      await phone.goto(new URL('hi/',base).href);
      const cards=phone.locator('.zodiac-grid button');
      for(const index of [0,1,2,9,10,11]){
        await cards.nth(index).tap();
        const panel=phone.locator('#rashi-detail-'+index);
        await panel.waitFor();
        const box=await panel.boundingBox();
        assert.ok(box.x>=0 && box.x+box.width<=width+1, 'Popover overflow at '+width+' '+index);
        assert.match(await panel.textContent(),/प्रतीक.*तत्व.*स्वामी/);
        if(output && width===390 && index===1)await phone.screenshot({path:output+'/rashi-mobile.png'});
        await cards.nth(index).tap();
        await panel.waitFor({state:'hidden'});
      }
      await phone.close();
    }
    console.log('All 12 illustrated Rashi popups, keyboard and touch controls, and eight service icons verified.');
  }finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
