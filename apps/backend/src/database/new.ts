import { readdir, writeFile } from "node:fs/promises";
const name = process.argv[2];
if (!name || !/^[a-z][a-z0-9_]*$/.test(name))
  throw Error("Use a snake_case migration name");
const dir = new URL("../../migrations/", import.meta.url);
const last = Math.max(
  0,
  ...(await readdir(dir))
    .filter((f) => f.endsWith(".sql"))
    .map((f) => parseInt(f, 10)),
);
if (!Number.isFinite(last) || last >= 999)
  throw Error("Expected three-digit migration numbers");
const filename = `${String(last + 1).padStart(3, "0")}_${name}.sql`;
await writeFile(
  new URL(filename, dir),
  "-- Write up SQL here\n\n---- create above / drop below ----\n\n-- Write down SQL here, or remove the separator for irreversible changes\n",
  { flag: "wx" },
);
console.log(filename);
