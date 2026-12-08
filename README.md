# Fortune Life Contact Us replica

A single-page HTML/CSS/JavaScript recreation of Fortune Life's Contact Us page.

## Files

- `index.html` — page structure and contact fields
- `styles.css` — responsive layout and styling
- `script.js` — mobile navigation and form submission
- `apps-script/Code.gs` — Google Apps Script backend that appends submissions, assigns record numbers, and supports CRM lookup
- `crm.html`, `crm.css`, `crm.js` — CRM lookup page

The logo uses `images/fortunelife.png`. The hero banner uses the image asset from the reference site; replace its URL in `styles.css` if you prefer a locally hosted image.

## Google Sheets backend and CRM

The Apps Script endpoint is configured in `script.js` and `crm.js`. The Apps Script file has the converted spreadsheet ID set. Paste the latest `apps-script/Code.gs` into the Apps Script editor, save it, then **Deploy > Manage deployments > Edit > New version > Deploy**. The backend assigns record numbers starting at `1000`, adds a `Record No` column before `Received at`, and backfills old submission rows when the new code first runs.

The CRM page can search by record number and is linked from the contact page. It uses a JSONP lookup through the Apps Script endpoint because a static webpage cannot read Apps Script's cross-origin response directly.

**Access warning:** This CRM endpoint is public to anyone who can reach the CRM page, and record numbers are sequential. A visitor could search for records and see names, contact details, email addresses, and messages. Restrict the CRM to signed-in authorized staff before publishing it on a public website if those details must remain private.

After deploying the Apps Script update, publish `index.html`, `styles.css`, `script.js`, `crm.html`, `crm.css`, `crm.js`, and the `images` folder together over HTTPS.

The website sends form-encoded fields to Apps Script. Because the browser cannot read Apps Script's cross-origin response, it cannot confirm whether the script successfully wrote the row. Verify test submissions in the sheet and check the Apps Script project's **Executions** page if a row is missing. If Google Workspace does not allow public web apps, use an account where the **Anyone** access option is available. Since a public form can receive spam, add server-side rate limiting or spam protection before broad public use.

## Local preview

Open `index.html` in a browser. Before the Apps Script URL is configured, the page will show a setup message instead of claiming a submission was saved.
