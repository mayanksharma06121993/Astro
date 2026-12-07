const form = document.querySelector("form");
const status = document.querySelector('[role="status"]');
const button = form.querySelector("button");

// Keep the fixture entirely in memory.
function makePdf() {
  const content = "BT /F1 16 Tf 40 150 Td (Synthetic Bharat Patni WhatsApp QA) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream"
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
    return offset;
  });
  const xref = pdf.length;
  pdf += "xref\n0 6\n0000000000 65535 f \n";
  for (const offset of offsets) pdf += String(offset).padStart(10, "0") + " 00000 n \n";
  return pdf + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const phone = new FormData(form).get("phone").replace(/\D/g, "");
  if (!/^[1-9]\d{9,14}$/.test(phone)) {
    status.textContent = "Enter your WhatsApp number with its country code.";
    return;
  }
  button.disabled = true;
  status.textContent = "Running the self-chat test...";
  const marker = crypto.randomUUID().slice(0, 8);
  try {
    const result = await chrome.runtime.sendMessage({
      type: "self-test", phone, clientName: phone,
      caption: "Synthetic WhatsApp QA " + marker + "\n\nBharat Patni Astrologer",
      attachments: [{
        name: "Bharat-Patni-QA-" + marker + ".pdf",
        data: "data:application/pdf;base64," + btoa(makePdf())
      }]
    });
    status.textContent = result?.ok ? "PASS: PDF sent. No local file was created." :
      result?.error || "No result. Check WhatsApp before retrying.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
