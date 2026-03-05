import type { ManifestCapability, PolicyConfig } from 'agent-sdk';
/**
 * PolicyEngine — enforces rules before capability invocation.
 */
export declare class PolicyEngine {
    private config;
    private sessionState;
    constructor(config: PolicyConfig);
    /**
     * Validate that a base URL is in the allowlist.
     */
    validateBaseUrl(baseUrl: string): {
        allowed: boolean;
        reason?: string;
    };
    /**
     * Check if a capability can be executed based on policy rules.
     */
    canExecute(capability: ManifestCapability, context: {
        totalPrice?: number;
    }): {
        allowed: boolean;
        requiresApproval: boolean;
        reason?: string;
    };
    /**
     * Update session state after a capability execution.
     */
    updateState(capabilityId: string, result: Record<string, unknown>): void;
    getSessionState(): {
        checkoutDone: boolean;
        cartNotEmpty: boolean;
        totalSpent: number;
        executedCapabilities: string[];
    };
}
