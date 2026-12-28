import asyncio
import os
import json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        # Injetar sessão se disponível (opcional para o teste de cor se pudermos simular via postMessage ou similar)
        # Mas aqui queremos auditar o sistema como um todo.
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await context.new_page()

        # 1. Carregar a página principal
        print("--- AUDITORIA: Carregando APP ---")
        await page.goto("http://localhost:8080", wait_until="networkidle")
        
        # 2. Verificar se o Render Engine está presente
        render_engine = await page.query_selector("[data-nx-preview-portal]")
        print(f"Render Engine Portal encontrado: {render_engine is not None}")

        # 3. Testar simulação de mudança de cor via localStorage (como o sistema faria no DB)
        # Vamos verificar se o CSS do portal muda quando injetamos uma variável de tema.
        print("\n--- TESTE: Sincronização de Design ---")
        
        # Simular o que buildPreviewThemeStyle faria
        await page.evaluate("""
            const portal = document.querySelector('[data-nx-preview-portal]');
            if (portal) {
                portal.style.setProperty('--nx-primary', '#ff0000');
            }
        """)
        
        color = await page.evaluate("""
            const portal = document.querySelector('[data-nx-preview-portal]');
            portal ? getComputedStyle(portal).getPropertyValue('--nx-primary').trim() : 'null'
        """)
        print(f"Cor primária injetada no portal: {color}")

        # 4. Verificar logs de Realtime
        # Vamos ver se há erros de conexão no console
        print("\n--- LOGS DO CONSOLE ---")
        logs = await page.evaluate("window._console_logs || []")
        for log in logs:
            if "supabase" in log.lower() or "realtime" in log.lower():
                print(f"Log: {log}")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
