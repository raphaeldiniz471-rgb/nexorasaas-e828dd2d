import asyncio
import os
import json
import requests
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await context.new_page()

        print("--- AUDITORIA: Conexão e Realtime ---")
        await page.goto("http://localhost:8080", wait_until="domcontentloaded")
        
        # Verificar se o Supabase está inicializado no window
        supabase_ready = await page.evaluate("typeof window.supabase !== 'undefined'")
        print(f"Supabase Client global: {supabase_ready}")

        # Injetar script para capturar mudanças no localstorage do render engine (se houver)
        await page.evaluate("""
            window._rt_events = [];
            // Mock de console para capturar logs do Realtime
            const origLog = console.log;
            console.log = (...args) => {
                if (args[0] && typeof args[0] === 'string' && args[0].includes('postgres_changes')) {
                    window._rt_events.push(args[0]);
                }
                origLog(...args);
            };
        """)

        # Tentar detectar o canal de realtime
        # No SystemRenderEngine o canal é: project-updates-{projectId}
        # Mas não temos o projectId fácil aqui sem navegar.
        
        print("\n--- TESTE: Mutation Engine (Simulação) ---")
        # Vamos verificar se o arquivo de orquestrador exporta as funções corretamente
        # (isso seria no node, mas podemos checar se o build expõe algo ou se há erros de import)
        
        print("\n--- VERIFICAÇÃO DE ARQUIVOS CRÍTICOS ---")
        files = ["src/lib/edit-orchestrator-brain.server.ts", "src/components/ai-builder/system-render-engine.tsx"]
        for f in files:
            exists = os.path.exists(f)
            print(f"Arquivo {f} existe: {exists}")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
