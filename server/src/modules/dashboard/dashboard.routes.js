import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getDashboard } from "./dashboard.service.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ data: await getDashboard() });
  })
);

export default router;
