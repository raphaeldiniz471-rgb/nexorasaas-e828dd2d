import { z } from "zod";
export const FieldSchema = z.object({ name: z.string() });
export const EntitySchema = z.object({ name: z.string(), fields: z.array(FieldSchema) });
export const SystemSpecSchema = z.object({ systemType: z.string(), intention: z.any(), entities: z.array(EntitySchema), states: z.any(), flows: z.any() });
export type SystemSpec = z.infer<typeof SystemSpecSchema>;
export type SystemType = string;
export const generateSystemSpec = async () => { throw new Error("IA_BLOCKED"); };
