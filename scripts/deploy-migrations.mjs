import { spawn } from "node:child_process";

const attempts = Number(process.env.MIGRATION_RETRY_ATTEMPTS || 6);
const delayMs = Number(process.env.MIGRATION_RETRY_DELAY_MS || 15000);

function runMigration() {
  return new Promise((resolve) => {
    const child = spawn("npx", ["prisma", "migrate", "deploy"], {
      stdio: "inherit",
      shell: false,
      env: process.env,
    });
    child.on("close", (code) => resolve(code ?? 1));
    child.on("error", () => resolve(1));
  });
}

for (let attempt = 1; attempt <= attempts; attempt += 1) {
  const code = await runMigration();
  if (code === 0) process.exit(0);
  if (attempt < attempts) {
    console.warn("Database migration attempt " + attempt + "/" + attempts + " failed; retrying in " + delayMs + "ms.");
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}

console.error("Database migrations failed after " + attempts + " attempts.");
process.exit(1);
