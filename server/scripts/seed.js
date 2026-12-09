import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// Load server/.env even when the script is started from the repository root.
dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
});

const { withTransaction, txQuery, sql } = await import("../src/db/pool.js");
const { gradeForScore } = await import("../src/utils/grade.js");

/**
 * Optional demo dataset for the University ERP.
 *
 * The script is safe by default: it does nothing if the database already
 * contains applications, students, or courses. This keeps real data intact.
 *
 * Usage (from the repository root):
 *   npm run seed
 *   npm run seed -w server   (or: npm run seed --prefix server)
 */

const first = async (tx, text, params = {}) => {
  const rows = await txQuery(tx, text, params);
  return rows[0];
};

async function seed() {
  const summary = await withTransaction(async (tx) => {
    const existing = await first(
      tx,
      `SELECT
         (SELECT COUNT(*) FROM Application) AS applications,
         (SELECT COUNT(*) FROM Student) AS students,
         (SELECT COUNT(*) FROM Course) AS courses`
    );

    if (
      existing.applications > 0 ||
      existing.students > 0 ||
      existing.courses > 0
    ) {
      return { skipped: true, existing };
    }

    const applications = [];
    const students = [];
    const courses = [];
    const exams = [];
    const entries = [];
    const results = [];
    const invigilators = [];
    const rooms = [];
    const equipment = [];
    let registrations = 0;
    let allocations = 0;
    let records = 0;

    // Applications ---------------------------------------------------------
    const applicationData = [
      ["Sara Ahmed", "Approved"],
      ["Omar Khalid", "Approved"],
      ["Layla Hassan", "Approved"],
      ["Youssef Ali", "Under Review"],
      ["Nour Sami", "Submitted"],
      ["Maha Adel", "Rejected"],
    ];

    for (const [name, status] of applicationData) {
      const row = await first(
        tx,
        `INSERT INTO Application (applicant_name, status)
         OUTPUT INSERTED.application_id AS id
         VALUES (@name, @status)`,
        { name, status }
      );
      applications.push({ ...row, name, status });
    }

    // Admission documents (metadata only) ---------------------------------
    const documentData = [
      [applications[0].id, "National ID"],
      [applications[0].id, "High School Transcript"],
      [applications[1].id, "National ID"],
      [applications[1].id, "Graduation Certificate"],
      [applications[2].id, "National ID"],
    ];

    for (const [applicationId, docType] of documentData) {
      await txQuery(
        tx,
        `INSERT INTO Admission_Document (application_id, doc_type)
         VALUES (@applicationId, @docType)`,
        { applicationId, docType }
      );
    }

    // Students (created only from Approved applications) ------------------
    for (let index = 0; index < 3; index += 1) {
      const application = applications[index];
      const row = await first(
        tx,
        `INSERT INTO Student (application_id, name)
         OUTPUT INSERTED.student_id AS id
         VALUES (@applicationId, @name)`,
        { applicationId: application.id, name: application.name }
      );
      students.push({ ...row, name: application.name });
    }

    // Courses -------------------------------------------------------------
    const courseData = [
      ["Introduction to Programming", 4],
      ["Data Structures", 3],
      ["Database Systems", 3],
      ["Linear Algebra", 3],
      ["Academic Writing", 2],
    ];

    for (const [title, credits] of courseData) {
      const row = await first(
        tx,
        `INSERT INTO Course (title, credits)
         OUTPUT INSERTED.course_id AS id
         VALUES (@title, @credits)`,
        { title, credits }
      );
      courses.push({ ...row, title });
    }

    // Course registrations -------------------------------------------------
    const registrationData = [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 2],
      [1, 3],
      [2, 1],
      [2, 3],
      [2, 4],
    ];

    for (const [studentIndex, courseIndex] of registrationData) {
      await txQuery(
        tx,
        `INSERT INTO Course_Registration (student_id, course_id)
         VALUES (@studentId, @courseId)`,
        {
          studentId: students[studentIndex].id,
          courseId: courses[courseIndex].id,
        }
      );
      registrations += 1;
    }

    // Exams ----------------------------------------------------------------
    const examData = [
      [0, "2026-01-12"],
      [1, "2026-01-14"],
      [2, "2026-01-18"],
      [3, "2026-01-20"],
    ];

    for (const [courseIndex, examDate] of examData) {
      const row = await first(
        tx,
        `INSERT INTO Exam (course_id, exam_date)
         OUTPUT INSERTED.exam_id AS id
         VALUES (@courseId, @examDate)`,
        { courseId: courses[courseIndex].id, examDate }
      );
      exams.push({ ...row, courseIndex });
    }

    // Exam entries and results --------------------------------------------
    const entryData = [
      [0, 0, 88],
      [0, 1, 74],
      [1, 0, 91],
      [1, 2, 83],
      [2, 0, 95],
      [2, 1, 67],
      [3, 1, 79],
      [3, 2, 86],
    ];

    for (const [examIndex, studentIndex, score] of entryData) {
      const entry = await first(
        tx,
        `INSERT INTO Exam_Entry (exam_id, student_id)
         OUTPUT INSERTED.entry_id AS id
         VALUES (@examId, @studentId)`,
        {
          examId: exams[examIndex].id,
          studentId: students[studentIndex].id,
        }
      );

      const grade = gradeForScore(score);
      const result = await first(
        tx,
        `INSERT INTO Exam_Result (entry_id, score)
         OUTPUT INSERTED.result_id AS id
         VALUES (@entryId, @score)`,
        { entryId: entry.id, score }
      );

      await txQuery(
        tx,
        `INSERT INTO Academic_Record (student_id, result_id, final_grade)
         VALUES (@studentId, @resultId, @grade)`,
        {
          studentId: students[studentIndex].id,
          resultId: result.id,
          grade,
        }
      );

      entries.push(entry);
      results.push(result);
      records += 1;
    }

    // Invigilators and assignments ----------------------------------------
    const invigilatorNames = [
      "Dr. Khalid Hassan",
      "Prof. Amina Saleh",
      "Dr. Tariq Mahmoud",
      "Ms. Rania Youssef",
    ];

    for (const name of invigilatorNames) {
      const row = await first(
        tx,
        `INSERT INTO Invigilator (name)
         OUTPUT INSERTED.invigilator_id AS id
         VALUES (@name)`,
        { name }
      );
      invigilators.push({ ...row, name });
    }

    const assignmentData = [
      [exams[0].id, invigilators[0].id],
      [exams[0].id, invigilators[1].id],
      [exams[1].id, invigilators[2].id],
      [exams[2].id, invigilators[0].id],
      [exams[2].id, invigilators[3].id],
      [exams[3].id, invigilators[1].id],
    ];

    for (const [examId, invigilatorId] of assignmentData) {
      await txQuery(
        tx,
        `INSERT INTO Exam_Invigilator (exam_id, invigilator_id)
         VALUES (@examId, @invigilatorId)`,
        { examId, invigilatorId }
      );
    }

    // Rooms ---------------------------------------------------------------
    const roomData = [
      ["Classroom", 40],
      ["Laboratory", 25],
      ["Lecture Hall", 120],
      ["Exam Hall", 200],
    ];

    for (const [roomType, capacity] of roomData) {
      const row = await first(
        tx,
        `INSERT INTO Room (room_type, capacity)
         OUTPUT INSERTED.room_id AS id
         VALUES (@roomType, @capacity)`,
        { roomType, capacity }
      );
      rooms.push({ ...row, roomType });
    }

    // Equipment -----------------------------------------------------------
    const equipmentData = [
      [rooms[0].id, "Projector", "Available"],
      [rooms[0].id, "Whiteboard", "Available"],
      [rooms[1].id, "Laboratory Microscope", "In Use"],
      [rooms[1].id, "Projector", "Maintenance"],
      [rooms[2].id, "Sound System", "Available"],
      [rooms[3].id, "Projector", "Available"],
      [rooms[3].id, "Exam Camera System", "Out of Service"],
    ];

    for (const [roomId, name, availabilityStatus] of equipmentData) {
      const row = await first(
        tx,
        `INSERT INTO Equipment (room_id, name, availability_status)
         OUTPUT INSERTED.equipment_id AS id
         VALUES (@roomId, @name, @availabilityStatus)`,
        { roomId, name, availabilityStatus }
      );
      equipment.push(row);
    }

    // Room allocations ----------------------------------------------------
    const allocationData = [
      [exams[0].id, rooms[0].id],
      [exams[1].id, rooms[1].id],
      [exams[2].id, rooms[2].id],
      [exams[3].id, rooms[3].id],
    ];

    for (const [examId, roomId] of allocationData) {
      await txQuery(
        tx,
        `INSERT INTO Room_Allocation (exam_id, room_id)
         VALUES (@examId, @roomId)`,
        { examId, roomId }
      );
      allocations += 1;
    }

    return {
      skipped: false,
      counts: {
        applications: applications.length,
        students: students.length,
        courses: courses.length,
        registrations,
        exams: exams.length,
        entries: entries.length,
        results: results.length,
        invigilators: invigilators.length,
        rooms: rooms.length,
        equipment: equipment.length,
        allocations,
        academicRecords: records,
      },
    };
  });

  if (summary.skipped) {
    console.log(
      "Seed skipped: the database already contains applications, students, or courses."
    );
    console.log(summary.existing);
  } else {
    console.log("Demo data inserted successfully.");
    console.table(summary.counts);
  }
}

seed()
  .catch((error) => {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.close();
  });
