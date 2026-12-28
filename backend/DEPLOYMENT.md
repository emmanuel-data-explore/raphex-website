# RAPHEX Backend Setup — Google Sheets & Gmail Notifications

## Updating Your Existing Apps Script Deployment
1. Open your Google Sheet → **Extensions → Apps Script**.
2. Replace all contents of `Code.gs` with [Code.gs](Code.gs) and save (`Ctrl + S`).
3. Open **Project Settings** (gear icon) → **Script Properties** and verify:
   - `SPREADSHEET_ID`: `<your Spreadsheet ID>`
   - `SHEET_NAME`: `Registrations` *(optional; defaults to `Registrations`)*
   - `FOUNDER_EMAIL`: `em24082007@gmail.com` *(required for Gmail notifications)*
   - `CO_FOUNDER_EMAIL`: `<co-founder email>` *(optional; also receives Gmail notifications)*
4. Click **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**.
   *(Keeps your existing `/exec` URL unchanged.)*
