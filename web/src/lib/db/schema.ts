import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
  vector,
  check,
  unique,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ── Auth ──────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Config cào job ────────────────────────────────────────────────────────
export const jobConfigs = pgTable("job_configs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  keywords: text("keywords").notNull(),
  location: text("location").default(""),
  level: text("level").default(""),
  jobType: text("job_type").default(""),
  source: text("source").default(""),
  maxResults: integer("max_results").default(50),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Data A — Job đã chuẩn hóa ─────────────────────────────────────────────
export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    configId: integer("config_id").references(() => jobConfigs.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    company: text("company").default(""),
    description: text("description").default(""),
    requiredSkills: text("required_skills").array().default(sql`'{}'::text[]`),
    salary: text("salary").default(""),
    // Unique theo (user, url): hai user cào trúng cùng một job đều giữ được bản
    // ghi riêng gắn đúng config của mình — unique toàn cục làm user sau bị mất job.
    url: text("url").notNull(),
    postedDate: timestamp("posted_date", { withTimezone: true }),
    embedding: vector("embedding", { dimensions: 768 }),
    scrapedAt: timestamp("scraped_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("jobs_user_url_unique").on(table.userId, table.url),
    index("jobs_embedding_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
  ]
);

// ── Data B — Profile ứng viên ─────────────────────────────────────────────
export const profiles = pgTable(
  "profiles",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    sourceFilename: text("source_filename").default(""),
    skills: jsonb("skills").default([]), // [{ name, years }]
    experience: jsonb("experience").default([]), // [{ title, company, start, end, highlights[] }]
    education: jsonb("education").default([]), // [{ school, degree, field, year }]
    languages: text("languages").array().default(sql`'{}'::text[]`),
    desiredSalary: text("desired_salary").default(""),
    embedding: vector("embedding", { dimensions: 768 }),
    suggestedSearches: jsonb("suggested_searches").default([]), // [{ keywords, location }] — cache của gợi ý AI gần nhất
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("profiles_embedding_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
  ]
);

// ── Match result ──────────────────────────────────────────────────────────
export const matchResults = pgTable(
  "match_results",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    jobId: integer("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    fitScore: integer("fit_score").notNull(),
    matchedSkills: text("matched_skills").array().default(sql`'{}'::text[]`),
    missingSkills: text("missing_skills").array().default(sql`'{}'::text[]`),
    reason: text("reason").default(""),
    applyTips: text("apply_tips").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("match_results_profile_job_unique").on(table.profileId, table.jobId),
    check("fit_score_range", sql`${table.fitScore} BETWEEN 0 AND 100`),
  ]
);
