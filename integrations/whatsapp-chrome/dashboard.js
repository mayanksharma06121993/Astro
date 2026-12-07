const channel = "bharatpatni-whatsapp-share";
window.addEventListener("message", async event => {
  const request = event.data;
  if (event.source !== window || event.origin !== location.origin ||
      request?.channel !== channel || !["send", "birthday-draft", "capabilities"].includes(request.type) ||
      typeof request.id !== "string") return;
  if (request.type === "capabilities") {
    window.postMessage({channel, type: "capabilities-result", id: request.id, selfTest: true, birthdayDraft: true}, location.origin);
    return;
  }
  const reply = result => window.postMessage({
    channel, type: "result", id: request.id, ...result
  }, location.origin);
  try {
    const files = request.files;
    if (!Array.isArray(files) || files.length < 1 || files.length > 20 ||
        files.some(file => !(file instanceof File)) ||
        files.reduce((total, file) => total + file.size, 0) > 20 * 1024 * 1024) {
      throw new Error("Select up to 20 attachments totaling at most 20 MB.");
    }
    // Chrome extension messages use JSON serialization.
    const attachments = await Promise.all(files.map(file => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Unable to read an attachment."));
      reader.onload = () => resolve({name: file.name, data: reader.result});
      reader.readAsDataURL(file);
    })));
    reply(await chrome.runtime.sendMessage({
      type: request.type, selfTest: request.selfTest === true, phone: request.phone, clientName: request.clientName, caption: request.caption, attachments
    }));
  } catch (error) {
    reply({ok: false, error: error.message});
  }
});
window.postMessage({channel, type: "ready"}, location.origin);
