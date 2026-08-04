import { z } from "zod";
export const SystemSpecSchema = z.object({ 
  systemType: z.string(), 
  intention: z.any().optional(), 
  entities: z.array(z.any()).optional(), 
  states: z.any().optional(), 
  flows: z.any().optional(),
  navigation: z.any().optional(),
  modules: z.array(z.any()).optional()
});
export type SystemSpec = z.infer<typeof SystemSpecSchema>;
export type SystemType = string;
export const generateSystemSpec = async () => { throw new Error("IA_BLOCKED"); };
