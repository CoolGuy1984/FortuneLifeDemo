const CRM_ENDPOINT = "https://script.google.com/macros/s/AKfycbz_-85O9h_5mwP6ezNby0V-yMzy7W8GEm6NR0OoAzwj2MEagP0GtOxb5pGPDuIPJGWC2A/exec";

const searchForm = document.querySelector("#crm-search");
const recordInput = document.querySelector("#record-number");
const phoneInput = document.querySelector("#phone-number");
const searchButton = document.querySelector("#search-button");
const status = document.querySelector("#search-status");
const results = document.querySelector("#results");
const tableBody = document.querySelector("#record-table");
const recordChip = document.querySelector("#record-chip");

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  searchRecords();
});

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

  results.hidden = true;
  tableBody.replaceChildren();
  recordChip.textContent = "";
  setStatus("Searching…", "");
  searchButton.disabled = true;

  const callbackName = "crmSearch_" + Date.now() + "_" + Math.floor(Math.random() * 1000000);
  const script = document.createElement("script");
  let finished = false;
  const cleanup = () => {
    delete window[callbackName];
    script.remove();
    searchButton.disabled = false;
  };
  const timeout = window.setTimeout(() => {
    if (finished) return;
    finished = true;
    cleanup();
    setStatus("The search did not respond. Check the Apps Script deployment and try again.", "error");
  }, 15000);

  window[callbackName] = (payload) => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timeout);
    cleanup();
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
