/**
 * SQL Lens — LeetCode-style animated SQL solutions.
 * Add problems to `problems`; each exposes `derive()` + `scenes`.
 */

const FINAL_SQL_185 = `WITH rank_salary_by_department AS (
    SELECT
        e.name AS Employee,
        d.name AS Department,
        DENSE_RANK() OVER (
            PARTITION BY d.name
            ORDER BY e.salary DESC
        ) AS ranking,
        e.salary AS Salary
    FROM Employee e
    LEFT JOIN Department d
        ON e.departmentId = d.id
)
SELECT Department, Employee, Salary
FROM rank_salary_by_department
WHERE ranking <= 3
ORDER BY Department ASC, Salary DESC;`;

const FINAL_SQL_3390 = `WITH bases AS (
    SELECT
        pass_from,
        team_pass.team_name,
        time_stamp,
        pass_to,
        team_receive.team_name AS team_receive_name
    FROM Passes
    JOIN Teams team_pass
        ON Passes.pass_from = team_pass.player_id
    JOIN Teams team_receive
        ON Passes.pass_to = team_receive.player_id
),
passes_signal AS (
    SELECT
        team_name,
        SUM(IF(team_name = team_receive_name, 0, 1)) OVER (
            PARTITION BY team_name
            ORDER BY time_stamp
        ) AS group_id,
        time_stamp,
        pass_from,
        pass_to,
        team_receive_name
    FROM bases
),
count_group AS (
    SELECT
        team_name,
        group_id,
        COUNT(*) AS cnt
    FROM passes_signal
    GROUP BY team_name, group_id
),
count_group_update AS (
    SELECT
        team_name,
        group_id,
        CASE WHEN group_id = 0 THEN cnt ELSE cnt - 1 END AS streak
    FROM count_group
)
SELECT
    team_name,
    MAX(streak) AS longest_streak
FROM count_group_update
WHERE streak > 0
GROUP BY 1
ORDER BY 1;`;

const FINAL_SQL_3482 = `WITH RECURSIVE org_level AS (
    SELECT employee_id, employee_name, 1 AS level
    FROM Employees
    WHERE manager_id IS NULL
    UNION ALL
    SELECT employees.employee_id, employees.employee_name, level + 1 AS level
    FROM Employees
    JOIN org_level ON employees.manager_id = org_level.employee_id
),
org_rela AS (
    SELECT employee_id AS manager_id, employee_id AS sub_id, salary
    FROM Employees
    UNION ALL
    SELECT org_rela.manager_id, employees.employee_id AS sub_id, employees.salary
    FROM Employees
    JOIN org_rela ON org_rela.sub_id = employees.manager_id
)
SELECT
    org_level.employee_id,
    org_level.employee_name,
    org_level.level,
    COUNT(org_rela.sub_id) - 1 AS team_size,
    SUM(salary) AS budget
FROM org_level
JOIN org_rela ON org_level.employee_id = org_rela.manager_id
GROUP BY 1, 2, 3
ORDER BY 3, 5 DESC, 2;`;

/* ---------- Problem 185 ---------- */

function derive185(p) {
  const joined = p.employees.map((employee) => {
    const dept = p.departments.find((d) => d.id === employee.departmentId);
    return {
      rowId: `e${employee.id}`,
      Employee: employee.name,
      Department: dept.name,
      Salary: employee.salary,
      departmentId: employee.departmentId,
    };
  });
  const ranked = joined
    .map((row) => {
      const unique = [
        ...new Set(
          joined
            .filter((item) => item.Department === row.Department)
            .map((item) => item.Salary)
        ),
      ].sort((a, b) => b - a);
      return { ...row, ranking: unique.indexOf(row.Salary) + 1 };
    })
    .sort(
      (a, b) =>
        a.Department.localeCompare(b.Department) || b.Salary - a.Salary
    );
  return {
    joined,
    ranked,
    finalRows: ranked.filter((r) => r.ranking <= 3),
  };
}

const scenes185 = {
  async source(target, token, p) {
    setStatus("Loading tables…");
    target.innerHTML = `
      <div class="scene">
        <div class="table-grid enter-fade">
          ${renderTableHtml({
            title: "Employee",
            rows: p.employees.map((e) => ({
              rowId: `e${e.id}`,
              id: e.id,
              name: e.name,
              salary: e.salary,
              departmentId: e.departmentId,
            })),
            columns: ["id", "name", "salary", "departmentId"],
            options: { tableId: "employees" },
          })}
          ${renderTableHtml({
            title: "Department",
            rows: p.departments.map((d) => ({
              rowId: `d${d.id}`,
              id: d.id,
              name: d.name,
            })),
            columns: ["id", "name"],
            options: { tableId: "departments" },
          })}
        </div>
        ${note("departmentId references Department.id.")}
      </div>`;
    await sleep(120);
    guard(token);
    target.querySelectorAll("tbody tr").forEach((tr, i) => {
      tr.classList.add("row-enter");
      tr.style.animationDelay = `${i * 40}ms`;
    });
    await sleep(450);
    guard(token);
    target
      .querySelectorAll('[data-col="departmentId"], [data-table="departments"] [data-col="id"]')
      .forEach((c) => c.classList.add("key-pulse"));
    setStatus("");
    await sleep(500);
  },

  async join(target, token, p, d) {
    setStatus("Matching join keys…");
    target.innerHTML = `
      <div class="scene">
        <div class="join-stage" id="join-inputs">
          ${renderTableHtml({
            title: "Employee",
            rows: p.employees.map((e) => ({
              rowId: `e${e.id}`,
              name: e.name,
              salary: e.salary,
              departmentId: e.departmentId,
            })),
            columns: ["name", "salary", "departmentId"],
            options: { tableId: "employees" },
          })}
          <div class="join-bridge" id="join-bridge">
            <div class="join-bridge-label">ON e.departmentId = d.id</div>
            <svg class="join-lines" id="join-lines"></svg>
          </div>
          ${renderTableHtml({
            title: "Department",
            rows: p.departments.map((dpt) => ({
              rowId: `d${dpt.id}`,
              id: dpt.id,
              name: dpt.name,
            })),
            columns: ["id", "name"],
            options: { tableId: "departments" },
          })}
        </div>
        <div id="join-output" class="join-output is-hidden"></div>
        ${note('<span id="join-note">Match each employee to a department.</span>')}
      </div>`;
    await sleep(250);
    guard(token);
    const empTable = target.querySelector('[data-table="employees"] tbody');
    const deptTable = target.querySelector('[data-table="departments"] tbody');
    const joinNote = target.querySelector("#join-note");
    const linesSvg = target.querySelector("#join-lines");
    const bridge = target.querySelector("#join-bridge");

    for (let i = 0; i < p.employees.length; i++) {
      guard(token);
      const e = p.employees[i];
      const dept = p.departments.find((x) => x.id === e.departmentId);
      empTable.querySelectorAll("tr").forEach((tr) => tr.classList.remove("is-matching"));
      deptTable.querySelectorAll("tr").forEach((tr) => tr.classList.remove("is-matching"));
      const empRow = empTable.querySelector(`[data-row-id="e${e.id}"]`);
      const deptRow = deptTable.querySelector(`[data-row-id="d${dept.id}"]`);
      empRow?.classList.add("is-matching");
      deptRow?.classList.add("is-matching");
      drawJoinLine(linesSvg, bridge, empRow, deptRow, i);
      if (joinNote) joinNote.textContent = `${e.name} → ${dept.name}`;
      setStatus(`Matching ${i + 1}/${p.employees.length}`);
      await sleep(200);
    }

    guard(token);
    const inputs = target.querySelector("#join-inputs");
    const output = target.querySelector("#join-output");
    inputs.classList.add("is-exiting");
    await sleep(300);
    guard(token);
    inputs.remove();
    output.innerHTML = renderTableHtml({
      title: "After LEFT JOIN",
      rows: d.joined,
      columns: ["Employee", "Department", "Salary"],
      options: { tableId: "joined" },
    });
    output.classList.remove("is-hidden");
    output.classList.add("is-entering");
    output.querySelectorAll('[data-col="Department"]').forEach((cell, i) => {
      cell.classList.add("col-arrive");
      cell.style.animationDelay = `${60 + i * 35}ms`;
    });
    await sleep(650);
    setStatus("");
    if (joinNote) joinNote.textContent = "Department names attached.";
  },

  async window(target, token, p, d) {
    setStatus("PARTITION BY Department…");
    const preRank = d.joined.map((row) => {
      const rankedRow = d.ranked.find((r) => r.rowId === row.rowId);
      return { ...row, ranking: rankedRow.ranking };
    });
    target.innerHTML = `
      <div class="scene">
        ${renderTableHtml({
          title: "DENSE_RANK",
          rows: preRank,
          columns: ["Department", "Employee", "Salary", "ranking"],
          options: { tableId: "ranked", ghostColumns: ["ranking"] },
        })}
        ${note('<span id="window-note">Order salary DESC inside each department.</span>')}
      </div>`;
    await sleep(200);
    guard(token);
    target.querySelectorAll("tbody tr").forEach((tr) => tr.classList.add("partition-glow"));
    await sleep(550);
    guard(token);

    const tbody = target.querySelector("tbody");
    const before = captureFlip(tbody);
    tbody.innerHTML = d.ranked
      .map((row, index) => {
        const prev = d.ranked[index - 1];
        const partitionStart =
          !prev || prev.Department !== row.Department ? "partition-start" : "";
        return `<tr data-row-id="${row.rowId}" class="${deptClass(row)} ${partitionStart}">
          <td data-col="Department">${escapeHtml(row.Department)}</td>
          <td data-col="Employee">${escapeHtml(row.Employee)}</td>
          <td data-col="Salary">${money(row.Salary)}</td>
          <td data-col="ranking" class="col-ghost"><span class="rank">${row.ranking}</span></td>
        </tr>`;
      })
      .join("");
    await playFlip(tbody, before, token, 560);
    guard(token);

    target.querySelectorAll('[data-col="ranking"]').forEach((c) => c.classList.remove("col-ghost"));
    for (const row of d.ranked) {
      guard(token);
      const tr = tbody.querySelector(`[data-row-id="${row.rowId}"]`);
      tr?.querySelector(".rank")?.classList.add("rank-pop");
      tr?.classList.add("is-ranking");
      await sleep(120);
      tr?.classList.remove("is-ranking");
    }
    setStatus("");
    const n = document.querySelector("#window-note");
    if (n) n.textContent = "Tied salaries share a dense rank; ranks restart per department.";
  },

  async filter(target, token, p, d) {
    setStatus("WHERE ranking <= 3…");
    target.innerHTML = `
      <div class="scene">
        ${renderTableHtml({
          title: "Filter ranking",
          rows: d.ranked,
          columns: ["Department", "Employee", "Salary", "ranking"],
          options: { tableId: "filter" },
        })}
        ${note('<span id="filter-note">Keep ranks 1–3.</span>')}
      </div>`;
    await sleep(220);
    guard(token);
    const tbody = target.querySelector("tbody");
    const filterNote = target.querySelector("#filter-note");
    for (const row of d.ranked) {
      guard(token);
      const tr = tbody.querySelector(`[data-row-id="${row.rowId}"]`);
      tr?.classList.add("is-scanning");
      await sleep(80);
      tr?.classList.remove("is-scanning");
      if (row.ranking > 3) {
        if (filterNote) filterNote.textContent = `${row.Employee} ranking ${row.ranking} — removed.`;
        tr?.classList.add("will-filter", "filtered", "is-collapsing");
        await sleep(380);
      }
    }
    const filtered = tbody.querySelectorAll("tr.filtered");
    filtered.forEach((tr) => {
      tr.style.maxHeight = `${tr.offsetHeight}px`;
    });
    void tbody.offsetHeight;
    filtered.forEach((tr) => tr.classList.add("is-removed"));
    await sleep(450);
    guard(token);
    filtered.forEach((tr) => tr.remove());
    target.querySelector(".row-count").textContent = `${d.finalRows.length} rows`;
    if (filterNote) filterNote.textContent = "Six rows remain.";
    setStatus("");
  },

  async project(target, token, p, d) {
    setStatus("Projecting columns…");
    target.innerHTML = `
      <div class="scene">
        ${renderTableHtml({
          title: "Result",
          rows: d.finalRows,
          columns: ["Department", "Employee", "Salary", "ranking"],
          options: { tableId: "final" },
        })}
        ${note('<span id="project-note">Drop helper column ranking.</span>')}
      </div>`;
    await sleep(250);
    guard(token);
    target.querySelectorAll('[data-col="ranking"]').forEach((c) => c.classList.add("col-exit"));
    await sleep(420);
    guard(token);
    target.querySelectorAll('[data-col="ranking"]').forEach((c) => {
      c.style.display = "none";
    });
    target.querySelectorAll("tbody tr").forEach((tr, i) => {
      tr.classList.add("row-settle");
      tr.style.animationDelay = `${i * 35}ms`;
    });
    await sleep(400);
    setStatus("");
    const n = document.querySelector("#project-note");
    if (n) n.textContent = "Matches the expected output.";
  },
};

