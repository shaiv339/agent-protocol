/** RuleBasedPlanner — executes capability steps in sequence with policy checks. */
import type { Manifest, ManifestCapability } from 'agent-sdk';
import crypto from 'crypto';

/**
 * PlanStep - a single step in the agent's execution plan.
 */
export interface PlanStep {
    capabilityId: string;
    description: string;
    inputBuilder: (context: PlanContext) => Record<string, unknown>;
}

/**
 * PlanContext — accumulated state from previous steps.
 */
export interface PlanContext {
    goal: string;
    searchQuery: string;
    selectedProductId?: string;
    selectedProductName?: string;
    selectedProductPrice?: number;
    cartState?: Record<string, unknown>;
    checkoutState?: Record<string, unknown>;
    approvalToken?: string;
    results: Map<string, unknown>;
}

/**
 * IPlanner — interface for swappable planners (rule-based now, LLM later).
 */
export interface IPlanner {
    plan(manifest: Manifest, goal: string): PlanStep[];
}

/**
 * RuleBasedPlanner — simple rule-based planner that follows a fixed flow:
 * search -> get_product -> add_to_cart -> view_cart -> checkout_preview -> place_order
 */
export class RuleBasedPlanner implements IPlanner {
    /**
     * Extract a search query from a natural language goal.
     * E.g. "buy Wireless Bluetooth Headphones qty 1" -> "Wireless Bluetooth Headphones"
     */
    private extractQuery(goal: string): string {
        // Remove common action words and quantity info
        let query = goal
            .replace(/^(buy|purchase|order|get|find)\s+/i, '')
            .replace(/\s+qty\s+\d+/i, '')
            .replace(/\s+quantity\s+\d+/i, '')
            .replace(/\s+x\s*\d+/i, '')
            .trim();

        // If the query is too generic, just use it as-is
        return query || goal;
    }

    private extractQuantity(goal: string): number {
        const match = goal.match(/qty\s+(\d+)/i) || goal.match(/quantity\s+(\d+)/i) || goal.match(/x\s*(\d+)/i);
        return match ? parseInt(match[1], 10) : 1;
    }

    plan(manifest: Manifest, goal: string): PlanStep[] {
        const searchQuery = this.extractQuery(goal);
        const quantity = this.extractQuantity(goal);

        const steps: PlanStep[] = [
            {
                capabilityId: 'CAP::commerce::search_products::v1',
                description: `Search for products matching: "${searchQuery}"`,
                inputBuilder: () => ({ query: searchQuery }),
            },
            {
                capabilityId: 'CAP::commerce::get_product::v1',
                description: 'Get details of the best matching product',
                inputBuilder: (ctx) => {
                    if (!ctx.selectedProductId) throw new Error('No product selected from search results');
                    return { product_id: ctx.selectedProductId };
                },
            },
            {
                capabilityId: 'CAP::commerce::add_to_cart::v1',
                description: `Add ${quantity} unit(s) to cart`,
                inputBuilder: (ctx) => {
                    if (!ctx.selectedProductId) throw new Error('No product selected');
                    return { product_id: ctx.selectedProductId, qty: quantity };
                },
            },
            {
                capabilityId: 'CAP::commerce::view_cart::v1',
                description: 'View current cart contents',
                inputBuilder: () => ({}),
            },
            {
                capabilityId: 'CAP::commerce::checkout_preview::v1',
                description: 'Generate checkout preview with verification snapshot',
                inputBuilder: () => ({}),
            },
            {
                capabilityId: 'CAP::commerce::place_order::v1',
                description: 'Place the order (requires approval)',
                inputBuilder: (ctx) => {
                    if (!ctx.approvalToken) throw new Error('No approval token available');
                    return { approval_token: ctx.approvalToken };
                },
            },
        ];

        return steps;
    }
}
