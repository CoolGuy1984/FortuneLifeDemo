const CRM_ENDPOINT = "https://script.google.com/macros/s/AKfycbz_-85O9h_5mwP6ezNby0V-yMzy7W8GEm6NR0OoAzwj2MEagP0GtOxb5pGPDuIPJGWC2A/exec";

const searchForm = document.querySelector("#crm-search");
const recordInput = document.querySelector("#record-number");
const phoneInput = document.querySelector("#phone-number");
const searchButton = document.querySelector("#search-button");
const clearButton = document.querySelector("#clear-button");
const zoomIframe = document.querySelector("#zoom-embeddable-phone-iframe");
const status = document.querySelector("#search-status");
const results = document.querySelector("#results");
const tableBody = document.querySelector("#record-table");
const recordChip = document.querySelector("#record-chip");
let activeRequestToken = 0;
let activeRequestCancel = null;
const handledCallIds = new Set();
let lastAutoSearch = { phone: "", time: 0 };

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  searchRecords();
});

clearButton.addEventListener("click", clearSearch);

function clearSearch() {
  if (activeRequestCancel) activeRequestCancel();
  activeRequestToken += 1;
  recordInput.value = "";
  phoneInput.value = "";
  results.hidden = true;
  tableBody.replaceChildren();
  recordChip.textContent = "";
  setStatus("", "");
  searchButton.disabled = false;
}

function searchRecords() {
  const recordNo = recordInput.value.trim();
  const phoneNumber = phoneInput.value.trim();
  if (Boolean(recordNo) === Boolean(phoneNumber)) {
    setStatus("Enter either a record number or a phone number.", "error");
    return;
  }
  if (recordNo && !/^\d{4,}$/.test(recordNo)) {
    setStatus("Enter a valid record number (starting from 1000).", "error");
    return;
  }
  if (phoneNumber.replace(/\D/g, "").length < 7) {
    if (phoneNumber) {
      setStatus("Enter a valid phone number.", "error");
      return;
    }
  }

  if (activeRequestCancel) activeRequestCancel();
  const requestToken = ++activeRequestToken;
  results.hidden = true;
  tableBody.replaceChildren();
  recordChip.textContent = "";
  setStatus("Searching…", "");
  searchButton.disabled = true;

  const callbackName = "crmSearch_" + Date.now() + "_" + Math.floor(Math.random() * 1000000);
  const script = document.createElement("script");
  let finished = false;
  let timeout;
  const cleanup = () => {
    delete window[callbackName];
    script.remove();
    if (activeRequestToken === requestToken) {
      searchButton.disabled = false;
      activeRequestCancel = null;
    }
  };
  activeRequestCancel = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timeout);
    cleanup();
  };
  timeout = window.setTimeout(() => {
    if (finished) return;
    finished = true;
    cleanup();
    if (requestToken !== activeRequestToken) return;
    setStatus("The search did not respond. Check the Apps Script deployment and try again.", "error");
  }, 15000);

  window[callbackName] = (payload) => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timeout);
    cleanup();
    if (requestToken !== activeRequestToken) return;
    if (!payload || !payload.ok) {
      setStatus(payload?.error || "No matching records found.", "error");
      return;
    }
    const records = payload.records || (payload.record ? [payload.record] : []);
    if (!records.length) {
      setStatus("No records found for that phone number.", "error");
      return;
    }
    renderRecords(records);
    setStatus(records.length === 1 ? "1 record found." : records.length + " records found.", "success");
  };
  script.onerror = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timeout);
    cleanup();
    if (requestToken !== activeRequestToken) return;
    setStatus("The search request failed. Check the Apps Script deployment and try again.", "error");
  };

  const params = new URLSearchParams({ callback: callbackName, _: String(Date.now()) });
  if (recordNo) params.set("recordNo", recordNo);
  else params.set("phoneNumber", phoneNumber);
  script.src = CRM_ENDPOINT + "?" + params.toString();
  document.body.append(script);
}

function renderRecords(records) {
  records.forEach((record) => {
    const row = document.createElement("tr");
    const name = [record.firstName, record.middleName, record.lastName].filter(Boolean).join(" ");
    const values = [
      record.recordNo, record.receivedAt, record.inquiryType, name,
      record.contactNumber, record.email, record.message
    ];
    values.forEach((text) => {
      const cell = document.createElement("td");
      cell.textContent = text || "—";
      row.append(cell);
    });
    tableBody.append(row);
  });
  recordChip.textContent = records.length + (records.length === 1 ? " record" : " records");
  results.hidden = false;
}

function setStatus(message, state) {
  status.textContent = message;
  status.className = "search-status" + (state ? " " + state : "");
}

// Zoom Phone can launch this page with ?phone=%E (caller ID in E.164 format).
// Accept alternate parameter names too, in case the Zoom URL is configured differently.
const launchParams = new URLSearchParams(window.location.search);
const callerNumber = launchParams.get("phone") || launchParams.get("phoneNumber") ||
  launchParams.get("number") || launchParams.get("callerNumber") || launchParams.get("caller");
if (callerNumber) {
  phoneInput.value = callerNumber;
  searchRecords();
}

/* Smart Embed posts call events to the page after the admin installs it,
   allowlists the website, and the agent signs in to the embedded phone. */
window.addEventListener("message", (event) => {
  if (event.origin !== "https://applications.zoom.us" ||
      event.source !== zoomIframe.contentWindow) return;

  const message = event.data;
  if (!message || !["zp-call-ringing-event", "zp-call-connected-event"].includes(message.type)) return;
  const call = message.data || {};
  if (call.direction !== "inbound") return;

  const callerNumber = call.caller && (call.caller.phoneNumber || call.caller.number);
  if (!callerNumber) return;

  const callId = call.callId ? String(call.callId) : "";
  if (callId && handledCallIds.has(callId)) return;
  if (callId) {
    handledCallIds.add(callId);
    if (handledCallIds.size > 50) handledCallIds.delete(handledCallIds.values().next().value);
  } else if (lastAutoSearch.phone === callerNumber && Date.now() - lastAutoSearch.time < 15000) {
    return;
  }

  lastAutoSearch = { phone: callerNumber, time: Date.now() };
  recordInput.value = "";
  phoneInput.value = callerNumber;
  setStatus("Incoming caller detected. Searching the spreadsheet…", "");
  searchRecords();
});
