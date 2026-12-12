/**
 * Languages a new environment can be scaffolded in. Node.js stays in project-scaffold.ts (the original skeletons);
 * every other language keeps its template sources in scaffold-sources/. Each skeleton uses the language's standard
 * library only, so nothing has to be installed beyond the language's own toolchain.
 */
import { execFile } from "node:child_process";
import type { LanguageInfo, TemplateInfo } from "../shared-types.js";
import { csharpFiles } from "./scaffold-sources/csharp.js";
import { goFiles } from "./scaffold-sources/go.js";
import { htmlFiles } from "./scaffold-sources/html.js";
import { javaFiles } from "./scaffold-sources/java.js";
import { phpFiles } from "./scaffold-sources/php.js";
import { pythonFiles } from "./scaffold-sources/python.js";
import { rustFiles } from "./scaffold-sources/rust.js";
import { typescriptFiles } from "./scaffold-sources/typescript.js";

export type LanguageId = LanguageInfo["id"];
type TemplateId = TemplateInfo["id"];

const ALL: TemplateId[] = ["web", "api", "script", "blank"];
const NO_WEB: TemplateId[] = ["api", "script", "blank"];

export const LANGUAGES: LanguageInfo[] = [
  { id: "node", title: "Node.js", templates: ALL, tool: "Node.js" },
  { id: "typescript", title: "TypeScript", templates: NO_WEB, tool: "Node.js 22.18+" },
  { id: "python", title: "Python", templates: NO_WEB, tool: "python" },
  { id: "csharp", title: "C# (.NET)", templates: NO_WEB, tool: "dotnet" },
  { id: "go", title: "Go", templates: NO_WEB, tool: "go" },
  { id: "rust", title: "Rust", templates: ["web", "api", "api-axum", "cli", "lib", "script", "blank"], tool: "cargo" },
  { id: "java", title: "Java", templates: NO_WEB, tool: "javac" },
  { id: "php", title: "PHP", templates: NO_WEB, tool: "php" },
  { id: "html", title: "HTML (trang tĩnh)", templates: ["web", "blank"], tool: null },
];

export const DEFAULT_LANGUAGE: LanguageId = "node";

export function isLanguageId(v: unknown): v is LanguageId {
  return LANGUAGES.some((l) => l.id === v);
}

/** True when `language` can scaffold `template`. */
export function supportsTemplate(language: LanguageId, template: TemplateId): boolean {
  return LANGUAGES.find((l) => l.id === language)?.templates.includes(template) ?? false;
}

const SCRIPT_ARGS = "<đường dẫn file văn bản>";

/** What CLAUDE.md says about a non-Node language: the test command, the layout per template and extra .gitignore lines. */
interface LangDoc {
  test: string;
  structure: Partial<Record<TemplateId, string>>;
  ignore: string[];
}

