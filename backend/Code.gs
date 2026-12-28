/**
 * RAPHEX Student Registration Backend — Google Apps Script Web App
 * ----------------------------------------------------------------
 * Stores free student registrations in Google Sheets with server-side
 * validation, formula-injection sanitization, honeypot filtering, and
 * 24-hour duplicate detection. Sends Gmail alerts when FOUNDER_EMAIL is set.
 *
 * Script Properties (Project Settings -> Script Properties):
 *   SPREADSHEET_ID   : Required. Google Sheet ID (or full URL).
 *   SHEET_NAME       : Optional. Defaults to "Registrations".
 *   FOUNDER_EMAIL    : Optional. Founder email (or comma-separated list) for alerts.
 *   CO_FOUNDER_EMAIL : Optional. Co-founder email for registration alerts.
 */

const HEADERS = [
  "Reference_ID",
  "Timestamp_IST",
  "Student_Name",
  "Mobile",
  "College",
  "Current_Year",
  "Department",
  "Project_Notes",
  "Status",
  "Source_Page"
];

function doGet() {
  return jsonResponse({
    ok: true,
    service: "RAPHEX Student Registration API",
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
    const phone = cleanText(data.phone, 24);
    const college = cleanText(data.college, 180);
    const academicYear = cleanText(data.academicYear, 80);
    const department = cleanText(data.department, 120);
    const notes = cleanText(data.notes, 1000);
    const sourcePage = cleanText(data.sourcePage, 120) || "/";

    // Server-side validation
    if (fullName.length < 2) {
      return jsonResponse({ ok: false, error: "Student name is required." });
    }
    const phoneDigits = phone.replace(/\D/g, "");
    if (!phone || phoneDigits.length < 10 || phoneDigits.length > 15) {
      return jsonResponse({ ok: false, error: "Please enter a valid 10–15 digit mobile number." });
    }
    if (college.length < 2) {
      return jsonResponse({ ok: false, error: "College name is required." });
    }
    if (!academicYear) {
      return jsonResponse({ ok: false, error: "Current year is required." });
    }
    if (department.length < 2) {
      return jsonResponse({ ok: false, error: "Department is required." });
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

    const sheetName = props.getProperty("SHEET_NAME") || "Registrations";
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
      sheet.setFrozenRows(1);
    }

    // Duplicate check (matching mobile digits with Status = New within 24 hours)
    const duplicateRef = findRecentDuplicate(sheet, phoneDigits);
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
      sanitizeCell(phone),
      sanitizeCell(college),
      sanitizeCell(academicYear),
      sanitizeCell(department),
      sanitizeCell(notes),
      "New",
      sanitizeCell(sourcePage)
    ];

    sheet.appendRow(row);

    // Founder & Co-Founder Gmail notification (when configured in Script Properties)
    const recipients = [
      props.getProperty("FOUNDER_EMAIL") || "",
      props.getProperty("CO_FOUNDER_EMAIL") || "",
      props.getProperty("COFOUNDER_EMAIL") || ""
    ]
      .join(",")
      .split(",")
      .map((s) => s.trim())
      .filter((s, idx, arr) => s && arr.indexOf(s) === idx);

    let mailSentCount = 0;
    let mailError = "";
    if (recipients.length > 0) {
      recipients.forEach((recipient) => {
        try {
          sendFounderAlert(recipient, {
            referenceId,
            timestampIst,
            fullName,
            phone,
            college,
            academicYear,
            department,
            notes
          });
          mailSentCount += 1;
        } catch (mailErr) {
          mailError = mailErr && mailErr.message ? mailErr.message : "Email send failed";
        }
      });
    }

    return jsonResponse({
      ok: true,
      duplicate: false,
      referenceId: referenceId,
      mailSentCount: mailSentCount,
      mailError: mailError || undefined
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: "Server error: " + (err && err.message ? err.message : "Unable to save registration.")
    });
  } finally {
    lock.releaseLock();
  }
}

function findRecentDuplicate(sheet, phoneDigits) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;

  const startRow = Math.max(2, lastRow - 199);
  const numRows = lastRow - startRow + 1;
  const values = sheet.getRange(startRow, 1, numRows, HEADERS.length).getValues();
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;

  for (let i = values.length - 1; i >= 0; i--) {
    const r = values[i];
    const rowRef = String(r[0] || "");
    const rowPhoneDigits = String(r[3] || "").replace(/\D/g, "");
    const rowStatus = String(r[8] || "").trim();

    if (rowStatus !== "New") continue;
    if (phoneDigits && rowPhoneDigits && phoneDigits === rowPhoneDigits) {
      const parsedDate = parseIstTimestamp(String(r[1] || ""));
      if (!parsedDate || parsedDate.getTime() >= cutoffMs) {
        return rowRef || "RAPHEX-EXISTING";
      }
    }
  }
  return null;
}

function sendFounderAlert(founderEmail, info) {
  const subject = `[RAPHEX Registration] ${info.fullName} — ${info.department} (${info.referenceId})`;
  const plain =
    `New RAPHEX Student Registration\n` +
    `Reference ID: ${info.referenceId}\n` +
    `Submitted (IST): ${info.timestampIst}\n` +
    `Student Name: ${info.fullName}\n` +
    `Mobile: ${info.phone}\n` +
    `College: ${info.college}\n` +
    `Current Year: ${info.academicYear}\n` +
    `Department: ${info.department}\n` +
    `Project Idea / Requirements:\n${info.notes || "(Left blank — needs idea help)"}\n`;

  const html =
    `<div style="font-family:Arial,sans-serif;max-width:600px;color:#1f2937;">` +
    `<h2 style="margin:0 0 12px;color:#150C07;">New RAPHEX Student Registration</h2>` +
    `<p style="margin:0 0 12px;"><strong>Reference ID:</strong> ${escapeHtml(info.referenceId)}<br>` +
    `<strong>Submitted (IST):</strong> ${escapeHtml(info.timestampIst)}</p>` +
    `<table style="border-collapse:collapse;width:100%;font-size:14px;">` +
    rowHtml("Student Name", info.fullName) +
    rowHtml("Mobile", info.phone) +
    rowHtml("College", info.college) +
    rowHtml("Current Year", info.academicYear) +
    rowHtml("Department", info.department) +
    rowHtml("Project Idea / Notes", info.notes || "(Left blank — needs idea help)") +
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

/**
 * Run this once inside the Apps Script editor (Select "testEmailSetup" -> Run)
 * to authorize MailApp permissions and verify Founder + Co-Founder alerts.
 */
function testEmailSetup() {
  const props = PropertiesService.getScriptProperties();
  const recipients = [
    props.getProperty("FOUNDER_EMAIL") || "",
    props.getProperty("CO_FOUNDER_EMAIL") || "",
    props.getProperty("COFOUNDER_EMAIL") || ""
  ]
    .join(",")
    .split(",")
    .map((s) => s.trim())
    .filter((s, idx, arr) => s && arr.indexOf(s) === idx);

  Logger.log("Configured recipients count: " + recipients.length);
  recipients.forEach((recipient) => {
    sendFounderAlert(recipient, {
      referenceId: "RAPHEX-TEST-EMAIL",
      timestampIst: formatIstNow(),
      fullName: "Test Student",
      phone: "9000000000",
      college: "Test College",
      academicYear: "Final Year",
      department: "CSE",
      notes: "Test email notification check"
    });
    Logger.log("Sent test email to: " + recipient);
  });
}
