import { describe, it, expect } from "vitest";
import { jobEmbeddingText, profileEmbeddingText } from "@/lib/embedding";

describe("jobEmbeddingText", () => {
  it("joins title, company, description", () => {
    expect(
      jobEmbeddingText({ title: "Data Engineer", company: "Acme", description: "ETL stuff" })
    ).toBe("Data Engineer\nAcme\nETL stuff");
  });

  it("tolerates null company/description", () => {
    expect(jobEmbeddingText({ title: "Dev", company: null, description: null })).toBe("Dev\n\n");
  });
});

describe("profileEmbeddingText", () => {
  it("formats skills with years and experience highlights", () => {
    const text = profileEmbeddingText({
      skills: [
        { name: "Python", years: 3 },
        { name: "SQL", years: null },
      ],
      experience: [
        { title: "DE", company: "Acme", highlights: ["built pipelines", "owned dbt"] },
      ],
    });
    expect(text).toContain("Python (3 years), SQL");
    expect(text).toContain("DE at Acme: built pipelines; owned dbt");
  });

  it("tolerates missing/null fields", () => {
    const text = profileEmbeddingText({ skills: null, experience: null });
    expect(text).toContain("Skills:");
    expect(text).toContain("Experience:");
  });
});
