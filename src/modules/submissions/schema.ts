import { z } from "zod";

export const submitEnvelopeSchema = z.object({
  projectSlug: z.string().min(1),
  formSlug: z.string().min(1),
  answers: z.record(z.string(), z.unknown()),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracy: z.number().nonnegative().optional(),
});

export type SubmitEnvelopeInput = z.infer<typeof submitEnvelopeSchema>;