/* ---------- Problem 3390 ---------- */

function derive3390(p) {
  const teamById = Object.fromEntries(p.teams.map((t) => [t.player_id, t.team_name]));
  const bases = p.passes.map((pass, index) => ({
    rowId: `p${index}`,
    pass_from: pass.pass_from,
    team_name: teamById[pass.pass_from],
    time_stamp: pass.time_stamp,
    pass_to: pass.pass_to,
    team_receive_name: teamById[pass.pass_to],
    success: teamById[pass.pass_from] === teamById[pass.pass_to],
  }));

  const byTeam = {};
  for (const row of bases) {
    if (!byTeam[row.team_name]) byTeam[row.team_name] = [];
    byTeam[row.team_name].push(row);
  }

  const signalsFixed = [];
  for (const team of Object.keys(byTeam).sort()) {
    let running = 0;
    for (const row of byTeam[team]) {
      const add = row.success ? 0 : 1;
      running += add;
      signalsFixed.push({ ...row, group_id: running, intercept: !row.success });
    }
  }

  const countMap = new Map();
  for (const row of signalsFixed) {
    const key = `${row.team_name}||${row.group_id}`;
    countMap.set(key, (countMap.get(key) || 0) + 1);
  }
  const countGroup = [...countMap.entries()]
    .map(([key, cnt]) => {
      const [team_name, group_id] = key.split("||");
      return { rowId: `g-${key}`, team_name, group_id: Number(group_id), cnt };
    })
    .sort(
      (a, b) =>
        a.team_name.localeCompare(b.team_name) || a.group_id - b.group_id
    );

  const updated = countGroup.map((row) => ({
    ...row,
    streak: row.group_id === 0 ? row.cnt : row.cnt - 1,
  }));

  const resultMap = new Map();
  for (const row of updated) {
    if (row.streak <= 0) continue;
    const prev = resultMap.get(row.team_name) || 0;
    resultMap.set(row.team_name, Math.max(prev, row.streak));
  }
  const result = [...resultMap.entries()]
    .map(([team_name, longest_streak]) => ({
      rowId: `r-${team_name}`,
      team_name,
      longest_streak,
    }))
    .sort((a, b) => a.team_name.localeCompare(b.team_name));

  return { bases, signals: signalsFixed, countGroup, updated, result };
}

