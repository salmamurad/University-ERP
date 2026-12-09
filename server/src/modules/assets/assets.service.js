import {
  query,
  queryOne,
  withTransaction,
  txQuery,
  txQueryOne,
} from "../../db/pool.js";
import { AppError } from "../../utils/AppError.js";
import {
  getPagination,
  paged,
  likeSearch,
} from "../../utils/pagination.js";
import { getSort } from "../../utils/sort.js";

const ROOM_SORTS = ["room_id", "room_type", "capacity"];
const EQUIPMENT_SORTS = [
  "equipment_id",
  "name",
  "availability_status",
  "room_id",
];
const ALLOCATION_SORTS = ["alloc_id", "exam_id", "room_id"];

export async function listRooms(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(queryParams, ROOM_SORTS, "room_id");
  const search = likeSearch(queryParams.search);
  const roomType = queryParams.room_type || null;
  const minCapacity = queryParams.min_capacity
    ? Number(queryParams.min_capacity)
    : null;
  const maxCapacity = queryParams.max_capacity
    ? Number(queryParams.max_capacity)
    : null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("r.room_type LIKE @search");
    params.search = search;
  }

  if (roomType) {
    conditions.push("r.room_type = @roomType");
    params.roomType = roomType;
  }

  if (Number.isFinite(minCapacity)) {
    conditions.push("r.capacity >= @minCapacity");
    params.minCapacity = minCapacity;
  }

  if (Number.isFinite(maxCapacity)) {
    conditions.push("r.capacity <= @maxCapacity");
    params.maxCapacity = maxCapacity;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        r.room_id,
        r.room_type,
        r.capacity,
        (SELECT COUNT(*) FROM Equipment eq WHERE eq.room_id = r.room_id) AS equipment_count,
        (SELECT COUNT(*) FROM Room_Allocation ra WHERE ra.room_id = r.room_id) AS allocation_count
     FROM Room r
     ${where}
     ORDER BY r.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total FROM Room r ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getRoom(roomId) {
  const room = await queryOne(
    "SELECT room_id, room_type, capacity FROM Room WHERE room_id = @roomId",
    { roomId }
  );

  if (!room) {
    throw new AppError(404, "Room not found.", "NOT_FOUND");
  }

  const equipment = await query(
    `SELECT equipment_id, room_id, name, availability_status
     FROM Equipment
     WHERE room_id = @roomId
     ORDER BY name`,
    { roomId }
  );

  const allocations = await query(
    `SELECT
        ra.alloc_id,
        ra.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        (SELECT COUNT(*) FROM Exam_Entry ee WHERE ee.exam_id = e.exam_id) AS entry_count
     FROM Room_Allocation ra
     JOIN Exam e ON e.exam_id = ra.exam_id
     JOIN Course c ON c.course_id = e.course_id
     WHERE ra.room_id = @roomId
     ORDER BY e.exam_date DESC, ra.alloc_id DESC`,
    { roomId }
  );

  return { ...room, equipment, allocations };
}

export async function createRoom(data) {
  const rows = await query(
    `INSERT INTO Room (room_type, capacity)
     OUTPUT INSERTED.*
     VALUES (@roomType, @capacity)`,
    { roomType: data.room_type, capacity: data.capacity }
  );

  return rows[0];
}

export async function updateRoom(roomId, data) {
  const existing = await queryOne(
    "SELECT room_id FROM Room WHERE room_id = @roomId",
    { roomId }
  );

  if (!existing) {
    throw new AppError(404, "Room not found.", "NOT_FOUND");
  }

  await query(
    "UPDATE Room SET room_type = @roomType, capacity = @capacity WHERE room_id = @roomId",
    { roomId, roomType: data.room_type, capacity: data.capacity }
  );

  return getRoom(roomId);
}

export async function deleteRoom(roomId) {
  const room = await queryOne("SELECT room_id FROM Room WHERE room_id = @roomId", {
    roomId,
  });

  if (!room) {
    throw new AppError(404, "Room not found.", "NOT_FOUND");
  }

  const counts = await queryOne(
    `SELECT
        (SELECT COUNT(*) FROM Equipment WHERE room_id = @roomId) AS equipment,
        (SELECT COUNT(*) FROM Room_Allocation WHERE room_id = @roomId) AS allocations`,
    { roomId }
  );

  if (Number(counts.equipment) > 0 || Number(counts.allocations) > 0) {
    throw new AppError(
      409,
      "This room cannot be deleted while it has equipment or room allocations.",
      "ROOM_HAS_DEPENDENCIES",
      { room: "Remove the related equipment and room allocations first." }
    );
  }

  await query("DELETE FROM Room WHERE room_id = @roomId", { roomId });
  return { deleted: true };
}

export async function listEquipment(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    EQUIPMENT_SORTS,
    "equipment_id"
  );
  const search = likeSearch(queryParams.search);
  const roomId = queryParams.room_id ? Number(queryParams.room_id) : null;
  const status = queryParams.status || null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(eq.name LIKE @search OR r.room_type LIKE @search)");
    params.search = search;
  }

  if (roomId) {
    conditions.push("eq.room_id = @roomId");
    params.roomId = roomId;
  }

  if (status) {
    conditions.push("eq.availability_status = @status");
    params.status = status;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        eq.equipment_id,
        eq.room_id,
        r.room_type,
        r.capacity,
        eq.name,
        eq.availability_status
     FROM Equipment eq
     JOIN Room r ON r.room_id = eq.room_id
     ${where}
     ORDER BY eq.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Equipment eq
     JOIN Room r ON r.room_id = eq.room_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getEquipment(equipmentId) {
  const equipment = await queryOne(
    `SELECT
        eq.equipment_id,
        eq.room_id,
        r.room_type,
        r.capacity,
        eq.name,
        eq.availability_status
     FROM Equipment eq
     JOIN Room r ON r.room_id = eq.room_id
     WHERE eq.equipment_id = @equipmentId`,
    { equipmentId }
  );

  if (!equipment) {
    throw new AppError(404, "Equipment not found.", "NOT_FOUND");
  }

  return equipment;
}

async function assertRoomExists(roomId) {
  const room = await queryOne(
    "SELECT room_id FROM Room WHERE room_id = @roomId",
    { roomId }
  );

  if (!room) {
    throw new AppError(400, "The selected room does not exist.", "INVALID_ROOM", {
      room_id: "Select a valid room.",
    });
  }
}

export async function createEquipment(data) {
  await assertRoomExists(data.room_id);

  const rows = await query(
    `INSERT INTO Equipment (room_id, name, availability_status)
     OUTPUT INSERTED.equipment_id
     VALUES (@roomId, @name, @status)`,
    {
      roomId: data.room_id,
      name: data.name,
      status: data.availability_status,
    }
  );

  return getEquipment(rows[0].equipment_id);
}

export async function updateEquipment(equipmentId, data) {
  const existing = await queryOne(
    "SELECT equipment_id FROM Equipment WHERE equipment_id = @equipmentId",
    { equipmentId }
  );

  if (!existing) {
    throw new AppError(404, "Equipment not found.", "NOT_FOUND");
  }

  await assertRoomExists(data.room_id);

  await query(
    `UPDATE Equipment
     SET room_id = @roomId,
         name = @name,
         availability_status = @status
     WHERE equipment_id = @equipmentId`,
    {
      equipmentId,
      roomId: data.room_id,
      name: data.name,
      status: data.availability_status,
    }
  );

  return getEquipment(equipmentId);
}

export async function deleteEquipment(equipmentId) {
  const existing = await queryOne(
    "SELECT equipment_id FROM Equipment WHERE equipment_id = @equipmentId",
    { equipmentId }
  );

  if (!existing) {
    throw new AppError(404, "Equipment not found.", "NOT_FOUND");
  }

  await query("DELETE FROM Equipment WHERE equipment_id = @equipmentId", {
    equipmentId,
  });

  return { deleted: true };
}

export async function listAllocations(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    ALLOCATION_SORTS,
    "alloc_id"
  );
  const search = likeSearch(queryParams.search);
  const examId = queryParams.exam_id ? Number(queryParams.exam_id) : null;
  const roomId = queryParams.room_id ? Number(queryParams.room_id) : null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(c.title LIKE @search OR r.room_type LIKE @search)");
    params.search = search;
  }

  if (examId) {
    conditions.push("ra.exam_id = @examId");
    params.examId = examId;
  }

  if (roomId) {
    conditions.push("ra.room_id = @roomId");
    params.roomId = roomId;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        ra.alloc_id,
        ra.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        ra.room_id,
        r.room_type,
        r.capacity,
        (SELECT COUNT(*) FROM Exam_Entry ee WHERE ee.exam_id = e.exam_id) AS entry_count
     FROM Room_Allocation ra
     JOIN Exam e ON e.exam_id = ra.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Room r ON r.room_id = ra.room_id
     ${where}
     ORDER BY ra.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Room_Allocation ra
     JOIN Exam e ON e.exam_id = ra.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Room r ON r.room_id = ra.room_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

async function getAllocation(allocId) {
  const allocation = await queryOne(
    `SELECT
        ra.alloc_id,
        ra.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        ra.room_id,
        r.room_type,
        r.capacity,
        (SELECT COUNT(*) FROM Exam_Entry ee WHERE ee.exam_id = e.exam_id) AS entry_count
     FROM Room_Allocation ra
     JOIN Exam e ON e.exam_id = ra.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Room r ON r.room_id = ra.room_id
     WHERE ra.alloc_id = @allocId`,
    { allocId }
  );

  if (!allocation) {
    throw new AppError(404, "Room allocation not found.", "NOT_FOUND");
  }

  return allocation;
}

export async function createAllocation(data) {
  return withTransaction(async (transaction) => {
    const exam = await txQueryOne(
      transaction,
      "SELECT exam_id FROM Exam WHERE exam_id = @examId",
      { examId: data.exam_id }
    );

    if (!exam) {
      throw new AppError(
        400,
        "The selected exam does not exist.",
        "INVALID_EXAM",
        { exam_id: "Select a valid exam." }
      );
    }

    const room = await txQueryOne(
      transaction,
      "SELECT room_id FROM Room WHERE room_id = @roomId",
      { roomId: data.room_id }
    );

    if (!room) {
      throw new AppError(
        400,
        "The selected room does not exist.",
        "INVALID_ROOM",
        { room_id: "Select a valid room." }
      );
    }

    const duplicate = await txQueryOne(
      transaction,
      `SELECT alloc_id
       FROM Room_Allocation
       WHERE exam_id = @examId AND room_id = @roomId`,
      { examId: data.exam_id, roomId: data.room_id }
    );

    if (duplicate) {
      throw new AppError(
        409,
        "This room is already allocated to this exam.",
        "DUPLICATE_ALLOCATION"
      );
    }

    const rows = await txQuery(
      transaction,
      `INSERT INTO Room_Allocation (exam_id, room_id)
       OUTPUT INSERTED.alloc_id
       VALUES (@examId, @roomId)`,
      { examId: data.exam_id, roomId: data.room_id }
    );

    const summary = await txQueryOne(
      transaction,
      `SELECT
          (SELECT COUNT(*) FROM Exam_Entry WHERE exam_id = @examId) AS entry_count,
          (SELECT ISNULL(SUM(r.capacity), 0)
           FROM Room_Allocation ra
           JOIN Room r ON r.room_id = ra.room_id
           WHERE ra.exam_id = @examId) AS total_capacity`,
      { examId: data.exam_id }
    );

    const entryCount = Number(summary.entry_count);
    const totalCapacity = Number(summary.total_capacity);
    const warning =
      totalCapacity < entryCount
        ? `The total capacity of allocated rooms (${totalCapacity}) is less than the number of exam entries (${entryCount}).`
        : null;

    return {
      allocationId: rows[0].alloc_id,
      warning,
    };
  }).then(async ({ allocationId, warning }) => ({
    allocation: await getAllocation(allocationId),
    warning,
  }));
}

export async function deleteAllocation(allocId) {
  const existing = await queryOne(
    "SELECT alloc_id FROM Room_Allocation WHERE alloc_id = @allocId",
    { allocId }
  );

  if (!existing) {
    throw new AppError(404, "Room allocation not found.", "NOT_FOUND");
  }

  await query("DELETE FROM Room_Allocation WHERE alloc_id = @allocId", {
    allocId,
  });

  return { deleted: true };
}
