import { describe, it, expect } from "vitest";
import { 
  getSystemSpecVersion, 
  incrementSystemSpecVersion, 
  getRuntimeSpecVersion,
  setRuntimeSpecVersion,
  isRuntimeConsistent 
} from "../system-spec-version-registry.server";

describe("Runtime Invalidation Mechanism", () => {
  it("should increment spec version and detect inconsistency", () => {
    const projectId = "test-project-invalidation";
    const initialVersion = getSystemSpecVersion(projectId);
    const initialRuntimeVersion = getRuntimeSpecVersion(projectId);
    
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    incrementSystemSpecVersion(projectId);
    
    expect(getSystemSpecVersion(projectId)).toBe(initialVersion + 1);
    expect(isRuntimeConsistent(projectId)).toBe(false);
  });

  it("should synchronize runtime version after load simulation", () => {
    const projectId = "test-project-sync";
    incrementSystemSpecVersion(projectId);
    const newSpecVersion = getSystemSpecVersion(projectId);
    
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    // Simula o que a Factory faz após reconstruir o runtime
    setRuntimeSpecVersion(projectId, newSpecVersion);
    
    expect(getRuntimeSpecVersion(projectId)).toBe(newSpecVersion);
    expect(isRuntimeConsistent(projectId)).toBe(true);
  });
});
