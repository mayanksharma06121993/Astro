let whatsappRequestBusy = false;
async function whatsappRequest(data) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in.');
  const response = await fetch('/api/whatsapp', {method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(data)});
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('WhatsApp API activation pending. Meta Business setup and secure credentials are required.');
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'WhatsApp request failed.');
  return result;
}
async function sendWhatsAppWish(type,id) {
  if (whatsappRequestBusy) return;
  whatsappRequestBusy = true;
  try {
    const wish = await whatsappRequest({action:'wishDraft',type,id});
    if (wish.kind === 'birthday' && wish.recipient) {
      try {
        await prepareBirthdayWhatsApp(wish.recipient);
        return;
      } catch (error) {
        openManualWish(wish, error.message);
        return;
      }
    }
    openManualWish(wish);
  } catch(e) { alert(e.message); }
  finally { whatsappRequestBusy = false; }
}
async function openManualWishCatalog() {
  try { openManualWish({...await whatsappRequest({action:'wishCatalog'}),kind:'birthday',language:'hi'}); }
  catch(e) { alert(e.message); }
}
function birthdayMessage(name) {
  const firstName = name?.trim().split(/\s+/)[0] || 'Friend';
  return `Namaskar ${firstName} ji,\n\nWishing you a very happy birthday!\nMay the year ahead bring you good health, happiness, peace and wonderful new opportunities.\nWarm wishes,\nBharat Patni Astrologer.`;
}

async function prepareBirthdayWhatsApp(recipient) {
  const bridge = window.dashboardWhatsAppQaRequest;
  if (!bridge) throw Error('The WhatsApp Chrome extension is required to prepare the image and message in the existing tab.');
  const capabilities = await bridge('capabilities','capabilities-result',{},1800);
  if (!capabilities.birthdayDraft) throw Error('Reload the Bharat Patni WhatsApp Chrome extension to prepare the birthday image and message.');
  const response = await fetch('/images/whatsapp/birthday.png');
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/png')) throw Error('The birthday image could not be loaded.');
  const files = [new File([await response.blob()],'Bharat-Patni-Birthday.png',{type:'image/png'})];
  const result = await bridge('birthday-draft','result',{
    phone:recipient.phone,clientName:recipient.name || 'Friend',caption:birthdayMessage(recipient.name),files
  },65000);
  if (!result.ok || !result.prepared) throw Error(result.error || 'WhatsApp could not prepare the birthday draft.');
}