const scenes3390 = {
  async source(target, token, p) {
    setStatus("Loading tables…");
    target.innerHTML = `
      <div class="scene">
        <div class="table-grid enter-fade">
          ${renderTableHtml({
            title: "Teams",
            rows: p.teams.map((t) => ({
              rowId: `t${t.player_id}`,
              player_id: t.player_id,
              team_name: t.team_name,
              Department: t.team_name,
            })),
            columns: ["player_id", "team_name"],
            options: { tableId: "teams" },
          })}
          ${renderTableHtml({
            title: "Passes",
            rows: p.passes.map((pass, i) => ({
              rowId: `p${i}`,
              pass_from: pass.pass_from,
              time_stamp: pass.time_stamp,
              pass_to: pass.pass_to,
            })),
            columns: ["pass_from", "time_stamp", "pass_to"],
            options: { tableId: "passes" },
          })}
        </div>
        ${note("pass_from / pass_to reference Teams.player_id.")}
      </div>`;
    await sleep(120);
    guard(token);
    target.querySelectorAll("tbody tr").forEach((tr, i) => {
      tr.classList.add("row-enter");
      tr.style.animationDelay = `${i * 30}ms`;
    });
    await sleep(550);
    setStatus("");
  },

  async join(target, token, p, d) {
    setStatus("Joining Teams twice…");
    target.innerHTML = `
      <div class="scene">
        ${renderTableHtml({
          title: "bases",
          rows: d.bases.map((r) => ({ ...r, Department: r.team_name })),
          columns: ["pass_from", "team_name", "time_stamp", "pass_to", "team_receive_name"],
          options: { tableId: "bases", ghostColumns: ["team_name", "team_receive_name"] },
        })}
        ${note('<span id="join-note">Resolve passer and receiver team names.</span>')}
      </div>`;
    await sleep(280);
    guard(token);
    const cols = target.querySelectorAll('[data-col="team_name"], [data-col="team_receive_name"]');
    cols.forEach((c) => c.classList.remove("col-ghost"));
    cols.forEach((c, i) => {
      c.classList.add("col-arrive");
      c.style.animationDelay = `${i * 18}ms`;
    });

    for (const row of d.bases) {
      guard(token);
      const tr = target.querySelector(`[data-row-id="${row.rowId}"]`);
      tr?.classList.add(row.success ? "success-pass" : "intercept-pass", "is-scanning");
      setStatus(
        row.success
          ? `${row.team_name} pass ${row.pass_from}→${row.pass_to}`
          : `Intercept ${row.pass_from}→${row.pass_to}`
      );
      await sleep(140);
      tr?.classList.remove("is-scanning");
    }
    setStatus("");
    const n = document.querySelector("#join-note");
    if (n) n.textContent = "Green = same team. Red = intercepted.";
  },

  async signal(target, token, p, d) {
    setStatus("Building islands with a running intercept count…");
    target.innerHTML = `
      <div class="scene">
        ${renderTableHtml({
          title: "passes_signal",
          rows: d.signals.map((r) => ({
            ...r,
            Department: r.team_name,
            group_id: r.group_id,
          })),
          columns: ["team_name", "time_stamp", "pass_from", "pass_to", "team_receive_name", "group_id"],
          options: { tableId: "signal", ghostColumns: ["group_id"] },
        })}
        ${note('<span id="signal-note">SUM(intercept) OVER (PARTITION BY team_name ORDER BY time_stamp).</span>')}
      </div>`;
    await sleep(250);
    guard(token);
    target.querySelectorAll('[data-col="group_id"]').forEach((c) => c.classList.remove("col-ghost"));

    for (const row of d.signals) {
      guard(token);
      const tr = target.querySelector(`[data-row-id="${row.rowId}"]`);
      tr?.classList.add(row.intercept ? "intercept-pass" : "success-pass", "is-ranking");
      tr?.setAttribute("data-island", `${row.team_name}||${row.group_id}`);
      const badge = tr?.querySelector('[data-col="group_id"]');
      if (badge) {
        badge.innerHTML = `<span class="rank">${row.group_id}</span>`;
        badge.querySelector(".rank")?.classList.add("rank-pop");
      }
      setStatus(`${row.team_name} @ ${row.time_stamp} → group_id ${row.group_id}`);
      await sleep(150);
      tr?.classList.remove("is-ranking");
    }
    setStatus("");
    const n = document.querySelector("#signal-note");
    if (n) n.textContent = "Each intercept starts a new island (group_id).";
  },

  async aggregate(target, token, p, d) {
    setStatus("GROUP BY team_name, group_id…");
    // Start FROM previous node (passes_signal), then fold islands → counts
    target.innerHTML = `
      <div class="scene scene-dag">
        <div class="dag-stage">
          <div class="dag-node" id="dag-from">
            ${renderTableHtml({
              title: "passes_signal",
              rows: d.signals.map((r) => ({
                ...r,
                Department: r.team_name,
              })),
              columns: ["team_name", "time_stamp", "pass_from", "pass_to", "group_id"],
              options: { tableId: "signal" },
            })}
          </div>
          <div class="dag-edge" id="dag-edge" aria-hidden="true">
            <div class="dag-edge-label">GROUP BY<br>team_name, group_id</div>
            <svg class="dag-lines" id="dag-lines"></svg>
          </div>
          <div class="dag-node" id="dag-to">
            <div class="table-block" data-table="count">
              <div class="table-title"><span>count_group</span><span class="row-count" id="count-row-count">0 rows</span></div>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>team_name</th><th>group_id</th><th>cnt</th></tr></thead>
                  <tbody id="count-tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        ${note('<span id="agg-note">Each island folds into one counted row.</span>')}
      </div>`;

    // paint island colors + badges on source rows
    d.signals.forEach((row, i) => {
      const tr = target.querySelector(`[data-row-id="${row.rowId}"]`);
      if (!tr) return;
      tr.setAttribute("data-island", `${row.team_name}||${row.group_id}`);
      tr.classList.add(row.intercept ? "intercept-pass" : "success-pass");
      tr.style.setProperty("--island", String(row.group_id % 4));
      const g = tr.querySelector('[data-col="group_id"]');
      if (g) g.innerHTML = `<span class="rank">${row.group_id}</span>`;
      tr.classList.add("row-enter");
      tr.style.animationDelay = `${i * 25}ms`;
    });

    await sleep(400);
    guard(token);

    const tbody = target.querySelector("#count-tbody");
    const countLabel = target.querySelector("#count-row-count");
    const aggNote = target.querySelector("#agg-note");
    const linesSvg = target.querySelector("#dag-lines");
    const edge = target.querySelector("#dag-edge");
    const fromNode = target.querySelector("#dag-from");

    for (let i = 0; i < d.countGroup.length; i++) {
      guard(token);
      const group = d.countGroup[i];
      const islandKey = `${group.team_name}||${group.group_id}`;
      const members = [...target.querySelectorAll(`[data-island="${CSS.escape(islandKey)}"]`)];
      // CSS.escape may not work on || in older browsers - use attribute selector carefully
      const membersAlt = [...fromNode.querySelectorAll("tbody tr")].filter(
        (tr) => tr.getAttribute("data-island") === islandKey
      );
      const rows = membersAlt.length ? membersAlt : members;

      target.querySelectorAll("#dag-from tbody tr").forEach((tr) => {
        tr.classList.remove("island-active", "island-dim");
        if (!rows.includes(tr)) tr.classList.add("island-dim");
      });
      rows.forEach((tr) => tr.classList.add("island-active"));

      setStatus(`${group.team_name} · group ${group.group_id} → COUNT(*) = ${group.cnt}`);
      if (aggNote) {
        aggNote.textContent = `${rows.length} passes merge → cnt = ${group.cnt}`;
      }

      // pulse each member then merge toward the edge
      for (const tr of rows) {
        tr.classList.add("is-scanning");
        await sleep(70);
        tr.classList.remove("is-scanning");
      }

      drawDagBundle(linesSvg, edge, rows, i);
      await sleep(180);
      guard(token);

      rows.forEach((tr, idx) => {
        tr.classList.add("row-merge-out");
        tr.style.setProperty("--merge-i", idx);
      });
      await sleep(320);
      guard(token);

      const outRow = document.createElement("tr");
      outRow.dataset.rowId = group.rowId;
      outRow.className = `${group.team_name.toLowerCase()} count-arrive`;
      outRow.innerHTML = `
        <td data-col="team_name">${escapeHtml(group.team_name)}</td>
        <td data-col="group_id"><span class="rank">${group.group_id}</span></td>
        <td data-col="cnt"><span class="rank rank-pop">${group.cnt}</span></td>`;
      tbody.appendChild(outRow);
      countLabel.textContent = `${i + 1} rows`;
      await sleep(220);
    }

    guard(token);
    target.querySelectorAll("#dag-from tbody tr").forEach((tr) => {
      tr.classList.remove("island-active", "island-dim");
      tr.classList.add("island-done");
    });

    // Collapse the source node — DAG edge completed
    await sleep(280);
    guard(token);
    fromNode.classList.add("dag-node-exit");
    edge.classList.add("dag-node-exit");
    await sleep(360);
    guard(token);
    fromNode.remove();
    edge.remove();
    target.querySelector(".dag-stage")?.classList.add("dag-stage-final");

    if (aggNote) aggNote.textContent = "Island rows → one row per (team_name, group_id).";
    setStatus("");
  },

  async adjust(target, token, p, d) {
    setStatus("Adjust island lengths…");
    // Continue FROM count_group
    target.innerHTML = `
      <div class="scene scene-dag">
        <div class="dag-stage dag-stage-single">
          ${renderTableHtml({
            title: "count_group → count_group_update",
            rows: d.countGroup.map((r) => ({
              ...r,
              Department: r.team_name,
              streak: d.updated.find((u) => u.rowId === r.rowId).streak,
            })),
            columns: ["team_name", "group_id", "cnt", "streak"],
            options: { tableId: "updated", ghostColumns: ["streak"] },
          })}
        </div>
        ${note('<span id="adj-note">CASE WHEN group_id = 0 THEN cnt ELSE cnt − 1 END AS streak</span>')}
      </div>`;
    await sleep(250);
    guard(token);

    // Show derivation: cnt flows into streak
    for (const row of d.updated) {
      guard(token);
      const tr = target.querySelector(`[data-row-id="${row.rowId}"]`);
      const cntCell = tr?.querySelector('[data-col="cnt"]');
      const streakCell = tr?.querySelector('[data-col="streak"]');
      cntCell?.classList.add("cell-match");
      tr?.classList.add("is-ranking");
      await sleep(120);

      streakCell?.classList.remove("col-ghost");
      if (streakCell) {
        const formula =
          row.group_id === 0 ? `${row.cnt}` : `${row.cnt} − 1`;
        streakCell.innerHTML = `<span class="rank ${row.streak <= 0 ? "out" : ""} rank-pop">${row.streak}</span>`;
        setStatus(`${row.team_name} g${row.group_id}: streak = ${formula} = ${row.streak}`);
      }
      await sleep(200);
      tr?.classList.remove("is-ranking");
      cntCell?.classList.remove("cell-match");
      if (row.streak <= 0) {
        tr?.classList.add("filtered", "will-filter");
      }
    }
    setStatus("");
    const n = document.querySelector("#adj-note");
    if (n) n.textContent = "group_id > 0 drops the intercept row that opened the island.";
  },

  async result(target, token, p, d) {
    setStatus("MAX(streak) per team…");
    target.innerHTML = `
      <div class="scene scene-dag">
        <div class="dag-stage" id="result-dag">
          <div class="dag-node" id="dag-from">
            ${renderTableHtml({
              title: "count_group_update",
              rows: d.updated.map((r) => ({
                ...r,
                Department: r.team_name,
              })),
              columns: ["team_name", "group_id", "streak"],
              options: { tableId: "pre" },
            })}
          </div>
          <div class="dag-edge" id="dag-edge">
            <div class="dag-edge-label">WHERE streak &gt; 0<br>MAX · GROUP BY 1</div>
            <svg class="dag-lines" id="dag-lines"></svg>
          </div>
          <div class="dag-node" id="dag-to">
            <div class="table-block" data-table="final">
              <div class="table-title"><span>Output</span><span class="row-count" id="final-count">0 rows</span></div>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>team_name</th><th>longest_streak</th></tr></thead>
                  <tbody id="final-tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        ${note('<span id="res-note">Keep positive streaks, then take the max per team.</span>')}
      </div>`;

    d.updated.forEach((row) => {
      const tr = target.querySelector(`[data-row-id="${row.rowId}"]`);
      if (row.streak <= 0) tr?.classList.add("filtered");
    });

    await sleep(350);
    guard(token);

    const fromNode = target.querySelector("#dag-from");
    const edge = target.querySelector("#dag-edge");
    const linesSvg = target.querySelector("#dag-lines");
    const finalBody = target.querySelector("#final-tbody");
    const finalCount = target.querySelector("#final-count");
    const resNote = document.querySelector("#res-note");

    // Drop streak <= 0 first
    const dead = [...fromNode.querySelectorAll("tr.filtered")];
    dead.forEach((tr) => tr.classList.add("is-removed"));
    await sleep(420);
    guard(token);
    dead.forEach((tr) => tr.remove());
    if (resNote) resNote.textContent = "Filtered streak ≤ 0. Computing MAX per team…";

    for (let i = 0; i < d.result.length; i++) {
      guard(token);
      const out = d.result[i];
      const candidates = [...fromNode.querySelectorAll("tbody tr")].filter(
        (tr) => tr.querySelector('[data-col="team_name"]')?.textContent === out.team_name
      );

      fromNode.querySelectorAll("tbody tr").forEach((tr) => {
        tr.classList.toggle("island-dim", !candidates.includes(tr));
        tr.classList.toggle("island-active", candidates.includes(tr));
      });

      // Find max streak row
      let best = null;
      let bestVal = -1;
      for (const tr of candidates) {
        const val = Number(tr.querySelector('[data-col="streak"]')?.textContent || 0);
        if (val > bestVal) {
          bestVal = val;
          best = tr;
        }
      }
      best?.classList.add("is-ranking");
      drawDagBundle(linesSvg, edge, candidates, i);
      setStatus(`${out.team_name}: MAX(streak) = ${out.longest_streak}`);
      await sleep(280);
      guard(token);

      candidates.forEach((tr) => {
        if (tr !== best) tr.classList.add("row-merge-out");
      });
      await sleep(260);

      const outRow = document.createElement("tr");
      outRow.dataset.rowId = out.rowId;
      outRow.className = `${out.team_name.toLowerCase()} count-arrive`;
      outRow.innerHTML = `
        <td>${escapeHtml(out.team_name)}</td>
        <td><span class="rank rank-pop">${out.longest_streak}</span></td>`;
      finalBody.appendChild(outRow);
      finalCount.textContent = `${i + 1} rows`;
      best?.classList.remove("is-ranking");
      best?.classList.add("row-merge-out");
      await sleep(220);
    }

    guard(token);
    await sleep(250);
    fromNode.classList.add("dag-node-exit");
    edge.classList.add("dag-node-exit");
    await sleep(340);
    fromNode.remove();
    edge.remove();
    target.querySelector(".dag-stage")?.classList.add("dag-stage-final");

    if (resNote) resNote.textContent = "Arsenal 3 · Chelsea 4 — matches expected output.";
    setStatus("");
  },
};


/* ---------- Problem 3482 ---------- */

