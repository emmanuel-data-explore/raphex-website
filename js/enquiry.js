/**
 * RAPHEX Simple 1-Minute Free Registration Controller
 * Required: Student Name, Mobile Number, College Name, Current Year, Department, Consent
 * Optional: Project idea / requirements (can be left blank)
 */
(function () {
  "use strict";

  function sanitizeText(val, maxLen) {
    return String(val || "").trim().slice(0, maxLen);
  }

  function isValidPhone(phone) {
    const digits = phone.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }

  function setOptions(selectEl, items, placeholder) {
    selectEl.textContent = "";
    const def = document.createElement("option");
    def.value = "";
    def.textContent = placeholder;
    selectEl.appendChild(def);

    items.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item;
      opt.textContent = item;
      selectEl.appendChild(opt);
    });
  }

  function setDatalist(listEl, items) {
    if (!listEl) return;
    listEl.textContent = "";
    items.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item;
      listEl.appendChild(opt);
    });
  }

  window.initRaphexEnquiry = function initRaphexEnquiry(data) {
    const form = document.getElementById("enquiry-form");
    if (!form || !data) return;

    const yearEl = document.getElementById("field-year");
    const deptListEl = document.getElementById("department-options");
    const notesEl = document.getElementById("field-notes");
    const notesCountEl = document.getElementById("notes-count");
    const statusBox = document.getElementById("form-status");
    const submitBtn = document.getElementById("enquiry-submit");

    setOptions(yearEl, data.academicYears || [], "Select your current year");
    setDatalist(deptListEl, data.departments || []);

    if (notesEl && notesCountEl) {
      notesEl.addEventListener("input", () => {
        notesCountEl.textContent = `Optional (${notesEl.value.length} / 1000)`;
      });
    }

    function showError(message, invalidEls) {
      form.querySelectorAll("[aria-invalid='true']").forEach((el) => {
        el.removeAttribute("aria-invalid");
      });
      (invalidEls || []).forEach((el) => {
        if (el) el.setAttribute("aria-invalid", "true");
      });
      statusBox.className = "alert alert--error";
      statusBox.textContent = message;
      statusBox.hidden = false;
      statusBox.focus();
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      statusBox.hidden = true;

      const honeypot = document.getElementById("field-website-url");
      if (honeypot && honeypot.value.trim() !== "") {
        return;
      }

      const fullNameEl = document.getElementById("field-name");
      const phoneEl = document.getElementById("field-phone");
      const collegeEl = document.getElementById("field-college");
      const departmentEl = document.getElementById("field-department");
      const consentEl = document.getElementById("field-consent");

      const fullName = sanitizeText(fullNameEl.value, 120);
      const phone = sanitizeText(phoneEl.value, 24);
      const college = sanitizeText(collegeEl.value, 180);
      const academicYear = sanitizeText(yearEl.value, 80);
      const department = sanitizeText(departmentEl.value, 120);
      const notes = sanitizeText(notesEl.value, 1000);

      if (!fullName || fullName.length < 2) {
        return showError("Please enter your name.", [fullNameEl]);
      }
      if (!phone || !isValidPhone(phone)) {
        return showError("Please enter a valid 10–15 digit mobile number.", [phoneEl]);
      }
      if (!college || college.length < 2) {
        return showError("Please enter your college name.", [collegeEl]);
      }
      if (!academicYear) {
        return showError("Please select your current year.", [yearEl]);
      }
      if (!department || department.length < 2) {
        return showError("Please enter your department.", [departmentEl]);
      }
      if (!consentEl.checked) {
        return showError("Please tick the consent checkbox to register.", [consentEl]);
      }

      const payload = {
        fullName,
        phone,
        college,
        academicYear,
        department,
        notes,
        website_url: "",
        sourcePage: window.location.pathname || "/"
      };

      const sigKey = `raphex_reg_${phone.replace(/\D/g, "")}`;
      if (sessionStorage.getItem(sigKey)) {
        const prev = JSON.parse(sessionStorage.getItem("raphex_last_submission") || "{}");
        if (prev.referenceId) {
          window.location.href = "success.html";
          return;
        }
      }

      const cfg = window.RAPHEX_CONFIG || {};
      if (!cfg.appsScriptUrl) {
        return showError(
          "Your details are valid, but the backend URL is not configured in js/config.js.",
          []
        );
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Registering...";

      try {
        const res = await fetch(cfg.appsScriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          throw new Error(`Server returned ${res.status}`);
        }

        const result = await res.json();
        if (!result || !result.ok) {
          throw new Error((result && result.error) || "Registration could not be saved.");
        }

        const summary = {
          referenceId: result.referenceId || "RAPHEX-REGISTERED",
          duplicate: Boolean(result.duplicate),
          submittedAt: new Date().toISOString()
        };
        sessionStorage.setItem("raphex_last_submission", JSON.stringify(summary));
        sessionStorage.setItem(sigKey, "1");
        window.location.href = "success.html";
      } catch (err) {
        showError(
          `Could not complete registration right now (${err.message}). Please try again or reach out via WhatsApp.`,
          []
        );
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Register for Free";
      }
    });
  };
})();
