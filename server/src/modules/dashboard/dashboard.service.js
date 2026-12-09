import { query, queryOne } from "../../db/pool.js";

export async function getDashboard() {
  const counts = await queryOne(
    `SELECT
        (SELECT COUNT(*) FROM Application) AS applications,
        (SELECT COUNT(*) FROM Student) AS students,
        (SELECT COUNT(*) FROM Course) AS courses,
        (SELECT COUNT(*) FROM Course_Registration) AS course_registrations,
        (SELECT COUNT(*) FROM Exam) AS exams,
        (SELECT COUNT(*) FROM Exam_Entry) AS exam_entries,
        (SELECT COUNT(*) FROM Invigilator) AS invigilators,
        (SELECT COUNT(*) FROM Room) AS rooms,
        (SELECT COUNT(*) FROM Equipment) AS equipment,
        (SELECT COUNT(*) FROM Equipment WHERE availability_status = 'Available') AS available_equipment`
  );

  const [
    applicationsByStatus,
    studentsPerCourse,
    equipmentByStatus,
    examsByMonth,
    latestApplications,
    latestStudents,
    latestExams,
  ] = await Promise.all([
    query(
      `SELECT status, COUNT(*) AS count
       FROM Application
       GROUP BY status
       ORDER BY status`
    ),
    query(
      `SELECT TOP 8
          c.course_id,
          c.title,
          COUNT(cr.reg_id) AS count
       FROM Course c
       LEFT JOIN Course_Registration cr ON cr.course_id = c.course_id
       GROUP BY c.course_id, c.title
       ORDER BY count DESC, c.title`
    ),
    query(
      `SELECT availability_status AS status, COUNT(*) AS count
       FROM Equipment
       GROUP BY availability_status
       ORDER BY status`
    ),
    query(
      `SELECT
          CONVERT(varchar(7), exam_date, 120) AS month,
          COUNT(*) AS count
       FROM Exam
       WHERE exam_date IS NOT NULL
       GROUP BY CONVERT(varchar(7), exam_date, 120)
       ORDER BY month`
    ),
    query(
      `SELECT TOP 5 application_id, applicant_name, status
       FROM Application
       ORDER BY application_id DESC`
    ),
    query(
      `SELECT TOP 5 student_id, name
       FROM Student
       ORDER BY student_id DESC`
    ),
    query(
      `SELECT TOP 5
          e.exam_id,
          e.exam_date,
          c.title AS course_title
       FROM Exam e
       JOIN Course c ON c.course_id = e.course_id
       ORDER BY e.exam_id DESC`
    ),
  ]);

  return {
    counts,
    charts: {
      applications_by_status: applicationsByStatus,
      students_per_course: studentsPerCourse,
      equipment_by_status: equipmentByStatus,
      exams_by_month: examsByMonth,
    },
    latest: {
      applications: latestApplications,
      students: latestStudents,
      exams: latestExams,
    },
  };
}
