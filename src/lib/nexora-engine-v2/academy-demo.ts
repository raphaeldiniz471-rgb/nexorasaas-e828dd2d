import { runUniversalCreation } from "./universal-engine";
import cover from "@/assets/academia-cover.png.asset.json";

/** Explicit demonstration briefing, not a prescribed workout or generated user history. */
export const ACADEMY_PROMPT = `Aplicativo Nexora Fit
Aplicativo pessoal de musculação para registrar exercícios e acompanhar a prática.
Tema escuro em grafite e vermelho.
Categorias: Peito, Costas, Pernas, Ombros
Aba Treinos
Aba Exercícios
- Supino reto com barra (Peito) 3x10 descanso 90s
- Supino inclinado com halteres (Peito) 3x10 descanso 90s
- Crucifixo com halteres (Peito) 3x12 descanso 60s
- Remada curvada com barra (Costas) 3x10 descanso 90s
- Puxada na polia alta (Costas) 3x12 descanso 90s
- Remada unilateral com halteres (Costas) 3x10 descanso 60s
- Agachamento livre com barra (Pernas) 3x10 descanso 90s
- Leg press (Pernas) 3x12 descanso 90s
- Stiff com barra (Pernas) 3x10 descanso 90s
- Desenvolvimento Arnold (Ombros) 3x10 descanso 90s
- Elevação lateral com halteres (Ombros) 3x12 descanso 60s
- Elevação frontal com halteres (Ombros) 3x12 descanso 60s
Aba Histórico
Aba Perfil
Regras: exercícios de exemplo, não prescrição individual.
Cada exercício permite registrar carga em kg, séries e repetições, concluir séries e contar o descanso.
Permitir criar, editar e apagar exercícios, registrar o nome, exportar os dados e ver os exercícios concluídos.
Ferramentas: timer de descanso, contador de copos de água e sequência de prática.
Os registros começam sem cargas ou séries concluídas; nenhum histórico fictício.`;

export function generateAcademyDemo() {
  return runUniversalCreation({ prompt: ACADEMY_PROMPT, projectName: "Nexora Fit", visuals: { hero: cover.url } });
}