/**
 * Rust skeletons. Script and Blank use the standard library only; CLI, Library, Web and the two API flavours use a few
 * well-known crates (clap, serde, serde_json, tiny_http, axum, tokio). Tests run with `cargo test`.
 * Template text is raw: no backticks or `${` inside (placeholders @CRATE@ and @FENCE@ are filled in below).
 */
const LINES = String.raw`/// Đếm dòng có chữ. Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn.
pub fn count_lines(text: &str) -> usize {
    text.lines().filter(|l| !l.trim().is_empty()).count()
}

#[cfg(test)]
mod tests {
    use super::count_lines;

    #[test]
    fn counts_lines_skipping_blank() {
        assert_eq!(count_lines("a\n\n b \n"), 2);
        assert_eq!(count_lines(""), 0);
    }
}
`;

const MAIN = String.raw`mod lines;

fn main() {
    let path = match std::env::args().nth(1) {
        Some(p) => p,
        None => {
            eprintln!("Cách dùng: cargo run -- <đường dẫn file văn bản>");
            std::process::exit(1);
        }
    };
    match std::fs::read_to_string(&path) {
        Ok(text) => println!("Số dòng có chữ: {}", lines::count_lines(&text)),
        Err(e) => {
            eprintln!("Không đọc được {}: {}", path, e);
            std::process::exit(1);
        }
    }
}
`;

// ---- CLI (clap + serde) ----

const CLI_STATS = String.raw`use serde::Serialize;

/// Kết quả đếm của một văn bản.
#[derive(Debug, PartialEq, Serialize)]
pub struct Stats {
    pub total: usize,
    pub non_blank: usize,
}

/// Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn.
pub fn stats(text: &str) -> Stats {
    Stats {
        total: text.lines().count(),
        non_blank: text.lines().filter(|l| !l.trim().is_empty()).count(),
    }
}

#[cfg(test)]
mod tests {
    use super::{stats, Stats};

    #[test]
    fn counts_total_and_non_blank() {
        assert_eq!(stats("a\n\n b \n"), Stats { total: 3, non_blank: 2 });
        assert_eq!(stats(""), Stats { total: 0, non_blank: 0 });
    }
}
`;

const CLI_MAIN = String.raw`mod stats;

use clap::Parser;
use std::{fs, path::PathBuf, process::ExitCode};

/// Đếm dòng của một file văn bản.
#[derive(Parser, Debug)]
#[command(version)]
struct Cli {
    /// Đường dẫn file văn bản
    file: PathBuf,
    /// In kết quả dạng JSON
    #[arg(long)]
    json: bool,
}

fn run(cli: &Cli) -> Result<String, String> {
    let text = fs::read_to_string(&cli.file).map_err(|e| format!("Không đọc được {}: {}", cli.file.display(), e))?;
    let s = stats::stats(&text);
    if cli.json {
        serde_json::to_string(&s).map_err(|e| e.to_string())
    } else {
        Ok(format!("Tổng số dòng: {}, dòng có chữ: {}", s.total, s.non_blank))
    }
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    match run(&cli) {
        Ok(out) => {
            println!("{}", out);
            ExitCode::SUCCESS
        }
        Err(e) => {
            eprintln!("{}", e);
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{run, Cli};
    use clap::Parser;

    fn temp_file(name: &str, content: &str) -> std::path::PathBuf {
        let p = std::env::temp_dir().join(format!("{}-{}", std::process::id(), name));
        std::fs::write(&p, content).unwrap();
        p
    }

    #[test]
    fn parses_arguments() {
        let cli = Cli::try_parse_from(["app", "a.txt", "--json"]).unwrap();
        assert!(cli.json);
        assert!(Cli::try_parse_from(["app"]).is_err());
    }

    #[test]
    fn prints_text_and_json() {
        let p = temp_file("cli-sample.txt", "a\n\n b \n");
        let text = run(&Cli { file: p.clone(), json: false }).unwrap();
        assert!(text.contains("dòng có chữ: 2"));
        let json = run(&Cli { file: p.clone(), json: true }).unwrap();
        assert_eq!(json, "{\"total\":3,\"non_blank\":2}");
        std::fs::remove_file(p).ok();
    }

    #[test]
    fn reports_missing_file() {
        let err = run(&Cli { file: "khong-co-file.txt".into(), json: false }).unwrap_err();
        assert!(err.contains("Không đọc được"));
    }
}
`;

// ---- Library ----

