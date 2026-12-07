const whatsappDocumentId = crypto.randomUUID();
chrome.runtime.onMessage.addListener((job, sender, reply) => {
  if (sender.id !== chrome.runtime.id || sender.tab) return;
  if (job.type === "ping") {
    reply({ok: true, documentId: whatsappDocumentId});
    return;
  }
  if (job.type === "verify-self-test" && job.selfTest) {
    verifySelfTest(job).then(reply, error => reply({ok: false, error: error.message}));
    return true;
  }
  if (!["share", "prepare-birthday"].includes(job.type)) return;
  share(job).then(reply, error => reply({ok: false, error: error.message}));
  return true;
});

const visible = elements => Array.from(elements).filter(element => element.getClientRects().length);
const label = element => element.getAttribute("aria-label") || element.textContent.trim();
async function waitFor(find, message) {
  const deadline = Date.now() + 20000;
  do {
    const result = find();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 250));
  } while (Date.now() < deadline);
  throw new Error(message);
}

async function share(job) {
  const normalize = text => text.trim().toLocaleLowerCase();
  let verifiedContactPhone = false;
  const sameRecipient = () => {
    const main = document.querySelector("#main");
    if (!main) return false;
    const recipient = [...main.querySelectorAll('[contenteditable="true"][aria-label]')]
      .map(element => label(element).match(/^Type a message to (.+)$/i)?.[1])
      .find(Boolean);
    if (!recipient) return false;
    const numberMatches = /^[+\d\s()-]+$/.test(recipient) &&
      recipient.replace(/\D/g, "") === job.phone;
    if (job.selfTest) {
      const header = main.querySelector("header");
      return numberMatches && !!header && (
        [...header.querySelectorAll("[title], [aria-label]")].some(element =>
          normalize(element.getAttribute("title") || element.getAttribute("aria-label")) === "message yourself") || /\bMessage yourself\b/i.test(header.textContent));
    }
    return numberMatches ||
      (verifiedContactPhone || new URL(location.href).searchParams.get("phone") === job.phone) &&
      normalize(recipient) === normalize(job.clientName);
  };
  if (!job.selfTest) {
    await waitFor(() => sameRecipient() || [...document.querySelectorAll('#main [contenteditable="true"][aria-label]')]
      .some(element => normalize(label(element)) === normalize("Type a message to " + job.clientName)),
    "WhatsApp did not open the confirmed client's chat. Nothing was sent.");
    if (!sameRecipient()) {
      const info = await waitFor(() => visible(document.querySelectorAll('#main header [aria-label="Contact info"]'))[0],
        "WhatsApp contact information could not be opened. Nothing was sent.");
      info.click();
      const phone = await waitFor(() => visible(document.querySelectorAll('[data-testid="contact-info-secondary-title"]'))
        .find(node => /^[+\d\s()-]+$/.test(node.textContent.trim()) && node.textContent.replace(/\D/g, "") === job.phone),
        "WhatsApp contact number does not match the confirmed number. Nothing was sent.");
      let panel = phone.parentElement;
      let close;
      while (panel && panel !== document.body) {
        const buttons = visible(panel.querySelectorAll('button[aria-label="Close"], [role="button"][aria-label="Close"]'));
        if (buttons.length === 1) { close = buttons[0]; break; }
        if (buttons.length > 1) break;
        panel = panel.parentElement;
      }
      if (!close) throw new Error("WhatsApp contact panel could not be closed safely. Nothing was sent.");
      close.click();
      await waitFor(() => !phone.isConnected || !phone.getClientRects().length, "WhatsApp contact panel is still open. Nothing was sent.");
      verifiedContactPhone = true;
    }
  }
  await waitFor(sameRecipient, job.selfTest
    ? "WhatsApp did not verify the entered number as your self-chat."
    : "WhatsApp could not verify the chat against the confirmed recipient.");
  const chatHeader = () => {
    const header = document.querySelector("#main header");
    const title = header?.querySelector('[data-testid="conversation-info-header-chat-title"]');
    return title ? normalize(title.textContent) : "";
  };
  const verifiedHeader = chatHeader();
  if (!verifiedHeader) throw new Error("WhatsApp contact title could not be verified. Nothing was sent.");
  const birthdayDraft = job.type === "prepare-birthday";
  const attachmentMenuItem = () => visible(document.querySelectorAll('[role="menuitem"]'))
    .find(item => birthdayDraft ? /^photos\s*(?:&|and)\s*videos$/i.test(label(item)) : label(item) === "Document");
  const attachControl = () => visible(document.querySelectorAll('#main footer [aria-label="Attach"]'))[0];
  let documentItem = attachmentMenuItem();
  if (!documentItem) {
    const attach = await waitFor(attachControl, "WhatsApp attachment control unavailable. Nothing was sent.");
    if (attach.getAttribute("aria-expanded") !== "true") attach.click();
    // The recipient panel may still be closing and consume the initial click.
    for (let attempt = 0; attempt < 12 && !attachmentMenuItem(); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    if (!attachmentMenuItem()) {
      const current = attachControl();
      if (current?.getAttribute("aria-expanded") === "false" && chatHeader() === verifiedHeader) current.click();
    }
    documentItem = await waitFor(attachmentMenuItem, "WhatsApp attachment menu did not open in the verified chat.");
  }
  const previous = new Set(document.querySelectorAll('input[type="file"]'));
  // Suppress the platform file picker while WhatsApp creates its document input.
  document.addEventListener("click", event => {
    if (event.target instanceof HTMLInputElement && event.target.type === "file") event.preventDefault();
  }, {capture: true, once: true});
  documentItem.click();
  const input = await waitFor(() => {
    const candidates = Array.from(document.querySelectorAll('input[type="file"]'))
      .filter(element => !previous.has(element) && (birthdayDraft
        ? /image\//i.test(element.accept)
        : (!element.accept || element.accept === "*" || element.accept === "*/*")));
    return candidates.length === 1 ? candidates[0] : null;
  }, "WhatsApp did not expose an unambiguous document input.");
  const transfer = new DataTransfer();
  for (const attachment of job.attachments) {
    const blob = await (await fetch(attachment.data)).blob();
    transfer.items.add(new File([blob], attachment.name, {type: blob.type}));
  }
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", {bubbles: true}));
  const composer = await waitFor(() =>
    visible(document.querySelectorAll('[contenteditable="true"]')).find(element =>
      label(element) === "Add a caption" || element.getAttribute("aria-placeholder") === "Add a caption"),
  "WhatsApp attachment caption unavailable.");
  composer.focus();
  const clipboard = new DataTransfer();
  clipboard.setData("text/plain", job.caption);
  const useNativeInsertion = composer.dispatchEvent(new ClipboardEvent("paste", {
    clipboardData: clipboard, bubbles: true, cancelable: true
  }));
  if (useNativeInsertion && !document.execCommand("insertText", false, job.caption)) {
    throw new Error("WhatsApp caption could not be entered. Nothing was sent.");
  }
  const expected = job.caption.split("\n").map(line => line.trim()).filter(Boolean);
  const actual = () => composer.innerText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  await waitFor(() => JSON.stringify(actual()) === JSON.stringify(expected),
    "WhatsApp did not preserve the caption text and signature line. Nothing was sent.");
  const send = await waitFor(() =>
    visible(document.querySelectorAll("button,[role=button]")).find(element =>
      label(element) === "Send " + job.attachments.length + " selected" || (birthdayDraft && label(element) === "Send")),
  "WhatsApp attachment preview could not be verified.");
  // The attachment preview can hide the regular chat composer. Keep checking
  // the verified chat header on the dedicated tab until the send click.
  if (chatHeader() !== verifiedHeader) {
    throw new Error("WhatsApp contact title changed after recipient verification. Nothing was sent.");
  }
  const signature = job.type === "prepare-birthday" ? "Bharat Patni Astrologer." : "Bharat Patni Astrologer";
  if (composer.innerText.trim().split(/\r?\n/).at(-1)?.trim() !== signature) {
    throw new Error("WhatsApp did not preserve the signature on the last caption line. Nothing was sent.");
  }
  if (job.type === "prepare-birthday") return {ok:true,prepared:true};
  const outgoingRows = () => visible(document.querySelectorAll('#main [role="row"]'))
    .filter(row => row.querySelector('[data-icon="tail-out"], [aria-label="You:"]'));
  const existingRows = new Set(outgoingRows());
  const existingIds = new Set([...existingRows]
    .map(row => row.closest("[data-id]")?.getAttribute("data-id")).filter(Boolean));
  send.click();
  try {
    await waitFor(() => job.attachments.every(file =>
    outgoingRows().some(row => {
      const id = row.closest("[data-id]")?.getAttribute("data-id");
      if (existingRows.has(row) || (id && existingIds.has(id)) ||
          !row.textContent.includes(job.caption.split("\n")[0]) && file === job.attachments[0] ||
          !row.textContent.includes(file.name)) return false;
      return [...row.querySelectorAll("[aria-label]")].some(element =>
        /^(Sent|Delivered|Read)$/i.test(element.getAttribute("aria-label").trim()));
    })), "WhatsApp send status is unknown. Check the chat before retrying.");
  } catch (error) {
    if (job.selfTest) return {ok: false, deliveryPending: true, error: error.message};
    throw error;
  }
  return {ok: true};
}

async function verifySelfTest(job) {
  const [{name}] = job.attachments;
  const firstLine = job.caption.split("\n")[0];
  if (!/^Bharat-Patni-QA-[a-f0-9]{8}\.pdf$/.test(name) ||
      !firstLine.endsWith(name.match(/[a-f0-9]{8}(?=\.pdf$)/)[0])) throw new Error("QA marker mismatch.");
  await waitFor(() => {
    const main = document.querySelector("#main");
    if (!/Message yourself/i.test(main?.querySelector("header")?.textContent || "")) return false;
    return [...main.querySelectorAll('[role="row"]')].some(row =>
      row.querySelector('[data-icon="tail-out"], [aria-label="You:"]') &&
      row.innerText.includes(name) && row.innerText.includes(firstLine) &&
      row.innerText.split("\n").some(line => line.trim() === "Bharat Patni Astrologer") &&
      [...row.querySelectorAll("[aria-label]")].some(node =>
        /^(Sent|Delivered|Read)$/i.test(node.getAttribute("aria-label").trim())));
  }, "QA PDF status is unknown. Check the self-chat before retrying.");
  return {ok: true};
}
