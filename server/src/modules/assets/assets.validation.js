import { z } from "zod";
import {
  EQUIPMENT_STATUSES,
  ROOM_TYPES,
} from "../../config/constants.js";

export const roomCreateSchema = z.object({
  room_type: z.enum(ROOM_TYPES, {
    errorMap: () => ({ message: "Select a valid room type." }),
  }),
  capacity: z.coerce
    .number({ invalid_type_error: "Capacity must be a number." })
    .int("Capacity must be a whole number.")
    .min(1, "Capacity must be at least 1.")
    .max(10000, "Capacity is too large."),
});

export const roomUpdateSchema = roomCreateSchema;

export const equipmentCreateSchema = z.object({
  room_id: z.coerce
    .number({ invalid_type_error: "Select a room." })
    .int()
    .positive("Select a valid room."),
  name: z
    .string({ required_error: "Equipment name is required." })
    .trim()
    .min(1, "Equipment name is required.")
    .max(100, "Equipment name must be 100 characters or fewer."),
  availability_status: z.enum(EQUIPMENT_STATUSES, {
    errorMap: () => ({ message: "Select a valid availability status." }),
  }),
});

export const equipmentUpdateSchema = equipmentCreateSchema;

export const allocationCreateSchema = z.object({
  exam_id: z.coerce
    .number({ invalid_type_error: "Select an exam." })
    .int()
    .positive("Select a valid exam."),
  room_id: z.coerce
    .number({ invalid_type_error: "Select a room." })
    .int()
    .positive("Select a valid room."),
});
