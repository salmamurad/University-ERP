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
import { gradeForScore, validateScore } from "../../utils/grade.js";

const EXAM_SORTS = ["exam_id", "exam_date", "course_id"];
const ENTRY_SORTS = ["entry_id", "exam_id", "student_id"];
const RESULT_SORTS = ["result_id", "score", "entry_id"];
const INVIGILATOR_SORTS = ["invigilator_id", "name"];

export async function listExams(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(queryParams, EXAM_SORTS, "exam_id");
  const search = likeSearch(queryParams.search);
  const courseId = queryParams.course_id
    ? Number(queryParams.course_id)
    : null;
  const dateFrom = queryParams.date_from || null;
  const dateTo = queryParams.date_to || null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("c.title LIKE @search");
    params.search = search;
  }

  if (courseId) {
    conditions.push("e.course_id = @courseId");
    params.courseId = courseId;
  }

  if (dateFrom) {
    conditions.push("e.exam_date >= @dateFrom");
    params.dateFrom = dateFrom;
  }

  if (dateTo) {
    conditions.push("e.exam_date <= @dateTo");
    params.dateTo = dateTo;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        e.exam_id,
        e.course_id,
        c.title AS course_title,
        c.credits,
        e.exam_date,
        (SELECT COUNT(*) FROM Exam_Entry ee WHERE ee.exam_id = e.exam_id) AS entry_count,
        (SELECT COUNT(*) FROM Exam_Invigilator ei WHERE ei.exam_id = e.exam_id) AS invigilator_count,
        (SELECT COUNT(*) FROM Room_Allocation ra WHERE ra.exam_id = e.exam_id) AS room_count,
        (SELECT COUNT(*) FROM Exam_Result r
          JOIN Exam_Entry ee2 ON ee2.entry_id = r.entry_id
          WHERE ee2.exam_id = e.exam_id) AS result_count
     FROM Exam e
     JOIN Course c ON c.course_id = e.course_id
     ${where}
     ORDER BY e.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Exam e
     JOIN Course c ON c.course_id = e.course_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getExam(examId) {
  const exam = await queryOne(
    `SELECT
        e.exam_id,
        e.course_id,
        c.title AS course_title,
        c.credits,
        e.exam_date
     FROM Exam e
     JOIN Course c ON c.course_id = e.course_id
     WHERE e.exam_id = @examId`,
    { examId }
  );

  if (!exam) {
    throw new AppError(404, "Exam not found.", "NOT_FOUND");
  }

  const entries = await query(
    `SELECT
        ee.entry_id,
        ee.exam_id,
        ee.student_id,
        s.name AS student_name,
        r.result_id,
        r.score,
        ar.record_id,
        ar.final_grade
     FROM Exam_Entry ee
     JOIN Student s ON s.student_id = ee.student_id
     LEFT JOIN Exam_Result r ON r.entry_id = ee.entry_id
     LEFT JOIN Academic_Record ar ON ar.result_id = r.result_id
     WHERE ee.exam_id = @examId
     ORDER BY s.name`,
    { examId }
  );

  const invigilators = await query(
    `SELECT i.invigilator_id, i.name
     FROM Exam_Invigilator ei
     JOIN Invigilator i ON i.invigilator_id = ei.invigilator_id
     WHERE ei.exam_id = @examId
     ORDER BY i.name`,
    { examId }
  );

  const rooms = await query(
    `SELECT
        ra.alloc_id,
        ra.room_id,
        r.room_type,
        r.capacity,
        (SELECT COUNT(*) FROM Equipment eq WHERE eq.room_id = r.room_id) AS equipment_count
     FROM Room_Allocation ra
     JOIN Room r ON r.room_id = ra.room_id
     WHERE ra.exam_id = @examId
     ORDER BY r.room_type, r.room_id`,
    { examId }
  );

  const entryCount = entries.length;
  const totalCapacity = rooms.reduce(
    (sum, room) => sum + (Number(room.capacity) || 0),
    0
  );
  const capacityOk = totalCapacity >= entryCount;

  return {
    ...exam,
    entries,
    invigilators,
    rooms,
    capacity_summary: {
      entry_count: entryCount,
      total_capacity: totalCapacity,
      capacity_ok: capacityOk,
    },
  };
}

export async function createExam(data) {
  const course = await queryOne(
    "SELECT course_id FROM Course WHERE course_id = @courseId",
    { courseId: data.course_id }
  );

  if (!course) {
    throw new AppError(
      400,
      "The selected course does not exist.",
      "INVALID_COURSE",
      { course_id: "Select a valid course." }
    );
  }

  const rows = await query(
    `INSERT INTO Exam (course_id, exam_date)
     OUTPUT INSERTED.exam_id
     VALUES (@courseId, @examDate)`,
    { courseId: data.course_id, examDate: data.exam_date }
  );

  return getExam(rows[0].exam_id);
}

export async function updateExam(examId, data) {
  const existing = await queryOne(
    "SELECT exam_id FROM Exam WHERE exam_id = @examId",
    { examId }
  );

  if (!existing) {
    throw new AppError(404, "Exam not found.", "NOT_FOUND");
  }

  const course = await queryOne(
    "SELECT course_id FROM Course WHERE course_id = @courseId",
    { courseId: data.course_id }
  );

  if (!course) {
    throw new AppError(
      400,
      "The selected course does not exist.",
      "INVALID_COURSE",
      { course_id: "Select a valid course." }
    );
  }

  await query(
    "UPDATE Exam SET course_id = @courseId, exam_date = @examDate WHERE exam_id = @examId",
    { examId, courseId: data.course_id, examDate: data.exam_date }
  );

  return getExam(examId);
}

export async function deleteExam(examId) {
  const exam = await queryOne("SELECT exam_id FROM Exam WHERE exam_id = @examId", {
    examId,
  });

  if (!exam) {
    throw new AppError(404, "Exam not found.", "NOT_FOUND");
  }

  const counts = await queryOne(
    `SELECT
        (SELECT COUNT(*) FROM Exam_Entry WHERE exam_id = @examId) AS entries,
        (SELECT COUNT(*) FROM Exam_Invigilator WHERE exam_id = @examId) AS invigilators,
        (SELECT COUNT(*) FROM Room_Allocation WHERE exam_id = @examId) AS rooms`,
    { examId }
  );

  if (
    Number(counts.entries) > 0 ||
    Number(counts.invigilators) > 0 ||
    Number(counts.rooms) > 0
  ) {
    throw new AppError(
      409,
      "This exam cannot be deleted while it has entries, invigilators, or room allocations.",
      "EXAM_HAS_DEPENDENCIES",
      {
        exam: "Remove the related entries, invigilator assignments, and room allocations first.",
      }
    );
  }

  await query("DELETE FROM Exam WHERE exam_id = @examId", { examId });
  return { deleted: true };
}

export async function listEntries(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(queryParams, ENTRY_SORTS, "entry_id");
  const search = likeSearch(queryParams.search);
  const examId = queryParams.exam_id ? Number(queryParams.exam_id) : null;
  const studentId = queryParams.student_id
    ? Number(queryParams.student_id)
    : null;

  let hasResult = null;
  if (queryParams.hasResult === "true") hasResult = 1;
  if (queryParams.hasResult === "false") hasResult = 0;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(s.name LIKE @search OR c.title LIKE @search)");
    params.search = search;
  }

  if (examId) {
    conditions.push("ee.exam_id = @examId");
    params.examId = examId;
  }

  if (studentId) {
    conditions.push("ee.student_id = @studentId");
    params.studentId = studentId;
  }

  if (hasResult === 1) conditions.push("r.result_id IS NOT NULL");
  if (hasResult === 0) conditions.push("r.result_id IS NULL");

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        ee.entry_id,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        ee.student_id,
        s.name AS student_name,
        r.result_id,
        r.score,
        ar.final_grade
     FROM Exam_Entry ee
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Student s ON s.student_id = ee.student_id
     LEFT JOIN Exam_Result r ON r.entry_id = ee.entry_id
     LEFT JOIN Academic_Record ar ON ar.result_id = r.result_id
     ${where}
     ORDER BY ee.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Exam_Entry ee
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Student s ON s.student_id = ee.student_id
     LEFT JOIN Exam_Result r ON r.entry_id = ee.entry_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

async function getEntry(entryId) {
  const entry = await queryOne(
    `SELECT
        ee.entry_id,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        ee.student_id,
        s.name AS student_name,
        r.result_id,
        r.score,
        ar.final_grade
     FROM Exam_Entry ee
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Student s ON s.student_id = ee.student_id
     LEFT JOIN Exam_Result r ON r.entry_id = ee.entry_id
     LEFT JOIN Academic_Record ar ON ar.result_id = r.result_id
     WHERE ee.entry_id = @entryId`,
    { entryId }
  );

  if (!entry) {
    throw new AppError(404, "Exam entry not found.", "NOT_FOUND");
  }

  return entry;
}

export async function createEntry(data) {
  return withTransaction(async (transaction) => {
    const exam = await txQueryOne(
      transaction,
      "SELECT exam_id, course_id FROM Exam WHERE exam_id = @examId",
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

    const student = await txQueryOne(
      transaction,
      "SELECT student_id FROM Student WHERE student_id = @studentId",
      { studentId: data.student_id }
    );

    if (!student) {
      throw new AppError(
        400,
        "The selected student does not exist.",
        "INVALID_STUDENT",
        { student_id: "Select a valid student." }
      );
    }

    const duplicate = await txQueryOne(
      transaction,
      `SELECT entry_id
       FROM Exam_Entry
       WHERE exam_id = @examId AND student_id = @studentId`,
      { examId: data.exam_id, studentId: data.student_id }
    );

    if (duplicate) {
      throw new AppError(
        409,
        "This student is already entered for this exam.",
        "DUPLICATE_ENTRY"
      );
    }

    const rows = await txQuery(
      transaction,
      `INSERT INTO Exam_Entry (exam_id, student_id)
       OUTPUT INSERTED.entry_id
       VALUES (@examId, @studentId)`,
      { examId: data.exam_id, studentId: data.student_id }
    );

    const registration = await txQueryOne(
      transaction,
      `SELECT TOP 1 cr.reg_id
       FROM Course_Registration cr
       WHERE cr.student_id = @studentId
         AND cr.course_id = @courseId`,
      { studentId: data.student_id, courseId: exam.course_id }
    );

    return {
      entryId: rows[0].entry_id,
      warning: registration
        ? null
        : "This student is not registered in the exam's course. The entry was saved, but please verify the course registration.",
    };
  }).then(async ({ entryId, warning }) => ({
    entry: await getEntry(entryId),
    warning,
  }));
}

export async function deleteEntry(entryId) {
  const entry = await queryOne(
    "SELECT entry_id FROM Exam_Entry WHERE entry_id = @entryId",
    { entryId }
  );

  if (!entry) {
    throw new AppError(404, "Exam entry not found.", "NOT_FOUND");
  }

  const result = await queryOne(
    "SELECT result_id FROM Exam_Result WHERE entry_id = @entryId",
    { entryId }
  );

  if (result) {
    throw new AppError(
      409,
      "This entry has a recorded result. Delete the result first.",
      "ENTRY_HAS_RESULT"
    );
  }

  await query("DELETE FROM Exam_Entry WHERE entry_id = @entryId", { entryId });
  return { deleted: true };
}

export async function listResults(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(queryParams, RESULT_SORTS, "result_id");
  const search = likeSearch(queryParams.search);
  const examId = queryParams.exam_id ? Number(queryParams.exam_id) : null;
  const studentId = queryParams.student_id
    ? Number(queryParams.student_id)
    : null;
  const minScore = queryParams.min_score
    ? Number(queryParams.min_score)
    : null;
  const maxScore = queryParams.max_score
    ? Number(queryParams.max_score)
    : null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(s.name LIKE @search OR c.title LIKE @search)");
    params.search = search;
  }

  if (examId) {
    conditions.push("ee.exam_id = @examId");
    params.examId = examId;
  }

  if (studentId) {
    conditions.push("ee.student_id = @studentId");
    params.studentId = studentId;
  }

  if (Number.isFinite(minScore)) {
    conditions.push("r.score >= @minScore");
    params.minScore = minScore;
  }

  if (Number.isFinite(maxScore)) {
    conditions.push("r.score <= @maxScore");
    params.maxScore = maxScore;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        r.result_id,
        r.entry_id,
        r.score,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        ee.student_id,
        s.name AS student_name,
        ar.record_id,
        ar.final_grade
     FROM Exam_Result r
     JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Student s ON s.student_id = ee.student_id
     LEFT JOIN Academic_Record ar ON ar.result_id = r.result_id
     ${where}
     ORDER BY r.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Exam_Result r
     JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Student s ON s.student_id = ee.student_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

async function getResult(resultId) {
  const result = await queryOne(
    `SELECT
        r.result_id,
        r.entry_id,
        r.score,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        ee.student_id,
        s.name AS student_name,
        ar.record_id,
        ar.final_grade
     FROM Exam_Result r
     JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     JOIN Student s ON s.student_id = ee.student_id
     LEFT JOIN Academic_Record ar ON ar.result_id = r.result_id
     WHERE r.result_id = @resultId`,
    { resultId }
  );

  if (!result) {
    throw new AppError(404, "Exam result not found.", "NOT_FOUND");
  }

  return result;
}

export async function createResult(data) {
  const score = validateScore(data.score);
  const grade = gradeForScore(score);

  return withTransaction(async (transaction) => {
    const entry = await txQueryOne(
      transaction,
      `SELECT entry_id, exam_id, student_id
       FROM Exam_Entry
       WHERE entry_id = @entryId`,
      { entryId: data.entry_id }
    );

    if (!entry) {
      throw new AppError(
        400,
        "The selected exam entry does not exist.",
        "INVALID_ENTRY",
        { entry_id: "Select a valid exam entry." }
      );
    }

    const existing = await txQueryOne(
      transaction,
      "SELECT result_id FROM Exam_Result WHERE entry_id = @entryId",
      { entryId: data.entry_id }
    );

    if (existing) {
      throw new AppError(
        409,
        "A result already exists for this exam entry.",
        "DUPLICATE_RESULT"
      );
    }

    const rows = await txQuery(
      transaction,
      `INSERT INTO Exam_Result (entry_id, score)
       OUTPUT INSERTED.result_id
       VALUES (@entryId, @score)`,
      { entryId: data.entry_id, score }
    );

    await txQuery(
      transaction,
      `INSERT INTO Academic_Record (student_id, result_id, final_grade)
       VALUES (@studentId, @resultId, @finalGrade)`,
      {
        studentId: entry.student_id,
        resultId: rows[0].result_id,
        finalGrade: grade,
      }
    );

    return rows[0].result_id;
  }).then((resultId) => getResult(resultId));
}

export async function updateResult(resultId, data) {
  const score = validateScore(data.score);
  const grade = gradeForScore(score);

  return withTransaction(async (transaction) => {
    const result = await txQueryOne(
      transaction,
      `SELECT r.result_id, ee.student_id
       FROM Exam_Result r
       JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
       WHERE r.result_id = @resultId`,
      { resultId }
    );

    if (!result) {
      throw new AppError(404, "Exam result not found.", "NOT_FOUND");
    }

    await txQuery(
      transaction,
      "UPDATE Exam_Result SET score = @score WHERE result_id = @resultId",
      { resultId, score }
    );

    const academicRecord = await txQueryOne(
      transaction,
      `SELECT record_id, student_id
       FROM Academic_Record
       WHERE result_id = @resultId`,
      { resultId }
    );

    if (academicRecord) {
      if (Number(academicRecord.student_id) !== Number(result.student_id)) {
        throw new AppError(
          409,
          "Data integrity error: the academic record is linked to a different student than the exam entry.",
          "ACADEMIC_RECORD_MISMATCH",
          {
            academic_record:
              "Correct the inconsistent academic record before updating the score.",
          }
        );
      }

      await txQuery(
        transaction,
        `UPDATE Academic_Record
         SET final_grade = @finalGrade
         WHERE record_id = @recordId`,
        { recordId: academicRecord.record_id, finalGrade: grade }
      );
    } else {
      await txQuery(
        transaction,
        `INSERT INTO Academic_Record (student_id, result_id, final_grade)
         VALUES (@studentId, @resultId, @finalGrade)`,
        {
          studentId: result.student_id,
          resultId,
          finalGrade: grade,
        }
      );
    }

    return resultId;
  }).then((id) => getResult(id));
}

export async function deleteResult(resultId) {
  return withTransaction(async (transaction) => {
    const result = await txQueryOne(
      transaction,
      "SELECT result_id FROM Exam_Result WHERE result_id = @resultId",
      { resultId }
    );

    if (!result) {
      throw new AppError(404, "Exam result not found.", "NOT_FOUND");
    }

    await txQuery(
      transaction,
      "DELETE FROM Academic_Record WHERE result_id = @resultId",
      { resultId }
    );

    await txQuery(
      transaction,
      "DELETE FROM Exam_Result WHERE result_id = @resultId",
      { resultId }
    );

    return { deleted: true };
  });
}

export async function listInvigilators(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    INVIGILATOR_SORTS,
    "invigilator_id"
  );
  const search = likeSearch(queryParams.search);
  const examId = queryParams.exam_id ? Number(queryParams.exam_id) : null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("i.name LIKE @search");
    params.search = search;
  }

  if (examId) {
    conditions.push(
      "EXISTS (SELECT 1 FROM Exam_Invigilator ei2 WHERE ei2.invigilator_id = i.invigilator_id AND ei2.exam_id = @examId)"
    );
    params.examId = examId;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        i.invigilator_id,
        i.name,
        (SELECT COUNT(*) FROM Exam_Invigilator ei WHERE ei.invigilator_id = i.invigilator_id) AS exam_count
     FROM Invigilator i
     ${where}
     ORDER BY i.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total FROM Invigilator i ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getInvigilator(invigilatorId) {
  const invigilator = await queryOne(
    "SELECT invigilator_id, name FROM Invigilator WHERE invigilator_id = @invigilatorId",
    { invigilatorId }
  );

  if (!invigilator) {
    throw new AppError(404, "Invigilator not found.", "NOT_FOUND");
  }

  const exams = await query(
    `SELECT
        e.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        (SELECT COUNT(*) FROM Exam_Entry ee WHERE ee.exam_id = e.exam_id) AS entry_count,
        (SELECT COUNT(*) FROM Room_Allocation ra WHERE ra.exam_id = e.exam_id) AS room_count
     FROM Exam_Invigilator ei
     JOIN Exam e ON e.exam_id = ei.exam_id
     JOIN Course c ON c.course_id = e.course_id
     WHERE ei.invigilator_id = @invigilatorId
     ORDER BY e.exam_date DESC, e.exam_id DESC`,
    { invigilatorId }
  );

  return { ...invigilator, exams };
}

export async function createInvigilator(data) {
  const rows = await query(
    `INSERT INTO Invigilator (name)
     OUTPUT INSERTED.*
     VALUES (@name)`,
    { name: data.name }
  );

  return rows[0];
}

export async function updateInvigilator(invigilatorId, data) {
  const existing = await queryOne(
    "SELECT invigilator_id FROM Invigilator WHERE invigilator_id = @invigilatorId",
    { invigilatorId }
  );

  if (!existing) {
    throw new AppError(404, "Invigilator not found.", "NOT_FOUND");
  }

  await query(
    "UPDATE Invigilator SET name = @name WHERE invigilator_id = @invigilatorId",
    { invigilatorId, name: data.name }
  );

  return getInvigilator(invigilatorId);
}

export async function deleteInvigilator(invigilatorId) {
  const invigilator = await queryOne(
    "SELECT invigilator_id FROM Invigilator WHERE invigilator_id = @invigilatorId",
    { invigilatorId }
  );

  if (!invigilator) {
    throw new AppError(404, "Invigilator not found.", "NOT_FOUND");
  }

  const assignment = await queryOne(
    "SELECT exam_id FROM Exam_Invigilator WHERE invigilator_id = @invigilatorId",
    { invigilatorId }
  );

  if (assignment) {
    throw new AppError(
      409,
      "This invigilator cannot be deleted while assigned to exams.",
      "INVIGILATOR_HAS_ASSIGNMENTS",
      { invigilator: "Remove the exam assignments first." }
    );
  }

  await query("DELETE FROM Invigilator WHERE invigilator_id = @invigilatorId", {
    invigilatorId,
  });
  return { deleted: true };
}

export async function assignInvigilator(data) {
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

    const invigilator = await txQueryOne(
      transaction,
      "SELECT invigilator_id FROM Invigilator WHERE invigilator_id = @invigilatorId",
      { invigilatorId: data.invigilator_id }
    );

    if (!invigilator) {
      throw new AppError(
        400,
        "The selected invigilator does not exist.",
        "INVALID_INVIGILATOR",
        { invigilator_id: "Select a valid invigilator." }
      );
    }

    const existing = await txQueryOne(
      transaction,
      `SELECT exam_id
       FROM Exam_Invigilator
       WHERE exam_id = @examId AND invigilator_id = @invigilatorId`,
      { examId: data.exam_id, invigilatorId: data.invigilator_id }
    );

    if (existing) {
      throw new AppError(
        409,
        "This invigilator is already assigned to this exam.",
        "DUPLICATE_ASSIGNMENT"
      );
    }

    await txQuery(
      transaction,
      `INSERT INTO Exam_Invigilator (exam_id, invigilator_id)
       VALUES (@examId, @invigilatorId)`,
      { examId: data.exam_id, invigilatorId: data.invigilator_id }
    );

    return { exam_id: data.exam_id, invigilator_id: data.invigilator_id };
  });
}

export async function removeInvigilatorAssignment(examId, invigilatorId) {
  const existing = await queryOne(
    `SELECT exam_id
     FROM Exam_Invigilator
     WHERE exam_id = @examId AND invigilator_id = @invigilatorId`,
    { examId, invigilatorId }
  );

  if (!existing) {
    throw new AppError(
      404,
      "Invigilator assignment not found.",
      "NOT_FOUND"
    );
  }

  await query(
    `DELETE FROM Exam_Invigilator
     WHERE exam_id = @examId AND invigilator_id = @invigilatorId`,
    { examId, invigilatorId }
  );

  return { deleted: true };
}
