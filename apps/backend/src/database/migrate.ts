import { Pool } from "pg";
import { config } from "../config.js";
import { migrate } from "./migrations.js";

const direction = process.argv[2] ?? "up";
if (direction !== "up" && direction !== "down")
  throw new Error("Expected up or down");
const db = new Pool({ connectionString: config.DATABASE_URL });
try {
  const files = await migrate(db, direction);
  console.log(
    files.length ? `${direction}: ${files.join(", ")}` : "Nothing to migrate",
  );
} finally {
  await db.end();
}
