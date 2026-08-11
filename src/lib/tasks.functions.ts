import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const taskStatusSchema = z.enum(["pending", "in_progress", "completed"]);
const taskPrioritySchema = z.enum(["low", "medium", "high"]);

export const getTasks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => 
    z.object({
      status: taskStatusSchema.optional(),
      priority: taskPrioritySchema.optional(),
      search: z.string().optional(),
    }).optional().parse(data || {})
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("tasks")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });

    if (data?.status) query = query.eq("status", data.status);
    if (data?.priority) query = query.eq("priority", data.priority);
    if (data?.search) query = query.ilike("title", `%${data.search}%`);

    const { data: tasks, error } = await query;
    if (error) throw error;
    return tasks;
  });

export const getTaskStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: tasks, error } = await context.supabase
      .from("tasks")
      .select("status, priority, due_date")
      .eq("user_id", context.userId);

    if (error) throw error;

    const stats = {
      total: tasks.length,
      pending: tasks.filter(t => t.status === "pending").length,
      inProgress: tasks.filter(t => t.status === "in_progress").length,
      completed: tasks.filter(t => t.status === "completed").length,
      highPriority: tasks.filter(t => t.priority === "high").length,
      nearDue: tasks.filter(t => {
        if (!t.due_date || t.status === "completed") return false;
        const due = new Date(t.due_date);
        const soon = new Date();
        soon.setDate(soon.getDate() + 2);
        return due <= soon;
      }).length,
    };

    return stats;
  });

export const createTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => 
    z.object({
      title: z.string().min(1, "Título é obrigatório"),
      description: z.string().optional(),
      status: taskStatusSchema.default("pending"),
      priority: taskPrioritySchema.default("medium"),
      due_date: z.string().optional(),
    }).parse(data)
  )
  .handler(async ({ data, context }) => {
    const { data: task, error } = await context.supabase
      .from("tasks")
      .insert({
        ...data,
        user_id: context.userId,
      })
      .select()
      .single();

    if (error) throw error;
    return task;
  });

export const updateTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => 
    z.object({
      id: z.string().uuid(),
      title: z.string().optional(),
      description: z.string().optional(),
      status: taskStatusSchema.optional(),
      priority: taskPrioritySchema.optional(),
      due_date: z.string().optional(),
    }).parse(data)
  )
  .handler(async ({ data, context }) => {
    const { id, ...updates } = data;
    const { data: task, error } = await context.supabase
      .from("tasks")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", context.userId)
      .select()
      .single();

    if (error) throw error;
    return task;
  });

export const deleteTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("tasks")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);

    if (error) throw error;
    return { success: true };
  });

export const getTask = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: task, error } = await context.supabase
      .from("tasks")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();

    if (error) throw error;
    return task;
  });
