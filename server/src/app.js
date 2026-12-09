import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { queryOne } from "./db/pool.js";
import { asyncHandler } from "./utils/asyncHandler.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import dashboardRoutes from "./modules/dashboard/dashboard.routes.js";
import admissionsRoutes from "./modules/admissions/admissions.routes.js";
import studentsRoutes from "./modules/students/students.routes.js";
import examinationsRoutes from "./modules/examinations/examinations.routes.js";
import assetsRoutes from "./modules/assets/assets.routes.js";

const app = express();

app.use(
  cors({
    origin: env.clientOrigin,
  })
);
app.use(express.json({ limit: "1mb" }));

app.get(
  "/api/health",
  asyncHandler(async (req, res) => {
    const database = await queryOne(
      "SELECT DB_NAME() AS database_name, SUSER_SNAME() AS login_name"
    );

    res.json({
      data: {
        status: "ok",
        database: database.database_name,
        login: database.login_name,
      },
    });
  })
);

app.use("/api/dashboard", dashboardRoutes);
app.use("/api", admissionsRoutes);
app.use("/api", studentsRoutes);
app.use("/api", examinationsRoutes);
app.use("/api", assetsRoutes);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../../client/dist");

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
