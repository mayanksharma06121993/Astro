const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function run() {
  const base = process.argv[2] || 'https://astrology-automation.web.app/';
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let submitted;
    await page.route('**/firebase-auth.js', route => route.fulfill({contentType:'text/javascript',body:`
      const listeners = [];
      const auth = {
        currentUser: null,
        onAuthStateChanged(listener) {
          listeners.push(listener);
          queueMicrotask(() => listener(this.currentUser));
        },
        async signInWithEmailAndPassword() {
          this.currentUser = {
            uid: 'test', emailVerified: false, email: 'example@example.com',
            getIdToken: async () => 'test-only',
            async reload() { this.emailVerified = !!window.mockVerified; },
            async sendEmailVerification() { window.mockVerificationLanguage = auth.languageCode; }
          };
          for (const listener of listeners) listener(this.currentUser);
        },
        async sendPasswordResetEmail() { window.mockResetLanguage = this.languageCode; }
      };
      firebase.auth = () => auth;
    `}));
    await page.route('**/customerApi', route => {
      const body = route.request().postDataJSON();
      if (body.action === 'book') submitted = body.booking;
      const json = body.action === 'book' ? { id: 'test-booking-123456789012' } : body.action === 'profile' ? { profile: {} } : { bookings: submitted ? [{serviceType:'Match Making',status:'Pending',paymentStatus:'Pending'}] : [], reports: [], payments: [] };
      return route.fulfill({ json });
    });
    await page.route('**/portalInboxApi', route => route.fulfill({json: route.request().postDataJSON().action === 'preferences' ? {preferences:{language:'hi'}} : { items: [] }}));
    await page.goto(new URL((process.env.PUBLIC_CUSTOMER ? 'account/' : 'welcome.html') + '?lang=hi#book/matchmaking/matchmaking', base).href);
    await page.locator('#bookingForm').waitFor({state:'visible'});
    const draft = page.locator('[name=clientName]');
    await draft.fill('Test draft');
    await page.locator('#bookingForm').evaluate(form => form.dispatchEvent(new Event('submit',{cancelable:true})));
    await page.getByRole('heading',{name:'मेरा खाता'}).waitFor();
    await page.getByLabel('ईमेल पता',{exact:true}).fill('example@example.com');
    await page.locator('#resetPassword').click();
    assert.equal(await page.evaluate(() => window.mockResetLanguage),'hi');
    await page.locator('[data-auth=signup]').click();
    assert.equal(await page.locator('#authSubmit').innerText(),'खाता बनाएँ');
    await page.locator('[data-auth=login]').click();
    await page.getByLabel('पासवर्ड',{exact:true}).fill('test-password');
    await page.locator('#authSubmit').click();
    await page.getByText('बुकिंग से पहले अपना ईमेल सत्यापित करें।',{exact:true}).waitFor();
    await page.getByRole('button',{name:'सत्यापन ईमेल भेजें'}).click();
    await page.getByText(/सत्यापन ईमेल भेज दिया गया है/).waitFor();
    assert.equal(await page.evaluate(() => window.mockVerificationLanguage),'hi');
    await page.evaluate(() => { window.mockVerified = true; });
    await page.getByRole('button',{name:'मैंने सत्यापन कर लिया है'}).click();
    await page.locator('#bookingForm').waitFor({state:'visible'});
    assert.equal(await page.locator('#bookingView').getAttribute('lang'),'hi');
    assert.equal(await page.locator('#serviceSelect').inputValue(),'matchmaking');
    assert.equal(await draft.inputValue(),'Test draft');
    await page.locator('#bookingForm').evaluate(form => form.dispatchEvent(new Event('submit',{cancelable:true})));
    await page.getByText(/अनुरोध प्राप्त हुआ/).waitFor();
    assert.equal(submitted.serviceMode,'matchmaking');
    await page.getByRole('heading',{name:'कुंडली मिलान'}).waitFor();
    await page.getByRole('tab',{name:'प्रोफ़ाइल'}).click();
    await page.locator('#profileForm').getByLabel('पूरा नाम',{exact:true}).fill('Profile draft');
    await page.locator('#accountLanguage').click();
    assert.equal(await page.locator('#profileForm').getByLabel('Full name',{exact:true}).inputValue(),'Profile draft');
    await page.locator('#accountLanguage').click();
    await page.getByRole('tab',{name:'इनबॉक्स'}).click();
    await page.getByText('अभी कोई सूचना नहीं है।',{exact:true}).waitFor();
    await page.locator('#accountLanguage').click();
    await page.getByText('No updates yet.',{exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Hindi sign-in, reset and verification locale, booking draft and confirmation, account, profile language toggle and inbox passed against mocked services.');
  } finally {
    await browser.close();
  }
}
run().catch(error => {console.error(error);process.exitCode=1;});
