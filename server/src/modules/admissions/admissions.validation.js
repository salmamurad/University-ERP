import { z } from "zod";
import { APPLICATION_STATUSES } from "../../config/constants.js";

export const applicationCreateSchema = z.object({
  applicant_name: z
    .string({ required_error: "Applicant name is required." })
    .trim()
    .min(1, "Applicant name is required.")
    .max(100, "Applicant name must be 100 characters or fewer."),
});

export const applicationUpdateSchema = applicationCreateSchema;

export const applicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
});

export const studentFromApplicationSchema = z.object({
  name: z.string().trim().max(100, "Name must be 100 characters or fewer.").optional(),
});

export const documentCreateSchema = z.object({
  application_id: z.coerce
    .number({ invalid_type_error: "Select an application." })
    .int()
    .positive("Select a valid application."),
  doc_type: z
    .string({ required_error: "Document type is required." })
    .trim()
    .min(1, "Document type is required.")
    .max(100, "Document type must be 100 characters or fewer."),
});

export const documentUpdateSchema = documentCreateSchema;
