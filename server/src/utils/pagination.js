export function getPagination(query, defaultPageSize = 10, maxPageSize = 100) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(
    maxPageSize,
    Math.max(1, Number.parseInt(query.pageSize, 10) || defaultPageSize)
  );

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

export function paged(data, total, page, pageSize) {
  return {
    data,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export function likeSearch(value) {
  if (value === undefined || value === null || value === "") return null;
  return `%${String(value).trim()}%`;
}
