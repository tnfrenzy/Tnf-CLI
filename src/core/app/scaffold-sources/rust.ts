/** Rust skeleton (standard library only, tests with `cargo test`). Template text is raw. */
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

export function rustFiles(template: string, pkg: string): Record<string, string> {
  if (template !== "script") return {};
  return {
    "Cargo.toml": '[package]\nname = "' + pkg + '"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\n',
    "src/main.rs": MAIN,
    "src/lines.rs": LINES,
    "config.example.json": '{\n  "input": "",\n  "output": ""\n}\n',
  };
}
