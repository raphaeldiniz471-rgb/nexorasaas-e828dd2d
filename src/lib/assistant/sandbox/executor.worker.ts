import variant from "@jitl/quickjs-wasmfile-release-sync";
import wasmUrl from "@jitl/quickjs-wasmfile-release-sync/wasm?url";
import { newQuickJSWASMModuleFromVariant, newVariant } from "quickjs-emscripten-core";
import { evaluateCode } from "./engine";
import { failure, prepareInput } from "./contract";

const scope = self as unknown as {
  postMessage: (value: unknown) => void;
  onmessage: ((event: MessageEvent) => void) | null;
};
void newQuickJSWASMModuleFromVariant(newVariant(variant, { wasmLocation: wasmUrl })).then(module => {
  scope.onmessage = event => {
    const request: unknown = event.data;
    if (!request || typeof request !== "object" || !("code" in request) || !("inputJson" in request) ||
      typeof request.code !== "string" || typeof request.inputJson !== "string") {
      scope.postMessage(failure("invalid_input")); return;
    }
    try {
      if (prepareInput(request.code, JSON.parse(request.inputJson)) === null) {
        scope.postMessage(failure("invalid_input")); return;
      }
      scope.postMessage(evaluateCode(module, request.code, request.inputJson));
    } catch { scope.postMessage(failure("invalid_input")); }
  };
  scope.postMessage({ type: "ready" });
}).catch(() => scope.postMessage(failure("unavailable")));