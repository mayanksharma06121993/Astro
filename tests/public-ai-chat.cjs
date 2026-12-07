const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function run() {
  const base = new URL(process.argv[2]);
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    let language;
    const requests = [];
    await page.route('**/api/site-chat', route => {
      const req = route.request();
      assert.equal(req.headers().authorization,undefined);
      const body = req.postDataJSON();
      assert.match(body.visitorId,/^[a-f0-9-]{36}$/i);
      requests.push(body);
      return route.fulfill({ json: { answer: language === 'hi' ? 'वैदिक ज्योतिष में ये अलग अवधारणाएँ हैं।' : 'They describe different parts of a Vedic chart.' } });
    });
    for (language of ['en','hi']) {
      const hi = language === 'hi';
      await page.goto(new URL(hi ? '/hi/' : '/',base).href);
      await page.getByRole('button',{name:hi ? 'ज्योतिष एआई से पूछें' : 'Ask Astro AI'}).click();
      const field = page.getByLabel(hi ? 'वेबसाइट या वैदिक ज्योतिष के बारे में पूछें' : 'Ask about the site or Vedic astrology');
      const send = page.getByRole('button',{name:hi ? 'भेजें' : 'Send',exact:true});
      const consent = page.getByRole('checkbox',{name:/Google Gemini/});
      await field.fill(hi ? 'राशि और नक्षत्र में क्या अंतर है?' : 'How do a Rashi and a Nakshatra differ?');
      await send.click();
      await page.getByText(hi ? 'अपना प्रश्न Gemini को भेजने के लिए सहमति दें।' : 'Check the consent box to send your question to Gemini.').waitFor();
      assert.equal(requests.length,hi ? 2 : 0);
      await consent.check();
      await send.click();
      const reply = page.getByText(hi ? 'एआई का उत्तर' : 'AI reply',{exact:true});
      await reply.first().waitFor();
      assert.equal(requests.at(-1).language,language);
      assert.equal(requests.at(-1).history.length,0);
      await field.fill(hi ? 'एक उदाहरण दें।' : 'Give me an example.');
      await send.click();
      await reply.nth(1).waitFor();
      assert.equal(requests.at(-1).history.length,2);
      assert.equal(requests.at(-1).consent,true);
    }
    assert.equal(new Set(requests.map(request=>request.visitorId)).size,1);
    assert.equal(await page.evaluate(()=>typeof window.firebase),'undefined');
    console.log('Guest Hindi/English chat, consent, session quotas and follow-up context passed.');
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
