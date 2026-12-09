import { z } from "zod";

const dateString = z
  .string({ required_error: "Exam date is required." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Exam date must be a valid date (YYYY-MM-DD).");

export const examCreateSchema = z.object({
  course_id: z.coerce
    .number({ invalid_type_error: "Select a course." })
    .int()
    .positive("Select a valid course."),
  exam_date: dateString,
});

export const examUpdateSchema = examCreateSchema;

export const examEntryCreateSchema = z.object({
  exam_id: z.coerce
    .number({ invalid_type_error: "Select an exam." })
    .int()
    .positive("Select a valid exam."),
  student_id: z.coerce
    .number({ invalid_type_error: "Select a student." })
    .int()
    .positive("Select a valid student."),
});

export const examResultCreateSchema = z.object({
  entry_id: z.coerce
    .number({ invalid_type_error: "Select an exam entry." })
    .int()
    .positive("Select a valid exam entry."),
  score: z.coerce
    .number({ invalid_type_error: "Score must be a number." })
    .min(0, "Score must be between 0 and 100.")
    .max(100, "Score must be between 0 and 100."),
});

export const examResultUpdateSchema = z.object({
  score: z.coerce
    .number({ invalid_type_error: "Score must be a number." })
    .min(0, "Score must be between 0 and 100.")
    .max(100, "Score must be between 0 and 100."),
});

export const invigilatorCreateSchema = z.object({
  name: z
    .string({ required_error: "Invigilator name is required." })
    .trim()
    .min(1, "Invigilator name is required.")
    .max(100, "Invigilator name must be 100 characters or fewer."),
});

export const invigilatorUpdateSchema = invigilatorCreateSchema;

export const invigilatorAssignmentSchema = z.object({
  exam_id: z.coerce
    .number({ invalid_type_error: "Select an exam." })
    .int()
    .positive("Select a valid exam."),
  invigilator_id: z.coerce
    .number({ invalid_type_error: "Select an invigilator." })
    .int()
    .positive("Select a valid invigilator."),
});
