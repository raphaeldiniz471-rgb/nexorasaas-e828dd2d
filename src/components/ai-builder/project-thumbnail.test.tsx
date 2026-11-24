// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({ stored: vi.fn(), source: vi.fn(), save: vi.fn(), visibility: undefined as IntersectionObserverCallback | undefined }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/project-thumbnail.functions", () => ({ getProjectThumbnail: mocks.stored, readProjectThumbnailSource: mocks.source, saveProjectThumbnail: mocks.save }));
import { ProjectThumbnail } from "./project-thumbnail";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) { mocks.visibility = callback; }
    observe() {} disconnect() {}
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("does not request offscreen previews and reuses a stored preview without recapturing", async () => {
  mocks.stored.mockResolvedValue({ url: "https://example.org/existing-preview" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><ProjectThumbnail projectId="project" versionId="version" url={null} /></QueryClientProvider>);
  expect(mocks.stored).not.toHaveBeenCalled();
  act(() => mocks.visibility?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
  await waitFor(() => expect(mocks.stored).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(client.getQueryData(["project-thumbnail", "project", "version"])).toEqual({ url: "https://example.org/existing-preview" }));
  expect(mocks.source).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});

it("aborts preview reads when the card is no longer visible", async () => {
  mocks.stored.mockImplementation(({ signal }: { signal: AbortSignal }) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))));
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><ProjectThumbnail projectId="project2" versionId="version2" url={null} /></QueryClientProvider>);
  act(() => mocks.visibility?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
  await waitFor(() => expect(mocks.stored).toHaveBeenCalledTimes(1));
  const signal = mocks.stored.mock.calls[0]?.[0]?.signal as AbortSignal | undefined;
  expect(signal?.aborted).toBe(false);
  act(() => mocks.visibility?.([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver));
  expect(signal?.aborted).toBe(true);
  expect(mocks.source).not.toHaveBeenCalled();
});