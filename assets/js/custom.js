"use strict";

// LW11: all contact form behavior lives in this file.
(() => {
  const form = document.querySelector("#contact-form");
  if (!form) return;
  const fields = [...form.querySelectorAll("input")];
  const submit = document.querySelector("#contact-submit");
  const result = document.querySelector("#contact-result");
  const status = document.querySelector("#form-status");
  const initialMessage = status.textContent;
  const touched = new Set();

  function validationMessage(field) {
    const value = field.value.trim();
    if (!value) return "This field is required.";
    if (["firstName", "lastName"].includes(field.name) && !/^\p{L}+$/u.test(value)) {
      return "Use letters only.";
    }
    if (field.type === "email" && (field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      return "Enter a valid email address.";
    }
    if (field.name === "phone" && !/^\+370 6\d{2} \d{5}$/.test(value)) {
      return "Enter 8 mobile digits starting with 6: +370 6xx xxxxx.";
    }
    if (field.type === "number" && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 10)) {
      return "Enter a whole number from 1 to 10.";
    }
    return "";
  }

  function updateValidation() {
    let valid = true;
    fields.forEach(field => {
      const message = validationMessage(field);
      if (message) valid = false;
      const showError = touched.has(field) && Boolean(message);
      field.setAttribute("aria-invalid", String(showError));
      document.getElementById(`${field.id}-error`).textContent = showError ? message : "";
    });
    submit.disabled = !valid;
    status.textContent = valid ? "Ready to display your answers." : initialMessage;
    return valid;
  }

  function formatPhone(field) {
    const original = field.value;
    const cursor = field.selectionStart ?? original.length;
    const digitsBeforeCursor = original.slice(0, cursor).replace(/\D/g, "").length;
    let digits = original.replace(/\D/g, "");
    let prefixLength = 0;
    if (digits.startsWith("370")) {
      digits = digits.slice(3);
      prefixLength = 3;
    }
    // Limit the national number to eight digits; only formatting is inserted.
    digits = digits.slice(0, 8);
    field.value = digits ? `+370 ${digits.slice(0, 3)}${digits.length > 3 ? ` ${digits.slice(3)}` : ""}` : "";
    if (field.value) {
      const nationalPosition = Math.max(0, digitsBeforeCursor - prefixLength);
      const nextCursor = Math.min(field.value.length, 5 + nationalPosition + (nationalPosition > 3 ? 1 : 0));
      field.setSelectionRange(nextCursor, nextCursor);
    }
  }

  fields.forEach(field => {
    field.addEventListener("input", () => {
      if (field.name === "phone") formatPhone(field);
      touched.add(field);
      updateValidation();
    });
    field.addEventListener("blur", () => {
      touched.add(field);
      updateValidation();
    });
    field.addEventListener("change", updateValidation);
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    fields.forEach(field => touched.add(field));
    if (!updateValidation()) return;
    const data = Object.fromEntries(fields.map(field => [
      field.name, field.type === "number" ? Number(field.value) : field.value.trim()
    ]));
    console.log("Contact form data:", data);
    const average = (data.designRating + data.contentRating + data.navigationRating) / 3;
    const labels = {
      firstName: "First name", lastName: "Last name", email: "Email",
      phone: "Phone number", address: "Address", designRating: "Design rating",
      contentRating: "Content rating", navigationRating: "Navigation rating"
    };
    result.replaceChildren();
    const heading = document.createElement("h3");
    heading.textContent = "Your answers";
    result.append(heading);
    Object.entries(data).forEach(([key, value]) => {
      const line = document.createElement("p");
      line.textContent = `${labels[key]}: ${value}`;
      result.append(line);
    });
    const summary = document.createElement("p");
    summary.className = "rating-average";
    summary.textContent = `${data.firstName} ${data.lastName}: ${Number(average.toFixed(2))}`;
    result.append(summary);
    result.hidden = false;
    status.textContent = "Your answers are displayed below.";
  });

  form.addEventListener("reset", () => {
    // Reset explicitly so validation sees the cleared values immediately.
    fields.forEach(field => { field.value = ""; });
    touched.clear();
    result.replaceChildren();
    result.hidden = true;
    updateValidation();
  });
  updateValidation();
})();