const LIB_RS = String.raw`//! Thư viện mẫu: đổi chuỗi bất kỳ thành slug dùng trong URL hoặc tên file.

/// Đổi chuỗi thành slug: chữ thường, chỉ gồm a-z, 0-9 và dấu gạch ngang (ký tự có dấu bị bỏ).
///
/// @FENCE@
/// use @CRATE@::slugify;
/// assert_eq!(slugify("Hello,  World!"), "hello-world");
/// @FENCE@
pub fn slugify(input: &str) -> String {
    let mut out = String::new();
    let mut last_dash = false;
    for c in input.chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c.to_ascii_lowercase());
            last_dash = false;
        } else if !last_dash && !out.is_empty() {
            out.push('-');
            last_dash = true;
        }
    }
    while out.ends_with('-') {
        out.pop();
    }
    out
}

#[cfg(test)]
mod tests {
    use super::slugify;

    #[test]
    fn lowercases_and_joins_with_dashes() {
        assert_eq!(slugify("Hello,  World!"), "hello-world");
        assert_eq!(slugify("  --a  b--  "), "a-b");
    }

    #[test]
    fn empty_when_nothing_usable() {
        assert_eq!(slugify(""), "");
        assert_eq!(slugify("!!!"), "");
    }
}
`;

const LIB_TEST = String.raw`use @CRATE@::slugify;

#[test]
fn public_api_works_from_outside_the_crate() {
    assert_eq!(slugify("Báo giá 2026"), "b-o-gi-2026");
    assert_eq!(slugify("Tom & Jerry"), "tom-jerry");
}
`;

// ---- API and Web with tiny_http (blocking, small) ----

const TINY_API = String.raw`use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Item {
    pub id: usize,
    pub name: String,
}

#[derive(Debug, PartialEq)]
pub struct Reply {
    pub status: u16,
    pub body: String,
}

#[derive(Deserialize)]
struct NewItem {
    name: Option<String>,
}

fn reply(status: u16, value: Value) -> Reply {
    Reply { status, body: value.to_string() }
}

/// Kiểm tra tên mục. Thông báo lỗi bằng tiếng Việt.
pub fn validate_name(raw: Option<&str>) -> Result<String, String> {
    let name = raw.unwrap_or("").trim();
    if name.is_empty() {
        return Err("Thiếu tên.".to_string());
    }
    if name.chars().count() > 100 {
        return Err("Tên quá dài (tối đa 100 ký tự).".to_string());
    }
    Ok(name.to_string())
}

/// Xử lý một yêu cầu: hàm thuần (không đụng mạng), dễ test.
/// token trống = không kiểm mã truy cập; auth là giá trị header Authorization.
pub fn handle(method: &str, path: &str, auth: Option<&str>, body: &str, token: &str, items: &mut Vec<Item>) -> Reply {
    if path == "/api/health" {
        return reply(200, json!({ "ok": true }));
    }
    if path == "/api/items" {
        let expected = format!("Bearer {}", token);
        if !token.is_empty() && auth != Some(expected.as_str()) {
            return reply(401, json!({ "error": "Thiếu hoặc sai mã truy cập." }));
        }
        return match method {
            "GET" => reply(200, json!({ "items": &*items })),
            "POST" => {
                let text = if body.trim().is_empty() { "{}" } else { body };
                let parsed: NewItem = match serde_json::from_str(text) {
                    Ok(v) => v,
                    Err(_) => return reply(400, json!({ "error": "JSON không hợp lệ." })),
                };
                match validate_name(parsed.name.as_deref()) {
                    Ok(name) => {
                        let item = Item { id: items.len() + 1, name };
                        items.push(item.clone());
                        reply(201, json!({ "item": item }))
                    }
                    Err(e) => reply(400, json!({ "error": e })),
                }
            }
            _ => reply(405, json!({ "error": "Phương thức không được hỗ trợ." })),
        };
    }
    reply(404, json!({ "error": "Không có đường dẫn này." }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn health_is_ok() {
        let r = handle("GET", "/api/health", None, "", "", &mut Vec::new());
        assert_eq!(r.status, 200);
        assert_eq!(r.body, "{\"ok\":true}");
    }

    #[test]
    fn add_item_needs_a_name() {
        let mut items = Vec::new();
        assert_eq!(handle("POST", "/api/items", None, "{}", "", &mut items).status, 400);
        assert_eq!(handle("POST", "/api/items", None, "khong-phai-json", "", &mut items).status, 400);
        assert_eq!(handle("POST", "/api/items", None, "{\"name\":\"A\"}", "", &mut items).status, 201);
        let list = handle("GET", "/api/items", None, "", "", &mut items);
        assert!(list.body.contains("\"name\":\"A\""));
    }

    #[test]
    fn token_must_match_when_set() {
        let mut items = Vec::new();
        assert_eq!(handle("GET", "/api/items", None, "", "bi-mat", &mut items).status, 401);
        assert_eq!(handle("GET", "/api/items", Some("Bearer bi-mat"), "", "bi-mat", &mut items).status, 200);
    }

    #[test]
    fn unknown_path_and_method() {
        let mut items = Vec::new();
        assert_eq!(handle("GET", "/nope", None, "", "", &mut items).status, 404);
        assert_eq!(handle("DELETE", "/api/items", None, "", "", &mut items).status, 405);
    }
}
`;

