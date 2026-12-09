import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./students.service.js";
import {
  studentCreateSchema,
  studentUpdateSchema,
  courseCreateSchema,
  courseUpdateSchema,
  registrationCreateSchema,
} from "./students.validation.js";

const router = Router();

router.get(
  "/students",
  asyncHandler(async (req, res) => {
    res.json(await service.listStudents(req.query));
  })
);

router.post(
  "/students",
  asyncHandler(async (req, res) => {
    const data = studentCreateSchema.parse(req.body);
    const created = await service.createStudent(data);
    res.status(201).json({
      data: await service.getStudent(created.student_id),
    });
  })
);

router.get(
  "/students/:id",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.getStudent(Number(req.params.id)) });
  })
);

router.put(
  "/students/:id",
  asyncHandler(async (req, res) => {
    const data = studentUpdateSchema.parse(req.body);
    const studentId = Number(req.params.id);
    await service.updateStudent(studentId, data);
    res.json({ data: await service.getStudent(studentId) });
  })
);

router.delete(
  "/students/:id",
  asyncHandler(async (req, res) => {
    await service.deleteStudent(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/courses",
  asyncHandler(async (req, res) => {
    res.json(await service.listCourses(req.query));
  })
);

router.post(
  "/courses",
  asyncHandler(async (req, res) => {
    const data = courseCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createCourse(data) });
  })
);

router.get(
  "/courses/:id",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.getCourse(Number(req.params.id)) });
  })
);

router.put(
  "/courses/:id",
  asyncHandler(async (req, res) => {
    const data = courseUpdateSchema.parse(req.body);
    res.json({
      data: await service.updateCourse(Number(req.params.id), data),
    });
  })
);

router.delete(
  "/courses/:id",
  asyncHandler(async (req, res) => {
    await service.deleteCourse(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/course-registrations",
  asyncHandler(async (req, res) => {
    res.json(await service.listRegistrations(req.query));
  })
);

router.post(
  "/course-registrations",
  asyncHandler(async (req, res) => {
    const data = registrationCreateSchema.parse(req.body);
    const regId = await service.createRegistration(data);
    res.status(201).json({ data: { reg_id: regId } });
  })
);

router.delete(
  "/course-registrations/:id",
  asyncHandler(async (req, res) => {
    await service.deleteRegistration(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/academic-records/integrity",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.academicRecordIntegrity() });
  })
);

router.get(
  "/academic-records",
  asyncHandler(async (req, res) => {
    res.json(await service.listAcademicRecords(req.query));
  })
);

router.get(
  "/academic-records/:id",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.getAcademicRecord(Number(req.params.id)) });
  })
);

export default router;
