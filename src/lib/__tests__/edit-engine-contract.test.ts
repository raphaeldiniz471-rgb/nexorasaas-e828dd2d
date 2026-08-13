import { describe, it, expect } from 'vitest';
import { z } from 'zod';

const actionSchema = z.object({
  actions: z.array(
    z.object({
      op: z.enum([
        "update_component", "add_component", "remove_component", "reorder_component",
        "update_page", "update_design", "update_text", "update_style", "update_image",
        "update_link", "move_section",
      ]),
      pageId: z.string().nullable(),
      componentId: z.string().nullable(),
      type: z.string().nullable(),
      content: z.unknown().nullable(),
      styles: z.unknown().nullable(),
      orderIndex: z.number().nullable(),
      pageFields: z.unknown().nullable(),
      design: z.unknown().nullable(),
      reason: z.string(),
      property: z.string().nullable().optional(),
      value: z.unknown().nullable().optional(),
    }),
  ),
  summary: z.string(),
  intent: z.string(),
});

describe('Edit Engine Contract', () => {
  it('should validate a structured update_text action', () => {
    const action = {
      actions: [{
        op: 'update_text',
        componentId: '123',
        pageId: null,
        type: null,
        content: null,
        styles: null,
        orderIndex: null,
        pageFields: null,
        design: null,
        property: 'title',
        value: 'Novo Título',
        reason: 'Pedido do usuário'
      }],
      summary: 'Título alterado',
      intent: 'update_text'
    };
    expect(() => actionSchema.parse(action)).not.toThrow();
  });
});
