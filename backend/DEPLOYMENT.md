# RAPHEX Backend Setup — Google Sheets & Apps Script (Step-by-Step)

Follow these steps in your Google account to connect the RAPHEX enquiry form to Google Sheets (and optional Gmail alerts) **without** using n8n or any paid backend.

---

## Step 1: Create Your Google Sheet
1. Open [Google Sheets](https://sheets.google.com) and create a **Blank spreadsheet** (e.g., name it `RAPHEX Student Enquiries`).
2. Copy the **Spreadsheet ID** from the browser URL:
   ```text
   https://docs.google.com/spreadsheets/d/THIS_PART_IS_YOUR_SPREADSHEET_ID/edit
   ```

---

## Step 2: Add the Apps Script Code
1. In your new Google Sheet, click **Extensions → Apps Script** in the top menu.
2. Delete any default `myFunction()` code in `Code.gs`.
3. Open [Code.gs](Code.gs) from this project, copy its entire contents, and paste it into the Apps Script editor.
4. Click **Save** (`Ctrl + S`) and name the project `RAPHEX Enquiry Backend`.

---

## Step 3: Configure Script Properties (Keeps Secrets Out of Frontend)
1. In the left sidebar of the Apps Script editor, click **Project Settings** (gear icon).
2. Scroll down to **Script Properties** and click **Add script property**:
   - **Property:** `SPREADSHEET_ID` → **Value:** `<paste your Spreadsheet ID from Step 1>`
   - **Property:** `SHEET_NAME` → **Value:** `Enquiries` *(optional; defaults to `Enquiries`)*
   - **Property:** `FOUNDER_EMAIL` → **Value:** `<your email address>` *(optional; leave omitted if you want Sheets-only storage with zero email alerts)*
3. Click **Save script properties**.

---

## Step 4: Deploy as a Web App
1. At the top-right of the Apps Script editor, click **Deploy → New deployment**.
2. Click the gear icon next to **Select type** and choose **Web app**.
3. Configure:
   - **Description:** `RAPHEX Enquiries v1`
   - **Execute as:** `Me` *(your Google account)*
   - **Who has access:** `Anyone`
4. Click **Deploy**.
5. Click **Authorize access**, select your Google account, and approve permissions (if Google shows an *"App isn't verified"* screen for your personal script, click **Advanced → Go to RAPHEX Enquiry Backend (unsafe) → Allow**).
6. Copy the generated **Web app URL** (it ends in `/exec`).

---

## Step 5: Wire the Public Config in `js/config.js`
Open `js/config.js` in your project and update only the public fields:

```js
window.RAPHEX_CONFIG = {
  appsScriptUrl: "https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec",
  contactEmail: "your-official-email@example.com",
  whatsappNumber: "91XXXXXXXXXX",
  whatsappDefaultMessage:
    "Hello RAPHEX Team, I submitted a mentorship enquiry and would like to connect."
};
```

> **Security Note:** Never put `SPREADSHEET_ID` or private tokens into `js/config.js`. Only the public `/exec` URL, public contact email, and public WhatsApp number belong there.

---

## Step 6: Test the Integration
1. Submit a test enquiry from your local or hosted RAPHEX website.
2. Confirm you are redirected to `success.html` with a `RAPHEX-YYYYMMDD-XXXX` Reference ID.
3. Open your Google Sheet and confirm the `Enquiries` tab auto-created the bold header row and appended your test submission with `Status = New`.
4. Submit the exact same contact + service again and confirm it returns *"Your Enquiry Is Already Recorded"* without creating a duplicate row.
