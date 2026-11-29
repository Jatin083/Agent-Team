"""Fixed web-app answers used by the offline mock provider.

Each template is a small static web app: index.html + style.css + app.js for the page,
logic.js for the pure rules, and logic.test.js (node:test) for the tests.
`__CHECK__` marks the input check that is missing from the first draft.
"""

STYLE = """* { box-sizing: border-box; }
:root { --ink: #0a0a0a; --paper: #ffffff; --line: #e5e5e5; --muted: #737373; --accent: #ff4f00; }
body { margin: 0; font-family: system-ui, sans-serif; background: #fafafa; color: var(--ink); }
main { max-width: 520px; margin: 48px auto; padding: 0 16px; }
h1 { font-size: 1.6rem; letter-spacing: -0.02em; margin: 0 0 4px; }
p.sub { color: var(--muted); margin: 0 0 20px; }
.card { background: var(--paper); border: 1px solid var(--line); border-radius: 14px; padding: 16px; }
form { display: flex; gap: 8px; }
input[type="checkbox"] { width: 18px; height: 18px; accent-color: var(--ink); margin: 0; }
input:not([type="checkbox"]) { flex: 1; font: inherit; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; min-width: 0; }
input:focus { outline: 2px solid var(--accent); border-color: transparent; }
button { font: inherit; border: 0; border-radius: 10px; padding: 10px 14px; cursor: pointer; background: var(--ink); color: var(--paper); }
button.ghost { background: transparent; color: var(--muted); padding: 6px 10px; }
button.ghost.on { color: var(--ink); font-weight: 600; }
ul { list-style: none; margin: 12px 0 0; padding: 0; }
li { display: flex; align-items: center; gap: 10px; padding: 10px 4px; border-top: 1px solid var(--line); }
li span { flex: 1; overflow-wrap: anywhere; }
li.done span { color: var(--muted); text-decoration: line-through; }
.error { color: var(--accent); min-height: 1.4em; margin: 8px 0 0; font-size: 0.9rem; }
.bar { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; color: var(--muted); font-size: 0.85rem; }
"""

