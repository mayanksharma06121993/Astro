const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('console', message => { if (/Content Security Policy/i.test(message.text())) errors.push(message.text().split('?')[0]); });
    const authEndpoint = /\/identitytoolkit\/v3\/relyingparty\/verifyPassword/;
    await page.route(authEndpoint, route => route.fulfill({status:400,json:{error:{message:'INVALID_LOGIN_CREDENTIALS'}}}));
    await page.goto(new URL('account/?lang=hi',process.argv[2]).href);
    await page.getByLabel('ईमेल पता',{exact:true}).fill('example@example.com');
    await page.getByLabel('पासवर्ड',{exact:true}).fill('test-only-password');
    const response = page.waitForResponse(authEndpoint,{timeout:8000});
    await page.locator('#authSubmit').click();
    assert.equal((await response).status(),400);
    assert.deepEqual(errors,[]);
    console.log('The real Firebase Auth SDK reached its intercepted sign-in endpoint under production CSP.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
