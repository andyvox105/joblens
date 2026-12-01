import { randomBytes } from "crypto";
import { eq, and, count } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users, profiles, jobConfigs, jobs, matchResults } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth";
import type { Locale } from "@/lib/i18n/shared";

export const DEMO_USERNAME = "demo";

type DemoJobSeed = {
  configIndex: 0 | 1;
  title: string;
  company: string;
  salary: string;
  url: string;
  requiredSkills: string[];
  description: string;
  fitScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasonEn: string;
  reasonVi: string;
  tipsEn: string;
  tipsVi: string;
};

const DEMO_JOBS: DemoJobSeed[] = [
  {
    configIndex: 0,
    title: "Senior Full-Stack Engineer (Next.js / TypeScript)",
    company: "VNG Cloud",
    salary: "$2,500 - $3,800",
    url: "https://www.linkedin.com/jobs/view/demo-1001",
    requiredSkills: ["TypeScript", "Next.js", "React", "PostgreSQL", "Docker"],
    description:
      "Build cloud console web applications with Next.js App Router, TypeScript, and PostgreSQL.",
    fitScore: 92,
    matchedSkills: ["TypeScript", "Next.js", "React", "PostgreSQL", "Docker"],
    missingSkills: ["Kubernetes"],
    reasonEn:
      "Strong overlap across TypeScript, Next.js, and PostgreSQL with 4 years of production web architecture experience.",
    reasonVi:
      "Kinh nghiệm TypeScript, Next.js và PostgreSQL khớp rất sát yêu cầu vị trí với 4 năm làm hệ thống web production.",
    tipsEn:
      "Highlight your Next.js App Router migration and PostgreSQL query optimization metrics.",
    tipsVi:
      "Nhấn mạnh dự án tối ưu truy vấn PostgreSQL và kiến trúc Next.js App Router bạn đã triển khai.",
  },
  {
    configIndex: 0,
    title: "Full-Stack TypeScript Engineer (AI Products)",
    company: "MoMo",
    salary: "$2,200 - $3,400",
    url: "https://www.linkedin.com/jobs/view/demo-1002",
    requiredSkills: ["TypeScript", "React", "Node.js", "PostgreSQL", "LLM APIs"],
    description:
      "Develop internal AI tooling and customer-facing web workflows powered by LLMs and vector search.",
    fitScore: 88,
    matchedSkills: ["TypeScript", "React", "Node.js", "PostgreSQL", "LLM APIs"],
    missingSkills: ["Redis"],
    reasonEn:
      "Your hands-on experience with LLM integrations, pgvector, and full-stack TypeScript aligns directly with this AI product team.",
    reasonVi:
      "Kinh nghiệm tích hợp LLM, pgvector và full-stack TypeScript rất phù hợp với đội ngũ sản phẩm AI.",
    tipsEn:
      "Showcase end-to-end latency improvements and prompt/schema validation patterns.",
    tipsVi:
      "Đưa ra ví dụ cụ thể về cách bạn chuẩn hóa output LLM bằng Zod và tối ưu độ trễ API.",
  },
  {
    configIndex: 0,
    title: "Product Engineer (React & Node.js)",
    company: "Got It Vietnam",
    salary: "$2,000 - $3,000",
    url: "https://www.linkedin.com/jobs/view/demo-1003",
    requiredSkills: ["React", "TypeScript", "Node.js", "REST APIs", "GraphQL"],
    description:
      "Own user-facing features from database schema to polished React UI in fast product iterations.",
    fitScore: 79,
    matchedSkills: ["React", "TypeScript", "Node.js", "REST APIs"],
    missingSkills: ["GraphQL"],
    reasonEn:
      "Solid full-stack product delivery background; only GraphQL is missing from the core stack.",
    reasonVi:
      "Nền tảng làm sản phẩm full-stack vững, chỉ thiếu kinh nghiệm thực tế với GraphQL.",
    tipsEn:
      "Emphasize rapid product iteration and ownership across frontend and backend.",
    tipsVi:
      "Nhấn mạnh khả năng tự chủ từ thiết kế schema DB đến giao diện React.",
  },
  {
    configIndex: 0,
    title: "Frontend Architect (React / Design Systems)",
    company: "Tiki",
    salary: "$2,400 - $3,500",
    url: "https://www.linkedin.com/jobs/view/demo-1004",
    requiredSkills: ["React", "TypeScript", "Design Systems", "Web Performance", "Webpack"],
    description:
      "Lead component library architecture and core web vitals optimization across e-commerce storefronts.",
    fitScore: 67,
    matchedSkills: ["React", "TypeScript"],
    missingSkills: ["Design Systems", "Web Performance", "Micro-frontends"],
    reasonEn:
      "Strong React/TypeScript fundamentals, though your profile leans more toward full-stack/data than specialized frontend architecture.",
    reasonVi:
      "Nền tảng React/TypeScript tốt nhưng hồ sơ thiên về full-stack hơn là chuyên sâu Design System.",
    tipsEn:
      "Mention any reusable UI component libraries or Core Web Vitals improvements you led.",
    tipsVi:
      "Nêu rõ các component dùng chung hoặc tối ưu hiệu năng frontend bạn từng phụ trách.",
  },
  {
    configIndex: 1,
    title: "Backend Engineer (Node.js & PostgreSQL)",
    company: "Katalon",
    salary: "$2,000 - $3,200",
    url: "https://www.linkedin.com/jobs/view/demo-1005",
    requiredSkills: ["Node.js", "TypeScript", "PostgreSQL", "Docker", "CI/CD"],
    description:
      "Design scalable REST APIs, background workers, and reliable Postgres data pipelines.",
    fitScore: 86,
    matchedSkills: ["Node.js", "TypeScript", "PostgreSQL", "Docker", "CI/CD"],
    missingSkills: ["Kafka"],
    reasonEn:
      "Backend Node.js, PostgreSQL, and Docker experience matches almost every requirement for this role.",
    reasonVi:
      "Kinh nghiệm Node.js, PostgreSQL và Docker đáp ứng gần như toàn bộ yêu cầu backend của vị trí này.",
    tipsEn:
      "Highlight API reliability, rate limiting, and database indexing work.",
    tipsVi:
      "Nhấn mạnh kinh nghiệm thiết kế API ổn định, tối ưu index và xử lý batch.",
  },
  {
    configIndex: 1,
    title: "Data & Backend Engineer (Python / SQL)",
    company: "Shopee Vietnam",
    salary: "$2,300 - $3,600",
    url: "https://www.linkedin.com/jobs/view/demo-1006",
    requiredSkills: ["Python", "SQL", "PostgreSQL", "ETL", "Airflow"],
    description:
      "Build analytical data pipelines and backend services supporting marketplace insights.",
    fitScore: 72,
    matchedSkills: ["Python", "SQL", "PostgreSQL"],
    missingSkills: ["Airflow", "Spark"],
    reasonEn:
      "Good SQL and Python foundation; gaining experience with Airflow or Spark would close the gap.",
    reasonVi:
      "Có nền tảng SQL và Python tốt, nhưng cần bổ sung thêm Airflow hoặc Spark cho pipeline dữ liệu lớn.",
    tipsEn:
      "Frame your scraping and vector embedding pipelines as production ETL experience.",
    tipsVi:
      "Trình bày các pipeline thu thập dữ liệu và xử lý embedding như kinh nghiệm ETL thực tế.",
  },
  {
    configIndex: 1,
    title: "Platform Engineer (Go / Kubernetes)",
    company: "Grab",
    salary: "$3,000 - $4,500",
    url: "https://www.linkedin.com/jobs/view/demo-1007",
    requiredSkills: ["Go", "Kubernetes", "Terraform", "AWS", "gRPC"],
    description:
      "Build multi-region Kubernetes infrastructure and Go microservices at high scale.",
    fitScore: 44,
    matchedSkills: ["Docker", "CI/CD"],
    missingSkills: ["Go", "Kubernetes", "Terraform", "gRPC"],
    reasonEn:
      "Significant stack gap: this role requires production Go, Kubernetes, and Terraform.",
    reasonVi:
      "Khoảng cách kỹ năng khá lớn vì vị trí yêu cầu chuyên sâu Go, Kubernetes và Terraform.",
    tipsEn:
      "Only apply if you can demonstrate infrastructure-as-code and container orchestration projects.",
    tipsVi:
      "Chỉ nên ứng tuyển nếu bạn bổ sung thêm dự án thực tế về Kubernetes và Terraform.",
  },
];

