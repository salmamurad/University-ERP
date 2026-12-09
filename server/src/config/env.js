import dotenv from "dotenv";

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  db: {
    connectionString: process.env.DB_CONNECTION_STRING || "",
    server: process.env.DB_SERVER || "localhost",
    port: Number(process.env.DB_PORT || 1433),
    database: process.env.DB_DATABASE || "UniversityERP",
    driver: process.env.DB_DRIVER || "ODBC Driver 17 for SQL Server",
    trustedConnection:
      String(process.env.DB_TRUSTED_CONNECTION || "true").toLowerCase() !==
      "false",
    user: process.env.DB_USER || "",
    password: process.env.DB_PASSWORD || "",
  },
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
};
