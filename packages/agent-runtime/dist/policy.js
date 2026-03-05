"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PolicyEngine = void 0;
/**
 * PolicyEngine — enforces rules before capability invocation.
 */
class PolicyEngine {
    config;
    sessionState;
    constructor(config) {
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
    validateBaseUrl(baseUrl) {
        if (this.config.allowed_base_urls.length === 0) {
            return { allowed: true };
        }
        const allowed = this.config.allowed_base_urls.some((url) => baseUrl.startsWith(url));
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
    canExecute(capability, context) {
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
    updateState(capabilityId, result) {
        this.sessionState.executedCapabilities.push(capabilityId);
        if (capabilityId === 'CAP::commerce::add_to_cart::v1') {
            const items = result.items;
            this.sessionState.cartNotEmpty = items && items.length > 0;
        }
        if (capabilityId === 'CAP::commerce::view_cart::v1') {
            const items = result.items;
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
    getSessionState() {
        return { ...this.sessionState };
    }
}
exports.PolicyEngine = PolicyEngine;
