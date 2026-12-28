/**
 * RAPHEX Main UI Controller
 * Handles navigation drawer, poster modal, 8 project services,
 * 5-step end-to-end process, and WhatsApp/email contact links.
 */
(function () {
  "use strict";

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  function createIconSvg(paths) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    paths.forEach((d) => {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    return svg;
  }

  const SERVICE_ICONS = {
    "final-year-project-dev": ["M12 2L2 7l10 5 10-5-10-5z", "M2 17l10 5 10-5", "M2 12l10 5 10-5"],
    "idea-selection": ["M9 18h6", "M10 22h4", "M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2z"],
    "documentation-report": ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6", "M16 13H8", "M16 17H8"],
    "ppt-preparation": ["M2 3h20v14H2z", "M8 21h8", "M12 17v4"],
    "viva-preparation": ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
    "interview-preparation": ["M20 7h-9", "M14 17H5", "M17 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M7 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    "research-guidance": ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20", "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"],
    "additional-support": ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"]
  };

  function setupNavigation() {
    const toggle = document.getElementById("nav-toggle");
    const drawer = document.getElementById("mobile-drawer");
    if (!toggle || !drawer) return;

    function closeDrawer() {
      drawer.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }

    toggle.addEventListener("click", () => {
      const open = drawer.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });

    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeDrawer);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) {
        closeDrawer();
        toggle.focus();
      }
    });
  }

  function setupPosterModal() {
    const openBtn = document.getElementById("open-poster-modal");
    const modal = document.getElementById("poster-modal");
    const closeBtn = document.getElementById("close-poster-modal");
    if (!openBtn || !modal || !closeBtn) return;

    function closeModal() {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      openBtn.focus();
    }

    openBtn.addEventListener("click", () => {
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      closeBtn.focus();
    });

    closeBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("is-open")) closeModal();
    });
  }

  function renderServices(services) {
    const grid = document.getElementById("services-grid");
    if (!grid) return;
    grid.textContent = "";

    services.forEach((svc) => {
      const cell = el("article", "hairline-cell");

      const top = el("div", "cell-top");
      const ring = el("div", "icon-ring");
      ring.appendChild(createIconSvg(SERVICE_ICONS[svc.id] || SERVICE_ICONS["final-year-project-dev"]));
      const idx = el("span", "cell-index", svc.index);
      top.append(ring, idx);

      const title = el("h3", "cell-title", svc.title);
      const desc = el("p", "cell-desc", svc.description);

      const footer = el("div");
      footer.style.marginTop = "1rem";
      const btn = el("button", "btn btn--secondary btn--sm", "Register & Discuss");
      btn.type = "button";
      btn.addEventListener("click", () => {
        prefillNote(`Interested in: ${svc.title}`);
      });

      footer.appendChild(btn);
      cell.append(top, title, desc, footer);
      grid.appendChild(cell);
    });
  }

  function renderProcessSteps(roadmap) {
    const grid = document.getElementById("roadmap-grid");
    if (!grid || !roadmap || !Array.isArray(roadmap.steps)) return;

    grid.textContent = "";
    roadmap.steps.forEach((st) => {
      const cell = el("article", "hairline-cell");
      const top = el("div", "cell-top");
      const ring = el("div", "icon-ring");
      ring.textContent = st.index;
      ring.style.fontFamily = "var(--font-mono)";
      ring.style.fontSize = "0.78rem";
      top.append(ring, el("span", "cell-index", `STEP ${st.index}`));

      cell.append(top, el("h3", "cell-title", st.title), el("p", "cell-desc", st.summary));
      grid.appendChild(cell);
    });
  }

  function prefillNote(noteText) {
    const notesEl = document.getElementById("field-notes");
    const enquirySection = document.getElementById("enquiry");

    if (notesEl && noteText && !notesEl.value.trim()) {
      notesEl.value = noteText;
      notesEl.dispatchEvent(new Event("input"));
    }
    if (enquirySection) {
      enquirySection.scrollIntoView({ behavior: "smooth" });
    }
  }

  function populateContactConfig() {
    const cfg = window.RAPHEX_CONFIG || {};
    const emailEl = document.getElementById("contact-email-link");
    const digits = String(cfg.whatsappNumber || "").replace(/\D/g, "");
    const msg = encodeURIComponent(cfg.whatsappDefaultMessage || "");
    const waUrl = digits ? `https://wa.me/${digits}?text=${msg}` : "";

    if (emailEl) {
      if (cfg.contactEmail) {
        emailEl.href = `mailto:${cfg.contactEmail}`;
        emailEl.textContent = cfg.contactEmail;
      } else {
        emailEl.removeAttribute("href");
        emailEl.textContent = "Official email pending launch configuration";
      }
    }

    ["hero-whatsapp-btn", "enquiry-whatsapp-btn", "contact-whatsapp-link"].forEach((id) => {
      const elBtn = document.getElementById(id);
      if (!elBtn) return;
      if (waUrl) {
        elBtn.href = waUrl;
        elBtn.hidden = false;
      } else {
        elBtn.hidden = true;
      }
    });
  }

  async function init() {
    setupNavigation();
    setupPosterModal();
    populateContactConfig();

    try {
      const [discRes, roadRes] = await Promise.all([
        fetch("data/disciplines.json"),
        fetch("data/roadmap.json")
      ]);
      if (!discRes.ok || !roadRes.ok) {
        throw new Error("Failed to load RAPHEX service data.");
      }
      const disciplinesData = await discRes.json();
      const roadmap = await roadRes.json();

      renderServices(disciplinesData.services);
      renderProcessSteps(roadmap);

      if (typeof window.initRaphexEnquiry === "function") {
        window.initRaphexEnquiry(disciplinesData);
      }
    } catch (err) {
      console.error(err);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
