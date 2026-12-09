/**
 * Lightweight API smoke test for a running backend.
 *
 * Usage (backend must be running on http://localhost:5000):
 *   npm run smoke
 *
 * Set API_BASE to test another host, for example:
 *   $env:API_BASE = "http://localhost:5000/api"; npm run smoke
 */

const BASE = process.env.API_BASE || "http://localhost:5000/api";
const results = [];

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  const label = ok ? "PASS" : "FAIL";
  console.log(`[${label}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(method, path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  return { status: response.status, payload };
}

async function check(name, method, path, expectedStatus, validate, body) {
  try {
    const { status, payload } = await request(method, path, body);
    const okStatus = status === expectedStatus;
    const okShape = validate ? validate(payload, status) : true;
    record(
      name,
      okStatus && okShape,
      okStatus ? "" : `expected ${expectedStatus}, received ${status}`
    );
    return payload;
  } catch (error) {
    record(name, false, error.message);
    return null;
  }
}

async function main() {
  const health = await check(
    "Health check",
    "GET",
    "/health",
    200,
    (payload) => payload?.data?.status === "ok",
    undefined
  );
  if (!health) {
    throw new Error("The API is not reachable. Start it with `npm run dev`.");
  }

  const listEndpoints = [
    "/applications",
    "/admission-documents",
    "/students",
    "/courses",
    "/course-registrations",
    "/academic-records",
    "/exams",
    "/exam-entries",
    "/exam-results",
    "/invigilators",
    "/rooms",
    "/equipment",
    "/room-allocations",
  ];

  for (const endpoint of listEndpoints) {
    await check(
      `List ${endpoint}`,
      "GET",
      `${endpoint}?page=1&pageSize=5`,
      200,
      (payload) =>
        Array.isArray(payload?.data) &&
        typeof payload?.meta?.total === "number"
    );
  }

  await check(
    "Dashboard returns statistics",
    "GET",
    "/dashboard",
    200,
    (payload) =>
      Boolean(payload?.data?.counts) &&
      Array.isArray(payload?.data?.charts?.applications_by_status)
  );

  await check(
    "Validation rejects an empty applicant",
    "POST",
    "/applications",
    400,
    (payload) => Boolean(payload?.error)
  );

  const created = await check(
    "Create a temporary application",
    "POST",
    "/applications",
    201,
    (payload) => Number.isInteger(payload?.data?.application_id),
    { applicant_name: "Smoke Test Applicant", status: "Submitted" }
  );

  if (created?.data?.application_id) {
    const id = created.data.application_id;

    await check(
      "Temporary application appears in the list",
      "GET",
      `/applications?search=${encodeURIComponent("Smoke Test")}&page=1&pageSize=5`,
      200,
      (payload) => payload.data.some((row) => row.application_id === id)
    );

    await check(
      "Delete the temporary application",
      "DELETE",
      `/applications/${id}`,
      204
    );

    await check(
      "Deleted application is no longer found",
      "GET",
      `/applications/${id}`,
      404
    );
  }

  const failed = results.filter((result) => !result.ok);
  console.log(
    `\n${results.length - failed.length}/${results.length} checks passed.`
  );

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