const DOCS: Record<Exclude<LanguageId, "node">, LangDoc> = {
  typescript: {
    test: "npm test",
    ignore: [],
    structure: {
      api: "- `src/server.ts` máy chủ API, `src/validate.ts` kiểm tra dữ liệu vào, `test/` test. Node 22.18+ chạy thẳng file `.ts` (không cần biên dịch): import phải ghi đuôi `.ts`, không dùng `enum`/`namespace`.\n- Chạy: `npm start` (cổng 3000, đổi bằng PORT); test: `npm test`. Kiểm kiểu: cài `typescript` có chủ đích rồi `npx tsc --noEmit`.",
      script: "- `src/core.ts` phần xử lý chính (hàm thuần), `src/run.ts` điểm chạy từ dòng lệnh, `test/` test. Node 22.18+ chạy thẳng file `.ts`: import ghi đuôi `.ts`.\n- Chạy: `npm start -- " + SCRIPT_ARGS + "`; test: `npm test`.",
    },
  },
  python: {
    test: "python -m unittest discover -s tests -t .",
    ignore: ["__pycache__/", "*.pyc", ".venv/"],
    structure: {
      api: "- `src/server.py` máy chủ API (thư viện chuẩn), `tests/test_api.py` test.\n- Chạy: `python src/server.py` (cổng 3000, đổi bằng PORT); test: `python -m unittest discover -s tests -t .`.",
      script: "- `src/core.py` phần xử lý chính (hàm thuần), `src/run.py` điểm chạy, `tests/` test.\n- Chạy: `python src/run.py " + SCRIPT_ARGS + "`; test: `python -m unittest discover -s tests -t .`.",
    },
  },
  csharp: {
    test: "dotnet run --project tests/Tests",
    ignore: ["bin/", "obj/"],
    structure: {
      api: "- `src/App/` máy chủ API (HttpListener của .NET 8, không cần gói NuGet), `tests/Tests/` test (dự án console trả 0 nếu đạt, 1 nếu hỏng).\n- Chạy: `dotnet run --project src/App` (cổng 3000, đổi bằng PORT); test: `dotnet run --project tests/Tests`.",
      script: "- `src/App/Lines.cs` phần xử lý chính, `src/App/Program.cs` điểm chạy, `tests/Tests/` test (dự án console trả 0 nếu đạt).\n- Chạy: `dotnet run --project src/App -- " + SCRIPT_ARGS + "`; test: `dotnet run --project tests/Tests`.",
    },
  },
  go: {
    test: "go test ./...",
    ignore: ["*.exe"],
    structure: {
      api: "- `main.go` máy chủ API (net/http), `main_test.go` test.\n- Chạy: `go run .` (cổng 3000, đổi bằng PORT); test: `go test ./...`.",
      script: "- `core.go` phần xử lý chính (hàm thuần), `main.go` điểm chạy, `core_test.go` test.\n- Chạy: `go run . " + SCRIPT_ARGS + "`; test: `go test ./...`.",
    },
  },
  rust: {
    test: "cargo test",
    ignore: ["target/"],
    structure: {
      script: "- `src/lines.rs` phần xử lý chính (kèm test), `src/main.rs` điểm chạy. Chỉ dùng thư viện chuẩn.\n- Chạy: `cargo run -- " + SCRIPT_ARGS + "`; test: `cargo test`. Thêm crate ngoài chỉ khi cần thật (xem quy tắc 4).",
      cli: "- `src/main.rs` đọc tham số bằng `clap` (derive), `src/stats.rs` phần xử lý chính (hàm thuần, kèm test). Kết quả JSON dùng `serde`.\n- Chạy: `cargo run -- <file> [--json]`; test: `cargo test`; đóng gói một file .exe: `cargo build --release` (ra `target/release/`).",
      lib: "- `src/lib.rs` hàm công khai (kèm test và ví dụ trong chú thích `///`, `cargo test` chạy cả ví dụ), `tests/public_api.rs` test dùng thư viện từ bên ngoài như người khác sẽ dùng. Không có crate ngoài.\n- Test: `cargo test`; xem tài liệu: `cargo doc --open`.",
      api: "- `src/main.rs` vòng lặp máy chủ `tiny_http` (chạy tuần tự, không async), `src/api.rs` xử lý yêu cầu bằng hàm thuần `handle` (kèm test), `docs/API.md` mô tả endpoint. Dữ liệu `serde`/`serde_json`.\n- Chạy: `cargo run` (cổng 3000, đổi bằng PORT; API_TOKEN bật kiểm mã); test: `cargo test`. Cần chịu tải lớn hoặc nhiều kết nối cùng lúc thì chuyển sang mẫu `axum`.",
      "api-axum": "- `src/lib.rs` router `axum` (hàm `app`, kèm test gọi thẳng router, không cần mở cổng), `src/main.rs` khởi động `tokio` + `axum::serve`, `docs/API.md` mô tả endpoint.\n- Chạy: `cargo run` (cổng 3000, đổi bằng PORT; API_TOKEN bật kiểm mã); test: `cargo test`. Lần biên dịch đầu lâu vì phải tải và biên dịch tokio/axum.",
      web: "- `src/main.rs` máy chủ `tiny_http` phát trang `web/index.html` và `web/app.js` (nhúng vào file chạy bằng `include_str!`, sửa xong phải biên dịch lại), `src/api.rs` xử lý API (hàm thuần `handle`, kèm test), `docs/API.md`.\n- Chạy: `cargo run` rồi mở `http://127.0.0.1:3000` (đổi cổng bằng PORT); test: `cargo test`.",
    },
  },
  java: {
    test: "javac -encoding UTF-8 -d out src/main/java/app/*.java src/test/java/app/*.java rồi java -cp out app.Tests",
    ignore: ["out/"],
    structure: {
      api: "- `src/main/java/app/Server.java` máy chủ API (JDK 17, không cần Maven/Gradle), `src/test/java/app/Tests.java` test (hàm `main`, thoát mã 1 nếu hỏng).\n- Biên dịch: `javac -encoding UTF-8 -d out src/main/java/app/*.java src/test/java/app/*.java`; chạy: `java -cp out app.Server` (cổng 3000, đổi bằng PORT); test: `java -cp out app.Tests`.",
      script: "- `src/main/java/app/Core.java` phần xử lý chính, `Run.java` điểm chạy, `src/test/java/app/Tests.java` test.\n- Biên dịch: `javac -encoding UTF-8 -d out src/main/java/app/*.java src/test/java/app/*.java`; chạy: `java -cp out app.Run " + SCRIPT_ARGS + "`; test: `java -cp out app.Tests`.",
    },
  },
  php: {
    test: "php tests/run.php",
    ignore: ["vendor/", "data/"],
    structure: {
      api: "- `src/api.php` xử lý API (hàm thuần `handle_request`), `public/index.php` cửa vào, `tests/run.php` test; danh sách lưu ở `data/items.json`.\n- Chạy: `php -S 127.0.0.1:3000 -t public public/index.php`; test: `php tests/run.php`.",
      script: "- `src/core.php` phần xử lý chính (hàm thuần), `src/run.php` điểm chạy, `tests/run.php` test.\n- Chạy: `php src/run.php " + SCRIPT_ARGS + "`; test: `php tests/run.php`.",
    },
  },
  html: {
    test: "mở `index.html` bằng trình duyệt và thử từng chức năng",
    ignore: [],
    structure: {
      web: "- `index.html` trang chính, `style.css`, `app.js` (dữ liệu lưu trong trình duyệt bằng localStorage). Không cần máy chủ: mở thẳng `index.html`.\n- Chưa có test tự động; khi thêm logic đáng kiểm, tách ra file riêng và viết test.",
    },
  },
};

