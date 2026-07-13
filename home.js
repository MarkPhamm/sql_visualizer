/* Overview landing — LeetCode problems-list layout (light) */

(function () {
  const state = {
    list: "all",
    topic: "all",
    query: "",
  };

  function freqBars(n) {
    const max = 5;
    let html = '<span class="freq-bars" aria-hidden="true">';
    for (let i = 1; i <= max; i++) {
      html += `<i class="${i <= n ? "on" : ""}"></i>`;
    }
    return `${html}</span>`;
  }

  function statusIcon(status) {
    if (status === "solved") {
      return '<span class="status-solved" title="Solved" aria-label="Solved">✓</span>';
    }
    return '<span class="status-todo" title="Todo" aria-label="Todo"></span>';
  }

  function filtered() {
    const q = state.query.trim().toLowerCase();
    return PROBLEM_CATALOG.filter((p) => {
      if (state.list !== "all" && !(p.list || []).includes(state.list)) return false;
      if (state.topic !== "all" && p.topic !== state.topic) return false;
      if (!q) return true;
      return (
        String(p.id).includes(q) ||
        p.title.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }

  function renderLists() {
    const nav = document.querySelector("#list-nav");
    nav.innerHTML = MY_LISTS.filter((l) => l.id !== "all")
      .map(
        (l) => `
      <button type="button" class="side-item ${state.list === l.id ? "is-active" : ""}" data-list="${l.id}">
        <span>${l.label}</span>
        <span class="side-count">${l.count}</span>
      </button>`
      )
      .join("");

    document.querySelectorAll("[data-list]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.list = btn.dataset.list;
        document.querySelectorAll("[data-list]").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.list === state.list);
        });
        renderTable();
      });
    });
  }

  function renderTopics() {
    document.querySelector("#topic-row").innerHTML = TOPIC_CHIPS.map(
      (t) =>
        `<button type="button" class="topic-chip" data-tag="${t.label}">${t.label} <em>${t.count}</em></button>`
    ).join("");

    document.querySelectorAll(".topic-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.query = chip.dataset.tag;
        document.querySelector("#problem-search").value = state.query;
        renderTable();
      });
    });

    document.querySelector("#tag-cloud").innerHTML = TOPIC_CHIPS.map(
      (t) =>
        `<button type="button" class="cloud-tag" data-tag="${t.label}">${t.label}<span>${t.count}</span></button>`
    ).join("");

    document.querySelectorAll(".cloud-tag").forEach((tag) => {
      tag.addEventListener("click", () => {
        state.query = tag.dataset.tag;
        document.querySelector("#problem-search").value = state.query;
        renderTable();
      });
    });
  }

  function renderStats() {
    const total = PROBLEM_CATALOG.length;
    const solved = PROBLEM_CATALOG.filter((p) => p.status === "solved").length;
    document.querySelector("#stat-total").textContent = String(total);
    document.querySelector("#stat-solved").textContent = String(solved);
    document.querySelector("#side-all-count").textContent = String(total);
    document.querySelector("#progress-label").textContent =
      `${solved} / ${total} solved`;
    document.querySelector("#progress-fill").style.width =
      `${total ? (solved / total) * 100 : 0}%`;
  }

  function renderTable() {
    const rows = filtered();
    document.querySelector("#question-count").textContent =
      `${rows.length} Question${rows.length === 1 ? "" : "s"}`;

    document.querySelector("#problem-tbody").innerHTML = rows
      .map(
        (p) => `
      <tr class="problem-row" data-href="problem.html?id=${p.id}">
        <td class="col-status">${statusIcon(p.status)}</td>
        <td class="col-title">
          <a href="problem.html?id=${p.id}">${p.id}. ${escapeHtml(p.title)}</a>
          <div class="row-tags">${(p.tags || [])
            .map((t) => `<span class="mini-tag">${escapeHtml(t)}</span>`)
            .join("")}</div>
        </td>
        <td class="col-accept">${p.acceptance.toFixed(1)}%</td>
        <td class="col-diff"><span class="diff ${p.difficulty.toLowerCase()}">${p.difficulty === "Medium" ? "Med." : p.difficulty}</span></td>
        <td class="col-freq">${freqBars(p.frequency)}</td>
      </tr>`
      )
      .join("");

    document.querySelectorAll(".problem-row").forEach((row) => {
      row.addEventListener("click", (event) => {
        if (event.target.closest("a")) return;
        location.href = row.dataset.href;
      });
    });
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function initFilters() {
    document.querySelectorAll(".filter-pill[data-topic]").forEach((pill) => {
      if (pill.disabled) return;
      pill.addEventListener("click", () => {
        state.topic = pill.dataset.topic;
        document.querySelectorAll(".filter-pill[data-topic]").forEach((p) => {
          if (!p.disabled) p.classList.toggle("is-active", p.dataset.topic === state.topic);
        });
        renderTable();
      });
    });

    document.querySelector("#problem-search").addEventListener("input", (event) => {
      state.query = event.target.value;
      renderTable();
    });
  }

  renderLists();
  renderTopics();
  renderStats();
  initFilters();
  renderTable();
})();
