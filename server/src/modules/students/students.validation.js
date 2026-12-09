import { z } from "zod";

export const studentCreateSchema = z.object({
  application_id: z.coerce
    .number({ invalid_type_error: "Select an application." })
    .int()
    .positive("Select a valid application."),
  name: z
    .string({ required_error: "Student name is required." })
    .trim()
    .min(1, "Student name is required.")
    .max(100, "Student name must be 100 characters or fewer."),
});

export const studentUpdateSchema = studentCreateSchema;

export const courseCreateSchema = z.object({
  title: z
    .string({ required_error: "Course title is required." })
    .trim()
    .min(1, "Course title is required.")
    .max(100, "Course title must be 100 characters or fewer."),
  credits: z.coerce
    .number({ invalid_type_error: "Credits must be a number." })
    .int("Credits must be a whole number.")
    .min(1, "Credits must be at least 1.")
    .max(30, "Credits must be 30 or fewer."),
});

export const courseUpdateSchema = courseCreateSchema;

export const registrationCreateSchema = z.object({
  student_id: z.coerce
    .number({ invalid_type_error: "Select a student." })
    .int()
    .positive("Select a valid student."),
  course_id: z.coerce
    .number({ invalid_type_error: "Select a course." })
    .int()
    .positive("Select a valid course."),
});
