import { z } from "zod";

// Data B — Profile ứng viên (hợp đồng giữa CV parse, matching, và UI)

export const skillSchema = z.object({
  name: z.string(),
  years: z.number().nullable().default(null),
});

export const experienceSchema = z.object({
  title: z.string(),
  company: z.string().default(""),
  start: z.string().default(""), // "2021-03" hoặc "2021"
  end: z.string().default(""), // "" = hiện tại
  highlights: z.array(z.string()).default([]),
});

export const educationSchema = z.object({
  school: z.string(),
  degree: z.string().default(""),
  field: z.string().default(""),
  year: z.string().default(""),
});

export const profileSchema = z.object({
  skills: z.array(skillSchema).default([]),
  experience: z.array(experienceSchema).default([]),
  education: z.array(educationSchema).default([]),
  languages: z.array(z.string()).default([]),
  desiredSalary: z.string().default(""),
});

export type Profile = z.infer<typeof profileSchema>;
