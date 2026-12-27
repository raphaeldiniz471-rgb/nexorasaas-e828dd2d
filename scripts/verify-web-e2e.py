#!/usr/bin/env python3
"""Nexora Parte 4 — WEB-01..WEB-09 browser E2E.

All credentials and deployment URLs are supplied through environment variables.
This script uses the published app UI; it never calls the app API to create records.
No cleanup is performed. Run only against disposable test projects/accounts.
"""
import asyncio
import json
import os
import re
import sys
import uuid
import zipfile
from pathlib import Path
from urllib.parse import urljoin

from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeoutError

REQUIRED = (
    "BASE_URL", "PROJECT_A_ID", "PROJECT_B_ID", "PROJECT_URL_TEMPLATE",
    "EMAIL_A", "EMAIL_B", "TEST_PASSWORD", "E2E_RECORD_FIELDS_JSON",
    "E2E_EXPORT_URL",
)
missing = [name for name in REQUIRED if not os.getenv(name, "").strip()]
if missing:
    print("Variáveis obrigatórias ausentes: " + ", ".join(missing), file=sys.stderr)
    raise SystemExit(2)

BASE_URL = os.environ["BASE_URL"].strip()
PROJECT_A_ID = os.environ["PROJECT_A_ID"].strip()
PROJECT_B_ID = os.environ["PROJECT_B_ID"].strip()
PROJECT_URL_TEMPLATE = os.environ["PROJECT_URL_TEMPLATE"].strip()
EMAIL_A = os.environ["EMAIL_A"].strip()
EMAIL_B = os.environ["EMAIL_B"].strip()
TEST_PASSWORD = os.environ["TEST_PASSWORD"]
SCREENSHOT_DIR = Path(os.getenv("E2E_SCREENSHOT_DIR", "/tmp/browser")).expanduser()
HEADLESS = os.getenv("E2E_HEADLESS", "1").strip().lower() not in ("0", "false", "no")
MODULE_LABEL = os.getenv("E2E_MODULE_LABEL", "").strip()
NEW_BUTTON_RE = os.getenv("E2E_NEW_BUTTON_REGEX", r"Novo|Adicionar|Cadastrar|Criar")
SAVE_BUTTON_RE = os.getenv("E2E_SAVE_BUTTON_REGEX", r"Salvar|Cadastrar|Adicionar|Confirmar")
EXPORT_BUTTON_RE = os.getenv("E2E_EXPORT_BUTTON_REGEX", r"Baixar ZIP|Exportar ZIP|Baixar projeto|Exportar")
FAIL_MODULE_VIEW = os.getenv("E2E_FAIL_MODULE_VIEW", "").strip()
FIELDS = json.loads(os.environ["E2E_RECORD_FIELDS_JSON"])
EXPORT_URL = os.environ["E2E_EXPORT_URL"].strip()
BUILDER_EMAIL = os.getenv("E2E_BUILDER_EMAIL", "").strip()
BUILDER_PASSWORD = os.getenv("E2E_BUILDER_PASSWORD", "")
RESULTS = []
UNIQUE_MARKER = "{unique}"

for name, value in (("PROJECT_A_ID", PROJECT_A_ID), ("PROJECT_B_ID", PROJECT_B_ID)):
    if not re.fullmatch(r"[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}", value):
        raise SystemExit(name + " precisa ser UUID.")
if PROJECT_A_ID == PROJECT_B_ID:
    raise SystemExit("PROJECT_A_ID e PROJECT_B_ID devem ser diferentes.")
if EMAIL_A.lower() == EMAIL_B.lower() or len(TEST_PASSWORD) < 6:
    raise SystemExit("Use dois e-mails distintos e senha de teste válida.")
if not isinstance(FIELDS, dict) or not FIELDS or not all(isinstance(k, str) and isinstance(v, str) for k, v in FIELDS.items()):
    raise SystemExit("E2E_RECORD_FIELDS_JSON deve ser um objeto JSON de rótulo:valor (strings).")
if not any(UNIQUE_MARKER in value for value in FIELDS.values()):
    raise SystemExit("Inclua {unique} em ao menos um valor de E2E_RECORD_FIELDS_JSON para identificar o registro descartável.")
if "{project_id}" not in PROJECT_URL_TEMPLATE:
    raise SystemExit("PROJECT_URL_TEMPLATE deve conter {project_id}.")
if not BASE_URL.startswith(("https://", "http://")):
    raise SystemExit("BASE_URL precisa ser HTTP(S).")

def project_url(project_id):
    raw = PROJECT_URL_TEMPLATE.replace("{project_id}", project_id)
    return urljoin(BASE_URL.rstrip("/") + "/", raw)

