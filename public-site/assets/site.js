const cosmos = document.querySelector('.cosmos');
if (cosmos && matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference) and (update: fast)').matches) {
  const hero = cosmos.closest('.hero-art');
  hero.addEventListener('pointermove', event => {
    const bounds = hero.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    cosmos.style.setProperty('--rx', (18 - y * 24) + 'deg');
    cosmos.style.setProperty('--ry', (x * 35 - 25) + 'deg');
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    cosmos.style.removeProperty('--rx');
    cosmos.style.removeProperty('--ry');
  });
}
if (cosmos && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    cosmos.classList.toggle('paused', !entry.isIntersecting);
  }).observe(cosmos);
}
const signButtons = document.querySelectorAll('[data-sign]');
if (signButtons.length) {
  let activeSign;
  let pinnedSign;
  const panelFor = button => document.getElementById(button.getAttribute('aria-controls'));

  function showSign(button) {
    if (activeSign && activeSign !== button) {
      activeSign.setAttribute('aria-expanded', 'false');
      panelFor(activeSign).hidden = true;
    }
    if (pinnedSign !== button) pinnedSign = undefined;
    if (activeSign === button) return;
    activeSign = button;
    if (!button) return;
    const panel = panelFor(button);
    button.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    panel.removeAttribute('data-above');
    if (panel.getBoundingClientRect().bottom > innerHeight - 75 && button.getBoundingClientRect().top > panel.offsetHeight + 12) {
      panel.setAttribute('data-above', '');
    }
  }
  for (const button of signButtons) {
    const card = button.closest('.zodiac-card');
    card.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') showSign(button);
    });
    card.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && activeSign === button && pinnedSign !== button && !card.contains(document.activeElement)) showSign();
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) showSign(button);
    });
    card.addEventListener('focusout', event => {
      if (activeSign === button && !card.contains(event.relatedTarget)) showSign();
    });
    button.addEventListener('click', () => {
      if (pinnedSign === button) showSign();
      else {
        showSign(button);
        pinnedSign = button;
      }
    });
  }
  document.addEventListener('pointerdown', event => {
    if (activeSign && !activeSign.closest('.zodiac-card').contains(event.target)) showSign();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeSign) showSign();
  });
}
const booking = document.querySelector('#booking-portal');
const service = new URLSearchParams(location.search).get('service');
if (booking && service) {
  fetch('/assets/booking-services.json').then(response => response.ok ? response.json() : null)
    .then(links => {
      if (!links || !Object.hasOwn(links, service)) return;
      const option = links[service];
      if (!option.url) return;
      const destination = new URL(option.url, location.origin);
      if (document.documentElement.lang === 'hi') destination.searchParams.set('lang', 'hi');
      booking.href = destination.href;
      document.querySelector('#portal-label').textContent += ' · ' + option[document.documentElement.lang];
      const item = [...document.querySelectorAll('[data-booking-service]')]
        .find(element => element.dataset.bookingService === service);
      item?.setAttribute('data-selected', '');
    }).catch(() => {});
}
const mapPanel = document.querySelector('.map');
if (mapPanel) {
  mapPanel.addEventListener('toggle', () => {
    const target = mapPanel.querySelector('[data-map]');
    if (!mapPanel.open || target.firstChild) return;
    const frame = document.createElement('iframe');
    frame.src = target.dataset.map;
    frame.title = target.dataset.mapTitle;
    frame.referrerPolicy = 'no-referrer';
    target.append(frame);
  });
}
const calendar = document.querySelector('#panchang-grid');
if (calendar) {
  const hi = document.documentElement.lang === 'hi';
  const timeZone = 'Asia/Kolkata';
  const now = new Date();
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, year:'numeric', month:'2-digit', day:'2-digit' });
  const displayDate = new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone, weekday:'long', day:'numeric', month:'long', year:'numeric' });
  const date = day.format(now);
  document.querySelector('#panchang-date').textContent = displayDate.format(now);
  fetch('/assets/panchang-' + date.slice(0,4) + '.json')
    .then(response => {
      if (!response.ok) throw Error('Calendar unavailable');
      return response.json();
    }).then(data => {
      const entry = data.entries.find(item => item.isoDate === date);
      if (!entry || data.location !== 'Mumbai, India') throw Error('Date unavailable');
      const fields = [
        ['sunrise','Sunrise','सूर्योदय'], ['tithi','Tithi','तिथि'],
        ['nakshatra','Nakshatra','नक्षत्र'], ['yoga','Yoga','योग'],
        ['karan','Karana','करण'], ['rasi','Moon sign','चंद्र राशि']
      ];
      calendar.replaceChildren(...fields.map(([key,english,hindi])=>{
        const item = document.createElement('article');
        item.className = 'panchang-tile';
        const title = document.createElement('h3');
        title.textContent = hi ? hindi : english;
        item.append(title);
        const periods = Array.isArray(entry[key]) ? entry[key] : [{name:entry[key]}];
        for (const period of periods) {
          const value = document.createElement('strong');
          value.textContent = period.name || '—';
          item.append(value);
          if (period.start && period.end) {
            const time = document.createElement('small');
            time.textContent = period.start + '–' + period.end + ' IST';
            item.append(time);
          }
        }
        return item;
      }));
    }).catch(() => {
      calendar.textContent = hi ? 'कार्यालय के पंचांग में आज की जानकारी उपलब्ध नहीं है।' : 'The office calendar has no entry for today.';
    });
}
const contact = document.querySelector('#contact-form');
if (contact) {
  const hi = document.documentElement.lang === 'hi';
  const copy = (en, hindi) => hi ? hindi : en;
  const fields = contact.elements;
  const first = contact.querySelector('[data-contact-step="1"]');
  const second = contact.querySelector('[data-contact-step="2"]');
  const status = contact.querySelector('[data-contact-status]');
  const send = contact.querySelector('button[type="submit"]');
  const parameters = new URLSearchParams(location.search);
  let id, visitor, step = 1;
  contact.noValidate = true;
  if ([...fields.service.options].some(option => option.value === parameters.get('service'))) fields.service.value = parameters.get('service');
  if (parameters.get('type') === 'callback') fields.kind.value = 'callback';
  function sync() {
    const callback = fields.kind.value === 'callback';
    fields.phone.required = callback;
    fields.message.required = !callback;
    fields.message.minLength = callback ? 0 : 10;
    contact.querySelector('[data-callback-time]').hidden = !callback;
  }
  function go(next) {
    step = next;
    first.hidden = step !== 1;
    second.hidden = step !== 2;
    for (const marker of contact.querySelectorAll('[data-stage]')) {
      if (Number(marker.dataset.stage) === step) marker.setAttribute('aria-current','step');
      else marker.removeAttribute('aria-current');
    }
    (step === 1 ? fields.name : fields.kind).focus();
  }
  const valid = controls => controls.every(control => control.reportValidity());
  sync();
  fields.kind.addEventListener('change', sync);
  contact.addEventListener('input', () => { id = undefined; });
  contact.querySelector('[data-next]').onclick = () => {
    if (valid([fields.name,fields.email,fields.phone,fields.service])) go(2);
  };
  contact.querySelector('[data-back]').onclick = () => go(1);
  contact.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    if (step === 1) { contact.querySelector('[data-next]').click(); return; }
    if (!fields.phone.validity.valid) { go(1); fields.phone.reportValidity(); return; }
    if (!valid([fields.message])) return;
    if (!fields.confirm.checked) {
      status.textContent = copy('Please confirm we may contact you.','कृपया संपर्क की अनुमति दें।');
      fields.confirm.focus();
      return;
    }
    send.disabled = true;
    id ||= crypto.randomUUID();
    if (!visitor) {
      visitor = crypto.randomUUID();
      try {
        visitor = sessionStorage.getItem('bp-enquiry') || visitor;
        sessionStorage.setItem('bp-enquiry',visitor);
      } catch { /* Continue when browser storage is unavailable. */ }
    }
    status.textContent = copy('Sending your request…','आपका अनुरोध भेजा जा रहा है…');
    try {
      const values = Object.fromEntries(new FormData(contact));
      const response = await fetch('/api/website',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        ...values, action:'submitEnquiry',id,visitor,confirm:true,language:hi?'hi':'en',
        preferred:fields.kind.value==='callback'?fields.preferred.value:''
      })});
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      contact.reset(); id = undefined; sync();
      first.hidden = second.hidden = true;
      contact.querySelector('.office-form-head').hidden = true;
      status.textContent = copy('Request received. Reference: ','अनुरोध मिल गया। संदर्भ: ')+result.reference;
      status.tabIndex = -1; status.focus();
    } catch(error) {
      status.textContent = error.message==='try-later'
        ? copy('Too many recent requests. Please try again later.','हाल में बहुत अनुरोध भेजे गए। बाद में फिर कोशिश करें।')
        : error.message==='invalid-input'
          ? copy('Check your phone number and request details, then try again.','फ़ोन नंबर और विवरण जाँचकर फिर कोशिश करें।')
          : copy('Your request could not be sent. Please try again.','अनुरोध भेजा नहीं जा सका। फिर कोशिश करें।');
    } finally { send.disabled = false; }
  });
}

