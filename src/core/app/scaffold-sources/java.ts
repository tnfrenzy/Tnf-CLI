/** Java 17 skeleton: JDK only (com.sun.net.httpserver, java.net.http), no Maven/Gradle, tests are a plain main(). Template text is raw. */
const SERVER = String.raw`package app;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * API mẫu: /api/health, /api/items. Đọc JSON bằng regex chỉ đủ cho mẫu này;
 * dự án thật nên dùng thư viện JSON (Jackson/Gson) và ghi lý do vào docs/HANDOVER.md.
 */
public final class Server {
    private static final Pattern NAME = Pattern.compile("\"name\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");

    record Item(int id, String name) {}

    /** Trả về thông báo lỗi tiếng Việt, hoặc null nếu hợp lệ. */
    static String validate(String name) {
        if (name == null || name.isBlank()) return "Thiếu tên.";
        if (name.length() > 100) return "Tên quá dài (tối đa 100 ký tự).";
        return null;
    }

    static String quote(String s) {
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "") + "\"";
    }

    static void send(HttpExchange ex, int status, String body) throws IOException {
        byte[] raw = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, raw.length);
        ex.getResponseBody().write(raw);
    }

    static String error(String message) {
        return "{\"error\":" + quote(message) + "}";
    }

    static synchronized void handle(HttpExchange ex, String token, List<Item> items) throws IOException {
        String path = ex.getRequestURI().getPath();
        if (path.equals("/api/health")) {
            send(ex, 200, "{\"ok\":true}");
            return;
        }
        if (!path.equals("/api/items")) {
            send(ex, 404, error("Không có đường dẫn này."));
            return;
        }
        String auth = ex.getRequestHeaders().getFirst("Authorization");
        if (!token.isEmpty() && !("Bearer " + token).equals(auth)) {
            send(ex, 401, error("Thiếu hoặc sai mã truy cập."));
            return;
        }
        if (ex.getRequestMethod().equals("GET")) {
            StringBuilder sb = new StringBuilder("{\"items\":[");
            for (int i = 0; i < items.size(); i++) {
                if (i > 0) sb.append(',');
                sb.append("{\"id\":").append(items.get(i).id()).append(",\"name\":").append(quote(items.get(i).name())).append('}');
            }
            send(ex, 200, sb.append("]}").toString());
            return;
        }
        if (!ex.getRequestMethod().equals("POST")) {
            send(ex, 405, error("Phương thức không được hỗ trợ."));
            return;
        }
        byte[] raw = ex.getRequestBody().readNBytes(1_000_001);
        if (raw.length > 1_000_000) {
            send(ex, 400, error("Dữ liệu quá lớn."));
            return;
        }
        Matcher m = NAME.matcher(new String(raw, StandardCharsets.UTF_8));
        String name = m.find() ? m.group(1).replace("\\\"", "\"").replace("\\\\", "\\").trim() : null;
        String problem = validate(name);
        if (problem != null) {
            send(ex, 400, error(problem));
            return;
        }
        Item item = new Item(items.size() + 1, name);
        items.add(item);
        send(ex, 201, "{\"item\":{\"id\":" + item.id() + ",\"name\":" + quote(item.name()) + "}}");
    }

    /** Tạo máy chủ (chưa chạy). port 0 = cổng tự chọn. token: mã truy cập, trống = không kiểm. */
    public static HttpServer create(int port, String token) throws IOException {
        HttpServer http = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        List<Item> items = new ArrayList<>();
        http.createContext("/", ex -> {
            try {
                handle(ex, token, items);
            } catch (Exception e) {
                send(ex, 500, error(String.valueOf(e.getMessage())));
            } finally {
                ex.close();
            }
        });
        return http;
    }

    public static void main(String[] args) throws IOException {
        String p = System.getenv("PORT");
        int port = p == null || p.isBlank() ? 3000 : Integer.parseInt(p.trim());
        String token = System.getenv("API_TOKEN") == null ? "" : System.getenv("API_TOKEN");
        create(port, token).start();
        System.out.println("Đang chạy tại http://127.0.0.1:" + port);
    }
}
`;

const API_TEST = String.raw`package app;

import com.sun.net.httpserver.HttpServer;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public final class Tests {
    static int failures = 0;

    static void check(boolean ok, String what) {
        if (!ok) {
            failures++;
            System.err.println("HỎNG: " + what);
        }
    }

    static int call(HttpServer s, String method, String path, String body, String auth) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + s.getAddress().getPort() + path))
            .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        if (auth != null) b.header("Authorization", auth);
        return HttpClient.newHttpClient().send(b.build(), HttpResponse.BodyHandlers.ofString()).statusCode();
    }

    public static void main(String[] args) throws Exception {
        HttpServer s = Server.create(0, "");
        s.start();
        check(call(s, "GET", "/api/health", null, null) == 200, "health trả 200");
        check(call(s, "POST", "/api/items", "{}", null) == 400, "thiếu tên bị từ chối");
        check(call(s, "POST", "/api/items", "{\"name\":\"A\"}", null) == 201, "đủ tên thì lưu");
        s.stop(0);
        HttpServer secured = Server.create(0, "bi-mat");
        secured.start();
        check(call(secured, "GET", "/api/items", null, null) == 401, "thiếu mã thì 401");
        check(call(secured, "GET", "/api/items", null, "Bearer bi-mat") == 200, "đúng mã thì 200");
        secured.stop(0);
        if (failures > 0) System.exit(1);
        System.out.println("Tất cả test đạt.");
    }
}
`;

const CORE = String.raw`package app;

public final class Core {
    private Core() {}

    /** Đếm dòng có chữ. Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn. */
    public static int countLines(String text) {
        int n = 0;
        for (String line : text.split("\\R")) {
            if (!line.isBlank()) n++;
        }
        return n;
    }
}
`;

const RUN = String.raw`package app;

import java.nio.file.Files;
import java.nio.file.Path;

public final class Run {
    public static void main(String[] args) throws Exception {
        if (args.length < 1) {
            System.err.println("Cách dùng: java -cp out app.Run <đường dẫn file văn bản>");
            System.exit(1);
        }
        System.out.println("Số dòng có chữ: " + Core.countLines(Files.readString(Path.of(args[0]))));
    }
}
`;

const SCRIPT_TEST = String.raw`package app;

public final class Tests {
    public static void main(String[] args) {
        int failures = 0;
        if (Core.countLines("a\n\n b \n") != 2) { failures++; System.err.println("HỎNG: bỏ dòng trống"); }
        if (Core.countLines("") != 0) { failures++; System.err.println("HỎNG: chuỗi rỗng"); }
        if (failures > 0) System.exit(1);
        System.out.println("Tất cả test đạt.");
    }
}
`;

export function javaFiles(template: string): Record<string, string> {
  if (template === "api") return { "src/main/java/app/Server.java": SERVER, "src/test/java/app/Tests.java": API_TEST, ".env.example": "PORT=3000\nAPI_TOKEN=\n" };
  if (template === "script") return { "src/main/java/app/Core.java": CORE, "src/main/java/app/Run.java": RUN, "src/test/java/app/Tests.java": SCRIPT_TEST, "config.example.json": '{\n  "input": "",\n  "output": ""\n}\n' };
  return {};
}
