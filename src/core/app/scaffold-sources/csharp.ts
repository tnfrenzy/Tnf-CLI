/** C# (.NET 8) skeleton: BCL only (HttpListener), no NuGet package, tests are a console project returning 0/1. Template text is raw. */
const APP_CSPROJ = String.raw`<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
  </PropertyGroup>
</Project>
`;

const TESTS_CSPROJ = String.raw`<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
  </PropertyGroup>
  <ItemGroup>
    <ProjectReference Include="../../src/App/App.csproj" />
  </ItemGroup>
</Project>
`;

const API = String.raw`using System.Net;
using System.Text;
using System.Text.Json;

namespace App;

/// <summary>API mẫu: /api/health, /api/items. Dùng HttpListener có sẵn của .NET, không cần cài gói nào.</summary>
public sealed class Api : IDisposable
{
    public sealed record Item(int Id, string Name);

    static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
    readonly HttpListener _listener = new();
    readonly string _token;
    readonly List<Item> _items = new();
    readonly object _lock = new();

    /// <param name="token">Mã truy cập; trống = không kiểm.</param>
    public Api(int port, string token)
    {
        _token = token;
        _listener.Prefixes.Add("http://127.0.0.1:" + port + "/");
    }

    /// <summary>Trả về (tên đã làm sạch, null) hoặc (null, thông báo lỗi tiếng Việt).</summary>
    public static (string? Name, string? Error) Validate(string? name)
    {
        name = name?.Trim() ?? "";
        if (name.Length == 0) return (null, "Thiếu tên.");
        if (name.Length > 100) return (null, "Tên quá dài (tối đa 100 ký tự).");
        return (name, null);
    }

    public void Start()
    {
        _listener.Start();
        _ = Task.Run(async () =>
        {
            while (_listener.IsListening)
            {
                HttpListenerContext ctx;
                try { ctx = await _listener.GetContextAsync(); } catch { break; }
                Handle(ctx);
            }
        });
    }

    public void Dispose() => _listener.Close();

    void Handle(HttpListenerContext ctx)
    {
        try
        {
            var path = ctx.Request.Url!.AbsolutePath;
            if (path == "/api/health") { Send(ctx, 200, new { ok = true }); return; }
            if (path != "/api/items") { Send(ctx, 404, new { error = "Không có đường dẫn này." }); return; }
            if (_token.Length > 0 && ctx.Request.Headers["Authorization"] != "Bearer " + _token)
            {
                Send(ctx, 401, new { error = "Thiếu hoặc sai mã truy cập." });
                return;
            }
            switch (ctx.Request.HttpMethod)
            {
                case "GET":
                    lock (_lock) Send(ctx, 200, new { items = _items.ToArray() });
                    break;
                case "POST":
                    Post(ctx);
                    break;
                default:
                    Send(ctx, 405, new { error = "Phương thức không được hỗ trợ." });
                    break;
            }
        }
        catch (Exception e)
        {
            Send(ctx, 500, new { error = e.Message });
        }
    }

    void Post(HttpListenerContext ctx)
    {
        string text;
        using (var reader = new StreamReader(ctx.Request.InputStream, Encoding.UTF8)) text = reader.ReadToEnd();
        if (text.Length > 1_000_000) { Send(ctx, 400, new { error = "Dữ liệu quá lớn." }); return; }
        string? name = null;
        try
        {
            using var doc = JsonDocument.Parse(text.Length == 0 ? "{}" : text);
            if (doc.RootElement.ValueKind == JsonValueKind.Object && doc.RootElement.TryGetProperty("name", out var n) && n.ValueKind == JsonValueKind.String)
                name = n.GetString();
        }
        catch (JsonException)
        {
            Send(ctx, 400, new { error = "JSON không hợp lệ." });
            return;
        }
        var (clean, error) = Validate(name);
        if (error != null) { Send(ctx, 400, new { error }); return; }
        Item item;
        lock (_lock)
        {
            item = new Item(_items.Count + 1, clean!);
            _items.Add(item);
        }
        Send(ctx, 201, new { item });
    }

    static void Send(HttpListenerContext ctx, int status, object body)
    {
        var raw = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(body, Json));
        ctx.Response.StatusCode = status;
        ctx.Response.ContentType = "application/json; charset=utf-8";
        ctx.Response.ContentLength64 = raw.Length;
        ctx.Response.OutputStream.Write(raw);
        ctx.Response.Close();
    }
}
`;

