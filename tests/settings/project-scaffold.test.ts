import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { TEMPLATES, scaffoldFiles, scaffoldProject, type TemplateId } from "../../src/core/app/project-scaffold.js";
import { LANGUAGES, detectLanguages, supportsTemplate, type LanguageId } from "../../src/core/app/scaffold-languages.js";
import { runGit } from "../../src/core/git/git.js";

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "tnf-sc-"));
}

describe("project scaffold", () => {
  it("lists the templates", () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(["web", "api", "script", "api-axum", "cli", "lib", "blank"]);
  });

  it("every template carries the shared rule files", () => {
    for (const t of TEMPLATES) {
      const f = scaffoldFiles({ name: "demo", template: t.id, goal: "Mục tiêu thử", parentDir: "/x", language: supportsTemplate("node", t.id) ? "node" : "rust" });
      for (const k of ["CLAUDE.md", "README.md", "docs/HANDOVER.md", "docs/features.md", ".gitignore"]) expect(f[k], `${t.id}:${k}`).toBeTruthy();
      expect(f["CLAUDE.md"]).toContain("Mục tiêu thử");
      expect(f["CLAUDE.md"]).toContain("không bao giờ `git push`".replace("không", "Không"));
    }
  });

  it("creates the folder, git repo with one commit, and the memory file", () => {
    const root = tmp();
    const r = scaffoldProject({ name: "demo-web", template: "web", goal: "Thử" }, { defaultParent: path.join(root, "projects"), dataDir: path.join(root, "data") });
    expect(r.dir).toBe(path.join(root, "projects", "demo-web"));
    expect(fs.existsSync(path.join(r.dir, "CLAUDE.md"))).toBe(true);
    expect(runGit(r.dir, ["rev-list", "--count", "HEAD"]).stdout.trim()).toBe("1");
    expect(runGit(r.dir, ["log", "-1", "--format=%an"]).stdout.trim()).toBe("TNF Agent");
    expect(fs.readFileSync(r.memoryPath, "utf8")).toContain("Thử");
  });

  it("rejects bad names, relative parents and a non-empty folder", () => {
    const root = tmp();
    const o = { defaultParent: path.join(root, "p"), dataDir: path.join(root, "d") };
    expect(() => scaffoldProject({ name: "Tên có dấu", template: "blank" }, o)).toThrow(/Tên môi trường/);
    expect(() => scaffoldProject({ name: "ok", template: "blank", parentDir: "relative/x" }, o)).toThrow(/tuyệt đối/);
    scaffoldProject({ name: "dup", template: "blank" }, o);
    expect(() => scaffoldProject({ name: "dup", template: "blank" }, o)).toThrow(/không trống/);
  });

  // The generated code must really run: its own tests are executed with node --test.
  for (const id of ["web", "api", "script"] as TemplateId[]) {
    it(`generated ${id} template passes its own tests`, () => {
      const root = tmp();
      const r = scaffoldProject({ name: "gen-" + id, template: id }, { defaultParent: path.join(root, "p"), dataDir: path.join(root, "d") });
      const run = spawnSync(process.execPath, ["--test"], { cwd: r.dir, encoding: "utf8", timeout: 60_000 });
      expect(run.status, run.stdout + run.stderr).toBe(0);
    }, 90_000);
  }

  it("lists the nine languages and which templates each supports", () => {
    expect(LANGUAGES.map((l) => l.id)).toEqual(["node", "typescript", "python", "csharp", "go", "rust", "java", "php", "html"]);
    expect(supportsTemplate("node", "web")).toBe(true);
    expect(supportsTemplate("rust", "api")).toBe(true);
    expect(supportsTemplate("rust", "api-axum")).toBe(true);
    expect(supportsTemplate("python", "api-axum")).toBe(false);
    expect(supportsTemplate("node", "cli")).toBe(false);
    expect(supportsTemplate("html", "web")).toBe(true);
    expect(supportsTemplate("html", "script")).toBe(false);
  });

  it("every supported language and template carries code and the right commands in CLAUDE.md", () => {
    for (const l of LANGUAGES) {
      for (const tpl of l.templates) {
        const f = scaffoldFiles({ name: "demo", template: tpl, goal: "", parentDir: "/x", language: l.id });
        expect(f["CLAUDE.md"], `${l.id}/${tpl}`).toContain(l.title);
        if (tpl !== "blank") expect(Object.keys(f).length, `${l.id}/${tpl}`).toBeGreaterThan(6);
        if (l.id !== "node" && l.id !== "typescript") expect(f["CLAUDE.md"], `${l.id}/${tpl}`).not.toContain("npm test");
      }
    }
  });

  it("rejects an unknown language and a template the language lacks", () => {
    const root = tmp();
    const o = { defaultParent: path.join(root, "p"), dataDir: path.join(root, "d") };
    expect(() => scaffoldProject({ name: "a", template: "blank", language: "cobol" as LanguageId }, o)).toThrow(/Ngôn ngữ không hợp lệ/);
    expect(() => scaffoldProject({ name: "b", template: "cli", language: "python" }, o)).toThrow(/chưa có mẫu/);
    expect(() => scaffoldProject({ name: "c", template: "script", language: "html" }, o)).toThrow(/chưa có mẫu/);
  });

  it("derives valid module and package names", () => {
    const go = scaffoldFiles({ name: "My.App", template: "script", goal: "", parentDir: "/x", language: "go" });
    expect(go["go.mod"]).toContain("module my-app");
    const rust = scaffoldFiles({ name: "9lives", template: "script", goal: "", parentDir: "/x", language: "rust" });
    expect(rust["Cargo.toml"]).toContain('name = "app-9lives"');
  });

  it("detectLanguages answers for every language and always finds Node.js", async () => {
    const found = await detectLanguages();
    expect(found.map((l) => l.id)).toEqual(LANGUAGES.map((l) => l.id));
    expect(found.find((l) => l.id === "node")?.installed).toBe(true);
    expect(found.find((l) => l.id === "html")?.installed).toBe(true);
  });

  // Run each generated skeleton with its own toolchain; a language whose toolchain is missing here is skipped, not faked.
  const RUNNERS: Partial<Record<LanguageId, { cmd: string; args: string[]; shell?: boolean }[]>> = {
    typescript: [{ cmd: process.execPath, args: ["--test"] }],
    python: [{ cmd: "python", args: ["-m", "unittest", "discover", "-s", "tests", "-t", "."] }],
    csharp: [{ cmd: "dotnet", args: ["run", "--project", "tests/Tests"] }],
    go: [{ cmd: "go", args: ["test", "./..."] }],
    rust: [{ cmd: "cargo", args: ["test"] }],
    java: [{ cmd: "javac", args: ["-encoding", "UTF-8", "-d", "out", "src/main/java/app/Server.java", "src/test/java/app/Tests.java"] }, { cmd: "java", args: ["-cp", "out", "app.Tests"] }],
    php: [{ cmd: "php", args: ["tests/run.php"] }],
  };
  // Rust templates that use crates need crates.io; they share one target dir so tokio/axum compile once.
  const RUST_TARGET = path.join(os.tmpdir(), "tnf-scaffold-rust-target");
  async function crateIndexReachable(): Promise<boolean> {
    try {
      return (await fetch("https://index.crates.io/config.json", { signal: AbortSignal.timeout(4000) })).ok;
    } catch {
      return false;
    }
  }
  const detected = detectLanguages();
  for (const l of LANGUAGES) {
    const steps = RUNNERS[l.id];
    if (!steps) continue;
    for (const tpl of l.templates.filter((x) => (l.id === "rust" ? x !== "blank" : x === "api" || x === "script"))) {
      it(`generated ${l.id}/${tpl} skeleton passes its own tests`, async (ctx) => {
        if (!(await detected).find((d) => d.id === l.id)?.installed) return ctx.skip();
        if (l.id === "rust" && tpl !== "script" && !(await crateIndexReachable())) return ctx.skip();
        const root = tmp();
        const r = scaffoldProject({ name: `gen-${l.id}-${tpl}`, template: tpl, language: l.id }, { defaultParent: path.join(root, "p"), dataDir: path.join(root, "d") });
        const javaApiOrScript = l.id === "java" ? (tpl === "api" ? ["src/main/java/app/Server.java"] : ["src/main/java/app/Core.java", "src/main/java/app/Run.java"]) : null;
        for (const step of steps) {
          const args = javaApiOrScript && step.cmd === "javac" ? ["-encoding", "UTF-8", "-d", "out", ...javaApiOrScript, "src/test/java/app/Tests.java"] : step.args;
          const run = spawnSync(step.cmd, args, { cwd: r.dir, encoding: "utf8", timeout: 540_000, env: l.id === "rust" ? { ...process.env, CARGO_TARGET_DIR: RUST_TARGET } : process.env });
          expect(run.status, `${step.cmd} ${args.join(" ")}
${run.stdout}${run.stderr}`).toBe(0);
        }
      }, 600_000);
    }
  }
});