def export_url():
    return urljoin(BASE_URL.rstrip("/") + "/", EXPORT_URL.replace("{project_id}", PROJECT_A_ID))

async def shot(page, case_id):
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(SCREENSHOT_DIR / (case_id.lower().replace("/", "-") + ".png")), full_page=True)

async def login(page, url, email):
    await page.goto(url, wait_until="domcontentloaded", timeout=60000)
    form = page.locator("#nx-auth")
    await form.wait_for(state="visible", timeout=30000)
    await form.locator('input[name="email"]').fill(email)
    await form.locator('input[name="password"]').fill(TEST_PASSWORD)
    await form.get_by_role("button", name=re.compile(r"Continuar", re.I)).first.click()
    await page.locator("#nx-modules").wait_for(state="visible", timeout=45000)
    await page.locator("#nx-auth").wait_for(state="hidden", timeout=45000)
    await page.frame_locator("#nx-modules").get_by_role("navigation", name="Módulos").wait_for(timeout=45000)

def module_frame(page):
    return page.frame_locator("#nx-modules")

async def choose_module(page):
    frame = module_frame(page)
    nav = frame.get_by_role("navigation", name="Módulos")
    if MODULE_LABEL:
        await nav.get_by_role("button", name=re.compile(re.escape(MODULE_LABEL), re.I)).click()
    else:
        await nav.get_by_role("button").first.click()
    return frame

async def create_record(page, suffix, wait_for_visible=True):
    frame = await choose_module(page)
    await frame.get_by_role("button", name=re.compile(NEW_BUTTON_RE, re.I)).first.click()
    for label, raw_value in FIELDS.items():
        await frame.get_by_label(label, exact=True).fill(raw_value.replace(UNIQUE_MARKER, suffix))
    await frame.get_by_role("button", name=re.compile(SAVE_BUTTON_RE, re.I)).last.click()
    unique_text = next(v.replace(UNIQUE_MARKER, suffix) for v in FIELDS.values() if UNIQUE_MARKER in v)
    if wait_for_visible:
        await frame.get_by_text(unique_text, exact=False).first.wait_for(state="visible", timeout=30000)
    else:
        await page.wait_for_timeout(1200)
    return unique_text

async def record_result(case_id, page, detail=""):
    await shot(page, case_id)
    RESULTS.append((case_id, "APROVADO", detail))

async def record_failure(case_id, page, exc):
    try:
        await shot(page, case_id)
    except Exception:
        pass
    RESULTS.append((case_id, "REPROVADO", type(exc).__name__))