const API_PROGRAM = String.raw`using App;

var port = int.TryParse(Environment.GetEnvironmentVariable("PORT"), out var p) ? p : 3000;
using var api = new Api(port, Environment.GetEnvironmentVariable("API_TOKEN") ?? "");
api.Start();
Console.OutputEncoding = System.Text.Encoding.UTF8;
Console.WriteLine("Đang chạy tại http://127.0.0.1:" + port);
await Task.Delay(Timeout.Infinite);
`;

const API_TEST = String.raw`using System.Net;
using System.Net.Sockets;
using System.Text;
using App;

var failures = 0;
void Check(bool ok, string what)
{
    if (ok) return;
    failures++;
    Console.Error.WriteLine("HỎNG: " + what);
}

int FreePort()
{
    var l = new TcpListener(IPAddress.Loopback, 0);
    l.Start();
    var port = ((IPEndPoint)l.LocalEndpoint).Port;
    l.Stop();
    return port;
}

async Task<int> Call(HttpClient http, string method, string path, string? body = null, string? auth = null)
{
    var req = new HttpRequestMessage(new HttpMethod(method), path);
    if (body != null) req.Content = new StringContent(body, Encoding.UTF8, "application/json");
    if (auth != null) req.Headers.TryAddWithoutValidation("Authorization", auth);
    return (int)(await http.SendAsync(req)).StatusCode;
}

var port = FreePort();
using (var api = new Api(port, ""))
{
    api.Start();
    var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:" + port) };
    Check(await Call(http, "GET", "/api/health") == 200, "health trả 200");
    Check(await Call(http, "POST", "/api/items", "{}") == 400, "thiếu tên bị từ chối");
    Check(await Call(http, "POST", "/api/items", "{\"name\":\"A\"}") == 201, "đủ tên thì lưu");
}

var port2 = FreePort();
using (var secured = new Api(port2, "bi-mat"))
{
    secured.Start();
    var http = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:" + port2) };
    Check(await Call(http, "GET", "/api/items") == 401, "thiếu mã thì 401");
    Check(await Call(http, "GET", "/api/items", null, "Bearer bi-mat") == 200, "đúng mã thì 200");
}

if (failures == 0) Console.WriteLine("Tất cả test đạt.");
return failures == 0 ? 0 : 1;
`;

const LINES = String.raw`namespace App;

public static class Lines
{
    /// <summary>Đếm dòng có chữ. Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn.</summary>
    public static int Count(string text) =>
        text.Split('\n').Count(l => l.Trim().Length > 0);
}
`;

const SCRIPT_PROGRAM = String.raw`using App;

if (args.Length < 1)
{
    Console.Error.WriteLine("Cách dùng: dotnet run --project src/App -- <đường dẫn file văn bản>");
    return 1;
}
Console.OutputEncoding = System.Text.Encoding.UTF8;
Console.WriteLine("Số dòng có chữ: " + Lines.Count(File.ReadAllText(args[0])));
return 0;
`;

const SCRIPT_TEST = String.raw`using App;

var failures = 0;
if (Lines.Count("a\n\n b \n") != 2) { failures++; Console.Error.WriteLine("HỎNG: bỏ dòng trống"); }
if (Lines.Count("") != 0) { failures++; Console.Error.WriteLine("HỎNG: chuỗi rỗng"); }
if (failures == 0) Console.WriteLine("Tất cả test đạt.");
return failures == 0 ? 0 : 1;
`;

export function csharpFiles(template: string): Record<string, string> {
  if (template === "api") {
    return { "src/App/App.csproj": APP_CSPROJ, "src/App/Api.cs": API, "src/App/Program.cs": API_PROGRAM, "tests/Tests/Tests.csproj": TESTS_CSPROJ, "tests/Tests/Program.cs": API_TEST, ".env.example": "PORT=3000\nAPI_TOKEN=\n" };
  }
  if (template === "script") {
    return { "src/App/App.csproj": APP_CSPROJ, "src/App/Lines.cs": LINES, "src/App/Program.cs": SCRIPT_PROGRAM, "tests/Tests/Tests.csproj": TESTS_CSPROJ, "tests/Tests/Program.cs": SCRIPT_TEST, "config.example.json": '{\n  "input": "",\n  "output": ""\n}\n' };
  }
  return {};
}
