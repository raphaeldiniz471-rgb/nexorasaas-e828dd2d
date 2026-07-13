/**
 * Nexora Creative Engine — Diretriz do Cérebro do Criador de Criativos.
 *
 * Cada bloco abaixo é UMA peça do pipeline oficial (derivado dos módulos
 * pexels_client, scene_pipeline, upscale, narration_sync, render_pipeline,
 * project_log e pipeline_orchestrator). O cérebro DEVE respeitar essas
 * regras em toda geração — elas viajam junto do CreativeResult para que
 * qualquer renderer downstream saiba a ordem, o alvo de qualidade e o
 * comportamento esperado de fallback/upscale/narração/log.
 */

export type BrainModule = {
  id:
    | "pexels_client"
    | "scene_pipeline"
    | "upscale"
    | "narration_sync"
    | "render_pipeline"
    | "project_log"
    | "pipeline_orchestrator";
  role: string;
  rules: string[];
};

/** 1. Busca e seleção de mídia real (Pexels, 4K first). */
export const PEXELS_CLIENT: BrainModule = {
  id: "pexels_client",
  role: "Camada de busca de mídia real. Nenhuma IA generativa; apenas banco Pexels.",
  rules: [
    "Chave via env PEXELS_API_KEY (Authorization).",
    "Endpoints: /v1/search (imagens) e /videos/search (vídeos).",
    "Orientation obrigatória: portrait para 9:16/4:5, landscape para 16:9, square para 1:1.",
    "MIN_4K_WIDTH = 3840; fallback aceitável MIN_ACCEPTABLE_WIDTH = 1920.",
    "best_file: se prefer_4k, retorna o maior arquivo com width ≥ 3840; senão o maior ≥ 1920.",
    "Rate-limit 429 → backoff exponencial (2^attempt), até 3 retries.",
    "pick_best_clip(require_4k=True) devolve (None,None) para o cérebro decidir troca de query ou upscale.",
    "Download em stream (chunks 1MB), grava direto na pasta de trabalho da cena.",
  ],
};

/** 2. Pipeline de Cenas — casa storyboard × Pexels × qualidade. */
export const SCENE_PIPELINE: BrainModule = {
  id: "scene_pipeline",
  role: "Orquestra cada cena do storyboard: busca clipe, valida 4K, marca status.",
  rules: [
    "Entrada: Scene { index, description, search_query, duration_seconds, narration_text }.",
    "Primeira tentativa: require_4k=True. Falhou? Segunda tentativa: require_4k=False.",
    "Se nenhum arquivo encontrado → status='falhou' (cérebro tenta nova query).",
    "Arquivo em 4K → status='ok'. Arquivo <4K → status='fallback_upscale'.",
    "Preenche scene.clip_path, resolution, is_4k, needs_upscale.",
    "Summary agrega: total_cenas, em_4k_nativo, precisam_upscale, falharam.",
  ],
};

/** 3. Upscale de fallback (nunca gera pixel novo do zero). */
export const UPSCALE: BrainModule = {
  id: "upscale",
  role: "Resolve cenas 'fallback_upscale' antes da montagem final.",
  rules: [
    "Alvo 4K portrait 2160x3840 ou landscape 3840x2160.",
    "Método 'fast': ffmpeg scale=lanczos + crop (padrão de produção em volume).",
    "Método 'ai': hook Real-ESRGAN (realesrgan-ncnn-vulkan). Se ausente, cai para 'fast'.",
    "Nenhuma IA gera conteúdo novo — apenas upscale de resolução.",
    "Mantém áudio original (-c:a copy) quando existir.",
  ],
};

