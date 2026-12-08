/** Python skeleton (standard library only, tests with unittest). Template text is raw: keep backticks and `${` out of it. */
const SERVER = String.raw`import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def validate_item(data):
    """Trả về (giá trị, None) hoặc (None, thông báo lỗi tiếng Việt)."""
    if not isinstance(data, dict):
        return None, "Dữ liệu phải là một đối tượng."
    name = data.get("name")
    name = name.strip() if isinstance(name, str) else ""
    if not name:
        return None, "Thiếu tên."
    if len(name) > 100:
        return None, "Tên quá dài (tối đa 100 ký tự)."
    return {"name": name}, None


def make_handler(token, items):
    class Handler(BaseHTTPRequestHandler):
        def _send(self, status, body):
            raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("content-type", "application/json; charset=utf-8")
            self.send_header("content-length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _authorized(self):
            return not token or self.headers.get("Authorization") == "Bearer " + token

        def do_GET(self):
            if self.path == "/api/health":
                return self._send(200, {"ok": True})
            if self.path == "/api/items":
                if not self._authorized():
                    return self._send(401, {"error": "Thiếu hoặc sai mã truy cập."})
                return self._send(200, {"items": items})
            self._send(404, {"error": "Không có đường dẫn này."})

        def do_POST(self):
            if self.path != "/api/items":
                return self._send(404, {"error": "Không có đường dẫn này."})
            if not self._authorized():
                return self._send(401, {"error": "Thiếu hoặc sai mã truy cập."})
            length = int(self.headers.get("content-length") or 0)
            if length > 1_000_000:
                return self._send(400, {"error": "Dữ liệu quá lớn."})
            try:
                data = json.loads(self.rfile.read(length) or b"{}")
            except ValueError:
                return self._send(400, {"error": "JSON không hợp lệ."})
            value, error = validate_item(data)
            if error:
                return self._send(400, {"error": error})
            item = {"id": len(items) + 1, **value}
            items.append(item)
            self._send(201, {"item": item})

        def log_message(self, *args):
            pass

    return Handler


def create_server(port=0, token=None):
    """Tạo máy chủ. token: mã truy cập (mặc định lấy từ API_TOKEN, trống = không kiểm)."""
    if token is None:
        token = os.environ.get("API_TOKEN", "")
    return ThreadingHTTPServer(("127.0.0.1", port), make_handler(token, []))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    port = int(os.environ.get("PORT", "3000"))
    server = create_server(port)
    print("Đang chạy tại http://127.0.0.1:" + str(port))
    server.serve_forever()
`;

const API_TEST = String.raw`import json
import threading
import unittest
import urllib.error
import urllib.request

from src.server import create_server


class ApiTest(unittest.TestCase):
    def start(self, token=""):
        server = create_server(0, token)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return "http://127.0.0.1:%d" % server.server_address[1]

    def call(self, base, path, body=None, headers=None):
        data = None if body is None else json.dumps(body).encode("utf-8")
        req = urllib.request.Request(base + path, data=data, headers=headers or {}, method="GET" if body is None else "POST")
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, json.load(r)
        except urllib.error.HTTPError as e:
            return e.code, json.load(e)

    def test_health(self):
        status, body = self.call(self.start(), "/api/health")
        self.assertEqual((status, body), (200, {"ok": True}))

    def test_add_item(self):
        base = self.start()
        self.assertEqual(self.call(base, "/api/items", {})[0], 400)
        self.assertEqual(self.call(base, "/api/items", {"name": "A"})[0], 201)
        self.assertEqual(len(self.call(base, "/api/items")[1]["items"]), 1)

    def test_token(self):
        base = self.start("bi-mat")
        self.assertEqual(self.call(base, "/api/items")[0], 401)
        self.assertEqual(self.call(base, "/api/items", headers={"Authorization": "Bearer bi-mat"})[0], 200)


if __name__ == "__main__":
    unittest.main()
`;

const CORE = String.raw`def count_lines(text):
    """Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn."""
    return len([line for line in str(text).splitlines() if line.strip()])
`;

const RUN = String.raw`import sys

from core import count_lines

if len(sys.argv) < 2:
    sys.exit("Cách dùng: python src/run.py <đường dẫn file văn bản>")
with open(sys.argv[1], encoding="utf-8") as f:
    print("Số dòng có chữ:", count_lines(f.read()))
`;

const SCRIPT_TEST = String.raw`import unittest

from src.core import count_lines


class CoreTest(unittest.TestCase):
    def test_count_lines_skips_blank(self):
        self.assertEqual(count_lines("a\n\n b \n"), 2)
        self.assertEqual(count_lines(""), 0)


if __name__ == "__main__":
    unittest.main()
`;

export function pythonFiles(template: string): Record<string, string> {
  if (template === "api") return { "src/__init__.py": "", "src/server.py": SERVER, "tests/__init__.py": "", "tests/test_api.py": API_TEST, ".env.example": "PORT=3000\nAPI_TOKEN=\n" };
  if (template === "script") return { "src/__init__.py": "", "src/core.py": CORE, "src/run.py": RUN, "tests/__init__.py": "", "tests/test_core.py": SCRIPT_TEST, "config.example.json": '{\n  "input": "",\n  "output": ""\n}\n' };
  return {};
}