const TINY_MAIN_HEAD = String.raw`mod api;

use std::io::Read;
use tiny_http::{Header, Response, Server};

fn content_type(value: &str) -> Header {
    Header::from_bytes(&b"Content-Type"[..], value.as_bytes()).unwrap()
}

fn main() {
    let port = std::env::var("PORT").ok().and_then(|p| p.parse::<u16>().ok()).unwrap_or(3000);
    let token = std::env::var("API_TOKEN").unwrap_or_default();
    let server = Server::http(("127.0.0.1", port)).expect("Không mở được cổng, thử đổi PORT");
    println!("Đang chạy tại http://127.0.0.1:{}", port);
    let mut items = Vec::new();
    for mut request in server.incoming_requests() {
        let mut body = String::new();
        let _ = request.as_reader().take(1_000_000).read_to_string(&mut body);
        let method = request.method().as_str().to_string();
        let path = request.url().split('?').next().unwrap_or("/").to_string();
        let auth = request
            .headers()
            .iter()
            .find(|h| h.field.equiv("Authorization"))
            .map(|h| h.value.as_str().to_string());
@STATIC@
        let r = api::handle(&method, &path, auth.as_deref(), &body, &token, &mut items);
        let response = Response::from_string(r.body).with_status_code(r.status).with_header(content_type("application/json; charset=utf-8"));
        let _ = request.respond(response);
    }
}
`;

const TINY_STATIC = String.raw`        if method == "GET" && (path == "/" || path == "/index.html") {
            let page = Response::from_string(include_str!("../web/index.html")).with_header(content_type("text/html; charset=utf-8"));
            let _ = request.respond(page);
            continue;
        }
        if method == "GET" && path == "/app.js" {
            let js = Response::from_string(include_str!("../web/app.js")).with_header(content_type("text/javascript; charset=utf-8"));
            let _ = request.respond(js);
            continue;
        }`;

const WEB_INDEX = String.raw`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Ứng dụng mẫu</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 36rem; margin: 2rem auto; padding: 0 1rem; }
    form { display: flex; gap: .5rem; }
    input { flex: 1; padding: .4rem; }
    #msg { color: #b00020; min-height: 1.5em; }
  </style>
</head>
<body>
  <h1>Danh sách</h1>
  <form id="f"><input id="name" placeholder="Tên mục mới" maxlength="100"><button>Thêm</button></form>
  <div id="msg" role="alert"></div>
  <ul id="list"></ul>
  <script src="/app.js"></script>
</body>
</html>
`;

const WEB_APP = String.raw`const list = document.getElementById("list");
const msg = document.getElementById("msg");

async function load() {
  const res = await fetch("/api/items");
  const data = await res.json();
  list.textContent = "";
  for (const item of data.items || []) {
    const li = document.createElement("li");
    li.textContent = item.name;
    list.appendChild(li);
  }
}

document.getElementById("f").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("name");
  msg.textContent = "";
  const res = await fetch("/api/items", { method: "POST", body: JSON.stringify({ name: input.value }) });
  const data = await res.json();
  if (!res.ok) {
    msg.textContent = data.error || "Có lỗi xảy ra.";
    return;
  }
  input.value = "";
  load();
});

load();
`;

// ---- API with axum + tokio (async) ----