/** 4. Sincronização de narração — nunca gera voz aqui. */
export const NARRATION_SYNC: BrainModule = {
  id: "narration_sync",
  role: "Alinha duração de cada cena com a duração real do áudio de narração.",
  rules: [
    "Interface NarrationProvider.synthesize(text, scene_index, voice) → path de áudio.",
    "get_audio_duration via ffprobe (format=duration).",
    "Para cada Scene com narration_text: sintetiza, mede, sobrescreve duration_seconds.",
    "Alternativa: split_narration_by_timestamps corta um áudio único do vídeo em pedaços por cena.",
    "TTS real é plugado por fora, sempre sob a marca 'Nexora AI'.",
  ],
};

/** 5. Render final ffmpeg — 4K nativo, sem IA. */
export const RENDER_PIPELINE: BrainModule = {
  id: "render_pipeline",
  role: "Monta o vídeo final a partir das cenas resolvidas.",
  rules: [
    "Canvas: CANVAS_PORTRAIT=2160x3840 | CANVAS_LANDSCAPE=3840x2160.",
    "Por cena: -stream_loop -1 + -t duration → corta/loopa para a duração exata.",
    "Escala: scale=w:h:force_original_aspect_ratio=increase + crop=w:h + setsar=1.",
    "Overlay: drawtext com headline (y=h*0.08) ou CTA (y=h*0.78, box mais escuro).",
    "Branding: logo PNG com transparência, canto configurável, escalado a 18% da largura.",
    "Mux narração por cena: -map 0:v:0 -map 1:a:0, AAC 192k, -shortest.",
    "Concat demuxer + libx264 CRF 15 preset slow + yuv420p + +faststart.",
    "Fps fixo em 30 no preparo por cena.",
  ],
};

/** 6. Log & Histórico — alimenta painel admin de testes. */
export const PROJECT_LOG: BrainModule = {
  id: "project_log",
  role: "Persiste projeto, cenas, logs, erros e histórico de regeneração por etapa.",
  rules: [
    "CreativeProject { project_id, prompt, storyboard, scenes[], final_video_path, logs, errors, history, status }.",
    "Status: em_andamento | concluido | falhou.",
    "log(level, message, step) — erros também vão para project.errors.",
    "record_history(step, action, detail) — 'storyboard'/'cena_N'/'render_final' etc.",
    "regenerate_scene(scene_index, new_data) — incrementa scene.version, mantém demais intactas.",
    "Interface ProjectStore permite trocar JsonProjectStore por DB real sem mudar chamadores.",
  ],
};

/** 7. Orquestrador — ponto de entrada único do pipeline. */
export const PIPELINE_ORCHESTRATOR: BrainModule = {
  id: "pipeline_orchestrator",
  role: "Liga todas as peças na ordem canônica do fluxo de criação.",
  rules: [
    "Ordem obrigatória: storyboard → narração (sync) → busca Pexels (filtro 4K) → upscale de fallback → registrar cenas → render final → log/histórico.",
    "Storyboard é registrado ANTES da narração; history('storyboard','gerado').",
    "sync_scenes_to_narration antes da busca de mídia (a duração final vem da fala).",
    "Cenas com status='falhou' viram log error mas não abortam por si só — abort só se NENHUMA cena for utilizável.",
    "Última cena utilizável recebe is_cta_scene=true (CTA final).",
    "Render falhando → project.status='falhou', log error, re-raise.",
    "Sucesso → project.final_video_path, status='concluido', history('render_final','gerado').",
  ],
};

export const NEXORA_CREATIVE_PIPELINE: BrainModule[] = [
  PEXELS_CLIENT,
  SCENE_PIPELINE,
  UPSCALE,
  NARRATION_SYNC,
  RENDER_PIPELINE,
  PROJECT_LOG,
  PIPELINE_ORCHESTRATOR,
];

/** Diretriz textual injetada em prompts/manifestos do cérebro. */
export const NEXORA_CREATIVE_PIPELINE_DIRECTIVE = NEXORA_CREATIVE_PIPELINE
  .map(
    (m, i) =>
      `${i + 1}. ${m.id.toUpperCase()} — ${m.role}\n   - ${m.rules.join("\n   - ")}`,
  )
  .join("\n\n");
