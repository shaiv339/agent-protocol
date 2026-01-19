import { z } from 'zod';
import type { CapabilityDefinition, HandlerContext, Manifest } from './types';
/**
 * CapabilityRegistry — developers register capabilities here.
 * The registry builds the manifest and provides handler lookup.
 */
export declare class CapabilityRegistry {
    private capabilities;
    private appName;
    private appVersion;
    constructor(appName: string, appVersion: string);
    /**
     * Register a capability with the system.
     * The capability ID must follow the format CAP::<domain>::<action>::v<major>
     */
    register<TInput extends z.ZodTypeAny, TOutput extends z.ZodTypeAny>(capability: CapabilityDefinition<TInput, TOutput>): void;
    /**
     * Get a registered capability by ID.
     */
    get(id: string): CapabilityDefinition | undefined;
    /**
     * Execute a capability handler with input validation.
     */
    execute(id: string, input: unknown, context: HandlerContext): Promise<unknown>;
    /**
     * Convert a capability ID to its HTTP endpoint path.
     * CAP::commerce::search_products::v1 -> /agent/capability/commerce/search_products/v1
     */
    private capIdToEndpoint;
    /**
     * Build the full manifest object for GET /agent/manifest
     */
    buildManifest(): Manifest;
    /**
     * Get all registered capability IDs.
     */
    listIds(): string[];
}