function openManualWish({drafts,kind,language='hi',recipient}, notice = '') {
  document.getElementById('whatsappManualWish')?.remove();
  const dialog=document.createElement('dialog');dialog.id='whatsappManualWish';
  dialog.setAttribute('aria-labelledby','waManualTitle');
  dialog.innerHTML=`<header><h2 id="waManualTitle">Manual Wishes</h2><button type="button" data-close>Close</button></header>
    <p data-recipient></p><p>No AiSensy API send. WhatsApp recipients are selected separately from the saved festival audience.</p>
    <label>Occasion<select data-kind></select></label><label data-language-label>Language<select data-language><option value="hi">Hindi</option><option value="en">English</option></select></label>
    <img data-image width="240" height="240" alt="Greeting card"><label>Message<textarea data-text rows="7"></textarea></label>
    <div class="wa-share-actions"><button type="button" data-chat>Open Recipient Chat</button><button type="button" data-whatsapp>Choose Recipients in WhatsApp</button><button type="button" data-copy>Copy Message</button><a data-download download>Download Image</a></div>
    <p data-status role="status">Not sent. WhatsApp controls recipient limits; paid Business Broadcasts are not included.</p>`;
  const select=dialog.querySelector('[data-kind]');
  for(const value of [...new Set(drafts.map(d=>d.kind))]) {const option=document.createElement('option');option.value=value;option.textContent=value.replaceAll('_',' ');select.append(option);}
  select.value=kind;dialog.querySelector('[data-language]').value=language;
  dialog.querySelector('[data-recipient]').textContent=recipient ? `${recipient.name} (+${recipient.phone})` : 'Common greeting; choose recipients in WhatsApp.';
  // A named greeting must not accidentally be sent as a common bulk greeting.
  dialog.querySelector('[data-whatsapp]').hidden=!!recipient;
  dialog.querySelector('[data-chat]').hidden=!recipient;
  const render=()=>{
    const lang=dialog.querySelector('[data-language]').value;
    const draft=drafts.find(d=>d.kind===select.value && d.language===lang);
    const birthday = select.value === 'birthday';
    dialog.querySelector('[data-language-label]').hidden=birthday;
    dialog.querySelector('[data-text]').value=birthday ? birthdayMessage(recipient?.name) : draft ? draft.body.replaceAll('{{1}}',recipient?.name || (lang==='hi' ? 'मित्र' : 'Friend')) : '';
    const image=dialog.querySelector('[data-image]'),download=dialog.querySelector('[data-download]');
    const imagePath=birthday ? '/images/whatsapp/birthday.png' : draft?.image;
    const valid=/^\/images\/whatsapp\/[a-z_]+\.png$/.test(imagePath || '');
    image.hidden=download.hidden=!valid;
    if(valid){image.src=imagePath;download.href=imagePath;}
  };
  const status=dialog.querySelector('[data-status]');
  if(notice)status.textContent=notice;
  const open=phone=>{
    const text=dialog.querySelector('[data-text]').value.trim();
    if(!text){status.textContent='Enter a message first.';return;}
    const url=phone ? 'https://web.whatsapp.com/send?phone='+encodeURIComponent(phone)+'&text=' : 'https://wa.me/?text=';
    window.open(url+encodeURIComponent(text),'_blank','noopener,noreferrer');
    status.textContent='WhatsApp opened with text only. Image is available separately. Sending and delivery are not confirmed.';
  };
  dialog.querySelector('[data-chat]').onclick=()=>open(recipient?.phone);
  dialog.querySelector('[data-whatsapp]').onclick=()=>open();
  dialog.querySelector('[data-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(dialog.querySelector('[data-text]').value);status.textContent='Message copied. Nothing sent.';}catch{status.textContent='Clipboard unavailable. Select and copy the message text.';}};
  dialog.querySelector('[data-close]').onclick=()=>dialog.remove();
  dialog.oncancel=e=>{e.preventDefault();dialog.remove();};
  select.onchange=render;dialog.querySelector('[data-language]').onchange=render;
  render();document.body.append(dialog);dialog.showModal();
}
async function sendWhatsAppFiles(paths, clientId = currentClientId) {
  return shareWhatsAppFilesManually(paths, clientId);
}
async function sendWhatsAppLibraryFiles(paths, clientId) {
  return sendWhatsAppFilesViaApi(paths, clientId, 'library');
}
async function sendWhatsAppFilesViaApi(paths, clientId = currentClientId, source = 'client') {
  if (whatsappRequestBusy) return;
  const files = [...new Set(paths || [])];
  if (!clientId || !files.length) return alert('Select client and file first.');
  if (files.length > 20) return alert('Select up to 20 files at a time.');
  document.getElementById('whatsappDirectSend')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'whatsappDirectSend';
  dialog.setAttribute('aria-labelledby','waDirectTitle');
  dialog.innerHTML = `<header><h2 id="waDirectTitle">WhatsApp Attachments</h2><button type="button" data-close disabled>Close</button></header><p data-status role="status" aria-live="polite"></p><ul data-results></ul><button type="button" data-settings hidden>WhatsApp Business Settings</button>`;
  document.body.append(dialog);
  dialog.oncancel = event => {if (whatsappRequestBusy) event.preventDefault();};
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.querySelector('[data-settings]').onclick = () => {dialog.close();openWhatsAppSettings();};
  dialog.showModal();
  const status = dialog.querySelector('[data-status]');
  whatsappRequestBusy = true;
  let accepted = 0;
  let existing = 0;
  try {
    for (const path of files) {
      status.textContent = `Sending attachment ${accepted + existing + 1} of ${files.length}...`;
      const result = await whatsappRequest({action:source === 'library' ? 'libraryFile' : 'file',clientId,path});
      if (result.status === 'accepted') accepted++;
      else if (result.status === 'already-recorded') existing++;
      else if (result.status === 'skipped') throw new Error('Recipient is unavailable. This attachment was skipped and remaining files were not sent.');
      else throw new Error('Unexpected sending status. Check the delivery log before retrying.');
      const row = document.createElement('li');
      row.textContent = `${String(path).split('/').pop()}: ${result.status === 'accepted' ? 'Accepted by WhatsApp; delivery pending' : 'Previously recorded; check delivery log'}`;
      dialog.querySelector('[data-results]').append(row);
    }
    status.textContent = `${accepted} attachment(s) accepted by WhatsApp. ${existing} already recorded. Delivery is not yet confirmed.`;
  } catch(e) { status.textContent = `${accepted} attachment(s) accepted before stopping. ${e.message}`; }
  finally {
    whatsappRequestBusy = false;
    dialog.querySelector('[data-close]').disabled = false;
    dialog.querySelector('[data-settings]').hidden = currentAdminRole !== 'owner';
  }
}
function whatsappEscape(value) { const el=document.createElement('span');el.textContent=String(value || '');return el.innerHTML; }
async function openWhatsAppSettings() {
  if (currentAdminRole !== 'owner') return alert('Owner access required.');
  document.getElementById('whatsappSettings')?.remove();
  const dialog = document.createElement('dialog'); dialog.id = 'whatsappSettings';
  dialog.innerHTML = `<header><h2>WhatsApp Business — File Sharing</h2><button type="button" data-close>Close</button></header>
    <p id="waSender"></p><p id="waStatus" role="status"></p>
    <p>Client Folder या Library में फाइल चुनकर Share to WhatsApp दबाएँ। फाइल अपने सेव किए हुए नाम से भेजी जाएगी।</p>
    <p>नमस्कार ग्राहक का नाम जी,<br>आपके परामर्श से संबंधित फाइल संलग्न है।<br>धन्यवाद।<br>भरत पाटनी</p>
    <p>सेव की हुई सहमति इस्तेमाल होगी। सहमति वापस लेने वाले ग्राहक को फाइल नहीं भेजी जाएगी।</p>
    <details><summary>Recipient consent / opt-out</summary><form id="waConsent"><label>Phone<input name="phone" type="tel" required></label><label>Reference<input name="evidence" maxlength="500"></label><label><input name="optedIn" type="checkbox"> WhatsApp consent active</label><button type="submit">Save</button></form></details>
    <a href="https://app.aisensy.com/" target="_blank" rel="noopener noreferrer">AiSensy delivery history</a>`;
  document.body.append(dialog);dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector('button');button.disabled=true;
    try{await whatsappRequest({action:'consent',phone:form.elements.phone.value,evidence:form.elements.evidence.value,optedIn:form.elements.optedIn.checked});await loadWhatsAppSettings();}
    catch(error){dialog.querySelector('#waStatus').textContent=error.message;}finally{button.disabled=false;}
  };
  dialog.showModal();await loadWhatsAppSettings();
}
async function loadWhatsAppSettings(){
  const status=document.getElementById('waStatus');
  try{
    const data=await whatsappRequest({action:'status'});
    document.getElementById('waSender').textContent=`Sender: +${data.sender}`;
    status.textContent=data.config?.enabled ? 'File sharing enabled. Delivery status is available in AiSensy.' : 'File sending is disabled. Provider setup is required.';
    if(data.config?.provider==='aisensy' && (!data.config?.greetingTemplates?.document?.hi?.approved || data.config?.greetingTemplates?.document?.hi?.name !== 'bp_document_hi_v2')) status.textContent+=' Updated Hindi message approval is pending; the previously approved Hindi message remains available.';
  }catch(error){status.textContent=error.message;}
}
