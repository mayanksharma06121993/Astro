let active = false;
chrome.runtime.onMessage.addListener((job, sender, reply) => {
  const dashboard = sender.origin === "https://app.bharatpatni.com" &&
    sender.url && new URL(sender.url).pathname === "/dashboard.html" && sender.frameId === 0;
  const qaPage = sender.url === chrome.runtime.getURL("qa.html") && job.type === "self-test";
  if (!dashboard && !qaPage) return;
  job = {...job, selfTest: qaPage || (dashboard && job.selfTest === true)};
  if (active) {
    reply({ok: false, error: "A WhatsApp share is already in progress."});
    return;
  }
  active = true;
  run(job).then(reply, error => reply({ok: false, error: error.message}))
    .finally(() => { active = false; });
  return true;
});

async function run(job) {
  const birthdayDraft = job.type === "birthday-draft";
  const signature = birthdayDraft ? "Bharat Patni Astrologer." : "Bharat Patni Astrologer";
  if (!/^[1-9]\d{6,14}$/.test(job.phone) || !job.clientName ||
      !job.caption?.endsWith(signature) ||
      !Array.isArray(job.attachments) || !job.attachments.length) {
    throw new Error("The confirmed recipient, caption or attachments are invalid.");
  }
  const url = "https://web.whatsapp.com/send?phone=" + job.phone;
  const tabs = await chrome.tabs.query({url: "https://web.whatsapp.com/*"});
  const tab = tabs.length === 1 ? tabs[0] : tabs.find(candidate => candidate.active);
  if (!tab?.id) throw new Error("Open one signed-in WhatsApp Web tab in Chrome first.");
  const previous = await chrome.tabs.sendMessage(tab.id, {type: "ping"}).catch(() => null);
  await chrome.tabs.update(tab.id, {url, ...(birthdayDraft ? {active:true} : {})});
  await waitForWhatsApp(tab.id, previous?.documentId);
  let result;
  try {
    result = await chrome.tabs.sendMessage(tab.id, {...job, type: birthdayDraft ? "prepare-birthday" : "share"});
  } catch {
    // The message may have been sent before the connection closed.
  }
  if (typeof result?.ok === "boolean" && !result.deliveryPending) return result;
  if (birthdayDraft) throw new Error("Check the open WhatsApp tab for the birthday draft.");
  if (job.selfTest) {
    const verification = await chrome.tabs.sendMessage(tab.id, {...job, type: "verify-self-test"})
      .catch(() => null);
    if (typeof verification?.ok === "boolean") return verification;
  }
  throw new Error("WhatsApp did not confirm delivery. Check the chat before retrying.");
}

async function waitForWhatsApp(tabId, previousDocumentId) {
  for (let attempt = 0; attempt < 35; attempt++) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === "complete" && tab.url?.startsWith("https://web.whatsapp.com/")) {
      const current = await chrome.tabs.sendMessage(tabId, {type: "ping"}).catch(() => null);
      if (current?.ok === true && current.documentId && current.documentId !== previousDocumentId) return;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error("WhatsApp Web did not finish opening the recipient chat. Nothing was sent.");
}
