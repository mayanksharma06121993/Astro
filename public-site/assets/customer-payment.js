firebase.initializeApp({
apiKey:"AIzaSyD106wvdrJI0PKO93UOWCLRg94pck9O7EU",
authDomain:"astrology-automation.firebaseapp.com",
projectId:"astrology-automation",
storageBucket:"astrology-automation.firebasestorage.app",
messagingSenderId:"121376511405",
appId:"1:121376511405:web:f78dbff52d26b22640fd24"
});

const db = firebase.firestore();
const linkParams = new URLSearchParams(window.location.search);
const token = linkParams.get("token") || "";
const requestId = linkParams.get("requestId") || "";
const body = document.getElementById("paymentBody");
const statusPill = document.getElementById("statusPill");
const PAYMENT_METHODS = {
  idfc: {
    label:"IDFC FIRST Bank",
    upi:"BHARATPAT.09@idfcbank",
    name:"Bharat Patni Astrologer",
    image:"/assets/payment-idfc.jpeg",
    account:"Current Account | 10167588633 | IFSC IDFB0041264"
  },
  kotak: {
    label:"Kotak Mahindra Bank",
    upi:"vedicastrologer@kotak",
    name:"Bharat Patni",
    image:"/assets/payment-kotak.jpeg",
    account:"Savings | 9755099450 | IFSC KKBK0005951"
  }
};
let activeRequestId = "";

function escapeHtml(value){
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[character]);
}

function money(amount){
  return "INR " + Number(amount || 0).toLocaleString("en-IN");
}

function upiLink(methodKey){
  const method = PAYMENT_METHODS[methodKey];
  const params = new URLSearchParams({
    pa: method.upi,
    pn: method.name,
    cu: "INR",
    tn: "Bharat Patni Astrologer Payment"
  });
  return "upi://pay?" + params.toString();
}

function renderReceipt(request){
  const verified = request.status === "paid";
  statusPill.textContent = verified ? "Payment Verified" : "Awaiting Verification";
  const method = PAYMENT_METHODS[request.paymentMethod || "idfc"] || PAYMENT_METHODS.idfc;
  body.innerHTML = `
    <div class="receipt">
      <h2>${verified ? "Verified Payment" : "Submission Receipt"}</h2>
      ${verified ? `<div class="receipt-row"><span>Receipt No.</span><strong>${escapeHtml(request.receiptNumber || "-")}</strong></div>` : ""}
      <div class="receipt-row"><span>Transaction ID</span><strong>${escapeHtml(request.transactionId || "-")}</strong></div>
      <div class="receipt-row"><span>Amount</span><strong>${money(request.amount)}</strong></div>
      <div class="receipt-row"><span>Payment Method</span><strong>${method.label}</strong></div>
      <div class="receipt-row"><span>Client</span><strong>${escapeHtml(request.clientName || "-")}</strong></div>
      <div class="receipt-row"><span>Status</span><strong>${verified ? "Verified" : "Awaiting verification"}</strong></div>
      <p class="message">${verified ? "Your payment has been verified by the office." : "Your transaction details have been received and are awaiting office verification. This submission receipt is not confirmation of payment."}</p>
      <div class="actions">
        <button type="button" data-print>Print Receipt</button>
      </div>
    </div>
  `;
}

function methodCard(key){
  const method = PAYMENT_METHODS[key];
  return `
    <div class="payment-method">
      <div class="method-head">
        <strong>${method.label}</strong>
        <span>${key.toUpperCase()}</span>
      </div>
      <div class="qr-wrap">
        <img src="${method.image}" alt="${method.label} QR Code">
      </div>
      <div class="method-details">
        <div class="upi-id">UPI: ${method.upi}</div>
        <div>${method.account}</div>
        <div class="actions">
          <a class="pay-link" href="${upiLink(key)}">Open UPI App</a>
          <button class="secondary" type="button" data-copy="${method.upi}">Copy UPI</button>
        </div>
      </div>
    </div>
  `;
}

function getRequestedMethodKey(request){
  return PAYMENT_METHODS[request.paymentMethod] ? request.paymentMethod : "idfc";
}

