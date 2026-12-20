/**
 * RAPHEX Student Enquiry Backend — Google Apps Script Web App
 * ----------------------------------------------------------
 * Stores student enquiries in Google Sheets with server-side validation,
 * formula-injection sanitization, honeypot filtering, and duplicate detection.
 * Optionally sends founder Gmail alerts when FOUNDER_EMAIL is configured.
 *
 * Configuration (stored securely in Project Settings -> Script Properties):
 *   SPREADSHEET_ID : Required. The ID from your Google Sheet URL.
 *   SHEET_NAME     : Optional. Defaults to "Enquiries".
 *   FOUNDER_EMAIL  : Optional. If set, sends an email alert on new enquiries.
 */

const HEADERS = [
  "Reference_ID",
  "Timestamp_IST",
  "Full_Name",
  "Email",
  "Mobile",
  "College",
  "Degree",
  "Discipline",
  "Department",
  "Academic_Year",
  "Service",
  "Domain",
  "Interdisciplinary",
  "Idea_Notes",
  "Status",
  "Source_Page"
];

function doGet() {
  return jsonResponse({
    ok: true,
    service: "RAPHEX Student Enquiry API",
    timestamp: formatIstNow()
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (lockErr) {
    return jsonResponse({ ok: false, error: "Server busy. Please try again in a moment." });
  }

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "Empty request body." });
    }

    let data;
    try {
      data = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse({ ok: false, error: "Invalid JSON payload." });
    }

    // Honeypot bot trap
    if (String(data.website_url || "").trim() !== "") {
      return jsonResponse({ ok: false, error: "Rejected submission." });
    }

    const fullName = cleanText(data.fullName, 120);
    const email = cleanText(data.email, 160).toLowerCase();
    const phone = cleanText(data.phone, 24);
    const college = cleanText(data.college, 180);
    const degree = cleanText(data.degree, 80);
    const discipline = cleanText(data.discipline, 80);
    const department = cleanText(data.department, 120);
    const academicYear = cleanText(data.academicYear, 80);
    const service = cleanText(data.service, 100);
    const domain = cleanText(data.domain, 100);
    const interdisciplinary = cleanText(data.interdisciplinary, 10) === "Yes" ? "Yes" : "No";
    const notes = cleanText(data.notes, 1500);
    const sourcePage = cleanText(data.sourcePage, 120) || "/";

    // Server-side validation
    if (fullName.length < 2) {
      return jsonResponse({ ok: false, error: "Full name is required." });
    }
    if (!email && !phone) {
      return jsonResponse({ ok: false, error: "Provide at least an email address or mobile number." });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return jsonResponse({ ok: false, error: "Invalid email address format." });
    }
    const phoneDigits = phone.replace(/\D/g, "");
    if (phone && (phoneDigits.length < 10 || phoneDigits.length > 15)) {
      return jsonResponse({ ok: false, error: "Invalid mobile number format." });
    }
    if (college.length < 2 || !degree || !discipline || !department || !academicYear || !service || !domain) {
      return jsonResponse({ ok: false, error: "Missing required academic or service details." });
    }

    const props = PropertiesService.getScriptProperties();
    let spreadsheetId = cleanText(props.getProperty("SPREADSHEET_ID"), 256);
    const urlMatch = /\/d\/([a-zA-Z0-9-_]+)/.exec(spreadsheetId);
    if (urlMatch) {
      spreadsheetId = urlMatch[1];
    }

    const ss = spreadsheetId
      ? SpreadsheetApp.openById(spreadsheetId)
      : SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      return jsonResponse({ ok: false, error: "Server configuration incomplete (SPREADSHEET_ID not set)." });
    }

    const sheetName = props.getProperty("SHEET_NAME") || "Enquiries";
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
      sheet.setFrozenRows(1);
    }

    // Duplicate check (matching contact + service with Status = New within 24 hours)
    const duplicateRef = findRecentDuplicate(sheet, email, phoneDigits, service);
    if (duplicateRef) {
      return jsonResponse({
        ok: true,
        duplicate: true,
        referenceId: duplicateRef
      });
    }

    const referenceId = generateReferenceId();
    const timestampIst = formatIstNow();

    const row = [
      referenceId,
      timestampIst,
      sanitizeCell(fullName),
      sanitizeCell(email),
      sanitizeCell(phone),
      sanitizeCell(college),
      sanitizeCell(degree),
      sanitizeCell(discipline),
      sanitizeCell(department),
      sanitizeCell(academicYear),
      sanitizeCell(service),
      sanitizeCell(domain),
      interdisciplinary,
      sanitizeCell(notes),
      "New",
      sanitizeCell(sourcePage)
    ];

    sheet.appendRow(row);

    // Optional founder notification (only if FOUNDER_EMAIL is configured in Script Properties)
    const founderEmail = (props.getProperty("FOUNDER_EMAIL") || "").trim();
    if (founderEmail) {
      try {
        sendFounderAlert(founderEmail, {
          referenceId,
          timestampIst,
          fullName,
          email,
          phone,
          college,
          degree,
          discipline,
          department,
          academicYear,
          service,
          domain,
          interdisciplinary,
          notes
        });
      } catch (mailErr) {
        // Enquiry is already saved to Google Sheets; do not fail the student submission
      }
    }

    return jsonResponse({
      ok: true,
      duplicate: false,
      referenceId: referenceId
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: "Server error: " + (err && err.message ? err.message : "Unable to save enquiry.")
    });
  } finally {
    lock.releaseLock();
  }
}

