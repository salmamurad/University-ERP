import {
  query,
  queryOne,
  withTransaction,
  txQuery,
  txQueryOne,
} from "../../db/pool.js";
import { AppError } from "../../utils/AppError.js";
import { getPagination, paged, likeSearch } from "../../utils/pagination.js";
import { getSort } from "../../utils/sort.js";

const STUDENT_SORTS = ["student_id", "name", "application_id"];
const COURSE_SORTS = ["course_id", "title", "credits"];
const REGISTRATION_SORTS = ["reg_id", "student_id", "course_id"];
const ACADEMIC_RECORD_SORTS = [
  "record_id",
  "final_grade",
  "student_id",
  "result_id",
];

export async function listStudents(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    STUDENT_SORTS,
    "student_id"
  );
  const search = likeSearch(queryParams.search);
  const applicationStatus = queryParams.application_status || null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(s.name LIKE @search OR a.applicant_name LIKE @search)");
    params.search = search;
  }

  if (applicationStatus) {
    conditions.push("a.status = @applicationStatus");
    params.applicationStatus = applicationStatus;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        s.student_id,
        s.name,
        s.application_id,
        a.applicant_name,
        a.status AS application_status,
        (SELECT COUNT(*) FROM Course_Registration cr WHERE cr.student_id = s.student_id) AS registration_count,
        (SELECT COUNT(*) FROM Exam_Entry ee WHERE ee.student_id = s.student_id) AS exam_count,
        (SELECT COUNT(*) FROM Academic_Record ar WHERE ar.student_id = s.student_id) AS academic_record_count
     FROM Student s
     LEFT JOIN Application a ON a.application_id = s.application_id
     ${where}
     ORDER BY s.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Student s
     LEFT JOIN Application a ON a.application_id = s.application_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getStudent(studentId) {
  const student = await queryOne(
    `SELECT
        s.student_id,
        s.name,
        s.application_id,
        a.applicant_name,
        a.status AS application_status
     FROM Student s
     LEFT JOIN Application a ON a.application_id = s.application_id
     WHERE s.student_id = @studentId`,
    { studentId }
  );

  if (!student) {
    throw new AppError(404, "Student not found.", "NOT_FOUND");
  }

  const registrations = await query(
    `SELECT
        cr.reg_id,
        cr.student_id,
        cr.course_id,
        c.title AS course_title,
        c.credits
     FROM Course_Registration cr
     JOIN Course c ON c.course_id = cr.course_id
     WHERE cr.student_id = @studentId
     ORDER BY c.title`,
    { studentId }
  );

  const exams = await query(
    `SELECT
        ee.entry_id,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        r.result_id,
        r.score,
        ar.record_id,
        ar.final_grade
     FROM Exam_Entry ee
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     LEFT JOIN Exam_Result r ON r.entry_id = ee.entry_id
     LEFT JOIN Academic_Record ar ON ar.result_id = r.result_id
     WHERE ee.student_id = @studentId
     ORDER BY e.exam_date DESC, ee.entry_id DESC`,
    { studentId }
  );

  const academicRecords = await query(
    `SELECT
        ar.record_id,
        ar.student_id,
        ar.result_id,
        ar.final_grade,
        r.score,
        ee.entry_id,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        CASE WHEN ar.student_id = ee.student_id THEN 1 ELSE 0 END AS student_matches_result
     FROM Academic_Record ar
     JOIN Exam_Result r ON r.result_id = ar.result_id
     JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     WHERE ar.student_id = @studentId
     ORDER BY e.exam_date DESC, ar.record_id DESC`,
    { studentId }
  );

  return { ...student, registrations, exams, academicRecords };
}

export async function createStudent(data) {
  return withTransaction(async (transaction) => {
    const application = await txQueryOne(
      transaction,
      "SELECT application_id FROM Application WHERE application_id = @applicationId",
      { applicationId: data.application_id }
    );

    if (!application) {
      throw new AppError(
        400,
        "The selected application does not exist.",
        "INVALID_APPLICATION",
        { application_id: "Select a valid application." }
      );
    }

    const existing = await txQueryOne(
      transaction,
      "SELECT student_id FROM Student WHERE application_id = @applicationId",
      { applicationId: data.application_id }
    );

    if (existing) {
      throw new AppError(
        409,
        "A student record already exists for this application.",
        "STUDENT_ALREADY_EXISTS"
      );
    }

    const rows = await txQuery(
      transaction,
      `INSERT INTO Student (application_id, name)
       OUTPUT INSERTED.*
       VALUES (@applicationId, @name)`,
      {
        applicationId: data.application_id,
        name: data.name,
      }
    );

    return rows[0];
  });
}

export async function updateStudent(studentId, data) {
  return withTransaction(async (transaction) => {
    const student = await txQueryOne(
      transaction,
      "SELECT student_id FROM Student WHERE student_id = @studentId",
      { studentId }
    );

    if (!student) {
      throw new AppError(404, "Student not found.", "NOT_FOUND");
    }

    const application = await txQueryOne(
      transaction,
      "SELECT application_id FROM Application WHERE application_id = @applicationId",
      { applicationId: data.application_id }
    );

    if (!application) {
      throw new AppError(
        400,
        "The selected application does not exist.",
        "INVALID_APPLICATION",
        { application_id: "Select a valid application." }
      );
    }

    const otherStudent = await txQueryOne(
      transaction,
      `SELECT student_id
       FROM Student
       WHERE application_id = @applicationId
         AND student_id <> @studentId`,
      { applicationId: data.application_id, studentId }
    );

    if (otherStudent) {
      throw new AppError(
        409,
        "Another student is already linked to that application.",
        "STUDENT_ALREADY_EXISTS",
        { application_id: "This application already has a student record." }
      );
    }

    await txQuery(
      transaction,
      `UPDATE Student
       SET application_id = @applicationId,
           name = @name
       WHERE student_id = @studentId`,
      {
        studentId,
        applicationId: data.application_id,
        name: data.name,
      }
    );

    return studentId;
  });
}

export async function deleteStudent(studentId) {
  const student = await queryOne(
    "SELECT student_id FROM Student WHERE student_id = @studentId",
    { studentId }
  );

  if (!student) {
    throw new AppError(404, "Student not found.", "NOT_FOUND");
  }

  const counts = await queryOne(
    `SELECT
        (SELECT COUNT(*) FROM Course_Registration WHERE student_id = @studentId) AS registrations,
        (SELECT COUNT(*) FROM Exam_Entry WHERE student_id = @studentId) AS exam_entries,
        (SELECT COUNT(*) FROM Academic_Record WHERE student_id = @studentId) AS academic_records`,
    { studentId }
  );

  if (
    Number(counts.registrations) > 0 ||
    Number(counts.exam_entries) > 0 ||
    Number(counts.academic_records) > 0
  ) {
    throw new AppError(
      409,
      "This student cannot be deleted because related registrations, exam entries, or academic records exist.",
      "STUDENT_HAS_DEPENDENCIES",
      {
        student:
          "Remove the related registrations, exam entries, and academic records first.",
      }
    );
  }

  await query("DELETE FROM Student WHERE student_id = @studentId", { studentId });
  return { deleted: true };
}

export async function listCourses(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(queryParams, COURSE_SORTS, "course_id");
  const search = likeSearch(queryParams.search);

  const minCredits = queryParams.min_credits
    ? Number(queryParams.min_credits)
    : null;
  const maxCredits = queryParams.max_credits
    ? Number(queryParams.max_credits)
    : null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("c.title LIKE @search");
    params.search = search;
  }

  if (Number.isFinite(minCredits)) {
    conditions.push("c.credits >= @minCredits");
    params.minCredits = minCredits;
  }

  if (Number.isFinite(maxCredits)) {
    conditions.push("c.credits <= @maxCredits");
    params.maxCredits = maxCredits;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        c.course_id,
        c.title,
        c.credits,
        (SELECT COUNT(*) FROM Course_Registration cr WHERE cr.course_id = c.course_id) AS registration_count,
        (SELECT COUNT(*) FROM Exam e WHERE e.course_id = c.course_id) AS exam_count
     FROM Course c
     ${where}
     ORDER BY c.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total FROM Course c ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getCourse(courseId) {
  const course = await queryOne(
    "SELECT course_id, title, credits FROM Course WHERE course_id = @courseId",
    { courseId }
  );

  if (!course) {
    throw new AppError(404, "Course not found.", "NOT_FOUND");
  }

  const registrations = await query(
    `SELECT
        cr.reg_id,
        cr.student_id,
        s.name AS student_name
     FROM Course_Registration cr
     JOIN Student s ON s.student_id = cr.student_id
     WHERE cr.course_id = @courseId
     ORDER BY s.name`,
    { courseId }
  );

  const exams = await query(
    `SELECT
        e.exam_id,
        e.exam_date,
        (SELECT COUNT(*) FROM Exam_Entry ee WHERE ee.exam_id = e.exam_id) AS entry_count,
        (SELECT COUNT(*) FROM Exam_Invigilator ei WHERE ei.exam_id = e.exam_id) AS invigilator_count,
        (SELECT COUNT(*) FROM Room_Allocation ra WHERE ra.exam_id = e.exam_id) AS room_count,
        (SELECT COUNT(*) FROM Exam_Result r
          JOIN Exam_Entry ee2 ON ee2.entry_id = r.entry_id
          WHERE ee2.exam_id = e.exam_id) AS result_count
     FROM Exam e
     WHERE e.course_id = @courseId
     ORDER BY e.exam_date DESC, e.exam_id DESC`,
    { courseId }
  );

  return { ...course, registrations, exams };
}

export async function createCourse(data) {
  const rows = await query(
    `INSERT INTO Course (title, credits)
     OUTPUT INSERTED.*
     VALUES (@title, @credits)`,
    { title: data.title, credits: data.credits }
  );

  return rows[0];
}

export async function updateCourse(courseId, data) {
  const existing = await queryOne(
    "SELECT course_id FROM Course WHERE course_id = @courseId",
    { courseId }
  );

  if (!existing) {
    throw new AppError(404, "Course not found.", "NOT_FOUND");
  }

  await query(
    "UPDATE Course SET title = @title, credits = @credits WHERE course_id = @courseId",
    { courseId, title: data.title, credits: data.credits }
  );

  return getCourse(courseId);
}

export async function deleteCourse(courseId) {
  const course = await queryOne(
    "SELECT course_id FROM Course WHERE course_id = @courseId",
    { courseId }
  );

  if (!course) {
    throw new AppError(404, "Course not found.", "NOT_FOUND");
  }

  const counts = await queryOne(
    `SELECT
        (SELECT COUNT(*) FROM Course_Registration WHERE course_id = @courseId) AS registrations,
        (SELECT COUNT(*) FROM Exam WHERE course_id = @courseId) AS exams`,
    { courseId }
  );

  if (Number(counts.registrations) > 0 || Number(counts.exams) > 0) {
    throw new AppError(
      409,
      "This course cannot be deleted because it has registrations or exams.",
      "COURSE_HAS_DEPENDENCIES",
      { course: "Remove the related registrations and exams first." }
    );
  }

  await query("DELETE FROM Course WHERE course_id = @courseId", { courseId });
  return { deleted: true };
}

export async function listRegistrations(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    REGISTRATION_SORTS,
    "reg_id"
  );
  const search = likeSearch(queryParams.search);
  const studentId = queryParams.student_id
    ? Number(queryParams.student_id)
    : null;
  const courseId = queryParams.course_id
    ? Number(queryParams.course_id)
    : null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(s.name LIKE @search OR c.title LIKE @search)");
    params.search = search;
  }

  if (studentId) {
    conditions.push("cr.student_id = @studentId");
    params.studentId = studentId;
  }

  if (courseId) {
    conditions.push("cr.course_id = @courseId");
    params.courseId = courseId;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await query(
    `SELECT
        cr.reg_id,
        cr.student_id,
        s.name AS student_name,
        cr.course_id,
        c.title AS course_title,
        c.credits
     FROM Course_Registration cr
     JOIN Student s ON s.student_id = cr.student_id
     JOIN Course c ON c.course_id = cr.course_id
     ${where}
     ORDER BY cr.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Course_Registration cr
     JOIN Student s ON s.student_id = cr.student_id
     JOIN Course c ON c.course_id = cr.course_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function createRegistration(data) {
  return withTransaction(async (transaction) => {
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

    const course = await txQueryOne(
      transaction,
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

    const duplicate = await txQueryOne(
      transaction,
      `SELECT reg_id
       FROM Course_Registration
       WHERE student_id = @studentId AND course_id = @courseId`,
      { studentId: data.student_id, courseId: data.course_id }
    );

    if (duplicate) {
      throw new AppError(
        409,
        "This student is already registered in this course.",
        "DUPLICATE_REGISTRATION"
      );
    }

    const rows = await txQuery(
      transaction,
      `INSERT INTO Course_Registration (student_id, course_id)
       OUTPUT INSERTED.reg_id
       VALUES (@studentId, @courseId)`,
      { studentId: data.student_id, courseId: data.course_id }
    );

    return rows[0].reg_id;
  });
}

export async function deleteRegistration(regId) {
  const existing = await queryOne(
    "SELECT reg_id FROM Course_Registration WHERE reg_id = @regId",
    { regId }
  );

  if (!existing) {
    throw new AppError(404, "Course registration not found.", "NOT_FOUND");
  }

  await query("DELETE FROM Course_Registration WHERE reg_id = @regId", {
    regId,
  });

  return { deleted: true };
}

export async function listAcademicRecords(queryParams) {
  const { page, pageSize, offset } = getPagination(queryParams);
  const { sortBy, sortDir } = getSort(
    queryParams,
    ACADEMIC_RECORD_SORTS,
    "record_id"
  );
  const search = likeSearch(queryParams.search);
  const studentId = queryParams.student_id
    ? Number(queryParams.student_id)
    : null;
  const courseId = queryParams.course_id
    ? Number(queryParams.course_id)
    : null;
  const examId = queryParams.exam_id ? Number(queryParams.exam_id) : null;
  const grade = queryParams.grade || null;

  const conditions = [];
  const params = { offset, pageSize };

  if (search) {
    conditions.push("(s.name LIKE @search OR c.title LIKE @search)");
    params.search = search;
  }

  if (studentId) {
    conditions.push("ar.student_id = @studentId");
    params.studentId = studentId;
  }

  if (courseId) {
    conditions.push("e.course_id = @courseId");
    params.courseId = courseId;
  }

  if (examId) {
    conditions.push("e.exam_id = @examId");
    params.examId = examId;
  }

  if (grade) {
    conditions.push("ar.final_grade = @grade");
    params.grade = grade;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const selectBase = `
    SELECT
        ar.record_id,
        ar.student_id,
        s.name AS student_name,
        ar.result_id,
        ar.final_grade,
        r.score,
        ee.entry_id,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        CASE WHEN ar.student_id = ee.student_id THEN 1 ELSE 0 END AS student_matches_result
    FROM Academic_Record ar
    JOIN Student s ON s.student_id = ar.student_id
    JOIN Exam_Result r ON r.result_id = ar.result_id
    JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
    JOIN Exam e ON e.exam_id = ee.exam_id
    JOIN Course c ON c.course_id = e.course_id
    ${where}`;

  const rows = await query(
    `${selectBase}
     ORDER BY ar.${sortBy} ${sortDir}
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    params
  );

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total
     FROM Academic_Record ar
     JOIN Student s ON s.student_id = ar.student_id
     JOIN Exam_Result r ON r.result_id = ar.result_id
     JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     ${where}`,
    params
  );

  return paged(rows, Number(totalRow.total), page, pageSize);
}

export async function getAcademicRecord(recordId) {
  const record = await queryOne(
    `SELECT
        ar.record_id,
        ar.student_id,
        s.name AS student_name,
        ar.result_id,
        ar.final_grade,
        r.score,
        ee.entry_id,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title,
        CASE WHEN ar.student_id = ee.student_id THEN 1 ELSE 0 END AS student_matches_result
     FROM Academic_Record ar
     JOIN Student s ON s.student_id = ar.student_id
     JOIN Exam_Result r ON r.result_id = ar.result_id
     JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     WHERE ar.record_id = @recordId`,
    { recordId }
  );

  if (!record) {
    throw new AppError(404, "Academic record not found.", "NOT_FOUND");
  }

  return record;
}

export async function academicRecordIntegrity() {
  const rows = await query(
    `SELECT
        ar.record_id,
        ar.student_id AS record_student_id,
        s.name AS record_student_name,
        ee.student_id AS result_student_id,
        rs.name AS result_student_name,
        ar.result_id,
        r.score,
        ee.entry_id,
        ee.exam_id,
        e.exam_date,
        e.course_id,
        c.title AS course_title
     FROM Academic_Record ar
     JOIN Student s ON s.student_id = ar.student_id
     JOIN Exam_Result r ON r.result_id = ar.result_id
     JOIN Exam_Entry ee ON ee.entry_id = r.entry_id
     JOIN Student rs ON rs.student_id = ee.student_id
     JOIN Exam e ON e.exam_id = ee.exam_id
     JOIN Course c ON c.course_id = e.course_id
     WHERE ar.student_id <> ee.student_id
     ORDER BY ar.record_id`
  );

  return rows;
}