TODO = {
    "title": "Todo List",
    "files": {
        "index.html": """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Todo List</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main>
    <h1>Todo List</h1>
    <p class="sub">__TITLE__</p>
    <div class="card">
      <form id="add-form">
        <input id="title" placeholder="What needs doing?" aria-label="New todo" autocomplete="off" />
        <button type="submit">Add</button>
      </form>
      <p class="error" id="error" role="alert"></p>
      <div class="bar">
        <span id="count"></span>
        <span>
          <button class="ghost on" data-filter="all">All</button>
          <button class="ghost" data-filter="open">Open</button>
          <button class="ghost" data-filter="done">Done</button>
        </span>
      </div>
      <ul id="list"></ul>
    </div>
  </main>
  <script src="logic.js"></script>
  <script src="app.js"></script>
</body>
</html>
""",
        "style.css": STYLE,
        "logic.js": """// Pure todo rules. Works in the browser (window.TodoLogic) and in Node (module.exports).
(function () {
  function addTodo(todos, title) {
__CHECK__    const id = todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
    return [...todos, { id, title: String(title).trim(), done: false }];
  }

  function toggleTodo(todos, id) {
    if (!todos.some((t) => t.id === id)) throw new Error(`No todo with id ${id}`);
    return todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  }

  function removeTodo(todos, id) {
    return todos.filter((t) => t.id !== id);
  }

  function visibleTodos(todos, filter) {
    if (filter === "open") return todos.filter((t) => !t.done);
    if (filter === "done") return todos.filter((t) => t.done);
    return todos;
  }

  const api = { addTodo, toggleTodo, removeTodo, visibleTodos };
  if (typeof module !== "undefined") module.exports = api;
  else window.TodoLogic = api;
})();
""",
        "app.js": """// Connects the page to the todo rules and saves the list in localStorage.
const { addTodo, toggleTodo, removeTodo, visibleTodos } = window.TodoLogic;
const KEY = "todos";
let todos = load();
let filter = "all";

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(todos)); } catch { /* storage blocked */ }
}

function render() {
  const list = document.getElementById("list");
  list.innerHTML = "";
  for (const t of visibleTodos(todos, filter)) {
    const li = document.createElement("li");
    li.className = t.done ? "done" : "";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = t.done;
    box.setAttribute("aria-label", "Done");
    box.onchange = () => { todos = toggleTodo(todos, t.id); save(); render(); };
    const text = document.createElement("span");
    text.textContent = t.title;
    const del = document.createElement("button");
    del.className = "ghost";
    del.textContent = "Delete";
    del.onclick = () => { todos = removeTodo(todos, t.id); save(); render(); };
    li.append(box, text, del);
    list.append(li);
  }
  const open = todos.filter((t) => !t.done).length;
  document.getElementById("count").textContent = `${open} open of ${todos.length}`;
}

document.getElementById("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("title");
  const error = document.getElementById("error");
  try {
    todos = addTodo(todos, input.value);
    input.value = "";
    error.textContent = "";
    save();
    render();
  } catch (err) {
    error.textContent = err.message;
  }
});

document.querySelectorAll("[data-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    filter = btn.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("on", b === btn));
    render();
  });
});

render();
""",
        "logic.test.js": """const test = require("node:test");
const assert = require("node:assert");
const { addTodo, toggleTodo, removeTodo, visibleTodos } = require("./logic.js");

test("adds a todo with a trimmed title", () => {
  const list = addTodo([], "  Buy milk ");
  assert.deepStrictEqual(list, [{ id: 1, title: "Buy milk", done: false }]);
});

test("toggles a todo between open and done", () => {
  const list = toggleTodo(addTodo([], "Write report"), 1);
  assert.strictEqual(list[0].done, true);
});

test("removes a todo", () => {
  assert.deepStrictEqual(removeTodo(addTodo([], "Call mom"), 1), []);
});

test("filters open and done todos", () => {
  const list = toggleTodo(addTodo(addTodo([], "A"), "B"), 1);
  assert.deepStrictEqual(visibleTodos(list, "open").map((t) => t.title), ["B"]);
  assert.deepStrictEqual(visibleTodos(list, "done").map((t) => t.title), ["A"]);
});

test("rejects an empty title", () => {
  assert.throws(() => addTodo([], "   "));
});
""",
        "README.md": """# Todo List

Generated by the Multi-Agent LLM Team for: __TITLE__

## Run

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .          # or: python -m http.server 5500
```

## Test

```bash
node --test logic.test.js
```
""",
    },
    "check": """    if (typeof title !== "string" || !title.trim()) throw new Error("Title must not be empty");
""",
    "bug": "addTodo() accepts an empty or whitespace-only title.",
    "fix": "Throw an error in addTodo() when the title is empty.",
}

