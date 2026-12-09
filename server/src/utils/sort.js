export function getSort(query, allowedColumns, defaultColumn, defaultDir = "desc") {
  const sortBy = allowedColumns.includes(query.sortBy)
    ? query.sortBy
    : defaultColumn;

  const sortDir =
    String(query.sortDir || defaultDir).toLowerCase() === "asc"
      ? "ASC"
      : "DESC";

  return { sortBy, sortDir };
}
