import { z } from "zod";
export const BlueprintPageSchema = z.object({ slug: z.string(), title: z.string(), type: z.string() });
export const BlueprintSchema = z.object({ pages: z.array(BlueprintPageSchema) });
export type Blueprint = z.infer<typeof BlueprintSchema>;
export type BlueprintPage = z.infer<typeof BlueprintPageSchema>;
export const planBlueprint = async () => { throw new Error("IA_BLOCKED"); };
export const blueprintToDirective = () => "";