CALCULATOR = {
    "title": "Calculator",
    "files": {
        "index.html": """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Calculator</title>
  <link rel="stylesheet" href="style.css" />
  <style>
    .display { font-size: 2.2rem; text-align: right; padding: 12px 8px; overflow-x: auto; font-variant-numeric: tabular-nums; }
    .keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .keys button { padding: 16px 0; font-size: 1.1rem; background: #f2f2f2; color: var(--ink); }
    .keys button.op { background: var(--ink); color: var(--paper); }
    .keys button.eq { background: var(--accent); color: var(--paper); }
    .history { color: var(--muted); font-size: 0.85rem; min-height: 1.2em; text-align: right; padding: 0 8px; }
  </style>
</head>
<body>
  <main>
    <h1>Calculator</h1>
    <p class="sub">__TITLE__</p>
    <div class="card">
      <div class="history" id="history"></div>
      <div class="display" id="display" aria-live="polite">0</div>
      <p class="error" id="error" role="alert"></p>
      <div class="keys" id="keys">
        <button data-k="C">C</button><button data-k="±">±</button><button data-k="%">%</button><button class="op" data-k="/">÷</button>
        <button data-k="7">7</button><button data-k="8">8</button><button data-k="9">9</button><button class="op" data-k="*">×</button>
        <button data-k="4">4</button><button data-k="5">5</button><button data-k="6">6</button><button class="op" data-k="-">−</button>
        <button data-k="1">1</button><button data-k="2">2</button><button data-k="3">3</button><button class="op" data-k="+">+</button>
        <button data-k="0" style="grid-column: span 2">0</button><button data-k=".">.</button><button class="eq" data-k="=">=</button>
      </div>
    </div>
  </main>
  <script src="logic.js"></script>
  <script src="app.js"></script>
</body>
</html>
""",
        "style.css": STYLE,
        "logic.js": """// Pure calculator rules. Works in the browser (window.CalcLogic) and in Node (module.exports).
(function () {
  function calculate(a, op, b) {
    a = Number(a);
    b = Number(b);
    if (Number.isNaN(a) || Number.isNaN(b)) throw new Error("Not a number");
    switch (op) {
      case "+": return round(a + b);
      case "-": return round(a - b);
      case "*": return round(a * b);
      case "/":
__CHECK__        return round(a / b);
      default: throw new Error(`Unknown operator ${op}`);
    }
  }

  // Avoid results like 0.30000000000000004
  function round(n) {
    return Math.round(n * 1e10) / 1e10;
  }

  const api = { calculate, round };
  if (typeof module !== "undefined") module.exports = api;
  else window.CalcLogic = api;
})();
""",
        "app.js": """// Connects the keypad to the calculator rules.
const { calculate } = window.CalcLogic;
let current = "0";
let stored = null;
let op = null;
let fresh = true;

const display = document.getElementById("display");
const history = document.getElementById("history");
const error = document.getElementById("error");
const SYMBOL = { "+": "+", "-": "−", "*": "×", "/": "÷" };

function show() {
  display.textContent = current;
  history.textContent = stored !== null && op ? `${stored} ${SYMBOL[op]}` : "";
}

function press(k) {
  error.textContent = "";
  try {
    if (/[0-9]/.test(k)) {
      current = fresh || current === "0" ? k : current + k;
      fresh = false;
    } else if (k === "." && !current.includes(".")) {
      current = fresh ? "0." : current + ".";
      fresh = false;
    } else if (k === "C") {
      current = "0"; stored = null; op = null; fresh = true;
    } else if (k === "±") {
      current = String(-Number(current));
    } else if (k === "%") {
      current = String(Number(current) / 100);
    } else if (k in SYMBOL) {
      if (op && !fresh) current = String(calculate(stored, op, current));
      stored = current; op = k; fresh = true;
    } else if (k === "=" && op) {
      current = String(calculate(stored, op, current));
      stored = null; op = null; fresh = true;
    }
  } catch (err) {
    error.textContent = err.message;
    current = "0"; stored = null; op = null; fresh = true;
  }
  show();
}

document.getElementById("keys").addEventListener("click", (e) => {
  const k = e.target.dataset && e.target.dataset.k;
  if (k) press(k);
});
document.addEventListener("keydown", (e) => {
  const map = { Enter: "=", Escape: "C", Backspace: "C" };
  const k = map[e.key] || e.key;
  if (/^[0-9.+\\-*\\/=C]$/.test(k)) press(k);
});
show();
""",
        "logic.test.js": """const test = require("node:test");
const assert = require("node:assert");
const { calculate } = require("./logic.js");

test("does the four basic operations", () => {
  assert.strictEqual(calculate(2, "+", 3), 5);
  assert.strictEqual(calculate(7, "-", 2), 5);
  assert.strictEqual(calculate(4, "*", 5), 20);
  assert.strictEqual(calculate(9, "/", 3), 3);
});

test("rounds floating point noise", () => {
  assert.strictEqual(calculate(0.1, "+", 0.2), 0.3);
});

test("rejects unknown operators", () => {
  assert.throws(() => calculate(1, "^", 2));
});

test("gives a clear error when dividing by zero", () => {
  assert.throws(() => calculate(1, "/", 0), /divide by zero/);
});
""",
        "README.md": """# Calculator

Generated by the Multi-Agent LLM Team for: __TITLE__

## Run

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .          # or: python -m http.server 5500
```

Keyboard works too: digits, + - * /, Enter and Escape.

## Test

```bash
node --test logic.test.js
```
""",
    },
    "check": """        if (b === 0) throw new Error("Cannot divide by zero");
""",
    "bug": "calculate() returns Infinity when dividing by zero instead of a clear error.",
    "fix": "Throw 'Cannot divide by zero' in calculate() when b is 0.",
}

