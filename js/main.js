/**
 * RAPHEX Main UI Controller
 * Handles navigation drawer, poster modal, dynamic services,
 * 2D project discovery filters, adaptive roadmap lenses, and contact links.
 */
(function () {
  "use strict";

  const state = {
    disciplinesData: null,
    projects: [],
    roadmap: null,
    selectedDiscipline: "all",
    selectedDomain: "all",
    interdisciplinaryOnly: false,
    activeLensId: null
  };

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
    "final-year-project": ["M22 10v6M2 10l10-5 10 5-10 5z", "M6 12v5c3 3 9 3 12 0v-5"],
    "ai-data-science": ["M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z", "M5 20a7 7 0 0 1 14 0"],
    "research-paper": ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6M16 13H8M16 17H8M10 9H8"],
    "idea-discovery": ["M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2z"]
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
      ring.appendChild(createIconSvg(SERVICE_ICONS[svc.id] || SERVICE_ICONS["idea-discovery"]));
      const idx = el("span", "cell-index", svc.index);
      top.append(ring, idx);

      const title = el("h3", "cell-title", svc.title);
      const desc = el("p", "cell-desc", svc.description);

      const footer = el("div");
      footer.style.marginTop = "1rem";
      footer.style.display = "flex";
      footer.style.alignItems = "center";
      footer.style.justifyContent = "space-between";
      footer.style.gap = "0.75rem";

      const badge = el("span", "tag", svc.badge);
      const btn = el("button", "btn btn--secondary btn--sm", "Enquire");
      btn.type = "button";
      btn.addEventListener("click", () => {
        prefillEnquiry({ service: svc.title });
      });

      footer.append(badge, btn);
      cell.append(top, title, desc, footer);
      grid.appendChild(cell);
    });
  }

  function renderProjectFilters() {
    const discRow = document.getElementById("filter-discipline-pills");
    const domainSelect = document.getElementById("filter-domain-select");
    const interToggle = document.getElementById("filter-interdisciplinary");
    if (!discRow || !domainSelect || !state.disciplinesData) return;

    discRow.textContent = "";
    const allPill = el("button", "pill-btn is-active", "All Disciplines");
    allPill.type = "button";
    allPill.dataset.discipline = "all";
    discRow.appendChild(allPill);

    state.disciplinesData.disciplines.forEach((d) => {
      if (d.id === "other") return;
      const btn = el("button", "pill-btn", d.label);
      btn.type = "button";
      btn.dataset.discipline = d.id;
      discRow.appendChild(btn);
    });

    discRow.addEventListener("click", (e) => {
      const target = e.target.closest("button[data-discipline]");
      if (!target) return;
      state.selectedDiscipline = target.dataset.discipline;
      discRow.querySelectorAll(".pill-btn").forEach((b) => {
        b.classList.toggle("is-active", b === target);
      });
      renderProjects();
    });

    domainSelect.textContent = "";
    const allOpt = el("option", "", "All Project Domains");
    allOpt.value = "all";
    domainSelect.appendChild(allOpt);

    state.disciplinesData.domains.forEach((dom) => {
      const opt = el("option", "", dom);
      opt.value = dom;
      domainSelect.appendChild(opt);
    });

    domainSelect.addEventListener("change", () => {
      state.selectedDomain = domainSelect.value;
      renderProjects();
    });

    if (interToggle) {
      interToggle.addEventListener("change", () => {
        state.interdisciplinaryOnly = interToggle.checked;
        renderProjects();
      });
    }
  }

  function renderProjects() {
    const grid = document.getElementById("projects-grid");
    const countEl = document.getElementById("projects-count");
    if (!grid) return;
    grid.textContent = "";

    const filtered = state.projects.filter((p) => {
      if (state.selectedDiscipline !== "all" && p.discipline !== state.selectedDiscipline) return false;
      if (state.selectedDomain !== "all" && p.domain !== state.selectedDomain) return false;
      if (state.interdisciplinaryOnly && !p.interdisciplinary) return false;
      return true;
    });

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} of ${state.projects.length} curated directions`;
    }

    if (filtered.length === 0) {
      const empty = el("div", "card");
      empty.style.gridColumn = "1 / -1";
      const h = el("h3", "card-title", "No exact match in the starter catalog");
      const p = el(
        "p",
        "card-body",
        "RAPHEX mentors custom ideas across every stream. Submit a quick enquiry with your discipline and domain to explore a tailored topic."
      );
      const btn = el("button", "btn btn--primary btn--sm", "Request Custom Idea Guidance");
      btn.type = "button";
      btn.addEventListener("click", () => {
        prefillEnquiry({
          discipline: state.selectedDiscipline !== "all" ? state.selectedDiscipline : "",
          domain: state.selectedDomain !== "all" ? state.selectedDomain : "",
          service: "Project Idea Discovery"
        });
      });
      empty.append(h, p, btn);
      grid.appendChild(empty);
      return;
    }

    filtered.forEach((proj) => {
      const card = el("article", "card");

      const top = el("div");
      const meta = el("div", "card-meta");
      meta.appendChild(el("span", "tag", proj.disciplineLabel));
      meta.appendChild(el("span", "tag tag--muted", proj.domain));
      if (proj.interdisciplinary) {
        meta.appendChild(el("span", "tag", "Interdisciplinary"));
      }

      const title = el("h3", "card-title", proj.title);
      const body = el("p", "card-body", proj.summary);
      top.append(meta, title, body);

      const bottom = el("div");
      bottom.style.display = "flex";
      bottom.style.flexWrap = "wrap";
      bottom.style.alignItems = "center";
      bottom.style.justifyContent = "space-between";
      bottom.style.gap = "0.75rem";
      bottom.style.paddingTop = "0.75rem";
      bottom.style.borderTop = "1px solid var(--border-subtle)";

      const deliv = el("span", "form-hint", proj.deliverableType);
      deliv.style.marginTop = "0";

      const btn = el("button", "btn btn--secondary btn--sm", "Discuss This Direction");
      btn.type = "button";
      btn.addEventListener("click", () => {
        prefillEnquiry({
          discipline: proj.discipline,
          domain: proj.domain,
          service: "Project Idea Discovery",
          notes: `Interested in exploring: ${proj.title}`
        });
      });

      bottom.append(deliv, btn);
      card.append(top, bottom);
      grid.appendChild(card);
    });
  }

  function renderRoadmap(roadmap) {
    const lensesRow = document.getElementById("roadmap-lenses");
    const lensFocusEl = document.getElementById("roadmap-lens-focus");
    const grid = document.getElementById("roadmap-grid");
    if (!lensesRow || !lensFocusEl || !grid) return;

    lensesRow.textContent = "";
    state.activeLensId = roadmap.lenses[0]?.id || null;

    roadmap.lenses.forEach((lens, i) => {
      const btn = el("button", `pill-btn${i === 0 ? " is-active" : ""}`, lens.label);
      btn.type = "button";
      btn.dataset.lensId = lens.id;
      lensesRow.appendChild(btn);
    });

    function updateLensText() {
      const active = roadmap.lenses.find((l) => l.id === state.activeLensId);
      if (active) {
        lensFocusEl.textContent = `${active.label} Implementation Focus: ${active.focus}`;
      }
    }

    lensesRow.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-lens-id]");
      if (!btn) return;
      state.activeLensId = btn.dataset.lensId;
      lensesRow.querySelectorAll(".pill-btn").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      updateLensText();
    });

    updateLensText();

    grid.textContent = "";
    roadmap.stages.forEach((st) => {
      const cell = el("article", "hairline-cell");
      const top = el("div", "cell-top");
      const ring = el("div", "icon-ring");
      ring.textContent = st.index;
      ring.style.fontFamily = "var(--font-mono)";
      ring.style.fontSize = "0.78rem";
      top.append(ring, el("span", "cell-index", `STAGE ${st.index}`));

      cell.append(top, el("h3", "cell-title", st.title), el("p", "cell-desc", st.summary));
      grid.appendChild(cell);
    });
  }

  function prefillEnquiry({ discipline, domain, service, notes }) {
    const discEl = document.getElementById("field-discipline");
    const domEl = document.getElementById("field-domain");
    const svcEl = document.getElementById("field-service");
    const notesEl = document.getElementById("field-notes");
    const enquirySection = document.getElementById("enquiry");

    if (discEl && discipline) {
      discEl.value = discipline;
      discEl.dispatchEvent(new Event("change"));
    }
    if (domEl && domain) {
      domEl.value = domain;
    }
    if (svcEl && service) {
      svcEl.value = service;
    }
    if (notesEl && notes && !notesEl.value.trim()) {
      notesEl.value = notes;
      notesEl.dispatchEvent(new Event("input"));
    }
    if (enquirySection) {
      enquirySection.scrollIntoView({ behavior: "smooth" });
    }
  }

  function populateContactConfig() {
    const cfg = window.RAPHEX_CONFIG || {};
    const emailEl = document.getElementById("contact-email-link");
    const waEl = document.getElementById("contact-whatsapp-link");

    if (emailEl) {
      if (cfg.contactEmail) {
        emailEl.href = `mailto:${cfg.contactEmail}`;
        emailEl.textContent = cfg.contactEmail;
      } else {
        emailEl.removeAttribute("href");
        emailEl.textContent = "Official email pending launch configuration";
      }
    }

    if (waEl) {
      const digits = String(cfg.whatsappNumber || "").replace(/\D/g, "");
      if (digits) {
        const msg = encodeURIComponent(cfg.whatsappDefaultMessage || "");
        waEl.href = `https://wa.me/${digits}?text=${msg}`;
        waEl.textContent = "Message on WhatsApp";
        waEl.hidden = false;
      } else {
        waEl.hidden = true;
      }
    }
  }

  async function init() {
    setupNavigation();
    setupPosterModal();
    populateContactConfig();

    try {
      const [discRes, projRes, roadRes] = await Promise.all([
        fetch("data/disciplines.json"),
        fetch("data/projects.json"),
        fetch("data/roadmap.json")
      ]);
      if (!discRes.ok || !projRes.ok || !roadRes.ok) {
        throw new Error("Failed to load RAPHEX catalog data.");
      }
      state.disciplinesData = await discRes.json();
      state.projects = await projRes.json();
      state.roadmap = await roadRes.json();

      renderServices(state.disciplinesData.services);
      renderProjectFilters();
      renderProjects();
      renderRoadmap(state.roadmap);

      if (typeof window.initRaphexEnquiry === "function") {
        window.initRaphexEnquiry(state.disciplinesData);
      }
    } catch (err) {
      console.error(err);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
