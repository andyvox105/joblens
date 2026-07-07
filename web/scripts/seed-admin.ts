import { config } from "dotenv";
config({ path: ".env.local" });

import { getDb } from "@/lib/db";
import { users, jobConfigs, jobs, profiles, matchResults } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth";
import { eq, isNull } from "drizzle-orm";

async function main() {
  const db = getDb();

  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "changeme";

  let [admin] = await db.select().from(users).where(eq(users.username, username));
  if (!admin) {
    const passwordHash = await hashPassword(password);
    [admin] = await db.insert(users).values({ username, passwordHash }).returning();
    console.log(
      `Created default admin user '${username}' — set ADMIN_PASSWORD before running this in a shared environment, or change the password after first login (password: '${password}').`
    );
  } else {
    console.log(`Admin user '${username}' already exists (id=${admin.id}).`);
  }

  const tables = [
    { name: "job_configs", table: jobConfigs },
    { name: "jobs", table: jobs },
    { name: "profiles", table: profiles },
    { name: "match_results", table: matchResults },
  ] as const;

  for (const { name, table } of tables) {
    const result = await db
      .update(table)
      .set({ userId: admin.id })
      .where(isNull(table.userId))
      .returning({ id: table.id });
    console.log(`Backfilled ${result.length} row(s) in ${name}`);
  }

  console.log("Done.");
  process.exit(0);
}

main();
