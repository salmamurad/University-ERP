import { AppError } from "./AppError.js";

export function mapSqlError(error) {
  if (error instanceof AppError) return error;

  const number = error.number || error.originalError?.number;

  if (number === 2627 || number === 2601) {
    return new AppError(
      409,
      "This record already exists. Duplicate values are not allowed.",
      "DUPLICATE_RECORD"
    );
  }

  if (number === 547) {
    return new AppError(
      409,
      "This operation conflicts with related records. Remove or reassign the related records first.",
      "DEPENDENCY_CONFLICT"
    );
  }

  if (number === 515) {
    return new AppError(400, "A required value is missing.", "REQUIRED_VALUE");
  }

  if (number === 245 || number === 8114 || number === 241) {
    return new AppError(
      400,
      "One of the supplied values has an invalid format.",
      "INVALID_FORMAT"
    );
  }

  return error;
}
