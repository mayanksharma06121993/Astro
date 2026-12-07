const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function run() {
  const base = process.argv[2] || 'https://astrology-automation.web.app/';
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    for (const [mode, partner] of [['horoscope',false],['matchmaking',true],['muhurt',false],['consultation',false]]) {
      await page.goto(new URL((process.env.PUBLIC_CUSTOMER ? 'account/' : 'welcome.html') + '?lang=hi#book/'+mode,base).href);
      await page.locator('#authPanel').waitFor({state:'attached'});
      await page.locator('#bookingForm').waitFor({state:'visible'});
      await page.waitForFunction(() => document.getElementById('signOut').hidden && !!window.firebase?.auth());
      assert.equal(await page.locator('#serviceSelect').inputValue(),mode);
      assert.equal(await page.locator('#partnerFields').isVisible(),partner);
      assert.equal(await page.locator('#bookingView').getAttribute('lang'),'hi');
      assert.ok(await page.locator('#bookingForm').getByLabel('जन्म तिथि',{exact:true}).first().isVisible());
      assert.match(await page.locator('#bookingSubmit').textContent(),/अनुरोध भेजें/);
    }
    const person = page.locator('[name=clientName]');
    await person.fill('Booking test');
    await page.locator('#serviceSelect').selectOption('matchmaking');
    assert.match(page.url(),/#book\/matchmaking$/);
    await page.locator('#bookingLanguage').click();
    assert.equal(await page.locator('#bookingView').getAttribute('lang'),'en');
    assert.equal(await page.locator('#serviceSelect').inputValue(),'matchmaking');
    assert.equal(await person.inputValue(),'Booking test');
    await page.waitForFunction(() => document.querySelector('#bookingView').getAttribute('lang') === 'en');
    await page.reload();
    await page.locator('#bookingForm').waitFor({state:'visible'});
    assert.equal(await page.locator('#serviceSelect').inputValue(),'matchmaking');
    assert.equal(await page.locator('#partnerFields').isVisible(),true);
    console.log('All four services retained their selection. Hindi and English toggled without losing the form draft.');
  } finally {
    await browser.close();
  }
}
run().catch(error => {console.error(error);process.exitCode=1;});