const blog = document.querySelector('#website-blog');
if (blog) {
  const hi = document.documentElement.lang === 'hi';
  const copy = (en, hindi) => hi ? hindi : en;
  const root = hi ? '/hi/blog/' : '/blog/';
  const slug = new URLSearchParams(location.search).get('post');
  const languageLink = document.querySelector('.nav-actions .language');
  if (slug && languageLink) {
    const alternate = new URL(languageLink.href);
    alternate.searchParams.set('post',slug);
    languageLink.href = alternate.href;
  }
  function node(tag,value,className) {
    const item = document.createElement(tag);
    item.textContent = value || '';
    if(className) item.className=className;
    return item;
  }
  function article(post, full) {
    const preferred = hi ? 'hi' : 'en', fallback = hi ? 'en' : 'hi';
    const language = post[preferred]?.title && post[preferred]?.body ? preferred : fallback;
    const entry = post[language];
    const card = node('article','','card blog-post');
    card.lang=language;
    const head=node('h2',entry.title);
    if (!full) {
      const link = node('a', entry.title);
      link.href=root+'?post='+encodeURIComponent(post.slug);
      head.replaceChildren(link);
    }
    card.append(head);
    if(post.publishedAt) {
      const stamp=node('time',new Intl.DateTimeFormat(language==='hi'?'hi-IN':'en-IN',{dateStyle:'long',timeZone:'Asia/Kolkata'}).format(new Date(post.publishedAt)));
      stamp.dateTime=post.publishedAt;
      card.append(stamp);
    }
    if(full) for(const paragraph of entry.body.split(/\r?\n\s*\r?\n/)) card.append(node('p',paragraph));
    else card.append(node('p',entry.body.length>200?entry.body.slice(0,200).trimEnd()+'…':entry.body));
    return card;
  }
  blog.textContent=copy('Loading articles…','लेख लोड हो रहे हैं…');
  fetch('/api/website'+(slug?'?slug='+encodeURIComponent(slug):'')).then(response=>{
    if(!response.ok)throw Error();
    return response.json();
  }).then(result=>{
    if(result.post){
      const back=node('a',copy('All articles','सभी लेख'));
      back.href=root;
      blog.replaceChildren(back,article(result.post,true));
    }else if(result.posts.length){
      const cards=node('div','','cards');
      cards.append(...result.posts.map(post=>article(post,false)));
      blog.replaceChildren(cards);
    }else blog.textContent=copy('New articles from Bharat Patni will appear here.','भारत पाटनी के नए लेख यहाँ दिखेंगे।');
  }).catch(()=>{blog.textContent=copy('The requested article is unavailable.','यह लेख उपलब्ध नहीं है।');});
}
