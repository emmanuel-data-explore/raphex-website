/**
 * RAPHEX Student Enquiry Form Controller
 * Handles dynamic discipline/degree/branch datalist suggestions while allowing
 * free typing, validation (at least one of Email or Mobile), duplicate guards,
 * and Apps Script Web App submission.
 */
(function () {
  "use strict";

  function sanitizeText(val, maxLen) {
    return String(val || "").trim().slice(0, maxLen);
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  }

  function isValidPhone(phone) {
    const digits = phone.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }

  function setOptions(selectEl, items, placeholder, useObjectValue) {
    selectEl.textContent = "";
    const def = document.createElement("option");
    def.value = "";
    def.textContent = placeholder;
    selectEl.appendChild(def);

    items.forEach((item) => {
      const opt = document.createElement("option");
      if (useObjectValue) {
        opt.value = item.id;
        opt.textContent = item.label;
      } else {
        opt.value = item;
        opt.textContent = item;
      }
      selectEl.appendChild(opt);
    });
  }

  function setDatalist(listEl, items) {
    if (!listEl) return;
    listEl.textContent = "";
    items.forEach((item) => {
      if (item === "Other" || item.startsWith("Other ") || item.startsWith("Specify")) return;
      const opt = document.createElement("option");
      opt.value = item;
      listEl.appendChild(opt);
    });
  }

  window.initRaphexEnquiry = function initRaphexEnquiry(data) {
    const form = document.getElementById("enquiry-form");
    if (!form || !data) return;

    const disciplineEl = document.getElementById("field-discipline");
    const degreeEl = document.getElementById("field-degree");
    const degreeListEl = document.getElementById("degree-options");
    const departmentEl = document.getElementById("field-department");
    const deptListEl = document.getElementById("department-options");
    const yearEl = document.getElementById("field-year");
    const serviceEl = document.getElementById("field-service");
    const domainEl = document.getElementById("field-domain");
    const notesEl = document.getElementById("field-notes");
    const notesCountEl = document.getElementById("notes-count");
    const statusBox = document.getElementById("form-status");
    const submitBtn = document.getElementById("enquiry-submit");

    setOptions(disciplineEl, data.disciplines, "Select your academic discipline", true);
    setOptions(yearEl, data.academicYears, "Select your current academic year", false);
    setOptions(
      serviceEl,
      data.services.map((s) => s.title),
      "Select a free RAPHEX service",
      false
    );
    setOptions(domainEl, data.domains, "Select a project domain", false);

    // Populate all degree/department suggestions initially so students can type right away
    const allDegrees = [...new Set(data.disciplines.flatMap((d) => d.degrees))];
    const allDepts = [...new Set(data.disciplines.flatMap((d) => d.departments))];
    setDatalist(degreeListEl, allDegrees);
    setDatalist(deptListEl, allDepts);

    function syncDisciplineSuggestions() {
      const selected = data.disciplines.find((d) => d.id === disciplineEl.value);
      if (!selected) {
        setDatalist(degreeListEl, allDegrees);
        setDatalist(deptListEl, allDepts);
        return;
      }
      setDatalist(degreeListEl, selected.degrees);
      setDatalist(deptListEl, selected.departments);
    }

    disciplineEl.addEventListener("change", syncDisciplineSuggestions);

    if (notesEl && notesCountEl) {
      notesEl.addEventListener("input", () => {
        notesCountEl.textContent = `${notesEl.value.length} / 1500`;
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
      const emailEl = document.getElementById("field-email");
      const phoneEl = document.getElementById("field-phone");
      const collegeEl = document.getElementById("field-college");
      const interEl = document.getElementById("field-interdisciplinary");
      const consentEl = document.getElementById("field-consent");

      const fullName = sanitizeText(fullNameEl.value, 120);
      const email = sanitizeText(emailEl.value, 160);
      const phone = sanitizeText(phoneEl.value, 24);
      const college = sanitizeText(collegeEl.value, 180);
      const disciplineObj = data.disciplines.find((d) => d.id === disciplineEl.value);
      const discipline = disciplineObj ? disciplineObj.label : "";
      const degree = sanitizeText(degreeEl.value, 80);
      const department = sanitizeText(departmentEl.value, 120);
      const academicYear = sanitizeText(yearEl.value, 80);
      const service = sanitizeText(serviceEl.value, 100);
      const domain = sanitizeText(domainEl.value, 100);
      const interdisciplinary = Boolean(interEl && interEl.checked);
      const notes = sanitizeText(notesEl.value, 1500);

      if (!fullName || fullName.length < 2) {
        return showError("Please enter your full name.", [fullNameEl]);
      }
      if (!email && !phone) {
        return showError(
          "Please provide at least one contact method (Email address or Mobile number).",
          [emailEl, phoneEl]
        );
      }
      if (email && !isValidEmail(email)) {
        return showError("Please enter a valid email address.", [emailEl]);
      }
      if (phone && !isValidPhone(phone)) {
        return showError("Please enter a valid 10–15 digit mobile number.", [phoneEl]);
      }
      if (!college || college.length < 2) {
        return showError("Please enter your college or university name.", [collegeEl]);
      }
      if (!discipline) {
        return showError("Please select your academic discipline.", [disciplineEl]);
      }
      if (!degree) {
        return showError("Please enter your degree (e.g., B.E., B.Sc, BBA, BCA).", [degreeEl]);
      }
      if (!department) {
        return showError("Please enter your department or branch.", [departmentEl]);
      }
      if (!academicYear) {
        return showError("Please select your current academic year.", [yearEl]);
      }
      if (!service) {
        return showError("Please select the RAPHEX service you are interested in.", [serviceEl]);
      }
      if (!domain) {
        return showError("Please select a project domain.", [domainEl]);
      }
      if (!consentEl.checked) {
        return showError("Please confirm the privacy notice consent checkbox to submit.", [consentEl]);
      }

      const payload = {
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
        interdisciplinary: interdisciplinary ? "Yes" : "No",
        notes,
        website_url: "",
        sourcePage: window.location.pathname || "/"
      };

      const sigKey = `raphex_sub_${(email || phone).toLowerCase()}_${service}`;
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
          "Your enquiry details are valid, but the backend URL is not yet configured in js/config.js.",
          []
        );
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting Enquiry...";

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
          throw new Error((result && result.error) || "Submission could not be saved.");
        }

        const summary = {
          referenceId: result.referenceId || "RAPHEX-SUBMITTED",
          service,
          duplicate: Boolean(result.duplicate),
          submittedAt: new Date().toISOString()
        };
        sessionStorage.setItem("raphex_last_submission", JSON.stringify(summary));
        sessionStorage.setItem(sigKey, "1");
        window.location.href = "success.html";
      } catch (err) {
        showError(
          `We could not submit your enquiry right now (${err.message}). Please try again or reach out using the direct contact options below.`,
          []
        );
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Free Mentorship Enquiry";
      }
    });
  };
})();
