(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = value => window.customerLocale?.text(value) ?? value;
  const localize = root => window.customerLocale?.localize(root);
  let generation = 0;
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !window.Capacitor?.isNativePlatform();
  async function call(action, data = {}) {
    const user = firebase.auth().currentUser;
    if (!user) throw Error('Please sign in.');
    const token = await user.getIdToken();
    const response = await fetch('https://us-central1-astrology-automation.cloudfunctions.net/portalInboxApi', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, ...data }) });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Unable to load updates.');
    return result;
  }
  async function currentSubscription() {
    if (!supported()) return null;
    return (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription() || null;
  }
  async function disablePush() {
    const sub = await currentSubscription();
    if (!sub) return;
    // Remove the browser subscription even when the server cannot be reached.
    try { await call('unsubscribe', { subscription: sub.toJSON() }); } finally { await sub.unsubscribe(); }
  }
  function destroy() { generation++; }
  async function mount(root, openReport) {
    const epoch = ++generation, uid = firebase.auth().currentUser?.uid;
    const active = () => epoch === generation && uid === firebase.auth().currentUser?.uid && root.isConnected;
    root.innerHTML = '<p role="status">Loading your inbox...</p>';
    localize(root);
    try {
      const [preferences, first, sub] = await Promise.all([call('preferences'), call('list'), currentSubscription()]);
      if (!active()) return;
      const pref = preferences.preferences;
      root.innerHTML = `<section class="portal-preferences"><h2>Wishes & notifications</h2><form id="portalPreferences"><label class="portal-check"><input type="checkbox" name="enabled" ${pref.enabled ? 'checked' : ''}>Birthday, anniversary and festival wishes</label><div class="form-grid"><label>Language<select name="language"><option value="en">English</option><option value="hi">Hindi</option></select></label><label>Wedding anniversary<input name="anniversary" type="date" min="1850-01-01" max="${new Date().toISOString().slice(0, 10)}" value="${esc(pref.anniversary)}"></label></div><button type="submit" class="button secondary">Save preferences</button></form><div class="portal-push"><button type="button" class="button secondary" id="portalPush" ${!supported() || !preferences.pushPublicKey ? 'disabled' : ''}>${sub ? 'Disable browser notifications' : 'Enable browser notifications'}</button><span id="portalPushState">${!supported() ? 'Browser notifications unavailable here.' : !preferences.pushPublicKey ? 'Browser notifications not configured yet.' : sub ? 'Enabled on this browser' : 'Off on this browser'}</span></div><p id="portalStatus" role="status"></p></section><section class="portal-messages"><div class="receipt-row"><h2>Inbox</h2><button class="plain-button" id="portalRefresh" type="button">Refresh</button></div><div id="portalItems"></div><button class="button secondary" id="portalMore" type="button" hidden>Older updates</button></section>`;
      const $ = id => root.querySelector('#' + id);
      const status = (text, error = false) => { if (active()) { $('portalStatus').textContent = error && window.customerLocale?.language === 'hi' && !window.customerLocale.translated(text) ? t('Something went wrong. Please try again.') : t(text); $('portalStatus').classList.toggle('error', error); } };
      $('portalPreferences').elements.language.value = pref.language;
      let subscription = sub, cursor = null;
      function append(page) {
        cursor = page.nextCursor;
        if (!page.items.length && !$('portalItems').children.length) $('portalItems').innerHTML = '<p class="portal-empty">No updates yet.</p>';
        for (const item of page.items) {
          const article = document.createElement('article'); article.className = 'portal-message';
          const image = /^\/images\/whatsapp\/[a-z_]+\.png$/.test(item.image || '') ? `<img src="${esc(item.image)}" alt="${esc(item.title)}" loading="lazy" width="160" height="160">` : '';
          article.innerHTML = `${image}<div><div class="receipt-row"><h3>${esc(item.title)}</h3><span class="badge">${item.read ? 'Read' : 'New'}</span></div><time>${esc(item.date)}</time><p>${esc(item.body)}</p><div class="portal-actions">${item.reportId ? '<button type="button" class="button secondary" data-report>Open report</button>' : ''}${!item.read ? '<button type="button" class="plain-button" data-read>Mark as read</button>' : ''}</div></div>`;
          article.querySelector('[data-report]')?.addEventListener('click', async event => { const button = event.currentTarget; button.disabled = true; try { await openReport(item.reportId); } catch (e) { status(e.message, true); } finally { button.disabled = false; } });
          article.querySelector('[data-read]')?.addEventListener('click', async event => { const button = event.currentTarget; button.disabled = true; try { await call('read', { id: item.id }); if (active()) { article.querySelector('.badge').textContent = t('Read'); button.remove(); } } catch (e) { status(e.message, true); button.disabled = false; } });
          $('portalItems').append(article);
        }
        $('portalMore').hidden = !cursor;
        localize(root);
      }
      append(first);
      $('portalMore').onclick = async () => { const button = $('portalMore'); button.disabled = true; try { const page = await call('list', { cursor }); if (active()) append(page); } catch (e) { status(e.message, true); } finally { button.disabled = false; } };
      $('portalRefresh').onclick = () => mount(root, openReport);
      $('portalPreferences').onsubmit = async event => {
        event.preventDefault(); const form = event.currentTarget, button = form.querySelector('button'); button.disabled = true;
        try { await call('savePreferences', { preferences: { enabled: form.elements.enabled.checked, language: form.elements.language.value, anniversary: form.elements.anniversary.value } }); status('Preferences saved.'); } catch (e) { status(e.message, true); } finally { button.disabled = false; }
      };
      $('portalPush').onclick = async () => {
        const button = $('portalPush'); button.disabled = true;
        try {
          if (subscription) { await disablePush(); subscription = null; }
          else {
            if (!firebase.auth().currentUser?.emailVerified) throw Error('Verify your email first.');
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') throw Error('Notifications are blocked in your browser settings.');
            const registration = await navigator.serviceWorker.register('/portal-sw.js', { scope: '/' });
            await navigator.serviceWorker.ready;
            const key = Uint8Array.from(atob(preferences.pushPublicKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
            const created = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
            if (!active()) { await created.unsubscribe(); return; }
            try { await call('subscribe', { subscription: created.toJSON() }); subscription = created; } catch (e) { await created.unsubscribe(); throw e; }
          }
          if (active()) { button.textContent = subscription ? 'Disable browser notifications' : 'Enable browser notifications'; $('portalPushState').textContent = subscription ? 'Enabled on this browser' : 'Off on this browser'; localize(root); status('Notification preference saved.'); }
        } catch (e) { status(e.message, true); } finally { button.disabled = false; }
      };
    } catch (e) {
      if (active()) { root.innerHTML = `<p role="alert">${esc(window.customerLocale?.language === 'hi' ? t('Unable to load your inbox.') : e.message)}</p><button class="button secondary" type="button">Retry</button>`; localize(root); root.querySelector('button').onclick = () => mount(root, openReport); }
    }
  }
  window.customerInbox = { mount, destroy, disablePush };
})();
