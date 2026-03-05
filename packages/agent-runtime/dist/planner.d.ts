import type { Manifest } from 'agent-sdk';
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
export declare class RuleBasedPlanner implements IPlanner {
    /**
     * Extract a search query from a natural language goal.
     * E.g. "buy Wireless Bluetooth Headphones qty 1" -> "Wireless Bluetooth Headphones"
     */
    private extractQuery;
    private extractQuantity;
    plan(manifest: Manifest, goal: string): PlanStep[];
}