async def run():
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=HEADLESS)
        context_a = await browser.new_context(accept_downloads=True)
        context_b = await browser.new_context(accept_downloads=True)
        page_a = await context_a.new_page()
        page_b = await context_b.new_page()
        app_a = os.getenv("PROJECT_A_URL", "").strip() or project_url(PROJECT_A_ID)

        # WEB-01 — independent accounts and browser contexts.
        try:
            await login(page_a, app_a, EMAIL_A)
            await login(page_b, app_a, EMAIL_B)
            if await page_a.locator("#nx-auth").is_visible() or await page_b.locator("#nx-auth").is_visible():
                raise AssertionError("Uma das sessões não foi autenticada.")
            await record_result("WEB-01", page_a, "Duas contas em contextos independentes autenticadas no mesmo projeto.")
        except Exception as exc:
            await record_failure("WEB-01", page_a, exc)

        # WEB-02 — create a disposable record through the visible module UI.
        first_unique = ""
        try:
            first_unique = await create_record(page_a, uuid.uuid4().hex[:10])
            await record_result("WEB-02", page_a, "Registro descartável criado pela interface.")
        except Exception as exc:
            await record_failure("WEB-02", page_a, exc)

        # WEB-03 — reload must revalidate the session and fetch persisted data again.
        try:
            if not first_unique:
                raise AssertionError("WEB-02 não criou o registro necessário.")
            await page_a.reload(wait_until="domcontentloaded", timeout=60000)
            await page_a.locator("#nx-modules").wait_for(state="visible", timeout=45000)
            await page_a.locator("#nx-auth").wait_for(state="hidden", timeout=45000)
            frame = await choose_module(page_a)
            await frame.get_by_text(first_unique, exact=False).first.wait_for(timeout=30000)
            await record_result("WEB-03", page_a, "Sessão e registro recuperados após recarga.")
        except Exception as exc:
            await record_failure("WEB-03", page_a, exc)

        # WEB-04 — reopen in a new tab, preserving the same authenticated browser context.
        try:
            reopened = await context_a.new_page()
            await reopened.goto(app_a, wait_until="domcontentloaded", timeout=60000)
            await reopened.locator("#nx-modules").wait_for(state="visible", timeout=45000)
            await reopened.locator("#nx-auth").wait_for(state="hidden", timeout=45000)
            frame = await choose_module(reopened)
            if first_unique:
                await frame.get_by_text(first_unique, exact=False).first.wait_for(timeout=30000)
            await record_result("WEB-04", reopened, "Projeto reaberto em nova aba com sessão e dados recuperados.")
            await reopened.close()
        except Exception as exc:
            await record_failure("WEB-04", page_a, exc)

        # WEB-05/06 — one-shot controlled failure in a single module, then retry that module.
        fault_context = None
        fault_page = None
        fault_frame = None
        fallback = None
        try:
            fault_context = await browser.new_context()
            await fault_context.add_init_script("""
                (() => {
                  const target = %s;
                  let failed = false;
                  Object.defineProperty(window, "__nxLoad", {
                    configurable: true,
                    set(loader) {
                      const wrapped = function(id) {
                        if (!failed && id !== "rules/check.js" && (!target || id === target)) {
                          failed = true;
                          throw new Error("E2E_CONTROLLED_MODULE_FAILURE");
                        }
                        return loader.apply(this, arguments);
                      };
                      Object.defineProperty(window, "__nxLoad", {value: wrapped, writable: true, configurable: true});
                    },
                    get() { return undefined; }
                  });
                })();
            """ % json.dumps(FAIL_MODULE_VIEW))
            fault_page = await fault_context.new_page()
            await login(fault_page, app_a, EMAIL_A)
            fault_frame = module_frame(fault_page)
            fallback = fault_frame.get_by_role("alert").filter(has_text="Este módulo falhou ao abrir.")
            await fallback.wait_for(timeout=30000)
            await record_result("WEB-05", fault_page, "Falha controlada isolada exibiu fallback do módulo.")
        except Exception as exc:
            await record_failure("WEB-05", page_a, exc)
        try:
            if not fallback or not fault_page or not fault_frame:
                raise AssertionError("WEB-05 não confirmou o fallback; retry não pode ser avaliado.")
            await fallback.get_by_role("button", name=re.compile(r"Tentar recarregar módulo", re.I)).click()
            await fallback.wait_for(state="detached", timeout=30000)
            nav = fault_frame.get_by_role("navigation", name="Módulos")
            await nav.get_by_role("button").last.click()
            await nav.get_by_role("button").first.click()
            await record_result("WEB-06", fault_page, "Retry recuperou o módulo; navegação entre módulos continuou funcional.")
        except Exception as exc:
            await record_failure("WEB-06", fault_page or page_a, exc)
        finally:
            if fault_context:
                await fault_context.close()

        # WEB-07 — hold a real list request beyond the host's 25-second AbortController.
        timeout_context = None
        try:
            timeout_context = await browser.new_context()
            timeout_page = await timeout_context.new_page()
            list_seen = asyncio.Event()
            async def delay_list(route):
                try:
                    body = route.request.post_data_json or {}
                except Exception:
                    body = {}
                if body.get("a") == "list" and not list_seen.is_set():
                    list_seen.set()
                    await asyncio.sleep(27)
                try:
                    await route.continue_()
                except Exception:
                    pass
            await timeout_page.route("**/api/public/app-records", delay_list)
            await login(timeout_page, app_a, EMAIL_A)
            await asyncio.wait_for(list_seen.wait(), timeout=30)
            await timeout_page.wait_for_timeout(27000)
            frame = await choose_module(timeout_page)
            await frame.get_by_role("navigation", name="Módulos").get_by_role("button").last.click()
            await create_record(timeout_page, uuid.uuid4().hex[:10])
            await record_result("WEB-07", timeout_page, "Requisição list excedeu 25 s; nova escrita descartável foi aceita após liberação do busy.")
        except Exception as exc:
            await record_failure("WEB-07", page_a, exc)
        finally:
            if timeout_context:
                await timeout_context.close()

        # WEB-08 — server accepts a disposable write, but its response is dropped before the browser.
        uncertain_context = None
        try:
            uncertain_context = await browser.new_context()
            uncertain_page = await uncertain_context.new_page()
            dropped = asyncio.Event()
            async def drop_write_response(route):
                try:
                    body = route.request.post_data_json or {}
                except Exception:
                    body = {}
                if body.get("a") == "put" and not dropped.is_set():
                    response = await route.fetch()
                    if response.status < 500:
                        dropped.set()
                        await route.abort("failed")
                        return
                await route.continue_()
            await uncertain_page.route("**/api/public/app-records", drop_write_response)
            await login(uncertain_page, app_a, EMAIL_A)
            await create_record(uncertain_page, uuid.uuid4().hex[:10], wait_for_visible=False)
            await asyncio.wait_for(dropped.wait(), timeout=45)
            uncertain_frame = module_frame(uncertain_page)
            warning = uncertain_frame.get_by_text(re.compile(r"Confira o registro|atualize a página|não foi possível confirmar", re.I)).first
            await warning.wait_for(timeout=30000)
            await create_record(uncertain_page, uuid.uuid4().hex[:10], wait_for_visible=False)
            blocked = uncertain_frame.get_by_text(re.compile(r"Confira o registro e atualize a página|Operação.*não confirmada|Alteração.*não autorizada", re.I)).first
            await blocked.wait_for(timeout=30000)
            await record_result("WEB-08", uncertain_page, "Resposta descartada após envio; UI informou incerteza e bloqueou nova escrita.")
        except Exception as exc:
            await record_failure("WEB-08", page_a, exc)
        finally:
            if uncertain_context:
                await uncertain_context.close()

        # WEB-09 — browser download, real ZIP extraction, and required package paths.
        try:
            export_page = await context_a.new_page()
            await export_page.goto(export_url(), wait_until="domcontentloaded", timeout=60000)
            if BUILDER_EMAIL and BUILDER_PASSWORD and await export_page.locator('input[type="password"]').count():
                await export_page.locator('input[type="email"]').first.fill(BUILDER_EMAIL)
                await export_page.locator('input[type="password"]').first.fill(BUILDER_PASSWORD)
                await export_page.get_by_role("button", name=re.compile(r"Entrar|Continuar|Acessar", re.I)).first.click()
            async with export_page.expect_download(timeout=60000) as download_info:
                await export_page.get_by_role("button", name=re.compile(EXPORT_BUTTON_RE, re.I)).first.click()
            download = await download_info.value
            zip_path = SCREENSHOT_DIR / ("web-09-" + uuid.uuid4().hex[:8] + ".zip")
            await download.save_as(str(zip_path))
            extract_dir = SCREENSHOT_DIR / ("web-09-extracted-" + uuid.uuid4().hex[:8])
            extract_dir.mkdir(parents=True, exist_ok=False)
            with zipfile.ZipFile(zip_path) as archive:
                names = [n.replace("\\", "/") for n in archive.namelist()]
                required = ("index.html", "styles.css", "app.js")
                missing_files = [name for name in required if not any(n == name or n.endswith("/" + name) for n in names)]
                software_files = [n for n in names if (n.startswith("software/") or "/software/" in n) and not n.endswith("/")]
                if missing_files or not software_files:
                    raise AssertionError("ZIP sem arquivos obrigatórios ou sem software/.")
                for member in archive.infolist():
                    target = (extract_dir / member.filename).resolve()
                    if extract_dir.resolve() not in target.parents and target != extract_dir.resolve():
                        raise AssertionError("Caminho inseguro no ZIP.")
                archive.extractall(extract_dir)
            extracted = [path for path in extract_dir.rglob("*") if path.is_file()]
            if not any(path.name == "index.html" for path in extracted) or not any(path.name == "app.js" for path in extracted):
                raise AssertionError("Extração não contém os arquivos principais.")
            await record_result("WEB-09", export_page, "ZIP baixado e extraído; index.html, styles.css, app.js e software/ presentes.")
        except Exception as exc:
            await record_failure("WEB-09", page_a, exc)

        await context_b.close()
        await context_a.close()
        await browser.close()

    print("ID | RESULTADO | DETALHE")
    for case_id, status, detail in RESULTS:
        print(case_id + " | " + status + " | " + detail)
    print("Capturas/artefatos: " + str(SCREENSHOT_DIR))
    print("Sem limpeza automática. Registros criados são descartáveis e permanecem no ambiente.")
    if len(RESULTS) < 9 or any(status != "APROVADO" for _, status, _ in RESULTS):
        raise SystemExit(1)

if __name__ == "__main__":
    try:
        asyncio.run(run())
    except PlaywrightTimeoutError as exc:
        print("Execução interrompida por timeout do Playwright: " + type(exc).__name__, file=sys.stderr)
        raise SystemExit(1)
    except KeyboardInterrupt:
        print("Execução interrompida pelo operador; nenhuma limpeza automática foi executada.", file=sys.stderr)
        raise SystemExit(130)