function findRecentDuplicate(sheet, email, phoneDigits, service) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;

  const startRow = Math.max(2, lastRow - 199);
  const numRows = lastRow - startRow + 1;
  const values = sheet.getRange(startRow, 1, numRows, HEADERS.length).getValues();
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;

  for (let i = values.length - 1; i >= 0; i--) {
    const r = values[i];
    const rowRef = String(r[0] || "");
    const rowEmail = String(r[3] || "").replace(/^'/, "").trim().toLowerCase();
    const rowPhoneDigits = String(r[4] || "").replace(/\D/g, "");
    const rowService = String(r[10] || "").replace(/^'/, "").trim();
    const rowStatus = String(r[14] || "").trim();

    if (rowStatus !== "New" || rowService !== service) continue;

    const contactMatch =
      (email && rowEmail && email === rowEmail) ||
      (phoneDigits && rowPhoneDigits && phoneDigits === rowPhoneDigits);

    if (contactMatch) {
      const parsedDate = parseIstTimestamp(String(r[1] || ""));
      if (!parsedDate || parsedDate.getTime() >= cutoffMs) {
        return rowRef || "RAPHEX-EXISTING";
      }
    }
  }
  return null;
}

function sendFounderAlert(founderEmail, info) {
  const subject = `[RAPHEX Enquiry] ${info.service} — ${info.fullName} (${info.referenceId})`;
  const plain =
    `New RAPHEX Student Enquiry\n` +
    `Reference ID: ${info.referenceId}\n` +
    `Submitted (IST): ${info.timestampIst}\n` +
    `Name: ${info.fullName}\n` +
    `Email: ${info.email || "-"}\n` +
    `Mobile: ${info.phone || "-"}\n` +
    `College: ${info.college}\n` +
    `Discipline: ${info.discipline} | ${info.degree} | ${info.department}\n` +
    `Year: ${info.academicYear}\n` +
    `Service: ${info.service}\n` +
    `Domain: ${info.domain} (Interdisciplinary: ${info.interdisciplinary})\n` +
    `Notes:\n${info.notes || "-"}\n`;

  const html =
    `<div style="font-family:Arial,sans-serif;max-width:600px;color:#1f2937;">` +
    `<h2 style="margin:0 0 12px;color:#150C07;">New RAPHEX Student Enquiry</h2>` +
    `<p style="margin:0 0 12px;"><strong>Reference ID:</strong> ${escapeHtml(info.referenceId)}<br>` +
    `<strong>Submitted (IST):</strong> ${escapeHtml(info.timestampIst)}</p>` +
    `<table style="border-collapse:collapse;width:100%;font-size:14px;">` +
    rowHtml("Full Name", info.fullName) +
    rowHtml("Email", info.email || "—") +
    rowHtml("Mobile", info.phone || "—") +
    rowHtml("College", info.college) +
    rowHtml("Academic Stream", `${info.discipline} — ${info.degree} (${info.department})`) +
    rowHtml("Academic Year", info.academicYear) +
    rowHtml("Service Track", info.service) +
    rowHtml("Project Domain", `${info.domain} (Interdisciplinary: ${info.interdisciplinary})`) +
    rowHtml("Idea / Notes", info.notes || "—") +
    `</table></div>`;

  MailApp.sendEmail({
    to: founderEmail,
    subject: subject,
    body: plain,
    htmlBody: html
  });
}

function rowHtml(label, val) {
  return (
    `<tr>` +
    `<td style="padding:6px 10px;border:1px solid #e5e7eb;font-weight:bold;width:34%;">${escapeHtml(label)}</td>` +
    `<td style="padding:6px 10px;border:1px solid #e5e7eb;">${escapeHtml(val)}</td>` +
    `</tr>`
  );
}

function cleanText(val, maxLen) {
  return String(val || "").trim().slice(0, maxLen);
}

function sanitizeCell(val) {
  const s = String(val || "");
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatIstNow() {
  return Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
}

function parseIstTimestamp(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(str);
  if (!m) return null;
  return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+05:30`);
}

function generateReferenceId() {
  const datePart = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyyMMdd");
  const randPart = Math.floor(1000 + Math.random() * 9000);
  return `RAPHEX-${datePart}-${randPart}`;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
