/**
 * Lightweight problem catalog for the overview landing page.
 * Keep in sync with full problem entries in app.js.
 */
const PROBLEM_CATALOG = [
  {
    id: 185,
    title: "Department Top Three Salaries",
    difficulty: "Hard",
    topic: "Database",
    acceptance: 61.0,
    frequency: 4,
    status: "solved",
    tags: ["Join", "Window Function", "CTE"],
    list: ["sql-hard", "sql-window"],
  },
  {
    id: 3390,
    title: "Longest Team Pass Streak",
    difficulty: "Hard",
    topic: "Database",
    acceptance: 48.2,
    frequency: 3,
    status: "solved",
    tags: ["Join", "Window Function", "Gaps and Islands"],
    list: ["sql-hard", "sql-window", "sql-join"],
  },
  {
    id: 3482,
    title: "Analyze Organization Hierarchy",
    difficulty: "Hard",
    topic: "Database",
    acceptance: 52.4,
    frequency: 4,
    status: "solved",
    tags: ["Recursive CTE", "Hierarchy", "Join"],
    list: ["sql-hard", "sql-join", "sql-recursive"],
  },
];

const TOPIC_CHIPS = [
  { label: "Join", count: 3 },
  { label: "Window Function", count: 2 },
  { label: "Recursive CTE", count: 1 },
  { label: "Hierarchy", count: 1 },
  { label: "CTE", count: 1 },
  { label: "Gaps and Islands", count: 1 },
];

const MY_LISTS = [
  { id: "all", label: "All Problems", count: 3 },
  { id: "sql-hard", label: "SQL — Hardest", count: 3 },
  { id: "sql-join", label: "SQL — Join", count: 2 },
  { id: "sql-window", label: "SQL — Window func", count: 2 },
  { id: "sql-recursive", label: "SQL — Recursive CTE", count: 1 },
];