/**
 * Ensure the shared `demo` user exists and has sample profile, configs, jobs,
 * and pre-computed match results so visitors can explore JobLens immediately.
 */
export async function ensureDemoUserAndData(locale: Locale): Promise<{ id: number; username: string }> {
  const db = getDb();

  let [demoUser] = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(eq(users.username, DEMO_USERNAME));

  if (!demoUser) {
    const passwordHash = await hashPassword(randomBytes(32).toString("hex"));
    const [inserted] = await db
      .insert(users)
      .values({ username: DEMO_USERNAME, passwordHash })
      .onConflictDoNothing({ target: users.username })
      .returning({ id: users.id, username: users.username });

    if (inserted) {
      demoUser = inserted;
    } else {
      [demoUser] = await db
        .select({ id: users.id, username: users.username })
        .from(users)
        .where(eq(users.username, DEMO_USERNAME));
    }
  }

  const [{ n: profileCount }] = await db
    .select({ n: count() })
    .from(profiles)
    .where(eq(profiles.userId, demoUser.id));

  if (profileCount === 0) {
    const [profile] = await db
      .insert(profiles)
      .values({
        userId: demoUser.id,
        sourceFilename: "Alex_Nguyen_FullStack_CV.pdf",
        skills: [
          { name: "TypeScript", years: 4 },
          { name: "Next.js", years: 3 },
          { name: "React", years: 4 },
          { name: "Node.js", years: 4 },
          { name: "PostgreSQL", years: 3 },
          { name: "Python", years: 2 },
          { name: "Docker", years: 2 },
          { name: "LLM APIs", years: 1 },
        ],
        experience: [
          {
            title: "Senior Software Engineer",
            company: "TechFlow Asia",
            start: "2023-01",
            end: "",
            highlights: [
              "Built Next.js & PostgreSQL SaaS platform serving 50k+ monthly users",
              "Integrated Gemini embeddings and pgvector semantic search",
            ],
          },
          {
            title: "Full-Stack Developer",
            company: "Saigon Digital",
            start: "2020-06",
            end: "2022-12",
            highlights: [
              "Developed TypeScript REST APIs and React dashboards",
              "Automated CI/CD pipelines and Docker deployments",
            ],
          },
        ],
        education: [
          {
            school: "HCMUT — University of Technology",
            degree: "B.Eng.",
            field: "Computer Science",
            year: "2020",
          },
        ],
        languages: ["Vietnamese", "English"],
        desiredSalary: "$2,500 - $3,500",
        suggestedSearches: [
          { keywords: "Full-Stack Engineer Next.js", location: "Ho Chi Minh City, Vietnam" },
          { keywords: "Backend Engineer Node.js TypeScript", location: "Vietnam" },
          { keywords: "AI Product Engineer", location: "Remote" },
        ],
      })
      .returning();

    const [cfg1, cfg2] = await db
      .insert(jobConfigs)
      .values([
        {
          userId: demoUser.id,
          keywords: "Full-Stack Engineer",
          location: "Ho Chi Minh City, Vietnam",
          level: "mid-senior",
          jobType: "full-time",
          source: "demo",
          maxResults: 15,
        },
        {
          userId: demoUser.id,
          keywords: "Backend Engineer Node.js",
          location: "Vietnam",
          level: "mid-senior",
          jobType: "full-time",
          source: "demo",
          maxResults: 15,
        },
      ])
      .returning();

    const configs = [cfg1, cfg2];

    for (const seed of DEMO_JOBS) {
      const config = configs[seed.configIndex];
      const [insertedJob] = await db
        .insert(jobs)
        .values({
          userId: demoUser.id,
          configId: config.id,
          title: seed.title,
          company: seed.company,
          description: seed.description,
          requiredSkills: seed.requiredSkills,
          salary: seed.salary,
          url: seed.url,
          postedDate: new Date(),
        })
        .onConflictDoNothing({ target: [jobs.userId, jobs.url] })
        .returning({ id: jobs.id });

      const jobRow =
        insertedJob ??
        (
          await db
            .select({ id: jobs.id })
            .from(jobs)
            .where(and(eq(jobs.userId, demoUser.id), eq(jobs.url, seed.url)))
        )[0];

      if (jobRow) {
        await db
          .insert(matchResults)
          .values({
            userId: demoUser.id,
            profileId: profile.id,
            jobId: jobRow.id,
            fitScore: seed.fitScore,
            matchedSkills: seed.matchedSkills,
            missingSkills: seed.missingSkills,
            reason: locale === "en" ? seed.reasonEn : seed.reasonVi,
            applyTips: locale === "en" ? seed.tipsEn : seed.tipsVi,
          })
          .onConflictDoNothing({ target: [matchResults.profileId, matchResults.jobId] });
      }
    }
  }

  return demoUser;
}
