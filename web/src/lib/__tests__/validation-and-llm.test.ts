import { describe, it, expect } from "vitest";
import { parseJsonResponse } from "@/lib/llm";
import { parsePositiveInt, safeExternalUrl } from "@/lib/validation";

describe("parseJsonResponse", () => {
  it("parses plain JSON", () => {
    expect(parseJsonResponse('{"ok": true, "n": 1}')).toEqual({ ok: true, n: 1 });
  });

  it("strips markdown json fences", () => {
    const fenced = "```json\n[1, 2, 3]\n```";
    expect(parseJsonResponse(fenced)).toEqual([1, 2, 3]);
  });

  it("strips plain markdown fences with extra whitespace", () => {
    const fenced = "  ```\n{\"a\": \"b\"}\n```  ";
    expect(parseJsonResponse(fenced)).toEqual({ a: "b" });
  });
});

describe("parsePositiveInt", () => {
  it("accepts positive integers", () => {
    expect(parsePositiveInt("42")).toBe(42);
    expect(parsePositiveInt(7)).toBe(7);
  });

  it("rejects invalid, zero, negative, and float values", () => {
    expect(parsePositiveInt(null)).toBeNull();
    expect(parsePositiveInt("")).toBeNull();
    expect(parsePositiveInt("abc")).toBeNull();
    expect(parsePositiveInt("0")).toBeNull();
    expect(parsePositiveInt("-5")).toBeNull();
    expect(parsePositiveInt("1.5")).toBeNull();
  });
});

describe("safeExternalUrl", () => {
  it("allows http and https URLs", () => {
    expect(safeExternalUrl("https://linkedin.com/jobs/view/123")).toBe(
      "https://linkedin.com/jobs/view/123"
    );
    expect(safeExternalUrl("  http://example.com  ")).toBe("http://example.com");
  });

  it("blocks javascript: and empty URLs", () => {
    expect(safeExternalUrl("javascript:alert(1)")).toBe("#");
    expect(safeExternalUrl("")).toBe("#");
    expect(safeExternalUrl(null)).toBe("#");
  });
});