GENERIC = {
    "title": "Item Manager",
    "files": {
        "index.html": """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Item Manager</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main>
    <h1>Item Manager</h1>
    <p class="sub">__TITLE__</p>
    <div class="card">
      <form id="add-form">
        <input id="name" placeholder="Name" aria-label="Name" autocomplete="off" />
        <input id="note" placeholder="Note (optional)" aria-label="Note" autocomplete="off" />
        <button type="submit">Add</button>
      </form>
      <p class="error" id="error" role="alert"></p>
      <input id="search" placeholder="Search…" aria-label="Search" style="width: 100%" />
      <div class="bar"><span id="count"></span></div>
      <ul id="list"></ul>
    </div>
  </main>
  <script src="logic.js"></script>
  <script src="app.js"></script>
</body>
</html>
""",
        "style.css": STYLE,
        "logic.js": """// Pure rules for a list of named records. Works in the browser and in Node.
(function () {
  function keyOf(name) {
    return String(name || "").trim().toLowerCase();
  }

  function addItem(items, name, note) {
    const key = keyOf(name);
__CHECK__    const rest = items.filter((i) => keyOf(i.name) !== key);
    return [...rest, { name: String(name).trim(), note: String(note || "").trim() }];
  }

  function removeItem(items, name) {
    return items.filter((i) => keyOf(i.name) !== keyOf(name));
  }

  function searchItems(items, text) {
    const q = keyOf(text);
    return items.filter((i) => keyOf(i.name).includes(q) || i.note.toLowerCase().includes(q));
  }

  const api = { addItem, removeItem, searchItems };
  if (typeof module !== "undefined") module.exports = api;
  else window.ItemLogic = api;
})();
""",
        "app.js": """// Connects the page to the item rules and saves the list in localStorage.
const { addItem, removeItem, searchItems } = window.ItemLogic;
const KEY = "items";
let items = load();

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage blocked */ }
}

function render() {
  const list = document.getElementById("list");
  list.innerHTML = "";
  const shown = searchItems(items, document.getElementById("search").value);
  for (const item of shown) {
    const li = document.createElement("li");
    const text = document.createElement("span");
    text.textContent = item.note ? `${item.name} — ${item.note}` : item.name;
    const del = document.createElement("button");
    del.className = "ghost";
    del.textContent = "Delete";
    del.onclick = () => { items = removeItem(items, item.name); save(); render(); };
    li.append(text, del);
    list.append(li);
  }
  document.getElementById("count").textContent = `${shown.length} of ${items.length} shown`;
}

document.getElementById("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("name");
  const note = document.getElementById("note");
  const error = document.getElementById("error");
  try {
    items = addItem(items, name.value, note.value);
    name.value = "";
    note.value = "";
    error.textContent = "";
    save();
    render();
  } catch (err) {
    error.textContent = err.message;
  }
});
document.getElementById("search").addEventListener("input", render);
render();
""",
        "logic.test.js": """const test = require("node:test");
const assert = require("node:assert");
const { addItem, removeItem, searchItems } = require("./logic.js");

test("adds and finds an item", () => {
  const items = addItem([], "Alpha", "first");
  assert.deepStrictEqual(searchItems(items, "alp"), [{ name: "Alpha", note: "first" }]);
});

test("removes an item by name, ignoring case", () => {
  assert.deepStrictEqual(removeItem(addItem([], "Alpha"), "ALPHA"), []);
});

test("rejects a duplicate name", () => {
  const items = addItem([], "Alpha");
  assert.throws(() => addItem(items, "alpha"));
});

test("rejects an empty name", () => {
  assert.throws(() => addItem([], "   "));
});
""",
        "README.md": """# Item Manager

Generated by the Multi-Agent LLM Team for: __TITLE__

## Run

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .          # or: python -m http.server 5500
```

## Test

```bash
node --test logic.test.js
```
""",
    },
    "check": """    if (!key) throw new Error("Name must not be empty");
    if (items.some((i) => keyOf(i.name) === key)) throw new Error(`"${String(name).trim()}" already exists`);
""",
    "bug": "addItem() silently replaces duplicates and accepts empty names.",
    "fix": "In addItem(), throw an error for empty names and for names that already exist.",
}

TEMPLATES = {"todo": TODO, "calculator": CALCULATOR, "generic": GENERIC}


def pick_template(task: str) -> str:
    t = task.lower()
    if "todo" in t or "to-do" in t or "task list" in t:
        return "todo"
    if "calc" in t:
        return "calculator"
    return "generic"
