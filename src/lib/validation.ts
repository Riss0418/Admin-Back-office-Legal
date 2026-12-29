import { z } from "zod";
import {
  CONFIDENTIALITY_LEVELS,
  PRACTICE_AREAS,
  RECORD_STATUSES,
  RECORD_TYPES,
} from "./types";

export const createRecordSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, "Title must be at least 4 characters")
    .max(160, "Title must be 160 characters or fewer"),
  clientName: z
    .string()
    .trim()
    .min(2, "Client name is required")
    .max(120, "Client name must be 120 characters or fewer"),
  recordType: z.enum(RECORD_TYPES),
  practiceArea: z.enum(PRACTICE_AREAS),
  status: z.enum(RECORD_STATUSES).default("active"),
  confidentiality: z.enum(CONFIDENTIALITY_LEVELS).default("confidential"),
  assignedPartnerId: z.string().trim().min(1, "Assigned partner is required"),
  jurisdiction: z
    .string()
    .trim()
    .min(2, "Jurisdiction is required")
    .max(80, "Jurisdiction must be 80 characters or fewer"),
  contractValue: z.coerce
    .number()
    .min(0, "Value cannot be negative")
    .max(10_000_000_000, "Value exceeds maximum allowed"),
  filingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  retentionYears: z.coerce.number().int().min(1).max(99).default(7),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer")
    .default(""),
  tags: z
    .array(z.string().trim().min(1).max(32))
    .max(8)
    .default([]),
});

export const updateRecordSchema = createRecordSchema.partial().extend({
  version: z.number().int().min(1).optional(),
  reason: z.string().trim().max(300).optional(),
});

export const bulkActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("status"),
    ids: z.array(z.string().min(1)).min(1, "Select at least one record").max(100),
    status: z.enum(RECORD_STATUSES),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("assign"),
    ids: z.array(z.string().min(1)).min(1, "Select at least one record").max(100),
    assignedPartnerId: z.string().min(1, "Select a partner or counsel"),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("confidentiality"),
    ids: z.array(z.string().min(1)).min(1, "Select at least one record").max(100),
    confidentiality: z.enum(CONFIDENTIALITY_LEVELS),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("archive"),
    ids: z.array(z.string().min(1)).min(1, "Select at least one record").max(100),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("restore"),
    ids: z.array(z.string().min(1)).min(1, "Select at least one record").max(100),
    reason: z.string().trim().max(300).optional(),
  }),
]);

export type CreateRecordInput = z.infer<typeof createRecordSchema>;
export type UpdateRecordInput = z.infer<typeof updateRecordSchema>;
export type BulkActionInput = z.infer<typeof bulkActionSchema>;
