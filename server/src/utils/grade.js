import { AppError } from "./AppError.js";
import { GRADE_SCALE } from "../config/constants.js";

export function validateScore(score) {
  const value = Number(score);

  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new AppError(
      400,
      "Score must be a number between 0 and 100.",
      "INVALID_SCORE",
      { score: "Score must be between 0 and 100." }
    );
  }

  return Math.round(value * 100) / 100;
}

export function gradeForScore(score) {
  const value = Number(score);
  const match = GRADE_SCALE.find((entry) => value >= entry.min);
  return match ? match.grade : "F";
}
