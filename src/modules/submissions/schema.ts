import { z } from "zod";

const submitEnvelopeBaseSchema = z.object({
  formVersionId: z.string().cuid(),
  projectSlug: z.string().min(1),
  formSlug: z.string().min(1),
  answers: z.record(z.string(), z.unknown()),
  areaVersionCode: z.string().min(1).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracy: z.number().nonnegative().optional(),
}).strict();

export const publicSubmitEnvelopeSchema = submitEnvelopeBaseSchema;

export const syncSubmitEnvelopeSchema = submitEnvelopeBaseSchema.extend({
  clientSubmissionId: z.string().uuid(),
}).strict();

/** @deprecated Pakai schema route-specific agar sync selalu membawa idempotency key. */
export const submitEnvelopeSchema = publicSubmitEnvelopeSchema;

export type SubmitEnvelopeInput = z.infer<typeof publicSubmitEnvelopeSchema>;
export type SyncSubmitEnvelopeInput = z.infer<typeof syncSubmitEnvelopeSchema>;
