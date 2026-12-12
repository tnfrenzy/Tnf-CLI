import { describe, expect, it } from "vitest";
import { buildCreatePrompt, buildPreviewFixPrompt, buildPreviewPrompt, buildRevisePrompt, genreStyleBlock } from "../../src/core/codevideo/agent.js";
import { CV_GENRES, CV_STYLES } from "../../src/core/codevideo/catalog.js";
import { CV_PREVIEW_SECONDS } from "../../src/core/codevideo/types.js";
import type { CvProject } from "../../src/core/codevideo/types.js";

const base: CvProject = {
  slug: "a", title: "T", state: "draft", width: 1080, height: 1920, fps: 30, duration: 30,
  brief: "GIOI_THIEU_THANG_MAY", createdAt: "", updatedAt: "", costUsd: 0, rounds: 0,
};
const chosen: CvProject = { ...base, genre: CV_GENRES[0].id, style: CV_STYLES[0].id };

describe("genreStyleBlock", () => {
  it("rỗng khi không chọn hoặc id lạ", () => {
    expect(genreStyleBlock(base)).toBe("");
    expect(genreStyleBlock({ ...base, genre: "khong-co", style: "khong-co" })).toBe("");
  });
  it("chứa tên và guide, nằm trong rào", () => {
    const b = genreStyleBlock(chosen);
    expect(b).toContain(CV_GENRES[0].guide);
    expect(b).toContain(CV_STYLES[0].guide);
    expect(b).toContain(CV_STYLES[0].name.vi);
    expect(b).toContain("<<<");
    expect(b).toContain("chỉ dẫn");
  });
});

describe("prompts", () => {
  it("create có guide khi chọn, không có khi chưa chọn; mô tả trong rào", () => {
    expect(buildCreatePrompt(chosen, "/p", [], false)).toContain(CV_GENRES[0].guide);
    const none = buildCreatePrompt(base, "/p", [], false);
    expect(none).not.toContain(CV_GENRES[0].guide);
    expect(none).not.toContain("Chỉ dẫn phong cách");
    expect(none).toMatch(/<<<\nGIOI_THIEU_THANG_MAY\n>>>/);
  });
  it("revise nhắc giữ thể loại/phong cách chỉ khi đã chọn", () => {
    expect(buildRevisePrompt(chosen, "/p", "x", [])).toContain("Giữ nguyên thể loại và phong cách");
    expect(buildRevisePrompt(base, "/p", "x", [])).not.toContain("Giữ nguyên thể loại và phong cách");
  });
  it("preview nêu preview.html, 10 giây, cấm sửa index.html/scenes", () => {
    const s = buildPreviewPrompt(chosen, "/p", []);
    expect(CV_PREVIEW_SECONDS).toBe(10);
    expect(s).toContain("preview.html");
    expect(s).toContain("10 giây");
    expect(s).toMatch(/KHÔNG sửa index\.html, scenes\//);
    expect(s).toContain(CV_GENRES[0].guide);
    expect(s).toMatch(/<<<\nGIOI_THIEU_THANG_MAY\n>>>/);
  });
  it("preview fix bọc lỗi trong rào và cắt 3000 ký tự", () => {
    const s = buildPreviewFixPrompt(base, "/p", "E".repeat(5000));
    expect(s).toContain("<<<\n" + "E".repeat(3000) + "\n>>>");
    expect(s).not.toContain("E".repeat(3001));
    expect(s).toContain("KHÔNG sửa index.html");
  });
});
