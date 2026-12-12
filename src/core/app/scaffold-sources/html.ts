/** Static HTML skeleton: one page, plain JS, data kept in the browser (localStorage). No build step, no server. */
const INDEX = String.raw`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Danh sách</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main>
    <h1>Danh sách</h1>
    <form id="f">
      <input id="name" placeholder="Tên" autocomplete="off">
      <button>Thêm</button>
    </form>
    <p id="err" role="alert"></p>
    <ul id="list"></ul>
  </main>
  <script src="app.js"></script>
</body>
</html>
`;

const STYLE = String.raw`body { font-family: system-ui, sans-serif; margin: 0; }
main { max-width: 480px; margin: 16px auto; padding: 0 16px; }
input, button { padding: 10px; min-height: 44px; }
#err { color: #b00; }
`;

const APP = String.raw`const KEY = "items";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

function render() {
  const list = document.getElementById("list");
  list.replaceChildren();
  for (const item of load()) {
    const li = document.createElement("li");
    li.textContent = item.name;
    list.appendChild(li);
  }
}

document.getElementById("f").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("name");
  const name = input.value.trim();
  const err = document.getElementById("err");
  if (!name) {
    err.textContent = "Thiếu tên.";
    return;
  }
  if (name.length > 100) {
    err.textContent = "Tên quá dài (tối đa 100 ký tự).";
    return;
  }
  err.textContent = "";
  const items = load();
  items.push({ id: items.length + 1, name });
  localStorage.setItem(KEY, JSON.stringify(items));
  input.value = "";
  render();
});

render();
`;

export function htmlFiles(template: string): Record<string, string> {
  if (template !== "web") return {};
  return { "index.html": INDEX, "style.css": STYLE, "app.js": APP };
}
