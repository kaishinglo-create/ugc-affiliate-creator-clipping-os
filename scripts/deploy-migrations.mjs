import { spawn } from "node:child_process";

function boundedInteger(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Invalid migration setting: ${name}`);
  }
  return value;
}
const attempts = boundedInteger("MIGRATION_RETRY_ATTEMPTS", 6, 1, 20);
const delayMs = boundedInteger("MIGRATION_RETRY_DELAY_MS", 15000, 0, 120000);

function runMigration() {
  return new Promise((resolve) => {
    const child = spawn("npx", ["--no-install", "prisma", "migrate", "deploy"], {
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