const AXUM_LIB = String.raw`use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    routing::get,
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Serialize)]
pub struct Item {
    pub id: usize,
    pub name: String,
}

#[derive(Deserialize)]
struct NewItem {
    name: Option<String>,
}

#[derive(Clone)]
struct AppState {
    items: Arc<Mutex<Vec<Item>>>,
    token: Arc<String>,
}

type Reply = (StatusCode, Json<Value>);

fn err(status: StatusCode, message: &str) -> Reply {
    (status, Json(json!({ "error": message })))
}

/// Kiểm tra tên mục. Thông báo lỗi bằng tiếng Việt.
pub fn validate_name(raw: Option<&str>) -> Result<String, String> {
    let name = raw.unwrap_or("").trim();
    if name.is_empty() {
        return Err("Thiếu tên.".to_string());
    }
    if name.chars().count() > 100 {
        return Err("Tên quá dài (tối đa 100 ký tự).".to_string());
    }
    Ok(name.to_string())
}

fn authorized(state: &AppState, headers: &HeaderMap) -> bool {
    if state.token.is_empty() {
        return true;
    }
    let expected = format!("Bearer {}", state.token);
    headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) == Some(expected.as_str())
}

async fn health() -> Json<Value> {
    Json(json!({ "ok": true }))
}

async fn list(State(state): State<AppState>, headers: HeaderMap) -> Reply {
    if !authorized(&state, &headers) {
        return err(StatusCode::UNAUTHORIZED, "Thiếu hoặc sai mã truy cập.");
    }
    let items = state.items.lock().unwrap().clone();
    (StatusCode::OK, Json(json!({ "items": items })))
}

async fn create(State(state): State<AppState>, headers: HeaderMap, body: String) -> Reply {
    if !authorized(&state, &headers) {
        return err(StatusCode::UNAUTHORIZED, "Thiếu hoặc sai mã truy cập.");
    }
    let text = if body.trim().is_empty() { "{}" } else { body.as_str() };
    let parsed: NewItem = match serde_json::from_str(text) {
        Ok(v) => v,
        Err(_) => return err(StatusCode::BAD_REQUEST, "JSON không hợp lệ."),
    };
    match validate_name(parsed.name.as_deref()) {
        Ok(name) => {
            let mut items = state.items.lock().unwrap();
            let item = Item { id: items.len() + 1, name };
            items.push(item.clone());
            (StatusCode::CREATED, Json(json!({ "item": item })))
        }
        Err(e) => err(StatusCode::BAD_REQUEST, &e),
    }
}

async fn not_found() -> Reply {
    err(StatusCode::NOT_FOUND, "Không có đường dẫn này.")
}

/// Dựng router. token trống = không kiểm mã truy cập.
pub fn app(token: &str) -> Router {
    let state = AppState { items: Arc::new(Mutex::new(Vec::new())), token: Arc::new(token.to_string()) };
    Router::new()
        .route("/api/health", get(health))
        .route("/api/items", get(list).post(create))
        .fallback(not_found)
        .with_state(state)
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::http::Request;
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    async fn call(router: &Router, method: &str, uri: &str, body: &str, auth: Option<&str>) -> (StatusCode, String) {
        let mut req = Request::builder().method(method).uri(uri);
        if let Some(a) = auth {
            req = req.header("authorization", a);
        }
        let res = router.clone().oneshot(req.body(Body::from(body.to_string())).unwrap()).await.unwrap();
        let status = res.status();
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        (status, String::from_utf8(bytes.to_vec()).unwrap())
    }

    #[tokio::test]
    async fn health_is_ok() {
        let (status, body) = call(&app(""), "GET", "/api/health", "", None).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, "{\"ok\":true}");
    }

    #[tokio::test]
    async fn add_item_needs_a_name() {
        let router = app("");
        assert_eq!(call(&router, "POST", "/api/items", "{}", None).await.0, StatusCode::BAD_REQUEST);
        assert_eq!(call(&router, "POST", "/api/items", "khong-phai-json", None).await.0, StatusCode::BAD_REQUEST);
        assert_eq!(call(&router, "POST", "/api/items", "{\"name\":\"A\"}", None).await.0, StatusCode::CREATED);
        let (_, list) = call(&router, "GET", "/api/items", "", None).await;
        assert!(list.contains("\"name\":\"A\""));
    }

    #[tokio::test]
    async fn token_must_match_when_set() {
        let router = app("bi-mat");
        assert_eq!(call(&router, "GET", "/api/items", "", None).await.0, StatusCode::UNAUTHORIZED);
        assert_eq!(call(&router, "GET", "/api/items", "", Some("Bearer bi-mat")).await.0, StatusCode::OK);
    }

    #[tokio::test]
    async fn unknown_path_is_404() {
        assert_eq!(call(&app(""), "GET", "/nope", "", None).await.0, StatusCode::NOT_FOUND);
    }
}
`;

