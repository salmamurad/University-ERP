import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";
import { mapSqlError } from "../utils/sqlErrors.js";

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      message: "The requested endpoint was not found.",
      code: "NOT_FOUND",
    },
  });
}

export function errorHandler(error, req, res, next) {
  let normalized = error;

  if (error instanceof ZodError) {
    const fields = {};

    for (const issue of error.issues) {
      const key = issue.path.length ? issue.path.join(".") : "form";
      if (!fields[key]) fields[key] = issue.message;
    }

    normalized = new AppError(
      400,
      "Please correct the highlighted fields.",
      "VALIDATION_ERROR",
      fields
    );
  } else {
    normalized = mapSqlError(error);
  }

  if (!(normalized instanceof AppError)) {
    console.error("[UNHANDLED]", error);
    normalized = new AppError(
      500,
      "An unexpected server error occurred.",
      "INTERNAL_ERROR"
    );
  }

  const body = {
    error: {
      message: normalized.message,
      code: normalized.code,
    },
  };

  if (normalized.fields) body.error.fields = normalized.fields;

  res.status(normalized.status).json(body);
}
