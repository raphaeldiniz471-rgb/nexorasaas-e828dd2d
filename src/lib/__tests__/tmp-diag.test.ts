import { it } from "bun:test";
import { auditAdapterAuthorityEnforcement } from "../adapter-authority-enforcement-gate.server";
it("diag", () => { console.log(JSON.stringify(auditAdapterAuthorityEnforcement(), null, 1)); });