// LW12: the same six skills and XP values as the LW10 board.
(() => {
  const board = document.querySelector(".skill-kanban");
  if (!board) return;
  const storageKey = "academistt-skill-progress-v1";
  const statuses = ["Planned", "In Progress", "Completed"];
  const statusClasses = ["planned", "in-progress", "completed"];
  const skills = [
    { id: "machine-learning", name: "Machine Learning", status: "Planned", xp: 80, description: "Train and evaluate predictive models." },
    { id: "deep-learning", name: "Deep Learning", status: "Planned", xp: 70, description: "Explore neural networks and their applications." },
    { id: "ai-automation", name: "AI Workflow Automation", status: "In Progress", xp: 60, description: "Connect AI tools to practical research workflows." },
    { id: "data-visualization", name: "Data Visualization", status: "In Progress", xp: 50, description: "Turn data into clear Python and MATLAB charts." },
    { id: "python", name: "Python Programming", status: "Completed", xp: 60, description: "Use functions, collections, and structured logic." },
    { id: "html-css", name: "HTML & CSS Foundations", status: "Completed", xp: 60, description: "Build semantic pages and responsive layouts." }
  ];
  const levels = [
    { level: 1, start: 0, next: 50, rank: "Beginner" },
    { level: 2, start: 50, next: 150, rank: "Trainee" },
    { level: 3, start: 150, next: 300, rank: "Specialist" },
    { level: 4, start: 300, next: null, rank: "Professional" }
  ];
  const guide = document.querySelector(".level-guide");

  function storageWarning() {
    const notice = document.querySelector("#storage-notice");
    notice.hidden = false;
    notice.textContent = "Browser storage is unavailable. Changes will last for this visit only.";
  }

  function restoreState() {
    let raw;
    try { raw = localStorage.getItem(storageKey); }
    catch { storageWarning(); return; }
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;
      skills.forEach(skill => {
        const status = saved.statuses?.[skill.id];
        if (statuses.includes(status)) skill.status = status;
      });
      if (typeof saved.guideOpen === "boolean") guide.open = saved.guideOpen;
    } catch { /* Invalid saved data falls back to the initial states. */ }
  }

  function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        statuses: Object.fromEntries(skills.map(skill => [skill.id, skill.status])),
        guideOpen: guide.open
      }));
    } catch { storageWarning(); }
  }

  function renderSkillCards() {
    statuses.forEach((status, index) => {
      const column = board.querySelector(`.kanban-${statusClasses[index]}`);
      const cards = column.querySelector(".kanban-cards");
      cards.replaceChildren();
      const matching = skills.filter(skill => skill.status === status);
      column.querySelector(".kanban-column-heading > span").textContent = `${matching.length} ${matching.length === 1 ? "skill" : "skills"}`;
      matching.forEach(skill => {
        const card = document.createElement("article");
        card.className = "kanban-card";
        card.dataset.status = statusClasses[index];
        card.dataset.xp = skill.xp;
        const title = document.createElement("h5");
        title.textContent = skill.name;
        const description = document.createElement("p");
        description.textContent = skill.description;
        const meta = document.createElement("div");
        meta.className = "kanban-card-meta";
        const badge = document.createElement("span");
        badge.className = "skill-status";
        badge.textContent = skill.status;
        const xp = document.createElement("span");
        xp.className = "skill-xp";
        xp.textContent = `${skill.xp} XP`;
        meta.append(badge, xp);
        const label = document.createElement("label");
        label.className = "skill-status-label";
        label.htmlFor = `status-${skill.id}`;
        label.textContent = "Change status";
        const select = document.createElement("select");
        select.id = label.htmlFor;
        select.dataset.skillId = skill.id;
        select.setAttribute("aria-label", `Status for ${skill.name}`);
        statuses.forEach(value => {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = value;
          option.selected = value === skill.status;
          select.append(option);
        });
        card.append(title, description, meta, label, select);
        cards.append(card);
      });
      if (!matching.length) {
        const empty = document.createElement("p");
        empty.className = "kanban-empty";
        empty.textContent = "No skills here yet.";
        cards.append(empty);
      }
    });
  }

  function calculateProgress() {
    const completed = skills.filter(skill => skill.status === "Completed");
    const xp = completed.reduce((sum, skill) => sum + skill.xp, 0);
    const current = [...levels].reverse().find(level => xp >= level.start);
    const percent = current.next === null ? 100 : (xp - current.start) / (current.next - current.start) * 100;
    return { xp, completed: completed.length, current, percent };
  }

  function updateProgress() {
    const progress = calculateProgress();
    const { xp, completed, current, percent } = progress;
    const metrics = document.querySelectorAll(".progress-metric dd");
    metrics[0].textContent = `${xp} XP`;
    metrics[1].textContent = `Level ${current.level}`;
    metrics[2].textContent = current.rank;
    const maxed = current.next === null;
    document.querySelector("#xp-progress-label").textContent = maxed ? "Maximum level reached" : `Progress to Level ${current.level + 1}`;
    document.querySelector(".xp-progress-heading > span").textContent = `${Number(percent.toFixed(1))}%`;
    document.querySelector(".xp-progress-fill").style.width = `${percent}%`;
    const track = document.querySelector(".xp-progress-track");
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(Number(percent.toFixed(1))));
    track.setAttribute("aria-valuetext", `${xp} total XP; ${Number(percent.toFixed(1))} percent through level ${current.level}`);
    document.querySelector("#xp-progress-description").textContent = maxed
      ? `${xp} XP earned. You have reached Professional, the highest rank.`
      : `${xp - current.start} of ${current.next - current.start} XP earned within this level. ${current.next - xp} XP to ${levels[current.level].rank}.`;
    const statistics = document.querySelectorAll(".statistics-grid dd");
    statistics[0].textContent = skills.length;
    statistics[1].textContent = completed;
    statistics[2].textContent = `${Number((completed / skills.length * 100).toFixed(1))}%`;
    document.querySelector(".kanban-total").textContent = `${skills.reduce((sum, skill) => sum + skill.xp, 0)} XP across all skills`;
    return progress;
  }

  board.addEventListener("change", event => {
    const select = event.target.closest("select[data-skill-id]");
    if (!select || !statuses.includes(select.value)) return;
    const skill = skills.find(item => item.id === select.dataset.skillId);
    if (!skill) return;
    skill.status = select.value;
    renderSkillCards();
    const progress = updateProgress();
    saveState();
    document.getElementById(select.id)?.focus({ preventScroll: true });
    document.querySelector("#progress-announcement").textContent = `${skill.name}: ${skill.status}. ${progress.xp} XP, Level ${progress.current.level}, ${progress.current.rank}.`;
  });
  guide.addEventListener("toggle", saveState);
  restoreState();
  renderSkillCards();
  updateProgress();
})();
