const fs = require('node:fs');
const path = require('node:path');

module.exports = function buildCustomerAssets(root) {
  const portalSource = path.join(__dirname, '../public');
  const read = name => fs.readFileSync(path.join(portalSource, name), 'utf8');
  const copy = (name, output) => fs.copyFileSync(path.join(portalSource, name), path.join(root, output));
  const save = (output, content) => fs.writeFileSync(path.join(root, output), content);
  const welcome = read('welcome.html');
  const accountStart = welcome.indexOf('<section class="workspace');
  const accountEnd = welcome.indexOf('</main>', accountStart);
  if (accountStart === -1 || accountEnd === -1) throw Error('Customer account markup missing');
  const account = '<div id="homeView" hidden></div>' + welcome.slice(accountStart, accountEnd)
    .replace(/<p><a class="text-link" href="guidance.html">[^<]+<\/a><\/p>/, '')
    .replace('src="assets/bharat-patni-mark.svg"', 'src="/assets/brand-symbol.webp"')
    + '<section id="community-account" class="section" hidden></section>'
    + '<div id="status" role="status" aria-live="polite" hidden></div>';
  for (const name of ['customer-locale','customer-catalog','customer-inbox']) copy('js/'+name+'.js','assets/'+name+'.js');
  copy('css/customer-inbox.css','assets/customer-inbox.css');
  const customerSource = read('js/customer.js');
  const customer = customerSource
    .replace("const active = view === 'account' ?", "const active = ['account','feedback','feedback-review'].includes(view) ?")
    .replace("view === 'account' && service === 'inbox') { state.tab = 'inbox'; document.querySelectorAll('[data-tab]').forEach(item => item.setAttribute('aria-selected', String(item.dataset.tab === 'inbox')))", "view === 'account' && ['bookings','reports','payments','profile','inbox'].includes(service)) { state.tab = service; document.querySelectorAll('[data-tab]').forEach(item => item.setAttribute('aria-selected', String(item.dataset.tab === service)))")
    .replace("location.hash.slice(1).split('/')", "(location.hash.slice(1) || 'account').split('/')")
    .replace("    $('status').lang = bookingLanguage;", "    document.documentElement.lang = bookingLanguage;\n    for (const link of document.querySelectorAll('.header a[href^=\"/\"], footer a[href^=\"/\"]')) {\n      if (link.classList.contains('language')) continue;\n      const url = new URL(link.href);\n      const pathname = url.pathname.replace(/^\\/hi(?=\\/)/, '');\n      if (pathname === '/account/') {\n        if (bookingLanguage === 'hi') url.searchParams.set('lang','hi');\n        else url.searchParams.delete('lang');\n      } else url.pathname = bookingText(pathname, '/hi' + pathname);\n      link.href = url.pathname + url.search + url.hash;\n    }\n    $('status').lang = bookingLanguage;")
    .replace("$('accountLanguage')?.addEventListener('click', switchLanguage);", "$('accountLanguage')?.addEventListener('click', switchLanguage);\n  document.querySelector('.nav-actions .language')?.addEventListener('click', event => { event.preventDefault(); switchLanguage(); });")
    .replace("    const toggle = $('accountLanguage');", "    const languageLink = document.querySelector('.nav-actions .language');\n    languageLink.textContent = bookingText('हिन्दी','English');\n    languageLink.lang = bookingText('hi','en');\n    const toggle = $('accountLanguage');")
    .replace("window.location.assign(result.url); } catch (error)", "if (state.tab === 'payments' && ['astrology-automation.web.app','app.bharatpatni.com','www.bharatpatni.com'].includes(url.hostname) && url.pathname === '/payment.html') {\n        window.location.assign('/pay/' + url.search);\n      } else window.location.assign(result.url); } catch (error)");
  save('assets/customer-account.js', customer);
  save('portal-sw.js', read('portal-sw.js').replaceAll('/welcome.html','/account/'));
  copy('assets/payment-idfc.jpeg','assets/payment-idfc.jpeg');
  copy('assets/payment-kotak.jpeg','assets/payment-kotak.jpeg');
  const paymentSource = read('payment.html');
  const payment = paymentSource.match(/<body>\s*<main class="shell">\s*<section class="card">([\s\S]+?)<\/section>/)?.[1]
    ?.replace('Bharat Patni Astrologer</h1>', 'Consultation payment</h1>');
  const code = paymentSource.match(/<script>\s*(firebase\.initializeApp[\s\S]+?)<\/script>/)?.[1];
  if (!payment || !code) throw Error('Payment layout or logic missing');
  save('assets/customer-payment.js', code
    .replaceAll('image:"assets/', 'image:"/assets/')
    .replaceAll('onclick="window.print()"', 'data-print')
    .replaceAll(/onclick="copyText\('([^']+)'\)"/g, 'data-copy="$1"')
    + '\nbody.addEventListener("click", event => {\n  const button = event.target.closest("button");\n  if (button?.hasAttribute("data-print")) window.print();\n  if (button?.dataset.copy) copyText(button.dataset.copy);\n});\n');
  return { account, payment: '<section class="section payment-shell">'+payment+'</section>' };
};
