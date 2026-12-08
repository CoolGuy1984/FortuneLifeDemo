/**
 * Google Apps Script backend for public contact submissions and CRM lookup.
 * Deploy as a web app that executes as the owner. This current deployment is
 * public so the site can submit and the CRM can query; CRM data is therefore
 * accessible to anyone who can use the CRM page.
 */
const SPREADSHEET_ID = "1mVF26qWEkz8-FczJw64BnNNHM05doJkYqhNg3gANGq4";
const SHEET_NAME = "Submissions";
const FIRST_RECORD_NO = 1000;
const HEADERS = [
  "Record No", "Received at", "Inquiry type", "First name", "Middle name",
  "Last name", "Contact number", "Email", "Message"
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const fields = (e && e.parameter) || {};
    const required = ["inquiryType", "firstName", "lastName", "contactNumber", "email"];
    required.forEach((key) => {
      if (!String(fields[key] || "").trim()) throw new Error("Missing required field: " + key);
    });

    lock.waitLock(10000);
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = getSubmissionsSheet_(spreadsheet);
    const recordNo = backfillAndGetNextRecordNo_(sheet);
    sheet.appendRow([
      recordNo, new Date(), safeCell_(fields.inquiryType), safeCell_(fields.firstName),
      safeCell_(fields.middleName), safeCell_(fields.lastName), safeCell_(fields.contactNumber),
      safeCell_(fields.email), safeCell_(fields.message)
    ]);
    console.log("Saved record " + recordNo + " to " + spreadsheet.getName() + " / " + sheet.getName() + " row " + sheet.getLastRow());
    return json_({ ok: true, recordNo: recordNo });
  } catch (error) {
    console.error(error && error.stack ? error.stack : String(error));
    throw error;
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

// CRM JSONP endpoint. A callback is required for cross-origin browser reads.
function doGet(e) {
  const params = (e && e.parameter) || {};
  const callback = String(params.callback || "");
  if (!/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) return json_({ ok: false, error: "A valid callback is required." });

  const recordNo = Number(String(params.recordNo || "").trim());
  let result;
  if (!Number.isInteger(recordNo) || recordNo < FIRST_RECORD_NO) {
    result = { ok: false, error: "Enter a valid record number." };
  } else {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      const sheet = getSubmissionsSheet_(SpreadsheetApp.openById(SPREADSHEET_ID));
      backfillAndGetNextRecordNo_(sheet);
      const lastRow = sheet.getLastRow();
      const values = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues() : [];
      const row = values.find((item) => Number(item[0]) === recordNo);
      result = row ? { ok: true, record: rowToObject_(row) } : { ok: false, error: "No record found for that number." };
    } catch (error) {
      console.error(error && error.stack ? error.stack : String(error));
      result = { ok: false, error: "The record search failed. Check Apps Script executions." };
    } finally {
      if (lock.hasLock()) lock.releaseLock();
    }
  }

  const payload = JSON.stringify(result).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return ContentService.createTextOutput(callback + "(" + payload + ");")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function getSubmissionsSheet_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    return sheet;
  }
  const firstHeader = String(sheet.getRange(1, 1).getDisplayValue()).trim().toLowerCase();
  if (firstHeader !== "record no") sheet.insertColumnBefore(1);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  return sheet;
}

// Gives prior submissions numbers too, then returns the next unused number.
function backfillAndGetNextRecordNo_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return FIRST_RECORD_NO;
  const range = sheet.getRange(2, 1, lastRow - 1, HEADERS.length);
  const rows = range.getValues();
  let next = FIRST_RECORD_NO;
  rows.forEach((row) => {
    const number = Number(row[0]);
    if (Number.isInteger(number) && number >= FIRST_RECORD_NO && number >= next) next = number + 1;
  });
  rows.forEach((row, index) => {
    const hasSubmissionData = row.slice(1).some((value) => value !== "" && value !== null);
    const inquiryType = String(row[2] || "").trim().toUpperCase();
    if (!row[0] && hasSubmissionData && inquiryType !== "TEST") {
      sheet.getRange(index + 2, 1).setValue(next++);
    }
  });
  return next;
}

function rowToObject_(row) {
  const received = row[1] instanceof Date
    ? Utilities.formatDate(row[1], Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss")
    : String(row[1] || "");
  return {
    recordNo: String(row[0]), receivedAt: received, inquiryType: String(row[2] || ""),
    firstName: String(row[3] || ""), middleName: String(row[4] || ""),
    lastName: String(row[5] || ""), contactNumber: String(row[6] || ""),
    email: String(row[7] || ""), message: String(row[8] || "")
  };
}

function safeCell_(value) {
  const text = String(value || "").trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

// Optional: run manually in the Apps Script editor to verify write access.
function testSpreadsheetWrite() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = getSubmissionsSheet_(spreadsheet);
  sheet.appendRow(["TEST", new Date(), "TEST", "Diagnostic", "", "Only", "", "", "TEST WRITE"]);
  console.log("Wrote test row to " + spreadsheet.getName() + " / " + sheet.getName());
}
