(() => {
  'use strict';
  const config = { apiKey: 'AIzaSyD106wvdrJI0PKO93UOWCLRg94pck9O7EU', authDomain: 'astrology-automation.firebaseapp.com', projectId: 'astrology-automation', appId: '1:121376511405:web:f78dbff52d26b22640fd24' };
  if (!window.firebase) { document.getElementById('status').hidden = false; document.getElementById('status').textContent = 'Unable to connect. Check your internet connection and reload.'; return; }
  if (!firebase.apps.length) firebase.initializeApp(config);
  const auth = firebase.auth();
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const state = { mode: 'login', tab: 'bookings', profile: {}, overview: null, pendingRoute: '', requestId: null, loading: false, epoch: 0 };
  const locale = window.customerLocale || { language: new URLSearchParams(location.search).get('lang') === 'hi' ? 'hi' : 'en', text: value => value, translated: () => false, localize() {} };
  let bookingLanguage = locale.language;
  const ui = locale.text;
  let previousUserId;
  const bookingText = (english, hindi) => bookingLanguage === 'hi' ? hindi : english;
  function showBookingLanguage() {
    const view = $('bookingView');
    view.lang = bookingLanguage;
    view.querySelectorAll('[data-booking-hi]').forEach(element => {
      element.dataset.bookingEn ??= element.textContent;
      element.textContent = bookingText(element.dataset.bookingEn, element.dataset.bookingHi);
    });
    const notes = $('bookingForm').elements.notes;
    notes.dataset.bookingEnPlaceholder ??= notes.placeholder;
    notes.placeholder = bookingText(notes.dataset.bookingEnPlaceholder, notes.dataset.bookingHiPlaceholder);
    const toggle = $('bookingLanguage');
    toggle.textContent = bookingText('हिन्दी', 'English');
    toggle.lang = bookingText('hi', 'en');
    const select = $('serviceSelect');
    const topic = $('bookingForm').dataset.serviceTopic;
    $('bookingTitle').textContent = bookingText(topic || select.selectedOptions[0].textContent, select.selectedOptions[0].textContent);
  }
  function showPortalLanguage() {
    locale.language = bookingLanguage;
    auth.languageCode = bookingLanguage;
    for (const root of [$('accountView'), document.querySelector('header'), document.querySelector('footer')]) {
      root.lang = bookingLanguage;
      locale.localize(root);
    }
    const ending = $('accountTermsEnding');
    if (ending) ending.textContent = bookingText('.', ' से सहमत हैं।');
    const languageLink = document.querySelector('.nav-actions .language');
    languageLink.textContent = bookingText('हिन्दी','English');
    languageLink.lang = bookingText('hi','en');
    const toggle = $('accountLanguage');
    if (toggle) {
      toggle.textContent = bookingText('हिन्दी', 'English');
      toggle.lang = bookingText('hi', 'en');
    }
    $('authSubmit').textContent = ui(state.mode === 'signup' ? 'Create account' : 'Sign in');
    document.documentElement.lang = bookingLanguage;
    for (const link of document.querySelectorAll('.header a[href^="/"], footer a[href^="/"]')) {
      if (link.classList.contains('language')) continue;
      const url = new URL(link.href);
      const pathname = url.pathname.replace(/^\/hi(?=\/)/, '');
      if (pathname === '/account/') {
        if (bookingLanguage === 'hi') url.searchParams.set('lang','hi');
        else url.searchParams.delete('lang');
      } else url.pathname = bookingText(pathname, '/hi' + pathname);
      link.href = url.pathname + url.search + url.hash;
    }
    $('status').lang = bookingLanguage;
    if (!$('status').hidden) $('status').hidden = true;
    showBookingLanguage();
    updateVerificationButton();
  }
  function switchLanguage() {
    bookingLanguage = bookingText('hi', 'en');
    const url = new URL(location.href);
    if (bookingLanguage === 'hi') url.searchParams.set('lang', 'hi');
    else url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
    showPortalLanguage();
    if (!$('legalView').hidden) route();
  }
  $('bookingLanguage').onclick = switchLanguage;
  $('accountLanguage')?.addEventListener('click', switchLanguage);
  document.querySelector('.nav-actions .language')?.addEventListener('click', event => { event.preventDefault(); switchLanguage(); });
  let timer;
  function message(text, error = false) {
    clearTimeout(timer); $('status').textContent = ui(text); $('status').classList.toggle('error', error); $('status').hidden = false;
    timer = setTimeout(() => { $('status').hidden = true; }, error ? 12000 : 7000);
  }
  function friendly(error) {
    const map = { 'auth/email-already-in-use': 'An account already exists for this email. Sign in or reset your password.', 'auth/wrong-password': 'Email or password is incorrect.', 'auth/invalid-login-credentials': 'Email or password is incorrect.', 'auth/user-not-found': 'Email or password is incorrect.', 'auth/too-many-requests': 'Too many attempts. Please try again later.', 'auth/network-request-failed': 'Please check your internet connection.', 'auth/operation-not-allowed': 'Email sign-in is not enabled yet. Please contact the office.' };
    const known = map[error.code] || error.message;
    if (bookingLanguage === 'hi' && !locale.translated(known)) return ui('Something went wrong. Please try again.');
    return ui(known || 'Something went wrong. Please try again.');
  }
  async function api(action, data = {}) {
    const user = auth.currentUser;
    if (!user) throw new Error('Please sign in first.');
    const token = await user.getIdToken();
    const response = await fetch('https://us-central1-astrology-automation.cloudfunctions.net/customerApi', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, ...data }) });
    let result;
    try { result = await response.json(); } catch { throw new Error('Customer service is unavailable. Please try again later.'); }
    if (!response.ok) throw new Error(result.error || 'Unable to complete the request.');
    return result;
  }
  function date(value) { return value ? new Date(value).toLocaleDateString(bookingText('en-IN','hi-IN'), { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function empty(title, text, link = true) { return `<div class="empty"><h2>${title}</h2><p>${text}</p>${link ? '<a href="#book" class="button primary">Book a consultation ↗</a>' : ''}</div>`; }
  function fillProfile() {
    const form = $('profileForm');
    if (!form) return;
    Object.entries(state.profile).forEach(([key, value]) => { if (form.elements.namedItem(key)) form.elements.namedItem(key).value = value; });
  }
  function renderAccount() {
    renderAccountContent();
    locale.localize($('accountContent'));
  }
  function renderAccountContent() {
    window.customerInbox?.destroy();
    if (!auth.currentUser) return;
    const root = $('accountContent');
    if (state.loading) { root.innerHTML = '<p role="status">Loading your account...</p>'; return; }
    if (state.tab === 'inbox') {
      window.customerInbox?.mount(root, async id => { const result = await api('report', { id }); if (new URL(result.url).protocol !== 'https:') throw Error('Invalid report link.'); window.location.assign(result.url); });
      return;
    }
    if (state.tab === 'profile') {
      root.innerHTML = `<form id="profileForm" class="profile-form"><div class="form-grid">${[['fullName','Full name','text'],['phone','Phone','tel'],['dob','Date of birth','date'],['time','Birth time','time'],['city','Birth city','text'],['country','Country','text'],['timezone','Birth timezone','text']].map(([name,label,type]) => `<label>${label}<input name="${name}" type="${type}" maxlength="${name === 'phone' ? 40 : name === 'timezone' ? 80 : name === 'country' ? 100 : 160}" ${name === 'fullName' ? 'required' : ''}></label>`).join('')}<label>Email<input value="${escape(auth.currentUser.email)}" disabled></label></div><button class="button primary" type="submit">Save profile</button><p class="form-note">${state.profile.linked ? 'Your existing client record is linked.' : 'Existing client? Contact the office to link your records after email verification.'}</p></form><div class="danger-zone"><button class="plain-button" id="deleteAccount">Request account deletion</button><p class="form-note">The office reviews deletion requests and confirms any records that must be retained.</p></div>`;
      fillProfile();
      $('profileForm').addEventListener('submit', async event => {
        event.preventDefault(); const button = event.target.querySelector('button'); button.disabled = true;
        try { state.profile = (await api('saveProfile', { profile: Object.fromEntries(new FormData(event.target)) })).profile; message('Profile saved.'); } catch (error) { message(friendly(error), true); } finally { button.disabled = false; }
      });
      $('deleteAccount').onclick = async () => { if (!confirm(ui('Send an account deletion request to the office?'))) return; try { await api('requestDeletion'); message('Deletion request received by the office.'); } catch (error) { message(friendly(error), true); } };
      return;
    }
    if (!state.overview) { root.innerHTML = '<p>Your account could not be loaded.</p><button class="button secondary" id="retryAccount">Retry</button>'; $('retryAccount').onclick = refresh; return; }
    const rows = [...(state.overview[state.tab] || [])].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const labels = { bookings: ['Your next chapter starts here.', 'Your consultation requests will appear here.'], reports: ['Your reports, kept together.', 'After your account is linked, your Horoscope and MatchMaking files appear here. Files hidden by the office are not shown.'], payments: ['No payment requests yet.', 'Confirmed fees and payment requests from the office will appear here.'] };
    if (!rows.length) { root.innerHTML = empty(...labels[state.tab], state.tab === 'bookings'); return; }
    root.innerHTML = rows.map(row => `<article class="record"><div class="receipt-row"><h3>${escape(row.serviceType || row.title || row.description || 'Consultation payment')}</h3><p>${escape(date(row.createdAt))}${state.tab === 'payments' ? ` · ${escape(row.currency || 'INR')} ${escape(Number(row.amount || 0).toLocaleString('en-IN'))}` : ''}</p>${row.paymentStatus ? `<p><span>Payment:</span> <span>${escape(row.paymentStatus)}</span></p>` : ''}</div><span class="badge">${escape(row.status || 'Pending')}</span>${state.tab === 'reports' || state.tab === 'payments' ? `<button class="button secondary" data-open="${escape(row.id)}">${state.tab === 'reports' ? 'Open report ↗' : 'View payment ↗'}</button>` : ''}</article>`).join('');
    root.querySelectorAll('[data-open]').forEach(button => { button.onclick = async () => {
      button.disabled = true;
      try { const result = await api(state.tab === 'reports' ? 'report' : 'payment', { id: button.dataset.open }); const url = new URL(result.url); if (url.protocol !== 'https:') throw new Error('Invalid document link.'); if (state.tab === 'payments' && ['astrology-automation.web.app','app.bharatpatni.com','www.bharatpatni.com'].includes(url.hostname) && url.pathname === '/payment.html') {
        window.location.assign('/pay/' + url.search);
      } else window.location.assign(result.url); } catch (error) { message(friendly(error), true); button.disabled = false; }
    }; });
  }
  async function refresh() {
    const epoch = ++state.epoch; state.loading = true; renderAccount();
    try { const [profile, overview] = await Promise.all([api('profile'), api('overview')]); if (epoch !== state.epoch || !auth.currentUser) return; state.profile = profile.profile; state.overview = overview; } catch (error) { if (epoch === state.epoch) message(friendly(error), true); } finally { if (epoch === state.epoch) { state.loading = false; renderAccount(); } }
  }
  function route() {
    const [view, service, topic] = (location.hash.slice(1) || 'account').split('/');
    if (view === 'account' && ['bookings','reports','payments','profile','inbox'].includes(service)) { state.tab = service; document.querySelectorAll('[data-tab]').forEach(item => item.setAttribute('aria-selected', String(item.dataset.tab === service))); renderAccount(); }
    const active = ['account','feedback','feedback-review'].includes(view) ? 'accountView' : view === 'book' ? 'bookingView' : ['privacy','terms'].includes(view) ? 'legalView' : 'homeView';
    ['homeView','accountView','bookingView','legalView'].forEach(id => { $(id).hidden = id !== active; });
    if (active === 'bookingView') {
      if (['horoscope','matchmaking','consultation','muhurt'].includes(service)) $('serviceSelect').value = service;
      serviceChange();
      const selected = window.astrologyServices?.find(item => item.id === topic && item.mode === service);
      $('bookingForm').dataset.serviceTopic = selected?.title || '';
      showBookingLanguage();
      const form = $('bookingForm');
      const defaults = { clientName: state.profile.fullName, clientPhone: state.profile.phone, person_name: state.profile.fullName, person_dob: state.profile.dob, person_time: state.profile.time, person_city: state.profile.city };
      Object.entries(defaults).forEach(([key,value]) => { if (value && !form.elements[key].value) form.elements[key].value = value; });
    }
    if (active === 'legalView' && bookingLanguage === 'hi') {
      $('legalView').lang = 'hi';
      $('legalView').innerHTML = view === 'privacy'
        ? '<h1>गोपनीयता जानकारी</h1><p>आपके खाते में संपर्क और जन्म विवरण, परामर्श अनुरोध, भुगतान संदर्भ और रिपोर्ट सहेजे जाते हैं। इनका उपयोग आपकी सेवाएँ देने और ग्राहक रिकॉर्ड बनाए रखने के लिए किया जाता है।</p><p>Firebase पहचान सत्यापन और डेटा संग्रहण की सुविधा देता है। रिपोर्ट आपके खाते और अधिकृत कार्यालय कर्मचारियों तक सीमित हैं। पासवर्ड या निजी रिपोर्ट लिंक साझा न करें।</p><p>मेरा खाता में आप अपनी प्रोफ़ाइल बदल सकते हैं या खाता हटाने का अनुरोध कर सकते हैं। गोपनीयता से जुड़े प्रश्न कार्यालय से पूछें। कार्यालय डेटा रखने और हटाने के अनुरोधों की समीक्षा करता है।</p>'
        : '<h1>सेवा की शर्तें और भुगतान</h1><p>अनुरोध भेजने के बाद कार्यालय परामर्श का विषय, उपलब्धता, शुल्क और अगली प्रक्रिया की पुष्टि करेगा। ज्योतिषीय व्याख्या किसी परिणाम की गारंटी नहीं देती।</p><p>बैंक हस्तांतरण संदर्भ की जाँच कार्यालय करता है। भुगतान संदर्भ भेजने पर भुगतान प्राप्ति की पुष्टि अलग से होती है।</p><p>रद्दीकरण या धनवापसी के लिए अपना बुकिंग संदर्भ लेकर कार्यालय से संपर्क करें। भुगतान से पहले अपनी सेवा की लागू शर्तें जान लें।</p><p>ज्योतिष चिकित्सा, कानूनी या वित्तीय सलाह का विकल्प नहीं है।</p>';
    } else if (active === 'legalView') {
      $('legalView').lang = 'en';
      $('legalView').innerHTML = view === 'privacy' ? '<p class="eyebrow">YOUR INFORMATION</p><h1>Privacy information</h1><p>Your account stores contact and birth details, consultation requests, payment references and reports. These are used to provide your requested services and maintain your client record.</p><p>Firebase provides account authentication and data storage. Report access is limited to your account and authorised office users. Do not share account passwords or private report links.</p><p>You can update your profile or request account deletion from My account. Contact the office at bharatpatniastrogler@gmail.com for privacy questions. Retention and deletion requests are reviewed by the office.</p>' : '<p class="eyebrow">CONSULTATIONS</p><h1>Service terms & payments</h1><p>A submitted request is not a confirmed appointment. The office confirms scope, availability, fees and delivery before you pay. Published reports contain interpretive astrological guidance; results are not guaranteed.</p><p>Bank transfer references are subject to office verification. A submitted transaction is not confirmation that payment has been received.</p><p>For cancellation or refund requests, contact bharatpatniastrogler@gmail.com with your booking reference. The office must confirm the cancellation and refund terms applicable to your service before payment.</p><p>Astrological guidance is not a substitute for qualified medical, legal or financial advice.</p>';
    }
    if (active !== 'homeView') window.scrollTo(0,0);
    else if (view) requestAnimationFrame(() => $(view)?.scrollIntoView());
  }
  function serviceChange() {
    $('bookingForm').dataset.serviceTopic = '';
    const match = $('serviceSelect').value === 'matchmaking'; $('partnerFields').hidden = !match; $('partnerFields').disabled = !match;
    showBookingLanguage();
  }
  document.querySelectorAll('[data-person]').forEach(grid => {
    const prefix = grid.dataset.person;
    grid.innerHTML = [['name','Full name','पूरा नाम','text'],['dob','Date of birth','जन्म तिथि','date'],['time','Local birth time','स्थानीय जन्म समय','time'],['city','Birth city','जन्म का शहर','text'],['country','Birth country','जन्म का देश','text'],['timezone','Birth timezone','जन्म का समय क्षेत्र','text']].map(([key,label,hi,type]) => `<label><span data-booking-hi="${hi}">${label}</span><input name="${prefix}_${key}" type="${type}" required maxlength="${key === 'timezone' ? 80 : key === 'country' ? 100 : 160}" ${type === 'date' ? `min="1850-01-01" max="${new Date().toISOString().slice(0,10)}"` : ''} value="${key === 'country' ? 'India' : key === 'timezone' ? 'Asia/Kolkata' : ''}"></label>`).join('');
  });
  document.querySelectorAll('[data-auth]').forEach(button => { button.onclick = () => {
    state.mode = button.dataset.auth; document.querySelectorAll('[data-auth]').forEach(item => item.classList.toggle('active', item === button)); $('signupName').hidden = state.mode !== 'signup'; $('signupName').querySelector('input').required = state.mode === 'signup'; $('authSubmit').textContent = ui(state.mode === 'signup' ? 'Create account' : 'Sign in'); $('authForm').elements.password.autocomplete = state.mode === 'signup' ? 'new-password' : 'current-password';
  }; });
  $('authForm').onsubmit = async event => {
    event.preventDefault(); $('authSubmit').disabled = true;
    const data = Object.fromEntries(new FormData(event.target));
    try {
      if (state.mode === 'signup') {
        const credential = await auth.createUserWithEmailAndPassword(data.email, data.password);
        await credential.user.updateProfile({ displayName: data.fullName });
        state.profile = (await api('saveProfile', { profile: { fullName: data.fullName } })).profile;
        await sendVerificationEmail();
      } else { await auth.signInWithEmailAndPassword(data.email, data.password); message('Welcome back.'); }
      if (state.pendingRoute && auth.currentUser?.emailVerified) { location.hash = state.pendingRoute; state.pendingRoute = ''; }
    } catch (error) { message(friendly(error), true); } finally { $('authSubmit').disabled = false; }
  };
  $('resetPassword').onclick = async () => { const email = $('authForm').elements.email.value.trim(); if (!email) { message('Enter your email address first.', true); return; } try { await auth.sendPasswordResetEmail(email); message('If an account exists, password reset instructions have been sent.'); } catch (error) { message(friendly(error), true); } };
  let verificationBusy = false;
  const verificationKey = () => 'bp-email-verification:' + (auth.currentUser?.uid || '');
  function verificationUntil(){ try{return Number(localStorage.getItem(verificationKey()) || 0);}catch{return 0;} }
  function setVerificationCooldown(ms){ try{localStorage.setItem(verificationKey(), String(Date.now()+ms));}catch{} }
  function updateVerificationButton(){
    const remaining=Math.max(0,Math.ceil((verificationUntil()-Date.now())/1000));
    $('sendVerification').disabled=verificationBusy || remaining>0;
    const minutes = Math.ceil(remaining/60);
    $('sendVerification').textContent=remaining ? bookingText(`Resend available in ${minutes} min`, `${minutes} मिनट बाद दोबारा भेजें`) : ui('Send verification email');
  }
  async function checkEmailVerification(showMessage=true){
    const user=auth.currentUser;if(!user)return;
    await user.reload();await user.getIdToken(true);
    if(auth.currentUser?.uid!==user.uid)return;
    $('verifyPanel').hidden=user.emailVerified;
    if(user.emailVerified) {await refresh();if(state.pendingRoute){location.hash=state.pendingRoute;state.pendingRoute='';}if(showMessage)message(bookingText('Email verified. The office can now link your account.','ईमेल सत्यापित हो गया है। कार्यालय अब आपका खाता जोड़ सकता है।'));}
    else if(showMessage)message('Open the verification link in your inbox or spam folder, then check again.');
  }
  async function sendVerificationEmail(){
    if(verificationBusy || !auth.currentUser)return;
    if(verificationUntil()>Date.now()){updateVerificationButton();return;}
    verificationBusy=true;updateVerificationButton();
    try{
      await auth.currentUser.reload();
      if(auth.currentUser.emailVerified){await checkEmailVerification();return;}
      setVerificationCooldown(60000);
      await auth.currentUser.sendEmailVerification();
      message('Verification email sent. Check inbox and spam. Open the link, then tap Check verification.');
    }catch(error){
      if(error.code==='auth/too-many-requests'){
        setVerificationCooldown(60*60*1000);
        message('Firebase temporarily limited verification emails. Use the most recent verification email, including spam. Resending is paused for one hour; Firebase may require a longer wait. Your account is already saved.',true);
      }else message(friendly(error),true);
    }finally{verificationBusy=false;updateVerificationButton();}
  }
  $('sendVerification').onclick=sendVerificationEmail;
  $('checkVerification').onclick=async()=>{
    $('checkVerification').disabled=true;
    try{await checkEmailVerification();}catch(error){message(friendly(error),true);}finally{$('checkVerification').disabled=false;}
  };
  setInterval(updateVerificationButton,1000);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && auth.currentUser && !auth.currentUser.emailVerified)checkEmailVerification(false).catch(()=>{});
  });
  $('signOut').onclick = async () => { try { await window.customerInbox?.disablePush(); } catch { /* Local subscription removal is attempted even while offline. */ } await auth.signOut().catch(error => message(friendly(error), true)); };
  const inboxTab = document.createElement('button'); inboxTab.type = 'button'; inboxTab.setAttribute('role', 'tab'); inboxTab.setAttribute('aria-selected', 'false'); inboxTab.dataset.tab = 'inbox'; inboxTab.textContent = 'Inbox'; document.querySelector('.account-tabs').append(inboxTab);
  document.querySelectorAll('[data-tab]').forEach(button => { button.onclick = () => { state.tab = button.dataset.tab; document.querySelectorAll('[data-tab]').forEach(item => item.setAttribute('aria-selected', String(item === button))); renderAccount(); }; });
  $('serviceSelect').onchange = () => {
    serviceChange();
    const url = new URL(location.href);
    url.hash = 'book/' + $('serviceSelect').value;
    history.replaceState(history.state, '', url);
  };
  $('bookingForm').onsubmit = async event => {
    event.preventDefault();
    if (!auth.currentUser) { state.pendingRoute = location.hash; location.hash = 'account'; message(bookingText('Sign in to submit your request.', 'अनुरोध भेजने के लिए साइन इन करें।')); return; }
    const button = $('bookingSubmit'); button.disabled = true;
    try {
      await auth.currentUser.reload();
      if (!auth.currentUser.emailVerified) { state.pendingRoute = location.hash; location.hash = 'account'; message(bookingText('Please verify your email before booking.', 'बुकिंग से पहले अपना ईमेल सत्यापित करें।'), true); return; }
      await auth.currentUser.getIdToken(true);
      const data = Object.fromEntries(new FormData(event.target));
      const person = prefix => Object.fromEntries(['name','dob','time','city','country','timezone'].map(key => [key, data[`${prefix}_${key}`]]));
      state.requestId ||= crypto.randomUUID();
      const topic = event.target.dataset.serviceTopic;
      const notes = topic ? `Requested service: ${topic}\n${data.notes}` : data.notes;
      if (notes.length > 2000) throw new Error('Please shorten your questions slightly before submitting.');
      const result = await api('book', { requestId: state.requestId, booking: { serviceMode: data.serviceMode, clientName: data.clientName, clientPhone: data.clientPhone, notes, person: person('person'), partner: person('partner') } });
      state.requestId = null; event.target.reset(); state.tab = 'bookings'; document.querySelectorAll('[data-tab]').forEach(item => item.setAttribute('aria-selected', String(item.dataset.tab === 'bookings'))); location.hash = 'account'; await refresh(); message(bookingText(`Request received. Reference: ${result.id.slice(-12)}. The office will confirm your consultation.`,`अनुरोध प्राप्त हुआ। संदर्भ: ${result.id.slice(-12)}। कार्यालय आपके परामर्श की पुष्टि करेगा।`));
    } catch (error) { message(friendly(error), true); } finally { button.disabled = false; }
  };
  auth.onAuthStateChanged(user => {
    window.customerInbox?.destroy();
    state.epoch++; $('authPanel').hidden = !!user; $('signedInPanel').hidden = !user; $('signOut').hidden = !user; $('verifyPanel').hidden = !user || user.emailVerified;
    if (user) refresh();
    else {
      state.profile = {}; state.overview = null; state.requestId = null; $('accountContent').innerHTML = '';
      if (previousUserId) {
        $('bookingForm').reset(); $('authForm').elements.password.value = '';
        state.pendingRoute = '';
        route();
      }
    }
    previousUserId = user?.uid;
  });
  window.addEventListener('hashchange', route);
  showPortalLanguage();
  route();
  if (window.Capacitor?.isNativePlatform()) {
    document.body.classList.add('native-app'); const nav = document.createElement('nav'); nav.className = 'mobile-bottom-nav'; nav.setAttribute('aria-label','App navigation'); nav.innerHTML = '<a href="#home">Home</a><a href="#book">Consult</a><a href="#account">My account</a>'; document.body.append(nav);
    if (!location.hash) location.hash = 'account';
  }
})();
