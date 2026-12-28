// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const listMock = vi.fn();
const genMock = vi.fn();

vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/project-codegen.functions", () => ({
  listProjectFiles: (...args: unknown[]) => listMock(...args),
  generateProjectCode: (...args: unknown[]) => genMock(...args),
  listProjectCodeBuilds: async () => ({ builds: [] }),
  getCodeBuildStatus: async () => ({ status: "idle" }),
  rollbackCodeBuild: async () => ({ ok: true }),
}));
vi.mock("@/lib/code-chat-edit.functions", () => ({
  editProjectCodeByChat: async () => ({ status: "applied", changes: [] }),
}));


import { SystemCodeTab } from "./system-code-tab";

function renderTab() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SystemCodeTab projectId="11111111-1111-1111-1111-111111111111" />
    </QueryClientProvider>,
  );
}

describe("aba Código (System/SaaS)", () => {
  beforeEach(() => {
    listMock.mockReset();
    genMock.mockReset();
  });

  it("exibe os arquivos recuperados e o conteúdo do código", async () => {
    listMock.mockResolvedValue({
      buildVersion: 3,
      files: [
        { id: "1", path: "src/App.tsx", language: "tsx", bytes: 40, content: "export default function App() {}" },
        { id: "2", path: "src/routes.tsx", language: "tsx", bytes: 20, content: "export const routes = []" },
      ],
    });

    renderTab();

    await waitFor(() => expect(screen.getByText("src/App.tsx")).toBeTruthy());
    expect(screen.getByText("src/routes.tsx")).toBeTruthy();
    expect(screen.getByText(/build v3/)).toBeTruthy();
    const code = screen.getByTestId("code-content");
    expect(code.textContent).toContain("export default function App()");
  });

  it("oferece geração quando nenhuma build existe", async () => {
    listMock.mockResolvedValue({ buildVersion: null, files: [] });
    renderTab();
    await waitFor(() => expect(screen.getByText("Nenhum código gerado ainda")).toBeTruthy());
    expect(screen.getByRole("button", { name: /Gerar código/i })).toBeTruthy();
  });
});
