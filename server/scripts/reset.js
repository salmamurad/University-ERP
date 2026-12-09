import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
});

const { getPool, query, sql } = await import("../src/db/pool.js");

/**
 * Deletes every row from the University ERP tables and resets identity
 * counters. Intended for development only and never runs without --yes.
 *
 * Usage:
 *   npm run reset -- --yes
 */

const confirmed =
  process.argv.includes("--yes") ||
  String(process.env.RESET_CONFIRM || "").toLowerCase() === "yes";

if (!confirmed) {
  console.error(
    "Refusing to delete all data. Run `npm run reset -- --yes` to confirm."
  );
  process.exit(1);
}

const deleteOrder = [
  "Academic_Record",
  "Exam_Result",
  "Exam_Entry",
  "Room_Allocation",
  "Exam_Invigilator",
  "Equipment",
  "Room",
  "Invigilator",
  "Exam",
  "Course_Registration",
  "Student",
  "Course",
  "Admission_Document",
  "Application",
];

const identityTables = [
  "Admission_Document",
  "Application",
  "Student",
  "Course",
  "Course_Registration",
  "Exam",
  "Exam_Entry",
  "Exam_Result",
  "Invigilator",
  "Room",
  "Equipment",
  "Room_Allocation",
  "Academic_Record",
];

await getPool();

for (const table of deleteOrder) {
  await query(`DELETE FROM ${table};`);
  console.log(`Cleared ${table}`);
}

for (const table of identityTables) {
  await query(`DBCC CHECKIDENT ('${table}', RESEED, 0) WITH NO_INFOMSGS;`);
}

console.log("All demo data removed and identity counters reset.");
await sql.close();