function renderRequest(request){
  if(request.status === "paid" || request.status === "payment-submitted"){
    renderReceipt(request);
    return;
  }

  if(!["pending", "qr-shared"].includes(request.status)){
    renderInvalid("This payment request is no longer available.");
    return;
  }
  statusPill.textContent = "Pending";
  const methodKey = getRequestedMethodKey(request);
  const method = PAYMENT_METHODS[methodKey];
  body.innerHTML = `
    <h2>${method.label} Payment QR</h2>
    <div class="summary-grid">
      <div class="item"><span>Client</span><strong>${escapeHtml(request.clientName || "-")}</strong></div>
      <div class="item"><span>UPI ID</span><strong>${method.upi}</strong></div>
      <div class="item"><span>QR Selected</span><strong>${method.label}</strong></div>
    </div>
    <div class="payment-grid single-method">
      ${methodCard(methodKey)}
    </div>
    <div class="confirm-box">
      <h3>Payment Instructions</h3>
      <p class="message">Scan this QR to pay. Enter the amount manually in the UPI app. The QR image remains fixed.</p>
      <div class="actions">
        <button type="button" data-copy="${method.upi}">Copy UPI ID</button>
        <button class="secondary" type="button" data-print>Print Page</button>
      </div>
    </div>
    <form id="submissionForm" class="confirm-box">
      <h3>Submit Transaction Details</h3>
      <p class="message">After paying, submit your transaction reference for office verification.</p>
      <div class="confirm-grid">
        <label>Transaction ID / UTR<input id="transactionId" required maxlength="80" autocomplete="off"></label>
        <label>Payer Name<input id="payerName" maxlength="120" autocomplete="name"></label>
      </div>
      <div class="actions"><button type="submit">Submit for Verification</button></div>
      <p id="submissionMessage" class="message" role="status"></p>
    </form>
  `;
  document.getElementById("submissionForm").addEventListener("submit", submitPayment);
}

async function submitPayment(event){
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  if(button.disabled) return;
  const transactionId = document.getElementById("transactionId").value.trim();
  const payerName = document.getElementById("payerName").value.trim();
  const message = document.getElementById("submissionMessage");
  if(!transactionId){
    message.textContent = "Enter your transaction ID / UTR.";
    return;
  }
  button.disabled = true;
  message.textContent = "Submitting transaction details...";
  try{
    const ref = db.collection("paymentRequests").doc(activeRequestId);
    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      if(!snapshot.exists || snapshot.data().token !== token) throw new Error("Invalid payment link.");
      if(!["pending", "qr-shared"].includes(snapshot.data().status)){
        throw new Error("This request has already been submitted or closed. Refresh to see its status.");
      }
      transaction.update(ref, {
        status:"payment-submitted",
        transactionId,
        payerName,
        submittedAt:firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt:firebase.firestore.FieldValue.serverTimestamp()
      });
    });
    await loadRequest();
  }catch(error){
    console.error("Payment submission error", error);
    message.textContent = "Unable to submit. Refresh to check the current status before retrying.";
    button.disabled = false;
  }
}

function copyText(value){
  navigator.clipboard.writeText(value).then(() => alert("Copied"));
}

function renderInvalid(message){
  statusPill.textContent = "Invalid";
  body.innerHTML = `<p class="message error">${escapeHtml(message || "Payment link is invalid or expired.")}</p>`;
}

async function loadRequest(){
  if(!token){
    renderInvalid("Payment token missing.");
    return;
  }
  if(token.includes("/") || token.length > 80){
    renderInvalid("Payment link is invalid.");
    return;
  }

  try{
    let resolvedRequestId = requestId;
    if(!resolvedRequestId){
      const lookup = await db.collection("paymentLinkLookup").doc(token).get();
      if(!lookup.exists){
        renderInvalid("Payment link not found. Please contact the office for an updated link.");
        return;
      }
      resolvedRequestId = lookup.data().requestId;
    }
    if(typeof resolvedRequestId !== "string" || !resolvedRequestId || resolvedRequestId.includes("/") || resolvedRequestId.length > 100){
      renderInvalid("Payment link is invalid.");
      return;
    }
    const snapshot = await db.collection("paymentRequests").doc(resolvedRequestId).get();

    if(!snapshot.exists || snapshot.data().token !== token){
      renderInvalid("Payment link not found.");
      return;
    }

    activeRequestId = snapshot.id;
    renderRequest({ id: activeRequestId, ...snapshot.data() });
  }catch(error){
    console.error("Payment load error", error);
    renderInvalid("Unable to load payment details.");
  }
}

loadRequest();

body.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button?.hasAttribute("data-print")) window.print();
  if (button?.dataset.copy) copyText(button.dataset.copy);
});
