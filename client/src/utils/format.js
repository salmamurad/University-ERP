export function formatDate(value) {
  if (!value) return "—";

  // Date-only values (e.g. "2026-12-22" or a UTC-midnight timestamp) must keep
  // the same calendar day regardless of the viewer's timezone.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [year, month, day] = value.slice(0, 10).split("-").map(Number);
    const localDate = new Date(year, month - 1, day);
    if (!Number.isNaN(localDate.getTime())) {
      return localDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Number(value) || 0);
}

export function roomLabel(room) {
  if (!room) return "—";
  const parts = [`Room #${room.room_id}`];
  if (room.room_type) parts.push(room.room_type);
  if (room.capacity !== undefined && room.capacity !== null) {
    parts.push(`capacity ${room.capacity}`);
  }
  return parts.join(" — ");
}

export function courseLabel(course) {
  if (!course) return "—";
  const title = course.course_title || course.title || `Course #${course.course_id}`;
  return course.course_id ? `${title} (#${course.course_id})` : title;
}
