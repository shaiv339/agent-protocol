import type { Manifest, ManifestCapability, PolicyConfig } from 'agent-sdk';

/**
 * PolicyEngine — enforces rules before capability invocation.
 */
export class PolicyEngine {
    private config: PolicyConfig;
    private sessionState: {
        checkoutDone: boolean;
        cartNotEmpty: boolean;
        totalSpent: number;
        executedCapabilities: string[];
    };

    constructor(config: PolicyConfig) {
        this.config = config;
        this.sessionState = {
            checkoutDone: false,
            cartNotEmpty: false,
            totalSpent: 0,
            executedCapabilities: [],
        };
    }

    /**
     * Validate that a base URL is in the allowlist.
     */
    validateBaseUrl(baseUrl: string): { allowed: boolean; reason?: string } {
        if (this.config.allowed_base_urls.length === 0) {
            return { allowed: true };
        }
        const allowed = this.config.allowed_base_urls.some((url) =>
            baseUrl.startsWith(url),
        );
        if (!allowed) {
            return {
                allowed: false,
                reason: `Base URL ${baseUrl} is not in the allowlist: ${this.config.allowed_base_urls.join(', ')}`,
            };
        }
        return { allowed: true };
    }

    /**
     * Check if a capability can be executed based on policy rules.
     */
    canExecute(
        capability: ManifestCapability,
        context: { totalPrice?: number },
    ): { allowed: boolean; requiresApproval: boolean; reason?: string } {
        // Check spending limit
        if (context.totalPrice && capability.id.includes('place_order')) {
            if (context.totalPrice > this.config.max_total_usd) {
                return {
                    allowed: false,
                    requiresApproval: false,
                    reason: `Order total $${context.totalPrice} exceeds spending limit of $${this.config.max_total_usd}`,
                };
            }
        }

        // Check preconditions for place_order
        if (capability.id === 'CAP::commerce::place_order::v1') {
            if (!this.sessionState.cartNotEmpty) {
                return {
                    allowed: false,
                    requiresApproval: false,
                    reason: 'Cannot place order: cart is empty',
                };
            }
            if (!this.sessionState.checkoutDone) {
                return {
                    allowed: false,
                    requiresApproval: false,
                    reason: 'Cannot place order: checkout_preview has not been completed',
                };
            }
        }

        // Determine if approval is needed
        let requiresApproval = capability.requires_approval;
        if (this.config.require_approval_for_high_risk && capability.risk === 'high') {
            requiresApproval = true;
        }

        return { allowed: true, requiresApproval };
    }

    /**
     * Update session state after a capability execution.
     */
    updateState(capabilityId: string, result: Record<string, unknown>): void {
        this.sessionState.executedCapabilities.push(capabilityId);

        if (capabilityId === 'CAP::commerce::add_to_cart::v1') {
            const items = result.items as Array<unknown>;
            this.sessionState.cartNotEmpty = items && items.length > 0;
        }

        if (capabilityId === 'CAP::commerce::view_cart::v1') {
            const items = result.items as Array<unknown>;
            this.sessionState.cartNotEmpty = items && items.length > 0;
        }

        if (capabilityId === 'CAP::commerce::checkout_preview::v1') {
            this.sessionState.checkoutDone = true;
        }

        if (capabilityId === 'CAP::commerce::place_order::v1') {
            this.sessionState.cartNotEmpty = false;
            this.sessionState.checkoutDone = false;
            if (result.total_price && typeof result.total_price === 'number') {
                this.sessionState.totalSpent += result.total_price;
            }
        }
    }

    /** Returns a shallow copy of the current session state. */
    getSessionState() {
        return { ...this.sessionState };
    }
}
