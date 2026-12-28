import { securityGate, SecurityContext, Capability } from './security-intelligence.server';

export class SecurityAnomalyDetector {
  async monitorActivity(context: SecurityContext, payload: any) {
    const isAnomaly = await securityGate.detectAnomaly(context, payload);
    if (isAnomaly) {
      console.warn(`[SecurityAnomaly] Potential threat detected for tenant ${context.tenantId}`);
      // Trigger containment if critical
    }
  }
}

export const anomalyDetector = new SecurityAnomalyDetector();
