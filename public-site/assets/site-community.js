(() => {
  const namespace = '/api/feedback';
  const hi = () => document.documentElement.lang === 'hi';
  const t = (en, hindi) => hi() ? hindi : en;
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const anchor = (label, href, style) => {
    const link = element('a', label, style);
    link.href = href;
    return link;
  };
  const button = (label, style = 'button outline') => {
    const control = element('button', label, style);
    control.type = 'button';
    return control;
  };
  const publicUrl = fragment => (hi() ? '/hi/' : '/') + fragment;
  const accountUrl = route => '/account/' + (hi() ? '?lang=hi' : '') + '#' + route;
  const auth = () => window.firebase?.apps?.length ? window.firebase.auth() : null;
  async function request(action, fields = {}, endpoint = namespace) {
    const user = auth()?.currentUser;
    if (!user) throw Error('sign-in-required');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await user.getIdToken() },
      body: JSON.stringify({ action, ...fields })
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error);
    return data;
  }
  function explain(error) {
    const messages = {
      'sign-in-required': ['Please sign in first.', 'पहले साइन इन करें।'],
      'verify-email': ['Verify your email above, then submit again.', 'ऊपर ईमेल सत्यापित करें, फिर प्रतिक्रिया भेजें।'],
      'try-later': ['You sent feedback recently. Please try again in an hour.', 'आपने हाल में प्रतिक्रिया भेजी है। एक घंटे बाद फिर कोशिश करें।'],
      'invalid-input': ['Please check the name and feedback length.', 'नाम और प्रतिक्रिया की लंबाई जाँचें।'],
      'office-only': ['Only authorized office reviewers can open this queue.', 'यह सूची केवल अधिकृत कार्यालय समीक्षक खोल सकते हैं।']
    };
    return t(...(messages[error.message] || ['Unable to complete this request. Please try again.', 'अनुरोध पूरा नहीं हो सका। कृपया फिर कोशिश करें।']));
  }

  // Public display receives only approved, consented text from the server.
  const list = document.querySelector('#testimonial-list');
  if (list) {
    const status = document.querySelector('#testimonial-status');
    fetch(namespace).then(response => {
      if (!response.ok) throw Error('unavailable');
      return response.json();
    }).then(({ testimonials }) => {
      for (const row of testimonials) {
        const card = element('figure', '', 'card');
        card.append(element('blockquote', row.message), element('figcaption', row.name || t('Customer', 'ग्राहक')));
        list.append(card);
      }
      status.textContent = testimonials.length ? '' : t('Approved testimonials will appear here.', 'स्वीकृत ग्राहक अनुभव यहाँ दिखेंगे।');
    }).catch(() => { status.textContent = t('Testimonials are temporarily unavailable.', 'ग्राहक अनुभव अभी उपलब्ध नहीं हैं।'); });
  }

  const workspace = document.querySelector('#community-account');
  if (workspace && auth()) {
    const account = document.querySelector('#accountView');
    let lastUser;
    let pendingRequest;
    let draft = { name: '', message: '', consent: false };
    let epoch = 0;
    function showFeedback(user) {
      const heading = element('h1', t('Customer feedback', 'ग्राहक प्रतिक्रिया'));
      workspace.append(heading);
      if (!user) {
        workspace.append(element('p', t('Sign in or create an account above to send your feedback.', 'अपनी प्रतिक्रिया भेजने के लिए ऊपर साइन इन करें या खाता बनाएँ।')));
        return;
      }
      const form = element('form', '', 'form feedback-form');
      const name = element('input');
      name.name = 'name';
      name.maxLength = 80;
      name.value = draft.name;
      const message = element('textarea');
      message.name = 'message';
      message.rows = 5;
      message.minLength = 10;
      message.maxLength = 1200;
      message.required = true;
      message.value = draft.message;
      const consent = element('input');
      consent.type = 'checkbox';
      consent.checked = draft.consent;
      const nameLabel = element('label', t('Display name (optional)', 'प्रकाशन के लिए नाम (वैकल्पिक)'));
      const messageLabel = element('label', t('Your feedback', 'आपकी प्रतिक्रिया'));
      const consentLabel = element('label', '', 'feedback-consent');
      nameLabel.append(name);
      messageLabel.append(message);
      consentLabel.append(consent, document.createTextNode(t(' The office may publish this text and display name after review.', ' समीक्षा के बाद कार्यालय यह प्रतिक्रिया और नाम प्रकाशित कर सकता है।')));
      const send = button(t('Submit feedback', 'प्रतिक्रिया भेजें'), 'button');
      send.type = 'submit';
      const status = element('p');
      status.setAttribute('role', 'status');
      form.append(nameLabel, messageLabel, consentLabel, element('p', t('Keep birth details, health information and payment details out of your feedback.', 'जन्म, स्वास्थ्य और भुगतान की निजी जानकारी साझा न करें।')), send, status);
      function readDraft() {
        draft = { name: name.value, message: message.value, consent: consent.checked };
      }
      form.oninput = () => { readDraft(); pendingRequest = undefined; };
      form.onsubmit = async event => {
        event.preventDefault();
        readDraft();
        pendingRequest ||= crypto.randomUUID();
        send.disabled = true;
        status.textContent = t('Submitting…', 'प्रतिक्रिया भेजी जा रही है…');
        try {
          await user.reload();
          if (auth()?.currentUser?.uid !== user.uid) throw Error('sign-in-required');
          if (!user.emailVerified) throw Error('verify-email');
          await user.getIdToken(true);
          await request('submit', { ...draft, id: pendingRequest });
          draft = { name: '', message: '', consent: false };
          pendingRequest = undefined;
          form.reset();
          status.textContent = t('Feedback received and sent to the office for review.', 'प्रतिक्रिया मिल गई है और कार्यालय की समीक्षा के लिए भेज दी गई है।');
        } catch (error) { status.textContent = explain(error); }
        finally { send.disabled = false; }
      };
      workspace.append(form);
    }

    async function showQueue(user, version) {
      workspace.append(element('h1', t('Feedback review', 'प्रतिक्रिया समीक्षा')));
      const status = element('p', user ? t('Loading feedback…', 'प्रतिक्रिया लोड हो रही है…') : t('Sign in with your office account above.', 'ऊपर अपने कार्यालय खाते से साइन इन करें।'));
      status.setAttribute('role', 'status');
      workspace.append(status);
      if (!user) return;
      try {
        const { items } = await request('queue');
        if (version !== epoch) return;
        status.textContent = items.length ? '' : t('No feedback is waiting for review.', 'समीक्षा के लिए कोई प्रतिक्रिया नहीं है।');
        for (const row of items) {
          const card = element('article', '', 'card review-card');
          card.append(element('h2', row.name || t('Customer', 'ग्राहक')), element('p', row.message));
          const actions = element('div', '', 'actions');
          const decline = button(t('Decline', 'अस्वीकार करें'));
          actions.append(decline);
          const approve = button(t('Approve and publish', 'स्वीकृत करके प्रकाशित करें'), 'button');
          if (row.consent) actions.prepend(approve);
          else card.append(element('p', t('Private feedback. Publication permission was not given.', 'निजी प्रतिक्रिया। प्रकाशन की अनुमति नहीं दी गई है।')));
          const moderate = async action => {
            if (action === 'approve' && !confirm(t('Publish this feedback on the homepage?', 'यह प्रतिक्रिया मुखपृष्ठ पर प्रकाशित करें?'))) return;
            approve.disabled = decline.disabled = true;
            try { await request(action, { id: row.id }); card.remove(); status.textContent = t('Review saved.', 'समीक्षा सहेज दी गई है।'); }
            catch (error) { status.textContent = explain(error); approve.disabled = decline.disabled = false; }
          };
          approve.onclick = () => moderate('approve');
          decline.onclick = () => moderate('decline');
          card.append(actions);
          workspace.append(card);
        }
      } catch (error) { if (version === epoch) status.textContent = explain(error); }
    }
    function route(user = auth().currentUser) {
      const view = location.hash.slice(1);
      const active = view === 'feedback' || view === 'feedback-review';
      if (lastUser && user?.uid !== lastUser) {
        draft = { name: '', message: '', consent: false };
        pendingRequest = undefined;
      }
      lastUser = user?.uid;
      account.classList.toggle('community-account-mode', active);
      workspace.hidden = !active;
      workspace.replaceChildren();
      const version = ++epoch;
      if (view === 'feedback') showFeedback(user);
      if (view === 'feedback-review') showQueue(user, version);
    }
    auth().onAuthStateChanged(route);
    window.addEventListener('hashchange', () => route());
    for (const selector of ['#accountLanguage','.nav-actions .language']) {
      document.querySelector(selector)?.addEventListener('click', () => route());
    }
  }
  const launcher = button('', 'help-launcher');
  const launcherIcon = element('span', '', 'help-launcher-icon');
  launcherIcon.setAttribute('aria-hidden', 'true');
  launcherIcon.append(element('span', '✦', 'help-launcher-star'));
  const launcherLabel = element('span', '', 'help-launcher-label');
  launcher.append(launcherIcon, launcherLabel);
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-controls', 'site-help');
  launcher.setAttribute('aria-expanded', 'false');
  const dialog = element('dialog', '', 'help-dialog');
  dialog.id = 'site-help';
  const heading = element('h2');
  heading.id = 'site-help-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const header = element('header', '', 'help-heading');
  const close = button('×');
  close.onclick = () => dialog.close();
  header.append(heading, close);
  const introduction = element('p', '', 'help-intro');
  const faq = element('details', '', 'help-faq');
  faq.open = true;
  const faqTitle = element('summary');
  const suggestions = element('div', '', 'help-suggestions');
  faq.append(faqTitle, suggestions);
  const conversation = element('div', '', 'help-conversation');
  conversation.setAttribute('role', 'log');
  conversation.setAttribute('aria-live', 'polite');
  const form = element('form', '', 'form help-form');
  const question = element('input');
  question.required = true;
  question.maxLength = 350;
  const inputLabel = element('label');
  const inputCaption = element('span');
  inputLabel.append(inputCaption, question);
  const submit = button('', 'button');
  submit.type = 'submit';
  const ai = element('input');
  ai.type = 'checkbox';
  const aiLabel = element('label', '', 'help-ai');
  const aiCaption = element('span');
  aiLabel.append(ai, aiCaption);
  aiLabel.hidden = false;
  form.append(inputLabel, submit, aiLabel);
  dialog.append(header, introduction, faq, conversation, form);
  document.body.append(launcher, dialog);

  const topics = [
    { keywords:/verif|otp|सत्याप|ईमेल.*लिंक|verify/i, title:['Verify email','ईमेल सत्यापन'], text:['Sign in, select Send verification email, then open the link from your inbox or spam folder. Return and select I have verified.','साइन इन करें और सत्यापन ईमेल भेजें। इनबॉक्स या स्पैम से लिंक खोलें, फिर “मैंने सत्यापन कर लिया है” चुनें।'], link:()=>accountUrl('account') },
    { keywords:/account|register|sign.?up|login|sign.?in|password|खाता|अकाउंट|पासवर्ड|साइन|लॉगिन/i, title:['Create an account','खाता बनाएँ'], text:['Open My Account and choose Create account. Enter your name, email and password, then verify your email. If you already have an account, choose Sign in or Forgot password.','मेरा खाता खोलें और खाता बनाएँ चुनें। नाम, ईमेल और पासवर्ड देकर ईमेल सत्यापित करें। पहले से खाता है तो साइन इन या पासवर्ड भूल गए चुनें।'], link:()=>accountUrl('account') },
    { keywords:/feedback|review|testimonial|प्रतिक्रिया|अनुभव/i, title:['Send feedback','प्रतिक्रिया भेजें'], text:['Sign in with a verified email and submit your feedback. Publishing it as a testimonial requires your permission and office approval.','सत्यापित ईमेल से साइन इन करके प्रतिक्रिया भेजें। अनुभव प्रकाशित करने के लिए आपकी अनुमति और कार्यालय की स्वीकृति ज़रूरी है।'], link:()=>accountUrl('feedback') },
    { keywords:/panchang|tithi|nakshatra|sunrise|पंचांग|तिथि|नक्षत्र|सूर्योदय/i, title:['Today’s Panchang','आज का पंचांग'], text:['Today’s Panchang is on the homepage. It shows sunrise, tithi, nakshatra, yoga, karana and Moon sign for Mumbai in IST.','आज का पंचांग मुखपृष्ठ पर है। इसमें मुंबई के लिए भारतीय मानक समय में सूर्योदय, तिथि, नक्षत्र, योग, करण और चंद्र राशि हैं।'], link:()=>publicUrl('#panchang') },
    { keywords:/payment|upi|fee|refund|pay|भुगतान|शुल्क|धनवापसी/i, title:['Payments','भुगतान'], text:['Sign in to My Account and open Payments to see office-issued requests. The office confirms fees and verifies payment references.','मेरा खाता में साइन इन करके भुगतान अनुभाग खोलें। कार्यालय शुल्क की पुष्टि और भुगतान संदर्भ की जाँच करता है।'], link:()=>accountUrl('account/payments') },
    { keywords:/report|रिपोर्ट/i, title:['My reports','मेरी रिपोर्ट'], text:['Sign in to My Account and open My reports. Reports appear there once the office shares them with your account.','मेरा खाता में साइन इन करके मेरी रिपोर्ट खोलें। कार्यालय द्वारा आपके खाते के साथ साझा किए जाने पर रिपोर्ट यहाँ दिखेगी।'], link:()=>accountUrl('account/reports') },
    { keywords:/match|marriage|relationship|guna|मिलान|विवाह|संबंध/i, title:['Match Making','कुंडली मिलान'], text:['Match Making compares two birth charts. Have the birth date, exact local time and birthplace for each person ready.','कुंडली मिलान में दो जन्म कुंडलियों की तुलना होती है। दोनों की जन्म तिथि, सटीक स्थानीय समय और जन्म स्थान तैयार रखें।'], link:()=>publicUrl('services/match-making/') },
    { keywords:/muh[au]|auspicious|मुहूर्त/i, title:['Muhurat Guidance','मुहूर्त मार्गदर्शन'], text:['For Muhurat Guidance, share the occasion, its location and the dates you can consider. The office confirms what other details it needs.','मुहूर्त मार्गदर्शन के लिए अवसर, स्थान और संभावित तिथियाँ बताएं। कार्यालय आवश्यक अन्य विवरण बताएगा।'], link:()=>publicUrl('services/muhurt/') },
    { keywords:/uncertain|rectif|birth.?time|जन्म समय|सुधार/i, title:['Birth Time Rectification','जन्म समय संशोधन'], text:['If your birth time is uncertain, contact the office with the known range and any records. You do not need to guess a time in the booking form.','यदि जन्म समय अनिश्चित है, तो ज्ञात समय सीमा और उपलब्ध रिकॉर्ड के साथ कार्यालय से संपर्क करें। फ़ॉर्म में अनुमान लगाने की ज़रूरत नहीं है।'], link:()=>publicUrl('services/birth-time-suggestion/') },
    { keywords:/kundli|birth chart|horoscope|कुंडली|राशिफल/i, title:['Personal Kundli','व्यक्तिगत कुंडली'], text:['Personal Kundli is a consultation about your Vedic birth chart. Prepare your birth date, local birth time, birthplace and questions.','व्यक्तिगत कुंडली में आपकी वैदिक जन्म कुंडली पर चर्चा होती है। जन्म तिथि, स्थानीय जन्म समय, जन्म स्थान और प्रश्न तैयार रखें।'], link:()=>publicUrl('services/birth-chart-reading/') },
    { keywords:/book|appointment|consult|परामर्श|बुक|अपॉइंट/i, title:['Book a consultation','परामर्श बुक करें'], text:['Choose a service on the consultation page. Sign in with a verified email, complete the form and wait for the office to confirm the appointment.','परामर्श पृष्ठ पर सेवा चुनें। सत्यापित ईमेल से साइन इन करें, फ़ॉर्म भरें और कार्यालय की पुष्टि की प्रतीक्षा करें।'], link:()=>publicUrl('consultation/') },
    { keywords:/contact|call|location|office|address|संपर्क|फ़ोन|कार्यालय|पता/i, title:['Contact the office','कार्यालय से संपर्क करें'], text:['The office is at 1002 Victoria Urbane, 12 Park Road, Indore. Call, email or get directions on the Contact page.','कार्यालय 1002 विक्टोरिया अर्बेन, 12 पार्क रोड, इंदौर में है। संपर्क पृष्ठ पर फ़ोन, ईमेल और दिशाएँ उपलब्ध हैं।'], link:()=>publicUrl('contact/') }
  ];
  const faqQuestions = [
    ['Create an account', 'How do I create an account?', 'मैं खाता कैसे बनाऊँ?'],
    ['Book a consultation', 'How do I book a consultation?', 'परामर्श कैसे बुक करूँ?'],
    ['Verify email', 'How do I verify my email?', 'ईमेल कैसे सत्यापित करूँ?'],
    ['Personal Kundli', 'What do I need for a Kundli reading?', 'कुंडली परामर्श के लिए क्या चाहिए?'],
    ['Today’s Panchang', 'Where can I find today’s Panchang?', 'आज का पंचांग कहाँ देखें?'],
    ['My reports', 'Where can I see my reports?', 'अपनी रिपोर्ट कहाँ देखें?']
  ];
  function drawHelp() {
    launcherLabel.textContent = t('Ask Astro AI', 'ज्योतिष एआई से पूछें');
    launcher.setAttribute('aria-label', t('Ask Astro AI', 'ज्योतिष एआई से पूछें'));
    introduction.textContent = t('Browse the FAQs or ask your own question in Hindi or English.', 'अक्सर पूछे जाने वाले सवाल देखें या हिन्दी और अंग्रेज़ी में अपना सवाल पूछें।');
    faqTitle.textContent = t('Frequently asked questions', 'अक्सर पूछे जाने वाले सवाल');
    heading.textContent = t('Ask Bharat Patni AI', 'भारत पाटनी एआई से पूछें');
    close.setAttribute('aria-label', t('Close chat', 'चैट बंद करें'));
    inputCaption.textContent = t('Ask about the site or Vedic astrology', 'वेबसाइट या वैदिक ज्योतिष के बारे में पूछें');
    submit.textContent = t('Send', 'भेजें');
    aiCaption.textContent = t('Send my question to Google Gemini. I will leave out private details.', 'मेरा प्रश्न Google Gemini को भेजें। मैं निजी जानकारी शामिल नहीं करूँगा।');
    suggestions.replaceChildren();
    for (const [title, english, hindi] of faqQuestions) {
      const topic = topics.find(item => item.title[0] === title);
      const details = element('details', '', 'help-faq-item');
      const summary = element('summary', t(english, hindi));
      const answer = element('div', '', 'help-faq-answer');
      answer.append(element('p', t(...topic.text)), anchor(t(...topic.title) + ' →', topic.link()));
      details.append(summary, answer);
      suggestions.append(details);
    }
  }
  let history = [];
  const chatEndpoint = '/api/site-chat';
  function chatVisitorId() {
    try {
      const previous = sessionStorage.getItem('bp-chat-visitor');
      if (previous) return previous;
      const id = crypto.randomUUID();
      sessionStorage.setItem('bp-chat-visitor', id);
      return id;
    } catch { return crypto.randomUUID(); }
  }
  let visitorId;
  const chatErrors = {
    'chat-limit': ['The chat limit has been reached. Please try later.', 'चैट की सीमा पूरी हो गई है। बाद में फिर कोशिश करें।'],
    'chat-slow-down': ['Wait a moment before sending another question.', 'अगला प्रश्न भेजने से पहले थोड़ा रुकें।'],
    'chat-consent': ['Check the consent box to send your question to Gemini.', 'अपना प्रश्न Gemini को भेजने के लिए सहमति दें।'],
    'chat-unavailable': ['AI chat could not answer right now. Try again or use the quick links above.', 'एआई चैट अभी जवाब नहीं दे सकी। फिर कोशिश करें या ऊपर के लिंक देखें।']
  };
  function chatError(code) {
    const box = element('div', '', 'help-reply');
    box.append(element('p', t(...(chatErrors[code] || chatErrors['chat-unavailable']))));
    conversation.append(box);
    box.scrollIntoView({ block: 'nearest' });
  }
  drawHelp();
  launcher.onclick = () => {
    drawHelp();
    dialog.showModal();
    launcher.setAttribute('aria-expanded', 'true');
    close.focus();
  };
  dialog.addEventListener('close', () => {
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  });
  form.onsubmit = async event => {
    event.preventDefault();
    const message = question.value.trim();
    if (!message || submit.disabled) return;
    submit.disabled = true;
    const oldLabel = submit.textContent;
    submit.textContent = t('Asking AI…', 'एआई से पूछ रहे हैं…');
    try {
      if (!ai.checked) throw Error('chat-consent');
      visitorId ||= chatVisitorId();
      const response = await fetch(chatEndpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history, consent: true, visitorId, language: hi() ? 'hi' : 'en' })
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      question.value = '';
      conversation.append(element('p', message, 'help-question'));
      const answer = element('article', '', 'help-reply');
      answer.append(element('strong', t('AI reply', 'एआई का उत्तर')), element('p', result.answer));
      const related = topics.find(item => item.keywords.test(message));
      if (related) answer.append(anchor(t(...related.title) + ' →', related.link()));
      conversation.append(answer);
      answer.scrollIntoView({ block: 'nearest' });
      history = [...history, { role: 'user', text: message }, { role: 'model', text: result.answer }].slice(-4);
    } catch (error) { chatError(error.message); }
    finally { submit.disabled = false; submit.textContent = oldLabel; }
  };
})();
