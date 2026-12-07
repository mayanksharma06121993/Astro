const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const [base, output] = process.argv.slice(2);
if (!base) throw Error('Pass a Firebase preview URL or production origin.');
const widthList = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
const rashiNames = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
const routes = [
  'blog/', ...rashiNames.map(name=>'rashi/'+name+'/'),
  '', 'about/', 'services/', 'services/birth-chart-reading/', 'services/match-making/',
  'services/muhurt/', 'services/birth-time-suggestion/', 'services/personal-consultation/',
  'services/marriage-relationship/', 'services/critical-illness-support/', 'services/child-birth-time-enquiry/', 'account/',
  'consultation/', 'payments/', 'contact/', 'privacy/', 'terms/', 'disclaimer/', 'refunds/', 'cookies/'
];

async function checks() {
  const browser = await chromium.launch({ channel: process.env.PUBLIC_BROWSER || 'chrome', headless: true });
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const scriptErrors = [];
  page.on('pageerror', error => scriptErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /Content Security Policy/.test(message.text())) scriptErrors.push(message.text());
  });
  try {
    for (const locale of ['', 'hi/']) {
      for (const route of routes) {
        if (route === 'account/') continue;
        const response = await page.goto(new URL(locale + route, base).href);
        assert.equal(response.status(), 200, locale + route);
        assert.ok(await page.locator('h1').isVisible(), locale + route);
        assert.equal(await page.locator('html').getAttribute('lang'), locale ? 'hi' : 'en');
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://www.bharatpatni.com/' + locale + route);
        const links = await page.locator('a[href^="/"]').evaluateAll(elements => elements.map(element => element.getAttribute('href')));
        for (const link of links) {
          const pathname = new URL(link, base).pathname;
          assert.ok(routes.some(route => pathname === '/' + route || pathname === '/hi/' + route), link);
        }
      }
    }
    for (const width of widthList) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['', 'hi/', 'services/', 'consultation/', 'contact/']) {
        await page.goto(new URL(route, base).href);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ' ' + route);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base);
    await page.locator('.menu > summary').click();
    assert.ok(await page.locator('.menu nav').isVisible());
    await page.locator('.menu .service-menu > summary').click();
    assert.ok(await page.locator('.menu .service-menu').getByRole('link', { name: 'Birth Time Rectification' }).isVisible());
    await page.getByRole('button', { name: 'Aries Mesh' }).click();
    await page.getByRole('region',{name:'Mesh Aries'}).waitFor();
    assert.match(await page.getByRole('region',{name:'Mesh Aries'}).textContent(), /Fire.*Mars/);
    assert.equal(await page.locator('.rim').evaluate(node => getComputedStyle(node).animationName), 'none');
    await page.locator('.language').click();
    assert.equal(await page.locator('html').getAttribute('lang'), 'hi');
    await page.goto(new URL('consultation/?service=match-making', base).href);
    await page.waitForFunction(() => document.querySelector('#booking-portal').href.endsWith('#book/matchmaking/matchmaking'));
    assert.match(await page.locator('#portal-label').textContent(), /Match Making/);
    assert.equal(await page.locator('[data-booking-service][data-selected]').getAttribute('data-booking-service'), 'match-making');
    await page.locator('#booking-portal').click();
    await page.waitForURL(new URL('account/#book/matchmaking/matchmaking',base).href);
    await page.locator('#bookingForm').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#serviceSelect').inputValue(), 'matchmaking');
    assert.equal(await page.locator('#partnerFields').isVisible(), true);
    await page.goto(new URL('hi/consultation/?service=muhurt', base).href);
    await page.waitForFunction(() => document.querySelector('#booking-portal').href.endsWith('?lang=hi#book/muhurt/muhurat'));
    await page.locator('#booking-portal').click();
    await page.waitForURL(new URL('account/?lang=hi#book/muhurt/muhurat',base).href);
    await page.locator('#bookingForm').waitFor({state:'visible'});
    assert.equal(await page.locator('#bookingView').getAttribute('lang'), 'hi');
    assert.equal(await page.locator('#serviceSelect').inputValue(), 'muhurt');
    await page.goto(new URL('payments/', base).href);
    await page.getByRole('link', { name: /Open customer account/ }).click();
    await page.waitForURL(new URL('account/#account',base).href);
    await page.locator('#authForm').waitFor({ state: 'visible' });
    await page.goto(new URL('contact/', base).href);
    assert.equal(await page.locator('#contact-form').evaluate(form => form.checkValidity()), false);
    assert.equal(await page.locator('iframe').count(), 0);
    await page.route('https://maps.google.com/**', route => route.fulfill({ body: 'Map stub for browser test' }));
    await page.locator('.map summary').click();
    await page.locator('.map iframe').waitFor();
    assert.match(await page.locator('.map iframe').getAttribute('src'), /^https:\/\/maps\.google\.com/);
    assert.equal((await page.goto(new URL('does-not-exist/', base).href)).status(), 404);
    assert.deepEqual(scriptErrors, []);
    if (output) {
      fs.mkdirSync(output, { recursive: true });
      await page.setViewportSize({ width: 1440, height: 950 });
      for (const [name, route] of [['desktop-home',''],['about','about/'],['services','services/'],['consultation','consultation/'],['contact','contact/']]) {
        await page.goto(new URL(route, base).href);
        await page.screenshot({ path: path.join(output, name + '.png'), fullPage: name !== 'desktop-home' });
      }
      await page.goto(base);
      await page.locator('.hero-art').screenshot({ path: path.join(output,'celestial-wheel.png') });
      const mobile = await browser.newPage({ ...devices['iPhone 13'], reducedMotion:'reduce' });
      await mobile.goto(base);
      await mobile.screenshot({ path: path.join(output,'mobile-home.png') });
      await mobile.close();
    }
    console.log('Passed: bilingual routes, responsive layouts, navigation, zodiac, reduced motion, portal handoffs, contact and 404.');
  } finally {
    await browser.close();
  }
}

checks().catch(error => { console.error(error); process.exitCode = 1; });
