import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as service from "./assets.service.js";
import {
  roomCreateSchema,
  roomUpdateSchema,
  equipmentCreateSchema,
  equipmentUpdateSchema,
  allocationCreateSchema,
} from "./assets.validation.js";

const router = Router();

router.get(
  "/rooms",
  asyncHandler(async (req, res) => {
    res.json(await service.listRooms(req.query));
  })
);

router.post(
  "/rooms",
  asyncHandler(async (req, res) => {
    const data = roomCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createRoom(data) });
  })
);

router.get(
  "/rooms/:id",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.getRoom(Number(req.params.id)) });
  })
);

router.put(
  "/rooms/:id",
  asyncHandler(async (req, res) => {
    const data = roomUpdateSchema.parse(req.body);
    res.json({ data: await service.updateRoom(Number(req.params.id), data) });
  })
);

router.delete(
  "/rooms/:id",
  asyncHandler(async (req, res) => {
    await service.deleteRoom(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/equipment",
  asyncHandler(async (req, res) => {
    res.json(await service.listEquipment(req.query));
  })
);

router.post(
  "/equipment",
  asyncHandler(async (req, res) => {
    const data = equipmentCreateSchema.parse(req.body);
    res.status(201).json({ data: await service.createEquipment(data) });
  })
);

router.get(
  "/equipment/:id",
  asyncHandler(async (req, res) => {
    res.json({ data: await service.getEquipment(Number(req.params.id)) });
  })
);

router.put(
  "/equipment/:id",
  asyncHandler(async (req, res) => {
    const data = equipmentUpdateSchema.parse(req.body);
    res.json({
      data: await service.updateEquipment(Number(req.params.id), data),
    });
  })
);

router.delete(
  "/equipment/:id",
  asyncHandler(async (req, res) => {
    await service.deleteEquipment(Number(req.params.id));
    res.status(204).end();
  })
);

router.get(
  "/room-allocations",
  asyncHandler(async (req, res) => {
    res.json(await service.listAllocations(req.query));
  })
);

router.post(
  "/room-allocations",
  asyncHandler(async (req, res) => {
    const data = allocationCreateSchema.parse(req.body);
    const { allocation, warning } = await service.createAllocation(data);
    const body = { data: allocation };
    if (warning) body.warning = warning;
    res.status(201).json(body);
  })
);

router.delete(
  "/room-allocations/:id",
  asyncHandler(async (req, res) => {
    await service.deleteAllocation(Number(req.params.id));
    res.status(204).end();
  })
);

export default router;
