/** PHP 8 skeleton: no Composer package. The API logic is one pure function so tests need no HTTP server. Template text is raw. */
const API_SRC = String.raw`<?php
declare(strict_types=1);

/** Kiểm tra dữ liệu vào. Trả về [giá trị|null, lỗi|null] (thông báo tiếng Việt). */
function validate_item(mixed $input): array
{
    if (!is_array($input)) return [null, 'Dữ liệu phải là một đối tượng.'];
    $name = isset($input['name']) && is_string($input['name']) ? trim($input['name']) : '';
    if ($name === '') return [null, 'Thiếu tên.'];
    $length = function_exists('mb_strlen') ? mb_strlen($name) : strlen($name);
    if ($length > 100) return [null, 'Tên quá dài (tối đa 100 ký tự).'];
    return [['name' => $name], null];
}

/**
 * Xử lý một lệnh gọi API, trả về [mã trạng thái, nội dung].
 * Máy chủ có sẵn của PHP không giữ bộ nhớ giữa các lệnh gọi nên danh sách lưu trong file $storeFile.
 */
function handle_request(string $method, string $path, string $body, string $auth, string $token, string $storeFile): array
{
    if ($path === '/api/health') return [200, ['ok' => true]];
    if ($path !== '/api/items') return [404, ['error' => 'Không có đường dẫn này.']];
    if ($token !== '' && $auth !== 'Bearer ' . $token) return [401, ['error' => 'Thiếu hoặc sai mã truy cập.']];
    $items = is_file($storeFile) ? (json_decode((string) file_get_contents($storeFile), true) ?: []) : [];
    if ($method === 'GET') return [200, ['items' => $items]];
    if ($method !== 'POST') return [405, ['error' => 'Phương thức không được hỗ trợ.']];
    if (strlen($body) > 1000000) return [400, ['error' => 'Dữ liệu quá lớn.']];
    $data = $body === '' ? [] : json_decode($body, true);
    if ($body !== '' && json_last_error() !== JSON_ERROR_NONE) return [400, ['error' => 'JSON không hợp lệ.']];
    [$value, $error] = validate_item($data);
    if ($error !== null) return [400, ['error' => $error]];
    $item = ['id' => count($items) + 1] + $value;
    $items[] = $item;
    @mkdir(dirname($storeFile), 0777, true);
    file_put_contents($storeFile, json_encode($items, JSON_UNESCAPED_UNICODE), LOCK_EX);
    return [201, ['item' => $item]];
}
`;

const INDEX = String.raw`<?php
declare(strict_types=1);

require __DIR__ . '/../src/api.php';

[$status, $body] = handle_request(
    $_SERVER['REQUEST_METHOD'] ?? 'GET',
    parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/',
    (string) file_get_contents('php://input'),
    $_SERVER['HTTP_AUTHORIZATION'] ?? '',
    getenv('API_TOKEN') ?: '',
    __DIR__ . '/../data/items.json'
);
http_response_code($status);
header('Content-Type: application/json; charset=utf-8');
echo json_encode($body, JSON_UNESCAPED_UNICODE);
`;

const API_TEST = String.raw`<?php
declare(strict_types=1);

require __DIR__ . '/../src/api.php';

$failures = 0;
function check(bool $ok, string $what): void
{
    global $failures;
    if (!$ok) {
        $failures++;
        fwrite(STDERR, "HỎNG: $what\n");
    }
}

$store = tempnam(sys_get_temp_dir(), 'items');
unlink($store);
check(handle_request('GET', '/api/health', '', '', '', $store)[0] === 200, 'health trả 200');
check(handle_request('POST', '/api/items', '{}', '', '', $store)[0] === 400, 'thiếu tên bị từ chối');
check(handle_request('POST', '/api/items', '{"name":"A"}', '', '', $store)[0] === 201, 'đủ tên thì lưu');
check(count(handle_request('GET', '/api/items', '', '', '', $store)[1]['items']) === 1, 'danh sách có 1 mục');
check(handle_request('GET', '/api/items', '', '', 'bi-mat', $store)[0] === 401, 'thiếu mã thì 401');
check(handle_request('GET', '/api/items', '', 'Bearer bi-mat', 'bi-mat', $store)[0] === 200, 'đúng mã thì 200');
@unlink($store);

if ($failures > 0) exit(1);
echo "Tất cả test đạt.\n";
`;

const CORE = String.raw`<?php
declare(strict_types=1);

/** Đếm dòng có chữ. Phần xử lý chính: hàm thuần, dễ test. Thay bằng việc thật của bạn. */
function count_lines(string $text): int
{
    return count(array_filter(preg_split('/\R/', $text) ?: [], fn (string $l): bool => trim($l) !== ''));
}
`;

const RUN = String.raw`<?php
declare(strict_types=1);

require __DIR__ . '/core.php';

if ($argc < 2) {
    fwrite(STDERR, "Cách dùng: php src/run.php <đường dẫn file văn bản>\n");
    exit(1);
}
echo 'Số dòng có chữ: ' . count_lines((string) file_get_contents($argv[1])) . "\n";
`;

const SCRIPT_TEST = String.raw`<?php
declare(strict_types=1);

require __DIR__ . '/../src/core.php';

$failures = 0;
if (count_lines("a\n\n b \n") !== 2) { $failures++; fwrite(STDERR, "HỎNG: bỏ dòng trống\n"); }
if (count_lines('') !== 0) { $failures++; fwrite(STDERR, "HỎNG: chuỗi rỗng\n"); }
if ($failures > 0) exit(1);
echo "Tất cả test đạt.\n";
`;

export function phpFiles(template: string): Record<string, string> {
  if (template === "api") return { "src/api.php": API_SRC, "public/index.php": INDEX, "tests/run.php": API_TEST, ".env.example": "API_TOKEN=\n" };
  if (template === "script") return { "src/core.php": CORE, "src/run.php": RUN, "tests/run.php": SCRIPT_TEST, "config.example.json": '{\n  "input": "",\n  "output": ""\n}\n' };
  return {};
}
