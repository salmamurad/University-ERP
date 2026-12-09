import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./admissions.service.js";
import {
  applicationCreateSchema,
  applicationUpdateSchema,
  applicationStatusSchema,
  studentFromApplicationSchema,
  documentCreateSchema,
  documentUpdateSchema,
} from "./admissions.validation.js";

const router = Router();

router.get(
  "/applications",
  asyncHandler(async (req, res) => {
    res.json(await service.listApplications(req.query));
  })
);

router.post(
  "/applications",
  asyncHandler(async (req, res) => {
    const data = applicationCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createApplication(data) });
  })
);

router.get(
  "/applications/:id",
  asyncHandler(async (req, res) => {
    res.json({
      data: await service.getApplication(Number(req.params.id)),
    });
  })
);

router.put(
  "/applications/:id",
  asyncHandler(async (req, res) => {
    const data = applicationUpdateSchema.parse(req.body);
    res.json({
      data: await service.updateApplication(Number(req.params.id), data),
    });
  })
);

router.patch(
  "/applications/:id/status",
  asyncHandler(async (req, res) => {
    const { status } = applicationStatusSchema.parse(req.body);
    res.json({
      data: await service.updateApplicationStatus(
        Number(req.params.id),
        status
      ),
    });
  })
);

router.delete(
  "/applications/:id",
  asyncHandler(async (req, res) => {
    await service.deleteApplication(Number(req.params.id));
    res.status(204).end();
  })
);

router.post(
  "/applications/:id/student",
  asyncHandler(async (req, res) => {
    const data = studentFromApplicationSchema.parse(req.body ?? {});
    res.status(201).json({
      data: await service.createStudentFromApplication(
        Number(req.params.id),
        data
      ),
    });
  })
);

router.get(
  "/admission-documents",
  asyncHandler(async (req, res) => {
    res.json(await service.listDocuments(req.query));
  })
);

router.post(
  "/admission-documents",
  asyncHandler(async (req, res) => {
    const data = documentCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createDocument(data) });
  })
);

router.get(
  "/admission-documents/:id",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.getDocument(Number(req.params.id)) });
  })
);

router.put(
  "/admission-documents/:id",
  asyncHandler(async (req, res) => {
    const data = documentUpdateSchema.parse(req.body);
    res.json({
      data: await service.updateDocument(Number(req.params.id), data),
    });
  })
);

router.delete(
  "/admission-documents/:id",
  asyncHandler(async (req, res) => {
    await service.deleteDocument(Number(req.params.id));
    res.status(204).end();
  })
);

export default router;
