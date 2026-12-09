import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./examinations.service.js";
import {
  examCreateSchema,
  examUpdateSchema,
  examEntryCreateSchema,
  examResultCreateSchema,
  examResultUpdateSchema,
  invigilatorCreateSchema,
  invigilatorUpdateSchema,
  invigilatorAssignmentSchema,
} from "./examinations.validation.js";

const router = Router();

router.get(
  "/exams",
  asyncHandler(async (req, res) => {
    res.json(await service.listExams(req.query));
  })
);

router.post(
  "/exams",
  asyncHandler(async (req, res) => {
    const data = examCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createExam(data) });
  })
);

router.get(
  "/exams/:id",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.getExam(Number(req.params.id)) });
  })
);

router.put(
  "/exams/:id",
  asyncHandler(async (req, res) => {
    const data = examUpdateSchema.parse(req.body);
    res.json({ data: await service.updateExam(Number(req.params.id), data) });
  })
);

router.delete(
  "/exams/:id",
  asyncHandler(async (req, res) => {
    await service.deleteExam(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/exam-entries",
  asyncHandler(async (req, res) => {
    res.json(await service.listEntries(req.query));
  })
);

router.post(
  "/exam-entries",
  asyncHandler(async (req, res) => {
    const data = examEntryCreateSchema.parse(req.body);
    const { entry, warning } = await service.createEntry(data);
    const body = { data: entry };
    if (warning) body.warning = warning;
    res.status(201).json(body);
  })
);

router.delete(
  "/exam-entries/:id",
  asyncHandler(async (req, res) => {
    await service.deleteEntry(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/exam-results",
  asyncHandler(async (req, res) => {
    res.json(await service.listResults(req.query));
  })
);

router.post(
  "/exam-results",
  asyncHandler(async (req, res) => {
    const data = examResultCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createResult(data) });
  })
);

router.put(
  "/exam-results/:id",
  asyncHandler(async (req, res) => {
    const data = examResultUpdateSchema.parse(req.body);
    res.json({
      data: await service.updateResult(Number(req.params.id), data),
    });
  })
);

router.delete(
  "/exam-results/:id",
  asyncHandler(async (req, res) => {
    await service.deleteResult(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/invigilators",
  asyncHandler(async (req, res) => {
    res.json(await service.listInvigilators(req.query));
  })
);

router.post(
  "/invigilators",
  asyncHandler(async (req, res) => {
    const data = invigilatorCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createInvigilator(data) });
  })
);

router.get(
  "/invigilators/:id",
  asyncHandler(async (req, res) => {
    res.json({
      data: await service.getInvigilator(Number(req.params.id)),
    });
  })
);

router.put(
  "/invigilators/:id",
  asyncHandler(async (req, res) => {
    const data = invigilatorUpdateSchema.parse(req.body);
    res.json({
      data: await service.updateInvigilator(Number(req.params.id), data),
    });
  })
);

router.delete(
  "/invigilators/:id",
  asyncHandler(async (req, res) => {
    await service.deleteInvigilator(Number(req.params.id));
    res.status(204).end();
  })
);

router.post(
  "/exam-invigilators",
  asyncHandler(async (req, res) => {
    const data = invigilatorAssignmentSchema.parse(req.body);
    res.status(201).json({ data: await service.assignInvigilator(data) });
  })
);

router.delete(
  "/exam-invigilators/:examId/:invigilatorId",
  asyncHandler(async (req, res) => {
    await service.removeInvigilatorAssignment(
      Number(req.params.examId),
      Number(req.params.invigilatorId)
    );
    res.status(204).end();
  })
);

export default router;
