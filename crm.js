const CRM_ENDPOINT = "https://script.google.com/macros/s/AKfycbz_-85O9h_5mwP6ezNby0V-yMzy7W8GEm6NR0OoAzwj2MEagP0GtOxb5pGPDuIPJGWC2A/exec";

const searchForm = document.querySelector("#crm-search");
const recordInput = document.querySelector("#record-number");
const searchButton = document.querySelector("#search-button");
const status = document.querySelector("#search-status");
const results = document.querySelector("#results");
const tableBody = document.querySelector("#record-table");
const recordChip = document.querySelector("#record-chip");

const rowLabels = [
  ["receivedAt", "Received at"], ["inquiryType", "Inquiry type"],
  ["firstName", "First name"], ["middleName", "Middle name"],
  ["lastName", "Last name"], ["contactNumber", "Contact number"],
  ["email", "Email address"], ["message", "Message"]
];

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const recordNo = recordInput.value.trim();
  if (!/^\d{4,}$/.test(recordNo)) {
    setStatus("Enter a valid record number (starting from 1000).", "error");
    return;
  }

  results.hidden = true;
  tableBody.replaceChildren();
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
    if (!payload || !payload.ok || !payload.record) {
      setStatus(payload?.error || "No record found for that number.", "error");
      return;
    }
    renderRecord(payload.record);
    setStatus("Record found.", "success");
  };
  script.onerror = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timeout);
    cleanup();
    setStatus("The search request failed. Check the Apps Script deployment and try again.", "error");
  };
  script.src = CRM_ENDPOINT + "?recordNo=" + encodeURIComponent(recordNo) + "&callback=" + callbackName + "&_=" + Date.now();
  document.body.append(script);
});

function renderRecord(record) {
  recordChip.textContent = "Record No: " + record.recordNo;
  rowLabels.forEach(([key, label]) => {
    const row = document.createElement("tr");
    const heading = document.createElement("th");
    const value = document.createElement("td");
    heading.scope = "row";
    heading.textContent = label;
    value.textContent = record[key] || "—";
    row.append(heading, value);
    tableBody.append(row);
  });
  results.hidden = false;
}

function setStatus(message, state) {
  status.textContent = message;
  status.className = "search-status" + (state ? " " + state : "");
}