function derive3482(p) {
  const employees = p.orgEmployees;
  const levels = [];
  let frontier = employees
    .filter((e) => e.manager_id == null)
    .map((e) => ({
      rowId: `l${e.employee_id}`,
      employee_id: e.employee_id,
      employee_name: e.employee_name,
      level: 1,
      department: e.department,
      Department: e.department,
    }));
  levels.push(...frontier);
  const levelWaves = [frontier.map((r) => ({ ...r }))];
  while (frontier.length) {
    const next = [];
    for (const mgr of frontier) {
      for (const e of employees) {
        if (e.manager_id === mgr.employee_id) {
          next.push({
            rowId: `l${e.employee_id}`,
            employee_id: e.employee_id,
            employee_name: e.employee_name,
            level: mgr.level + 1,
            department: e.department,
            Department: e.department,
          });
        }
      }
    }
    if (next.length) levelWaves.push(next.map((r) => ({ ...r })));
    levels.push(...next);
    frontier = next;
  }

  const rela = [];
  const seen = new Set();
  frontier = [];
  for (const e of employees) {
    const key = `${e.employee_id}-${e.employee_id}`;
    seen.add(key);
    const row = {
      rowId: `r${e.employee_id}-${e.employee_id}`,
      manager_id: e.employee_id,
      sub_id: e.employee_id,
      salary: e.salary,
      generation: 0,
      Department: e.department,
    };
    rela.push(row);
    frontier.push(row);
  }
  const relaWaves = [[...frontier]];
  let generation = 0;
  while (frontier.length) {
    generation += 1;
    const next = [];
    for (const row of frontier) {
      for (const e of employees) {
        if (e.manager_id === row.sub_id) {
          const key = `${row.manager_id}-${e.employee_id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const nr = {
            rowId: `r${row.manager_id}-${e.employee_id}`,
            manager_id: row.manager_id,
            sub_id: e.employee_id,
            salary: e.salary,
            generation,
            Department: e.department,
          };
          rela.push(nr);
          next.push(nr);
        }
      }
    }
    if (next.length) relaWaves.push(next);
    frontier = next;
  }

  const aggregated = levels.map((person) => {
    const subs = rela.filter((r) => r.manager_id === person.employee_id);
    return {
      rowId: `a${person.employee_id}`,
      employee_id: person.employee_id,
      employee_name: person.employee_name,
      level: person.level,
      team_size: subs.length - 1,
      budget: subs.reduce((sum, r) => sum + r.salary, 0),
      Department: person.department,
    };
  });

  const result = [...aggregated].sort(
    (a, b) =>
      a.level - b.level ||
      b.budget - a.budget ||
      a.employee_name.localeCompare(b.employee_name)
  );

  return { levels, levelWaves, rela, relaWaves, aggregated, result };
}

const scenes3482 = {
  async source(target, token, p) {
    setStatus("Loading Employees…");
    target.innerHTML = `
      <div class="scene">
        ${renderTableHtml({
          title: "Employees",
          rows: p.orgEmployees.map((e) => ({
            rowId: `e${e.employee_id}`,
            employee_id: e.employee_id,
            employee_name: e.employee_name,
            manager_id: e.manager_id == null ? "null" : e.manager_id,
            salary: e.salary,
            department: e.department,
            Department: e.department,
          })),
          columns: ["employee_id", "employee_name", "manager_id", "salary", "department"],
          options: { tableId: "employees" },
        })}
        ${note("manager_id is null for the CEO (Alice).")}
      </div>`;
    await sleep(120);
    guard(token);
    target.querySelectorAll("tbody tr").forEach((tr, i) => {
      tr.classList.add("row-enter");
      tr.style.animationDelay = `${i * 35}ms`;
    });
    const ceo = target.querySelector('[data-row-id="e1"]');
    ceo?.classList.add("island-active");
    await sleep(600);
    setStatus("");
  },

  async levels(target, token, p, d) {
    const employees = p.orgEmployees;

    // Concise layout: parents | JOIN | new rows accumulating into org_level
    target.innerHTML = `
      <div class="scene scene-dag">
        <div class="lvl-phase" id="lvl-phase-label">1 · Base case</div>
        <div class="dag-stage" id="lvl-stage">
          <div class="dag-node" id="lvl-left"></div>
          <div class="dag-edge" id="lvl-edge">
            <div class="dag-edge-label" id="lvl-edge-label">WHERE<br>manager_id IS NULL</div>
          </div>
          <div class="dag-node" id="lvl-right">
            <div class="table-block" data-table="org_level">
              <div class="table-title">
                <span>org_level</span>
                <span class="row-count" id="lvl-count">0 rows</span>
              </div>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>employee_id</th><th>employee_name</th><th>level</th></tr></thead>
                  <tbody id="lvl-tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        ${note('<span id="lvl-note"></span>')}
      </div>`;

    const left = target.querySelector("#lvl-left");
    const edgeLabel = target.querySelector("#lvl-edge-label");
    const phaseLabel = target.querySelector("#lvl-phase-label");
    const tbody = target.querySelector("#lvl-tbody");
    const count = target.querySelector("#lvl-count");
    const noteEl = target.querySelector("#lvl-note");
    const linesSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    linesSvg.setAttribute("class", "dag-lines");
    linesSvg.id = "lvl-lines";
    target.querySelector("#lvl-edge").appendChild(linesSvg);

    const appendLevelRow = async (row, slow = false) => {
      const tr = document.createElement("tr");
      tr.dataset.rowId = row.rowId;
      tr.dataset.empId = String(row.employee_id);
      tr.className = "count-arrive";
      tr.innerHTML = `
        <td>${row.employee_id}</td>
        <td>${escapeHtml(row.employee_name)}</td>
        <td><span class="rank rank-pop">${row.level}</span></td>`;
      tbody.appendChild(tr);
      count.textContent = `${tbody.children.length} rows`;
      await sleep(slow ? 420 : 280);
    };

    // ----- Base case -----
    setStatus("Base case…");
    phaseLabel.textContent = "1 · Base case";
    edgeLabel.innerHTML = "WHERE<br>manager_id IS NULL";
    if (noteEl) {
      noteEl.textContent =
        "Anchor query: keep only the CEO (manager_id IS NULL), assign level = 1.";
    }

    left.innerHTML = renderTableHtml({
      title: "Employees (filter)",
      rows: employees.map((e) => ({
        rowId: `e${e.employee_id}`,
        employee_id: e.employee_id,
        employee_name: e.employee_name,
        manager_id: e.manager_id == null ? "null" : e.manager_id,
        Department: e.department,
      })),
      columns: ["employee_id", "employee_name", "manager_id"],
      options: { tableId: "emp-base" },
    });

    await sleep(500);
    guard(token);

    // Dim everyone except CEO, then highlight
    left.querySelectorAll("tbody tr").forEach((tr) => {
      const isCeo = tr.dataset.rowId === "e1";
      tr.classList.toggle("island-dim", !isCeo);
      tr.classList.toggle("island-active", isCeo);
    });
    setStatus("Keep Alice · drop the rest");
    await sleep(900);
    guard(token);

    left.querySelectorAll("tbody tr.island-dim").forEach((tr) => {
      tr.classList.add("row-merge-out");
    });
    await sleep(500);
    guard(token);
    left.querySelectorAll("tbody tr.island-dim").forEach((tr) => tr.remove());
    left.querySelector(".row-count").textContent = "1 row";

    edgeLabel.innerHTML = "UNION<br>seed";
    if (noteEl) {
      noteEl.textContent = "UNION into org_level: seed the recursion with Alice at level 1.";
    }
    setStatus("UNION → org_level");
    await sleep(700);
    guard(token);

    for (const row of d.levelWaves[0]) {
      guard(token);
      await appendLevelRow(row, true);
    }
    await sleep(800);
    guard(token);

    // ----- Recursive steps: JOIN then UNION -----
    for (let w = 1; w < d.levelWaves.length; w++) {
      guard(token);
      const parents = d.levelWaves[w - 1];
      const children = d.levelWaves[w];
      const parentIds = new Set(parents.map((r) => r.employee_id));

      phaseLabel.textContent = `2 · Recursion · level ${w + 1}`;
      edgeLabel.innerHTML = "JOIN<br>ON manager_id";
      linesSvg.innerHTML = "";
      setStatus(`JOIN Employees ⋈ org_level (level ${w})`);
      if (noteEl) {
        noteEl.textContent = `JOIN: Employees.manager_id = org_level.employee_id (parents at level ${w}).`;
      }

      // Left: only current frontier parents from org_level + matching employees
      const parentRows = parents.map((r) => ({
        rowId: `p${r.employee_id}`,
        employee_id: r.employee_id,
        employee_name: r.employee_name,
        level: r.level,
      }));
      const childEmpRows = employees
        .filter((e) => parentIds.has(e.manager_id))
        .map((e) => ({
          rowId: `c${e.employee_id}`,
          employee_id: e.employee_id,
          employee_name: e.employee_name,
          manager_id: e.manager_id,
          Department: e.department,
        }));

      left.innerHTML = `
        <div class="lvl-join-stack">
          ${renderTableHtml({
            title: `org_level · level ${w} (parents)`,
            rows: parentRows,
            columns: ["employee_id", "employee_name", "level"],
            options: { tableId: "parents" },
          })}
          ${renderTableHtml({
            title: "Employees · direct reports",
            rows: childEmpRows,
            columns: ["employee_id", "employee_name", "manager_id"],
            options: { tableId: "children" },
          })}
        </div>`;

      await sleep(600);
      guard(token);

      // Explain join pair-by-parent (concise, slower)
      for (const parent of parents) {
        guard(token);
        const reports = childEmpRows.filter((c) => c.manager_id === parent.employee_id);
        left.querySelectorAll("#parents tbody tr, [data-table='parents'] tbody tr").forEach((tr) => {
          tr.classList.toggle("island-active", tr.dataset.rowId === `p${parent.employee_id}`);
          tr.classList.toggle("island-dim", tr.dataset.rowId !== `p${parent.employee_id}`);
        });
        left.querySelectorAll("[data-table='children'] tbody tr").forEach((tr) => {
          const match = reports.some((r) => tr.dataset.rowId === r.rowId);
          tr.classList.toggle("island-active", match);
          tr.classList.toggle("island-dim", !match);
        });

        const parentTr = left.querySelector(`[data-row-id="p${parent.employee_id}"]`);
        const childTrs = reports
          .map((r) => left.querySelector(`[data-row-id="${r.rowId}"]`))
          .filter(Boolean);
        drawDagBundle(linesSvg, target.querySelector("#lvl-edge"), [parentTr, ...childTrs].filter(Boolean), w);

        setStatus(
          `JOIN ${parent.employee_name} ← ${reports.map((r) => r.employee_name).join(", ") || "∅"}`
        );
        if (noteEl) {
          noteEl.textContent = `ON Employees.manager_id = ${parent.employee_id} (${parent.employee_name}) → ${reports.length} row(s), level = ${w} + 1.`;
        }
        await sleep(950);
      }

      guard(token);
      left.querySelectorAll("tr").forEach((tr) => tr.classList.remove("island-active", "island-dim"));
      edgeLabel.innerHTML = "UNION ALL<br>append";
      setStatus(`UNION ALL → append level ${w + 1}`);
      if (noteEl) {
        noteEl.textContent = `UNION ALL adds the joined rows into org_level with level = ${w + 1}.`;
      }
      await sleep(700);
      guard(token);

      for (const row of children) {
        guard(token);
        await appendLevelRow(row, true);
      }
      await sleep(650);
    }

    phaseLabel.textContent = "Done · org_level";
    edgeLabel.innerHTML = "complete";
    left.innerHTML = `<div class="lvl-done-card">Recursive CTE finished.<br><strong>${d.levels.length}</strong> employees · levels 1–${Math.max(...d.levels.map((r) => r.level))}.</div>`;
    if (noteEl) {
      noteEl.textContent = "Base seeds the CEO; each JOIN finds the next layer; UNION ALL grows org_level.";
    }
    setStatus("");
    await sleep(500);
  },

  async rela(target, token, p, d) {
    setStatus("RECURSIVE org_rela — expand the subtree…");
    target.innerHTML = `
      <div class="scene scene-dag">
        <div class="dag-stage">
          <div class="dag-node" id="dag-from">
            ${renderTableHtml({
              title: "org_level",
              rows: d.levels,
              columns: ["employee_id", "employee_name", "level"],
              options: { tableId: "levels" },
            })}
          </div>
          <div class="dag-edge">
            <div class="dag-edge-label">org_rela<br>recursive</div>
          </div>
          <div class="dag-node" id="dag-to">
            <div class="table-block" data-table="org_rela">
              <div class="table-title"><span>org_rela</span><span class="row-count" id="rela-count">0 rows</span></div>
              <div class="table-wrap" style="max-height:320px;overflow:auto">
                <table>
                  <thead><tr><th>manager_id</th><th>sub_id</th><th>salary</th></tr></thead>
                  <tbody id="rela-tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        ${note('<span id="rela-note">Base: every employee manages themselves.</span>')}
      </div>`;

    const tbody = target.querySelector("#rela-tbody");
    const count = target.querySelector("#rela-count");
    const noteEl = target.querySelector("#rela-note");

    for (let w = 0; w < d.relaWaves.length; w++) {
      guard(token);
      const wave = d.relaWaves[w];
      if (noteEl) {
        noteEl.textContent =
          w === 0
            ? "Base: (manager_id, sub_id) = (employee_id, employee_id)."
            : `Recursion gen ${w}: attach direct reports of current sub_id.`;
      }
      setStatus(w === 0 ? "Self rows" : `Expand generation ${w} (+${wave.length})`);

      // highlight managers gaining reports
      const mgrs = new Set(wave.map((r) => String(r.manager_id)));
      target.querySelectorAll("#dag-from tbody tr").forEach((tr) => {
        const id = tr.querySelector("td")?.textContent;
        tr.classList.toggle("island-active", mgrs.has(id));
        tr.classList.toggle("island-dim", !mgrs.has(id));
      });

      for (const row of wave) {
        guard(token);
        const tr = document.createElement("tr");
        tr.dataset.rowId = row.rowId;
        tr.className = `count-arrive ${row.manager_id === row.sub_id ? "" : "success-pass"}`;
        tr.innerHTML = `
          <td>${row.manager_id}</td>
          <td>${row.sub_id}</td>
          <td>${money(row.salary)}</td>`;
        tbody.appendChild(tr);
        count.textContent = `${tbody.children.length} rows`;
        tbody.parentElement.scrollTop = tbody.parentElement.scrollHeight;
        await sleep(55);
      }
      await sleep(180);
    }

    target.querySelectorAll("#dag-from tbody tr").forEach((tr) => {
      tr.classList.remove("island-active", "island-dim");
    });
    if (noteEl) noteEl.textContent = "Each manager maps to every descendant (plus self).";
    setStatus("");
  },

  async aggregate(target, token, p, d) {
    setStatus("JOIN + GROUP BY → team_size & budget…");
    target.innerHTML = `
      <div class="scene scene-dag">
        <div class="dag-stage">
          <div class="dag-node" id="dag-from">
            ${renderTableHtml({
              title: "org_level ⋈ org_rela",
              rows: d.levels.slice(0, 4).map((r) => ({ ...r })),
              columns: ["employee_id", "employee_name", "level"],
              options: { tableId: "join-hint" },
            })}
            <p class="flow-note" style="margin-top:8px">Joined on employee_id = manager_id, then aggregated for every employee.</p>
          </div>
          <div class="dag-edge">
            <div class="dag-edge-label">COUNT−1<br>SUM(salary)</div>
          </div>
          <div class="dag-node" id="dag-to">
            <div class="table-block" data-table="agg">
              <div class="table-title"><span>Aggregated</span><span class="row-count" id="agg-count">0 rows</span></div>
              <div class="table-wrap" style="max-height:360px;overflow:auto">
                <table>
                  <thead><tr><th>employee_id</th><th>employee_name</th><th>level</th><th>team_size</th><th>budget</th></tr></thead>
                  <tbody id="agg-tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        ${note('<span id="agg-note">team_size = COUNT(sub) − 1 · budget = SUM(salary) including self.</span>')}
      </div>`;

    const tbody = target.querySelector("#agg-tbody");
    const count = target.querySelector("#agg-count");
    const noteEl = target.querySelector("#agg-note");

    // Show in hierarchy walk order (levels) then we'll sort in result
    for (const row of d.aggregated) {
      guard(token);
      setStatus(`${row.employee_name}: team_size=${row.team_size}, budget=${money(row.budget)}`);
      if (noteEl) {
        noteEl.textContent = `${row.employee_name} controls ${row.team_size} reports · budget ${money(row.budget)}`;
      }
      const tr = document.createElement("tr");
      tr.dataset.rowId = row.rowId;
      tr.className = "count-arrive";
      tr.innerHTML = `
        <td>${row.employee_id}</td>
        <td>${escapeHtml(row.employee_name)}</td>
        <td><span class="rank">${row.level}</span></td>
        <td><span class="rank rank-pop">${row.team_size}</span></td>
        <td><strong>${money(row.budget)}</strong></td>`;
      tbody.appendChild(tr);
      count.textContent = `${tbody.children.length} rows`;
      await sleep(140);
    }
    if (noteEl) noteEl.textContent = "Alice 9 / 84,500 · Charlie 4 / 41,500 · Bob 3 / 31,000 …";
    setStatus("");
  },

  async result(target, token, p, d) {
    setStatus("ORDER BY level, budget DESC, name…");
    target.innerHTML = `
      <div class="scene">
        ${renderTableHtml({
          title: "Before ORDER BY",
          rows: d.aggregated,
          columns: ["employee_id", "employee_name", "level", "team_size", "budget"],
          options: { tableId: "unsorted" },
        })}
        <div id="final-out" class="join-output is-hidden" style="margin-top:14px"></div>
        ${note('<span id="res-note">Sort: level ASC, budget DESC, employee_name ASC.</span>')}
      </div>`;

    await sleep(350);
    guard(token);
    const tbody =
      target.querySelector('[data-table="unsorted"] tbody') ||
      target.querySelector("tbody");
    const before = captureFlip(tbody);

    // Rebuild in sorted order
    tbody.innerHTML = d.result
      .map(
        (row, index) => `
      <tr data-row-id="${row.rowId}" class="row-settle" style="animation-delay:${index * 40}ms">
        <td>${row.employee_id}</td>
        <td>${escapeHtml(row.employee_name)}</td>
        <td><span class="rank">${row.level}</span></td>
        <td>${row.team_size}</td>
        <td><strong>${money(row.budget)}</strong></td>
      </tr>`
      )
      .join("");
    await playFlip(tbody, before, token, 620);
    guard(token);

    target.querySelector('[data-table="unsorted"] .table-title span').textContent =
      "Output";
    const out = target.querySelector("#final-out");
    out.innerHTML = renderTableHtml({
      title: "Expected result",
      rows: d.result,
      columns: ["employee_id", "employee_name", "level", "team_size", "budget"],
      options: { tableId: "final" },
    });
    out.classList.remove("is-hidden");
    out.classList.add("is-entering");
    const n = document.querySelector("#res-note");
    if (n) n.textContent = "Matches Example 1 — hierarchy analyzed.";
    setStatus("");
    await sleep(400);
  },
};

/* ---------- Problem definitions ---------- */

const problems = [
  {
    id: 185,
    slug: "department-top-three-salaries",
    title: "Department Top Three Salaries",
    difficulty: "Hard",
    topic: "Database",
    prompt: [
      "A company's executives are interested in seeing who earns the most money in each of the company's departments. A <strong>high earner</strong> in a department is an employee who has a salary in the <strong>top three unique</strong> salaries for that department.",
      "Write a solution to find the employees who are high earners in each of the departments.",
      "Return the result table in <strong>any order</strong>.",
    ],
    schemas: [
      {
        name: "Employee",
        columns: [
          { name: "id", type: "int" },
          { name: "name", type: "varchar" },
          { name: "salary", type: "int" },
          { name: "departmentId", type: "int" },
        ],
        notes:
          "<code>id</code> is the primary key (column with unique values) for this table.<br><code>departmentId</code> is a foreign key (reference column) of the ID from the Department table.<br>Each row of this table indicates the ID, name, and salary of an employee. It also contains the ID of their department.",
      },
      {
        name: "Department",
        columns: [
          { name: "id", type: "int" },
          { name: "name", type: "varchar" },
        ],
        notes:
          "<code>id</code> is the primary key (column with unique values) for this table.<br>Each row of this table indicates the ID of a department and its name.",
      },
    ],
    exampleInputs: [
      {
        caption: "Employee table",
        columns: ["id", "name", "salary", "departmentId"],
        rows: null, // filled from employees
      },
      {
        caption: "Department table",
        columns: ["id", "name"],
        rows: null,
      },
    ],
    employees: [
      { id: 1, name: "Joe", salary: 85000, departmentId: 1 },
      { id: 2, name: "Henry", salary: 80000, departmentId: 2 },
      { id: 3, name: "Sam", salary: 60000, departmentId: 2 },
      { id: 4, name: "Max", salary: 90000, departmentId: 1 },
      { id: 5, name: "Janet", salary: 69000, departmentId: 1 },
      { id: 6, name: "Randy", salary: 85000, departmentId: 1 },
      { id: 7, name: "Will", salary: 70000, departmentId: 1 },
    ],
    departments: [
      { id: 1, name: "IT" },
      { id: 2, name: "Sales" },
    ],
    expected: [
      { Department: "IT", Employee: "Max", Salary: 90000 },
      { Department: "IT", Employee: "Joe", Salary: 85000 },
      { Department: "IT", Employee: "Randy", Salary: 85000 },
      { Department: "IT", Employee: "Will", Salary: 70000 },
      { Department: "Sales", Employee: "Henry", Salary: 80000 },
      { Department: "Sales", Employee: "Sam", Salary: 60000 },
    ],
    expectedColumns: ["Department", "Employee", "Salary"],
    exampleExplainHtml: `
      <p><strong>Explanation:</strong></p>
      <p>In the <strong>IT</strong> department:</p>
      <ul>
        <li>Max earns the highest unique salary</li>
        <li>Both Randy and Joe earn the second-highest unique salary</li>
        <li>Will earns the third-highest unique salary</li>
      </ul>
      <p>In the <strong>Sales</strong> department:</p>
      <ul>
        <li>Henry earns the highest salary</li>
        <li>Sam earns the second-highest salary</li>
        <li>There is no third-highest salary as there are only two employees</li>
      </ul>`,
    constraints: [
      "There are no employees with the exact same name, salary and department.",
    ],
    derive: derive185,
    scenes: scenes185,
    steps: [
      {
        nav: { label: "Source" },
        title: "Source tables",
        description: "Start from Employee and Department.",
        concept: ["Foreign key", "departmentId references Department.id."],
        stage: "Source",
        sql: `SELECT e.name AS Employee, e.salary AS Salary, e.departmentId
FROM Employee e;`,
        added: [0, 1],
        caption: "Input",
        transform: "source",
      },
      {
        nav: { label: "Join" },
        title: "Join departments",
        description: "LEFT JOIN Department to attach department names.",
        concept: ["LEFT JOIN", "Preserves every employee row."],
        stage: "Join",
        sql: `SELECT e.name AS Employee, d.name AS Department, e.salary AS Salary
FROM Employee e
LEFT JOIN Department d ON e.departmentId = d.id;`,
        added: [0, 2],
        caption: "After JOIN",
        transform: "join",
      },
      {
        nav: { label: "Rank" },
        title: "Dense rank salaries",
        description: "DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC).",
        concept: ["DENSE_RANK", "Tied salaries share a rank with no gaps."],
        stage: "Window",
        sql: `DENSE_RANK() OVER (
    PARTITION BY d.name
    ORDER BY e.salary DESC
) AS ranking`,
        added: [0, 1, 2, 3],
        caption: "After DENSE_RANK",
        transform: "window",
      },
      {
        nav: { label: "Filter" },
        title: "Keep top three ranks",
        description: "Filter the CTE with WHERE ranking <= 3.",
        concept: ["CTE", "Window results are filtered in an outer query."],
        stage: "Filter",
        sql: `SELECT Department, Employee, Salary
FROM rank_salary_by_department
WHERE ranking <= 3;`,
        added: [2],
        caption: "Filtered",
        transform: "filter",
      },
      {
        nav: { label: "Result" },
        title: "Expected output",
        description: "Return Department, Employee, Salary.",
        concept: ["Output", "Matches Example 1."],
        stage: "Result",
        sql: FINAL_SQL_185,
        added: [],
        caption: "Output",
        transform: "project",
      },
    ],
  },
  {
    id: 3390,
    slug: "longest-team-pass-streak",
    title: "Longest Team Pass Streak",
    difficulty: "Hard",
    topic: "Database",
    prompt: [
      "Write a solution to find the <strong>longest successful pass streak</strong> for each team during the match. The rules are as follows:",
    ],
    promptList: [
      "A successful pass streak is defined as consecutive passes where both the <code>pass_from</code> and <code>pass_to</code> players belong to the same team.",
      "A streak breaks when the pass is intercepted (received by a player from the opposing team).",
    ],
    promptAfter: [
      "Return the result table ordered by <code>team_name</code> in ascending order.",
    ],
    schemas: [
      {
        name: "Teams",
        columns: [
          { name: "player_id", type: "int" },
          { name: "team_name", type: "varchar" },
        ],
        notes:
          "<code>player_id</code> is the unique key for this table.<br>Each row contains the unique identifier for a player and the name of one of the teams participating in that match.",
      },
      {
        name: "Passes",
        columns: [
          { name: "pass_from", type: "int" },
          { name: "time_stamp", type: "varchar" },
          { name: "pass_to", type: "int" },
        ],
        notes:
          "<code>(pass_from, time_stamp)</code> is the unique key for this table.<br><code>pass_from</code> is a foreign key to <code>player_id</code> from Teams table.<br>Each row represents a pass made during a match. <code>time_stamp</code> represents the time in minutes (00:00-90:00) when the pass was made. <code>pass_to</code> is the <code>player_id</code> of the player receiving the pass.",
      },
    ],
    teams: [
      { player_id: 1, team_name: "Arsenal" },
      { player_id: 2, team_name: "Arsenal" },
      { player_id: 3, team_name: "Arsenal" },
      { player_id: 4, team_name: "Arsenal" },
      { player_id: 5, team_name: "Chelsea" },
      { player_id: 6, team_name: "Chelsea" },
      { player_id: 7, team_name: "Chelsea" },
      { player_id: 8, team_name: "Chelsea" },
    ],
    passes: [
      { pass_from: 1, time_stamp: "00:05", pass_to: 2 },
      { pass_from: 2, time_stamp: "00:07", pass_to: 3 },
      { pass_from: 3, time_stamp: "00:08", pass_to: 4 },
      { pass_from: 4, time_stamp: "00:10", pass_to: 5 },
      { pass_from: 6, time_stamp: "00:15", pass_to: 7 },
      { pass_from: 7, time_stamp: "00:17", pass_to: 8 },
      { pass_from: 8, time_stamp: "00:20", pass_to: 6 },
      { pass_from: 6, time_stamp: "00:22", pass_to: 5 },
      { pass_from: 1, time_stamp: "00:25", pass_to: 2 },
      { pass_from: 2, time_stamp: "00:27", pass_to: 3 },
    ],
    exampleInputs: [
      {
        caption: "Teams table",
        columns: ["player_id", "team_name"],
        get rows() {
          return problems.find((x) => x.id === 3390).teams;
        },
      },
      {
        caption: "Passes table",
        columns: ["pass_from", "time_stamp", "pass_to"],
        get rows() {
          return problems.find((x) => x.id === 3390).passes;
        },
      },
    ],
    expected: [
      { team_name: "Arsenal", longest_streak: 3 },
      { team_name: "Chelsea", longest_streak: 4 },
    ],
    expectedColumns: ["team_name", "longest_streak"],
    exampleExplainHtml: `
      <p><strong>Explanation:</strong></p>
      <p><strong>Arsenal</strong>'s streaks:</p>
      <ul>
        <li>First streak: 3 passes (1→2→3→4) ended when player 4 passed to Chelsea's player 5</li>
        <li>Second streak: 2 passes (1→2→3)</li>
        <li>Longest streak = 3</li>
      </ul>
      <p><strong>Chelsea</strong>'s streaks:</p>
      <ul>
        <li>First streak: 4 passes (6→7→8→6→5)</li>
        <li>Longest streak = 4</li>
      </ul>`,
    constraints: [],
    derive: derive3390,
    scenes: scenes3390,
    steps: [
      {
        nav: { label: "Source" },
        title: "Source tables",
        description: "Inspect Teams and Passes.",
        concept: ["Schema", "pass_from / pass_to reference player_id."],
        stage: "Source",
        sql: `SELECT * FROM Teams;
SELECT * FROM Passes;`,
        added: [0, 1],
        caption: "Input",
        transform: "source",
      },
      {
        nav: { label: "Join" },
        title: "Resolve team names",
        description: "Join Teams twice to label passer and receiver teams.",
        concept: ["bases CTE", "Same-team vs intercepted passes."],
        stage: "bases",
        sql: `WITH bases AS (
    SELECT pass_from, team_pass.team_name, time_stamp, pass_to,
           team_receive.team_name AS team_receive_name
    FROM Passes
    JOIN Teams team_pass ON Passes.pass_from = team_pass.player_id
    JOIN Teams team_receive ON Passes.pass_to = team_receive.player_id
)`,
        added: [0, 1, 2, 3, 4, 5, 6, 7],
        caption: "After dual JOIN",
        transform: "join",
      },
      {
        nav: { label: "Signal" },
        title: "Mark islands",
        description:
          "Running SUM of intercepts per team becomes group_id (gaps-and-islands).",
        concept: [
          "passes_signal",
          "SUM(IF(team_name = team_receive_name, 0, 1)) OVER (...).",
        ],
        stage: "passes_signal",
        sql: `passes_signal AS (
    SELECT team_name,
           SUM(IF(team_name = team_receive_name, 0, 1)) OVER (
               PARTITION BY team_name ORDER BY time_stamp
           ) AS group_id
    FROM bases
)`,
        added: [0, 1, 2, 3, 4, 5, 6],
        caption: "group_id islands",
        transform: "signal",
      },
      {
        nav: { label: "Count" },
        title: "Count each island",
        description: "GROUP BY team_name, group_id.",
        concept: ["count_group", "cnt = passes in the island."],
        stage: "count_group",
        sql: `count_group AS (
    SELECT team_name, group_id, COUNT(*) AS cnt
    FROM passes_signal
    GROUP BY team_name, group_id
)`,
        added: [0, 1, 2, 3, 4],
        caption: "Island sizes",
        transform: "aggregate",
      },
      {
        nav: { label: "Adjust" },
        title: "Drop intercept rows",
        description:
          "For group_id > 0, streak = cnt − 1 so the intercept that opened the island is excluded.",
        concept: [
          "count_group_update",
          "CASE WHEN group_id = 0 THEN cnt ELSE cnt - 1 END.",
        ],
        stage: "count_group_update",
        sql: `count_group_update AS (
    SELECT team_name, group_id,
           CASE WHEN group_id = 0 THEN cnt ELSE cnt - 1 END AS streak
    FROM count_group
)`,
        added: [0, 1, 2, 3, 4],
        caption: "Adjusted streaks",
        transform: "adjust",
      },
      {
        nav: { label: "Result" },
        title: "Longest streak per team",
        description: "MAX(streak) WHERE streak > 0, ordered by team_name.",
        concept: ["Output", "Arsenal 3, Chelsea 4."],
        stage: "Result",
        sql: FINAL_SQL_3390,
        added: [],
        caption: "Output",
        transform: "result",
      },
    ],
  },

  {
    id: 3482,
    slug: "analyze-organization-hierarchy",
    title: "Analyze Organization Hierarchy",
    difficulty: "Hard",
    topic: "Database",
    prompt: [
      "Write a solution to analyze the organizational hierarchy and answer the following:",
    ],
    promptList: [
      "<strong>Hierarchy Levels:</strong> For each employee, determine their level in the organization (CEO is level 1, employees reporting directly to the CEO are level 2, and so on).",
      "<strong>Team Size:</strong> For each employee who is a manager, count the total number of employees under them (direct and indirect reports).",
      "<strong>Salary Budget:</strong> For each manager, calculate the total salary budget they control (sum of salaries of all employees under them, including indirect reports, plus their own salary).",
    ],
    promptAfter: [
      "Return the result table ordered by level in ascending order, then by budget in descending order, and finally by employee_name in ascending order.",
    ],
    schemas: [
      {
        name: "Employees",
        columns: [
          { name: "employee_id", type: "int" },
          { name: "employee_name", type: "varchar" },
          { name: "manager_id", type: "int" },
          { name: "salary", type: "int" },
          { name: "department", type: "varchar" },
        ],
        notes:
          "<code>employee_id</code> is the unique key for this table.<br>Each row contains information about an employee, including their ID, name, their manager's ID, salary, and department.<br><code>manager_id</code> is null for the top-level manager (CEO).",
      },
    ],
    orgEmployees: [
      { employee_id: 1, employee_name: "Alice", manager_id: null, salary: 12000, department: "Executive" },
      { employee_id: 2, employee_name: "Bob", manager_id: 1, salary: 10000, department: "Sales" },
      { employee_id: 3, employee_name: "Charlie", manager_id: 1, salary: 10000, department: "Engineering" },
      { employee_id: 4, employee_name: "David", manager_id: 2, salary: 7500, department: "Sales" },
      { employee_id: 5, employee_name: "Eva", manager_id: 2, salary: 7500, department: "Sales" },
      { employee_id: 6, employee_name: "Frank", manager_id: 3, salary: 9000, department: "Engineering" },
      { employee_id: 7, employee_name: "Grace", manager_id: 3, salary: 8500, department: "Engineering" },
      { employee_id: 8, employee_name: "Hank", manager_id: 4, salary: 6000, department: "Sales" },
      { employee_id: 9, employee_name: "Ivy", manager_id: 6, salary: 7000, department: "Engineering" },
      { employee_id: 10, employee_name: "Judy", manager_id: 6, salary: 7000, department: "Engineering" },
    ],
    exampleInputs: [
      {
        caption: "Employees table",
        columns: ["employee_id", "employee_name", "manager_id", "salary", "department"],
        get rows() {
          return problems.find((x) => x.id === 3482).orgEmployees.map((e) => ({
            ...e,
            manager_id: e.manager_id == null ? "null" : e.manager_id,
          }));
        },
      },
    ],
    expected: [
      { employee_id: 1, employee_name: "Alice", level: 1, team_size: 9, budget: 84500 },
      { employee_id: 3, employee_name: "Charlie", level: 2, team_size: 4, budget: 41500 },
      { employee_id: 2, employee_name: "Bob", level: 2, team_size: 3, budget: 31000 },
      { employee_id: 6, employee_name: "Frank", level: 3, team_size: 2, budget: 23000 },
      { employee_id: 4, employee_name: "David", level: 3, team_size: 1, budget: 13500 },
      { employee_id: 7, employee_name: "Grace", level: 3, team_size: 0, budget: 8500 },
      { employee_id: 5, employee_name: "Eva", level: 3, team_size: 0, budget: 7500 },
      { employee_id: 9, employee_name: "Ivy", level: 4, team_size: 0, budget: 7000 },
      { employee_id: 10, employee_name: "Judy", level: 4, team_size: 0, budget: 7000 },
      { employee_id: 8, employee_name: "Hank", level: 4, team_size: 0, budget: 6000 },
    ],
    expectedColumns: ["employee_id", "employee_name", "level", "team_size", "budget"],
    exampleExplainHtml: `
      <p><strong>Explanation:</strong></p>
      <p><strong>Organization Structure:</strong></p>
      <ul>
        <li>Alice (ID: 1) is the CEO (level 1) with no manager</li>
        <li>Bob (ID: 2) and Charlie (ID: 3) report directly to Alice (level 2)</li>
        <li>David (ID: 4), Eva (ID: 5) report to Bob; Frank (ID: 6) and Grace (ID: 7) report to Charlie (level 3)</li>
        <li>Hank (ID: 8) reports to David; Ivy (ID: 9) and Judy (ID: 10) report to Frank (level 4)</li>
      </ul>
      <p><strong>Team Size:</strong> Alice 9, Charlie 4, Bob 3, Frank 2, David 1; leaves have team_size = 0.</p>
      <p><strong>Budget:</strong> includes own salary plus all descendants (Alice = 84500).</p>
      <p>Ordered by level ASC, budget DESC, employee_name ASC.</p>`,
    constraints: [],
    derive: derive3482,
    scenes: scenes3482,
    steps: [
      {
        nav: { label: "Source" },
        title: "Source table",
        description: "Inspect Employees. The CEO has manager_id = null.",
        concept: ["Schema", "Self-referencing manager_id builds the org tree."],
        stage: "Source",
        sql: `SELECT * FROM Employees;`,
        added: [0],
        caption: "Input",
        transform: "source",
      },
      {
        nav: { label: "Levels" },
        title: "Recursive hierarchy levels",
        description:
          "Base case seeds the CEO. Each recursive step JOINs Employees to the current org_level frontier, then UNION ALL appends level + 1.",
        concept: [
          "JOIN then UNION ALL",
          "JOIN finds direct reports of the current frontier; UNION ALL grows org_level.",
        ],
        stage: "org_level",
        sql: `WITH RECURSIVE org_level AS (
    SELECT employee_id, employee_name, 1 AS level
    FROM Employees
    WHERE manager_id IS NULL
    UNION ALL
    SELECT employees.employee_id, employees.employee_name, level + 1 AS level
    FROM Employees
    JOIN org_level ON employees.manager_id = org_level.employee_id
)`,
        added: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        caption: "Levels 1–4",
        transform: "levels",
      },
      {
        nav: { label: "Subtree" },
        title: "All subordinates per manager",
        description: "Second recursive CTE org_rela finds every descendant (and self) under each employee.",
        concept: ["org_rela", "Base self-rows, then expand via sub_id = manager_id."],
        stage: "org_rela",
        sql: `org_rela AS (
    SELECT employee_id AS manager_id, employee_id AS sub_id, salary
    FROM Employees
    UNION ALL
    SELECT org_rela.manager_id, employees.employee_id AS sub_id, employees.salary
    FROM Employees
    JOIN org_rela ON org_rela.sub_id = employees.manager_id
)`,
        added: [0, 1, 2, 3, 4, 5, 6, 7, 8],
        caption: "Manager → subtree",
        transform: "rela",
      },
      {
        nav: { label: "Aggregate" },
        title: "Team size and budget",
        description: "Join org_level to org_rela. team_size = COUNT(*) − 1, budget = SUM(salary).",
        concept: ["Aggregate", "Self is included in SUM, excluded from team_size."],
        stage: "SELECT … GROUP BY",
        sql: `SELECT
    org_level.employee_id,
    org_level.employee_name,
    org_level.level,
    COUNT(org_rela.sub_id) - 1 AS team_size,
    SUM(salary) AS budget
FROM org_level
JOIN org_rela ON org_level.employee_id = org_rela.manager_id
GROUP BY 1, 2, 3`,
        added: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        caption: "Metrics",
        transform: "aggregate",
      },
      {
        nav: { label: "Result" },
        title: "Ordered output",
        description: "ORDER BY level ASC, budget DESC, employee_name ASC.",
        concept: ["Output", "Matches Example 1."],
        stage: "Result",
        sql: FINAL_SQL_3482,
        added: [],
        caption: "Output",
        transform: "result",
      },
    ],
  },

];

// Fix 185 example input row refs after problems exists
problems[0].exampleInputs[0].rows = problems[0].employees;
problems[0].exampleInputs[1].rows = problems[0].departments;

/* ---------- Runtime state ---------- */

let problemIndex = 0;
let problem = problems[0];
let derived = problem.derive(problem);
let currentStep = 0;
let animToken = 0;
let isAnimating = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function guard(token) {
  if (token !== animToken) throw new Error("cancelled");
}

function money(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function cellValue(column, row) {
  let value = row[column];
  if (
    column === "salary" ||
    column === "Salary" ||
    column === "budget"
  ) {
    value = money(value);
  }
  if (column === "ranking") {
    const out = row.ranking > 3 ? "out" : "";
    return `<span class="rank ${out}">${value}</span>`;
  }
  return value;
}

function deptClass(row) {
  const name = row.Department || row.team_name || "";
  return name ? String(name).toLowerCase() : "";
}

function renderTableHtml({ title, rows, columns, rowIdKey = "rowId", options = {} }) {
  const head = columns
    .map((c) => {
      const extra = options.ghostColumns?.includes(c) ? ' class="col-ghost"' : "";
      return `<th data-col="${escapeHtml(c)}"${extra}>${escapeHtml(c)}</th>`;
    })
    .join("");
  const body = rows
    .map((row, index) => {
      const id = row[rowIdKey] || `row-${index}`;
      const classes = [deptClass(row), options.rowClass?.(row) || ""].filter(Boolean).join(" ");
      const cells = columns
        .map((column) => {
          const ghost = options.ghostColumns?.includes(column) ? " col-ghost" : "";
          return `<td data-col="${escapeHtml(column)}" class="${ghost}">${cellValue(column, row)}</td>`;
        })
        .join("");
      return `<tr data-row-id="${escapeHtml(id)}" class="${classes}" style="--i:${index}">${cells}</tr>`;
    })
    .join("");
  return `
    <div class="table-block" data-table="${escapeHtml(options.tableId || title)}">
      <div class="table-title"><span>${escapeHtml(title)}</span><span class="row-count">${rows.length} rows</span></div>
      <div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
    </div>`;
}

function setStatus(text) {
  const el = document.querySelector("#anim-status");
  if (el) el.textContent = text || "";
}

function setAnimating(active) {
  isAnimating = active;
  document.body.classList.toggle("is-animating", active);
  const replay = document.querySelector("#replay-anim");
  if (replay) replay.disabled = active;
  document.querySelector("#previous").disabled = active || currentStep === 0;
  document.querySelector("#next").disabled =
    active || currentStep === problem.steps.length - 1;
}

function captureFlip(container) {
  const map = new Map();
  container.querySelectorAll("[data-row-id]").forEach((el) => {
    map.set(el.dataset.rowId, el.getBoundingClientRect());
  });
  return map;
}

async function playFlip(container, before, token, duration = 520) {
  const animations = [];
  for (const el of container.querySelectorAll("[data-row-id]")) {
    const first = before.get(el.dataset.rowId);
    if (!first) continue;
    const last = el.getBoundingClientRect();
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    animations.push(
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
        { duration, easing: "cubic-bezier(.22,1,.36,1)", fill: "both" }
      ).finished
    );
  }
  if (animations.length) await Promise.all(animations);
  guard(token);
}

function note(html) {
  return `<div class="flow-note">${html}</div>`;
}

function drawJoinLine(svg, bridge, empRow, deptRow, index) {
  if (!svg || !empRow || !deptRow || !bridge) return;
  const bridgeRect = bridge.getBoundingClientRect();
  const a = empRow.getBoundingClientRect();
  const b = deptRow.getBoundingClientRect();
  const height = Math.max(bridgeRect.height, 120);
  svg.setAttribute("viewBox", `0 0 ${bridgeRect.width} ${height}`);
  svg.style.height = `${height}px`;
  const y1 = a.top + a.height / 2 - bridgeRect.top;
  const y2 = b.top + b.height / 2 - bridgeRect.top;
  const mid = bridgeRect.width / 2;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", `M 0 ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${bridgeRect.width} ${y2}`);
  path.setAttribute("class", "join-path");
  path.style.setProperty("--i", index);
  svg.appendChild(path);
}

/** Bundle source rows into a DAG edge toward the right node. */
function drawDagBundle(svg, edge, rows, index) {
  if (!svg || !edge || !rows?.length) return;
  const edgeRect = edge.getBoundingClientRect();
  const ys = rows.map((row) => {
    const r = row.getBoundingClientRect();
    return r.top + r.height / 2 - edgeRect.top;
  });
  const yAvg = ys.reduce((a, b) => a + b, 0) / ys.length;
  const height = Math.max(edgeRect.height, Math.max(...ys) + 40, 160);
  svg.setAttribute("viewBox", `0 0 ${edgeRect.width} ${height}`);
  svg.style.height = `${height}px`;

  for (let i = 0; i < ys.length; i++) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const mid = edgeRect.width / 2;
    path.setAttribute(
      "d",
      `M 0 ${ys[i]} C ${mid} ${ys[i]}, ${mid} ${yAvg}, ${edgeRect.width} ${yAvg}`
    );
    path.setAttribute("class", "dag-path");
    path.style.setProperty("--i", index * 10 + i);
    svg.appendChild(path);
  }
}

async function playTransform(stepIndex) {
  const token = ++animToken;
  const step = problem.steps[stepIndex];
  const target = document.querySelector("#data-view");
  ensureAnimExpanded();
  setAnimating(true);
  setStatus("Running…");
  try {
    const scene = problem.scenes[step.transform];
    if (scene) await scene(target, token, problem, derived);
  } catch (err) {
    if (err?.message !== "cancelled") console.error(err);
  } finally {
    if (token === animToken) {
      setAnimating(false);
      setStatus("");
    }
  }
}

/* ---------- UI ---------- */

function lcTable(rows, columns, options = {}) {
  const caption = options.caption
    ? `<div class="table-caption">${escapeHtml(options.caption)}</div>`
    : "";
  const head = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
  const body = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          let value = row[col];
          if (value == null) value = "null";
          if (col === "salary" || col === "Salary" || col === "budget") value = money(value);
          return `<td>${escapeHtml(String(value))}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
  return `<div class="lc-table-wrap">${caption}<table class="lc-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderDescription() {
  document.title = `${problem.id}. ${problem.title} - SQL Lens`;
  document.querySelector("#problem-title").textContent =
    `${problem.id}. ${problem.title}`;
  document.querySelector("#top-problem-name").textContent =
    `${problem.id}. ${problem.title}`;
  document.querySelector("#problem-diff").textContent = problem.difficulty;
  document.querySelector("#problem-diff").className =
    `diff ${problem.difficulty.toLowerCase()}`;
  document.querySelector("#problem-topic").textContent = problem.topic;

  const schemas = problem.schemas
    .map(
      (schema) => `
      <div class="schema-card">
        <div class="schema-card-title">Table: ${escapeHtml(schema.name)}</div>
        ${lcTable(
          schema.columns.map((c) => ({ "Column Name": c.name, Type: c.type })),
          ["Column Name", "Type"]
        )}
        <p class="schema-note">${schema.notes}</p>
      </div>`
    )
    .join("");

  const prompt = problem.prompt.map((p) => `<p>${p}</p>`).join("");
  const promptList = problem.promptList?.length
    ? `<ul class="prompt-list">${problem.promptList.map((i) => `<li>${i}</li>`).join("")}</ul>`
    : "";
  const promptAfter = (problem.promptAfter || []).map((p) => `<p>${p}</p>`).join("");

  const inputs = problem.exampleInputs
    .map((t) => lcTable(t.rows, t.columns, { caption: t.caption }))
    .join("");

  const example = `
    <div class="example-block">
      <p class="example-label">Example 1:</p>
      <div class="example-section">
        <span class="label">Input:</span>
        ${inputs}
      </div>
      <div class="example-section">
        <span class="label">Output:</span>
        ${lcTable(problem.expected, problem.expectedColumns, { caption: "Expected result" })}
      </div>
      <div class="example-explain">${problem.exampleExplainHtml}</div>
    </div>`;

  const constraints = problem.constraints.length
    ? `<div class="constraints-block"><h3>Constraints:</h3><ul>${problem.constraints
        .map((c) => `<li>${c}</li>`)
        .join("")}</ul></div>`
    : "";

  document.querySelector("#problem-body").innerHTML = `
    <div class="schema-block"><h3>SQL Schema</h3>${schemas}</div>
    ${prompt}${promptList}${promptAfter}
    <p>The result format is in the following example.</p>
    ${example}
    ${constraints}
  `;
}

function renderStepper() {
  const nav = document.querySelector("#solution-steps");
  nav.innerHTML = problem.steps
    .map(
      (step, index) => `
    <button class="sol-step ${index === currentStep ? "is-active" : ""}" data-step="${index}" type="button">
      <span>${index + 1}</span>${escapeHtml(step.nav.label)}
    </button>`
    )
    .join("");
  nav.querySelectorAll(".sol-step").forEach((button) => {
    button.addEventListener("click", () => {
      if (isAnimating) return;
      goToStep(Number(button.dataset.step));
    });
  });
}

function renderShell() {
  const step = problem.steps[currentStep];
  document.querySelector("#step-count").textContent =
    `Step ${currentStep + 1} / ${problem.steps.length}`;
  document.querySelector("#step-title").textContent = step.title;
  document.querySelector("#step-description").textContent = step.description;
  const explainMeta = document.querySelector("#explain-toggle-meta");
  if (explainMeta) {
    explainMeta.textContent = `${currentStep + 1} / ${problem.steps.length} · ${step.title}`;
  }
  document.querySelector("#concept-card").innerHTML =
    `<strong>${escapeHtml(step.concept[0])}</strong>${escapeHtml(step.concept[1])}`;
  document.querySelectorAll(".sol-step").forEach((el, index) => {
    el.classList.toggle("is-active", index === currentStep);
  });
  document.querySelector("#previous").disabled = currentStep === 0 || isAnimating;
  document.querySelector("#next").disabled =
    currentStep === problem.steps.length - 1 || isAnimating;
  document.querySelector("#next").textContent =
    currentStep === problem.steps.length - 2 ? "See result" : "Next";
  document.querySelector("#query-stage-name").textContent = step.stage;
  document.querySelector("#output-caption").textContent = step.caption;
  document.querySelector("#sql-code").innerHTML = step.sql
    .split("\n")
    .map(
      (line, index) =>
        `<span class="code-line ${step.added.includes(index) ? "added" : ""}">${escapeHtml(line) || " "}</span>`
    )
    .join("");

  const finish = document.querySelector("#finish-btn");
  const atEnd = currentStep === problem.steps.length - 1;
  finish.classList.toggle("is-ready", atEnd);
  finish.disabled = !atEnd;
  document.querySelector("#run-hint").textContent = atEnd
    ? "Accepted — matches expected output"
    : "Step through the solution";
}

function goToStep(index) {
  currentStep = index;
  renderShell();
  playTransform(currentStep);
}

function loadProblem(index) {
  animToken += 1;
  problemIndex = index;
  problem = problems[index];
  derived = problem.derive(problem);
  currentStep = 0;
  document.querySelector("#data-view").innerHTML = "";
  const url = new URL(location.href);
  url.searchParams.set("id", String(problem.id));
  history.replaceState({}, "", url);
  renderDescription();
  renderStepper();
  renderShell();
  playTransform(0);
}

/* ---------- Collapsible panels ---------- */

function panelKey(name) {
  return `sql-lens-panel-${name}`;
}

function setPanelCollapsed(panelEl, toggleEl, collapsed) {
  panelEl.classList.toggle("is-collapsed", collapsed);
  toggleEl.setAttribute("aria-expanded", collapsed ? "false" : "true");
}

function ensureAnimExpanded() {
  const panel = document.querySelector("#result-panel");
  const toggle = document.querySelector("#toggle-anim");
  if (panel.classList.contains("is-collapsed")) {
    setPanelCollapsed(panel, toggle, false);
    sessionStorage.setItem(panelKey("anim"), "open");
  }
}

function initPanels() {
  const pairs = [
    ["explain", "#explain-panel", "#toggle-explain"],
    ["code", "#code-panel", "#toggle-code"],
    ["anim", "#result-panel", "#toggle-anim"],
  ];
  for (const [name, panelSel, toggleSel] of pairs) {
    const panel = document.querySelector(panelSel);
    const toggle = document.querySelector(toggleSel);
    const saved = sessionStorage.getItem(panelKey(name));
    if (saved === "collapsed") setPanelCollapsed(panel, toggle, true);
    toggle.addEventListener("click", () => {
      const collapsed = !panel.classList.contains("is-collapsed");
      setPanelCollapsed(panel, toggle, collapsed);
      sessionStorage.setItem(panelKey(name), collapsed ? "collapsed" : "open");
    });
  }
}

function initSplitter() {
  const splitter = document.querySelector("#splitter");
  const left = document.querySelector(".pane-desc");
  let dragging = false;
  splitter.addEventListener("mousedown", (event) => {
    dragging = true;
    splitter.classList.add("is-dragging");
    event.preventDefault();
  });
  window.addEventListener("mousemove", (event) => {
    if (!dragging) return;
    const rect = document.querySelector(".workspace").getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    left.style.width = `${Math.min(0.62, Math.max(0.28, ratio)) * 100}%`;
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
    splitter.classList.remove("is-dragging");
  });
}

function init() {
  const params = new URLSearchParams(location.search);
  const id = Number(params.get("id"));
  const startIndex = Math.max(
    0,
    problems.findIndex((p) => p.id === id)
  );
  problemIndex = startIndex === -1 ? 0 : startIndex;
  problem = problems[problemIndex];
  derived = problem.derive(problem);

  renderDescription();
  renderStepper();
  renderShell();
  initSplitter();
  initPanels();

  document.querySelector("#previous").addEventListener("click", () => {
    if (isAnimating || currentStep === 0) return;
    goToStep(currentStep - 1);
  });
  document.querySelector("#next").addEventListener("click", () => {
    if (isAnimating || currentStep >= problem.steps.length - 1) return;
    goToStep(currentStep + 1);
  });
  document.querySelector("#copy-query").addEventListener("click", async (event) => {
    await navigator.clipboard.writeText(problem.steps[currentStep].sql);
    const btn = event.currentTarget;
    btn.textContent = "Copied";
    setTimeout(() => {
      btn.textContent = "Copy";
    }, 1200);
  });
  document.querySelector("#replay-anim").addEventListener("click", () => {
    if (isAnimating) return;
    playTransform(currentStep);
  });

  playTransform(0);
}

init();
