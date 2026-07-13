# SQL Lens

LeetCode-style SQL problem pages with **animated official solutions** — you
don’t write code; you step through table transforms.

## Run

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` (or `?id=3390` for a specific problem).

## Features

- Description pane: schema, prompt, example input/output, constraints (LC tone)
- Solution pane: step pills, collapsible **Code** + **Test Result** panels
- Problem List for switching problems
- Replay / Copy / Prev / Next

## Problems

| ID | Title |
|----|--------|
| 185 | Department Top Three Salaries |
| 3390 | Longest Team Pass Streak |

Add more objects to `problems` in `app.js` (`derive` + `scenes` + `steps`).
