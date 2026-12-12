/** Go skeleton (standard library only, tests with `go test`). Template text is raw: no backticks or `${` in it. */
const API_MAIN = String.raw`package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"sync"
)

// validateItem trả về (tên đã làm sạch, "") hoặc ("", thông báo lỗi tiếng Việt).
func validateItem(name string) (string, string) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", "Thiếu tên."
	}
	if len([]rune(name)) > 100 {
		return "", "Tên quá dài (tối đa 100 ký tự)."
	}
	return name, ""
}

// newMux tạo bộ định tuyến. token: mã truy cập (trống = không kiểm).
func newMux(token string) http.Handler {
	var mu sync.Mutex
	items := []map[string]any{}
	send := func(w http.ResponseWriter, status int, body any) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(body)
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", func(w http.ResponseWriter, r *http.Request) {
		send(w, 200, map[string]any{"ok": true})
	})
	mux.HandleFunc("/api/items", func(w http.ResponseWriter, r *http.Request) {
		if token != "" && r.Header.Get("Authorization") != "Bearer "+token {
			send(w, 401, map[string]any{"error": "Thiếu hoặc sai mã truy cập."})
			return
		}
		mu.Lock()
		defer mu.Unlock()
		switch r.Method {
		case http.MethodGet:
			send(w, 200, map[string]any{"items": items})
		case http.MethodPost:
			var in struct{ Name string }
			if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&in); err != nil {
				send(w, 400, map[string]any{"error": "JSON không hợp lệ."})
				return
			}
			name, msg := validateItem(in.Name)
			if msg != "" {
				send(w, 400, map[string]any{"error": msg})
				return
			}
			item := map[string]any{"id": len(items) + 1, "name": name}
			items = append(items, item)
			send(w, 201, map[string]any{"item": item})
		default:
			send(w, 405, map[string]any{"error": "Phương thức không được hỗ trợ."})
		}
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		send(w, 404, map[string]any{"error": "Không có đường dẫn này."})
	})
	return mux
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}
	fmt.Println("Đang chạy tại http://127.0.0.1:" + port)
	if err := http.ListenAndServe("127.0.0.1:"+port, newMux(os.Getenv("API_TOKEN"))); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
`;

const API_TEST = String.raw`package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func do(t *testing.T, s *httptest.Server, method, path, body, auth string) int {
	t.Helper()
	req, _ := http.NewRequest(method, s.URL+path, strings.NewReader(body))
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	return res.StatusCode
}

func TestHealth(t *testing.T) {
	s := httptest.NewServer(newMux(""))
	defer s.Close()
	if got := do(t, s, "GET", "/api/health", "", ""); got != 200 {
		t.Fatalf("health: %d", got)
	}
}

func TestAddItem(t *testing.T) {
	s := httptest.NewServer(newMux(""))
	defer s.Close()
	if got := do(t, s, "POST", "/api/items", "{}", ""); got != 400 {
		t.Fatalf("thiếu tên phải bị từ chối, nhận %d", got)
	}
	if got := do(t, s, "POST", "/api/items", "{\"name\":\"A\"}", ""); got != 201 {
		t.Fatalf("đủ tên phải lưu, nhận %d", got)
	}
}

func TestToken(t *testing.T) {
	s := httptest.NewServer(newMux("bi-mat"))
	defer s.Close()
	if got := do(t, s, "GET", "/api/items", "", ""); got != 401 {
		t.Fatalf("thiếu mã phải 401, nhận %d", got)
	}
	if got := do(t, s, "GET", "/api/items", "", "Bearer bi-mat"); got != 200 {
		t.Fatalf("đúng mã phải 200, nhận %d", got)
	}
}
`;

const SCRIPT_CORE = String.raw`package main

import "strings"

// countLines đếm dòng có chữ. Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn.
func countLines(text string) int {
	n := 0
	for _, line := range strings.Split(text, "\n") {
		if strings.TrimSpace(line) != "" {
			n++
		}
	}
	return n
}
`;

const SCRIPT_MAIN = String.raw`package main

import (
	"fmt"
	"os"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "Cách dùng: go run . <đường dẫn file văn bản>")
		os.Exit(1)
	}
	data, err := os.ReadFile(os.Args[1])
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println("Số dòng có chữ:", countLines(string(data)))
}
`;

const SCRIPT_TEST = String.raw`package main

import "testing"

func TestCountLines(t *testing.T) {
	if got := countLines("a\n\n b \n"); got != 2 {
		t.Fatalf("muốn 2, nhận %d", got)
	}
	if got := countLines(""); got != 0 {
		t.Fatalf("muốn 0, nhận %d", got)
	}
}
`;

export function goFiles(template: string, mod: string): Record<string, string> {
  const goMod = "module " + mod + "\n\ngo 1.21\n";
  if (template === "api") return { "go.mod": goMod, "main.go": API_MAIN, "main_test.go": API_TEST, ".env.example": "PORT=3000\nAPI_TOKEN=\n" };
  if (template === "script") return { "go.mod": goMod, "core.go": SCRIPT_CORE, "main.go": SCRIPT_MAIN, "core_test.go": SCRIPT_TEST, "config.example.json": '{\n  "input": "",\n  "output": ""\n}\n' };
  return {};
}