/** Lines for CLAUDE.md of a non-Node language. */
export function languageDoc(language: Exclude<LanguageId, "node">, template: TemplateId): { test: string; structure: string; ignore: string[] } {
  const d = DOCS[language];
  const title = LANGUAGES.find((l) => l.id === language)?.title ?? language;
  const structure = d.structure[template] ?? "- Chưa có khung mã. Ngôn ngữ đã chọn: " + title + ". Agent tự quyết cấu trúc khi bắt đầu, ghi quyết định vào `docs/HANDOVER.md`.\n- Lệnh test: `" + d.test + "`.";
  return { test: d.test, structure, ignore: d.ignore };
}

/** Package or module name valid for the language's tools, derived from the environment name. */
function toolName(name: string): string {
  const s = name.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  return /^[a-z]/.test(s) ? s : "app-" + s;
}

/** Source files of a non-Node skeleton (relative path -> content). Pure. */
export function languageFiles(language: Exclude<LanguageId, "node">, template: TemplateId, name: string): Record<string, string> {
  switch (language) {
    case "typescript": return typescriptFiles(template, name);
    case "python": return pythonFiles(template);
    case "csharp": return csharpFiles(template);
    case "go": return goFiles(template, toolName(name));
    case "rust": return rustFiles(template, toolName(name));
    case "java": return javaFiles(template);
    case "php": return phpFiles(template);
    case "html": return htmlFiles(template);
  }
}

const PROBE: Partial<Record<LanguageId, [string, string[]]>> = {
  python: ["python", ["--version"]],
  csharp: ["dotnet", ["--version"]],
  go: ["go", ["version"]],
  rust: ["cargo", ["--version"]],
  java: ["javac", ["-version"]],
  php: ["php", ["-v"]],
};

function probe(cmd: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 4000, windowsHide: true }, (err) => resolve(!err));
  });
}

/** Node.js 22.18 is the first version that runs .ts files without a flag. */
function nodeRunsTypeScript(): boolean {
  const [major = 0, minor = 0] = process.versions.node.split(".").map(Number);
  return major > 22 || (major === 22 && minor >= 18);
}

/** LANGUAGES with `installed` filled in by looking for each toolchain on this machine (never throws). */
export async function detectLanguages(): Promise<LanguageInfo[]> {
  return Promise.all(
    LANGUAGES.map(async (l) => {
      if (l.id === "typescript") return { ...l, installed: nodeRunsTypeScript() };
      const p = PROBE[l.id];
      return { ...l, installed: p ? await probe(p[0], p[1]) : true };
    }),
  );
}
