export class AppError extends Error {
  constructor(status, message, code = "ERROR", fields) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
