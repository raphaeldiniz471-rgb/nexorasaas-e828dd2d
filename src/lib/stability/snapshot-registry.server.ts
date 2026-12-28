/**
 * NEXORA STABILITY — SNAPSHOT REGISTRY (Fase 1).
 * 
 * Registra o estado determinístico de cada componente do AI Builder.
 * Utilizado para detectar "Silent Drift" em brains e engines.
 */
import { createHash } from 'crypto';
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type ComponentSnapshot = {
  id: string;
  version: string;
  hash: string;
  timestamp: string;
  metadata: Record<string, any>;
};

const COMPONENT_VERSIONS: Record<string, string> = {
  'ApplicationEngine': '2.1.0',
  'SaaSPipeline': '6.0.0',
  'QualityGate': '6.3.0',
  'IntentClassifier': '1.5.0',
  'ContextScoreEngine': '1.2.0'
};

export function getComponentVersion(id: string): string {
  return COMPONENT_VERSIONS[id] || '0.0.0';
}

export async function takeSnapshot(componentId: string, data: any): Promise<ComponentSnapshot> {
  const content = JSON.stringify(data);
  const hash = createHash('sha256').update(content).digest('hex');
  const snapshot: ComponentSnapshot = {
    id: componentId,
    version: getComponentVersion(componentId),
    hash,
    timestamp: new Date().toISOString(),
    metadata: {
      environment: process.env.NODE_ENV || 'development',
      platform: 'Nexora AI Builder V3'
    }
  };
  
  // Opcional: Persistir no DB para auditoria histórica
  try {
    await supabaseAdmin
      .from('nexora_stability_snapshots' as any)
      .insert(snapshot as any);
  } catch (e) {
    console.warn(`[SnapshotRegistry] Could not persist snapshot for ${componentId}:`, e);
  }

  return snapshot;
}
