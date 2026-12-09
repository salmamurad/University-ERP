import sql from "mssql/msnodesqlv8.js";
import { env } from "../config/env.js";

function buildConnectionString() {
  const parts = [
    `Driver={${env.db.driver}}`,
    `Server=${env.db.server}`,
    `Database=${env.db.database}`,
    "TrustServerCertificate=Yes",
  ];

  if (env.db.trustedConnection) {
    parts.push("Trusted_Connection=Yes");
  } else {
    parts.push(`UID=${env.db.user}`);
    parts.push(`PWD={${env.db.password}}`);
  }

  return parts.join(";");
}

const connectionString =
  env.db.connectionString.trim() || buildConnectionString();

const config = {
  connectionString,
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let poolPromise;

export function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .catch((error) => {
        poolPromise = undefined;
        throw error;
      });
  }

  return poolPromise;
}

function bindParams(request, params = {}) {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;

    if (value === null) {
      request.input(key, sql.NVarChar(4000), null);
    } else if (typeof value === "number") {
      if (Number.isInteger(value)) request.input(key, sql.Int, value);
      else request.input(key, sql.Decimal(10, 2), value);
    } else if (typeof value === "boolean") {
      request.input(key, sql.Bit, value);
    } else if (value instanceof Date) {
      request.input(key, sql.DateTime2, value);
    } else {
      request.input(key, sql.NVarChar(4000), String(value));
    }
  }
}

export async function query(text, params = {}) {
  const pool = await getPool();
  const request = pool.request();
  bindParams(request, params);
  const result = await request.query(text);
  return result.recordset;
}

export async function queryOne(text, params = {}) {
  const rows = await query(text, params);
  return rows[0] ?? null;
}

export async function withTransaction(callback) {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);

  await transaction.begin();

  try {
    const result = await callback(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {
      // Ignore rollback failure; the original error is more useful.
    }
    throw error;
  }
}

export async function txQuery(transaction, text, params = {}) {
  const request = new sql.Request(transaction);
  bindParams(request, params);
  const result = await request.query(text);
  return result.recordset;
}

export async function txQueryOne(transaction, text, params = {}) {
  const rows = await txQuery(transaction, text, params);
  return rows[0] ?? null;
}

export { sql };