const AXUM_MAIN = String.raw`use @CRATE@::app;

#[tokio::main]
async fn main() {
    let port = std::env::var("PORT").ok().and_then(|p| p.parse::<u16>().ok()).unwrap_or(3000);
    let token = std::env::var("API_TOKEN").unwrap_or_default();
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await.expect("Không mở được cổng, thử đổi PORT");
    println!("Đang chạy tại http://127.0.0.1:{}", port);
    axum::serve(listener, app(&token)).await.expect("Máy chủ dừng bất thường");
}
`;

const API_DOC = [
  "# API",
  "",
  "Máy chủ nghe tại `http://127.0.0.1:3000` (đổi cổng bằng biến `PORT`). Đặt `API_TOKEN` để bắt buộc header `Authorization: Bearer <token>` cho `/api/items`.",
  "",
  "| Đường dẫn | Phương thức | Gửi | Trả về |",
  "|---|---|---|---|",
  "| `/api/health` | GET | | `200 { \"ok\": true }` |",
  "| `/api/items` | GET | | `200 { \"items\": [...] }` |",
  "| `/api/items` | POST | `{ \"name\": \"...\" }` | `201 { \"item\": {...} }`, hoặc `400 { \"error\": \"...\" }` |",
  "",
].join("\n");

const SCRIPT_CONFIG = '{\n  "input": "",\n  "output": ""\n}\n';
const ENV_EXAMPLE = "PORT=3000\nAPI_TOKEN=\n";
const FENCE = "```";

function cargo(pkg: string, deps: string[], devDeps: string[] = [], extra = ""): string {
  const dev = devDeps.length ? "\n[dev-dependencies]\n" + devDeps.join("\n") + "\n" : "";
  return '[package]\nname = "' + pkg + '"\nversion = "0.1.0"\nedition = "2021"\n' + extra + "\n[dependencies]\n" + (deps.length ? deps.join("\n") + "\n" : "") + dev;
}

const SERDE = 'serde = { version = "1", features = ["derive"] }';
const SERDE_JSON = 'serde_json = "1"';

export function rustFiles(template: string, pkg: string): Record<string, string> {
  const crate = pkg.replace(/-/g, "_");
  const fill = (s: string): string => s.replaceAll("@CRATE@", crate).replaceAll("@FENCE@", FENCE);
  switch (template) {
    case "script":
      return { "Cargo.toml": cargo(pkg, []), "src/main.rs": MAIN, "src/lines.rs": LINES, "config.example.json": SCRIPT_CONFIG };
    case "cli":
      return {
        "Cargo.toml": cargo(pkg, ['clap = { version = "4", features = ["derive"] }', SERDE, SERDE_JSON]),
        "src/main.rs": CLI_MAIN,
        "src/stats.rs": CLI_STATS,
      };
    case "lib":
      return { "Cargo.toml": cargo(pkg, []), "src/lib.rs": fill(LIB_RS), "tests/public_api.rs": fill(LIB_TEST) };
    case "api":
      return {
        "Cargo.toml": cargo(pkg, ['tiny_http = "0.12"', SERDE, SERDE_JSON]),
        ".env.example": ENV_EXAMPLE,
        "src/main.rs": TINY_MAIN_HEAD.replace("@STATIC@\n", ""),
        "src/api.rs": TINY_API,
        "docs/API.md": API_DOC,
      };
    case "api-axum":
      return {
        "Cargo.toml": cargo(
          pkg,
          ['axum = "0.8"', 'tokio = { version = "1", features = ["macros", "rt-multi-thread", "net"] }', SERDE, SERDE_JSON],
          ['tower = { version = "0.5", features = ["util"] }', 'http-body-util = "0.1"'],
        ),
        ".env.example": ENV_EXAMPLE,
        "src/main.rs": fill(AXUM_MAIN),
        "src/lib.rs": AXUM_LIB,
        "docs/API.md": API_DOC,
      };
    case "web":
      return {
        "Cargo.toml": cargo(pkg, ['tiny_http = "0.12"', SERDE, SERDE_JSON]),
        ".env.example": ENV_EXAMPLE,
        "src/main.rs": TINY_MAIN_HEAD.replace("@STATIC@", TINY_STATIC),
        "src/api.rs": TINY_API,
        "web/index.html": WEB_INDEX,
        "web/app.js": WEB_APP,
        "docs/API.md": API_DOC,
      };
    default:
      return {};
  }
}
