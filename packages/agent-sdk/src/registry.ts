import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type {
    CapabilityDefinition,
    CapabilityEndpoint,
    HandlerContext,
    Manifest,
    ManifestCapability,
} from './types';

// Helper to break TypeScript's excessive type depth with zodToJsonSchema
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function schemaToJson(schema: z.ZodTypeAny): Record<string, unknown> {
    return (zodToJsonSchema as any)(schema) as Record<string, unknown>;
}

/**
 * CapabilityRegistry — developers register capabilities here.
 * The registry builds the manifest and provides handler lookup.
 */
export class CapabilityRegistry {
    private readonly capabilities: Map<string, CapabilityDefinition> = new Map();
    private appName: string;
    private appVersion: string;

    constructor(appName: string, appVersion: string) {
        this.appName = appName;
        this.appVersion = appVersion;
    }

    /**
     * Register a capability with the system.
     * The capability ID must follow the format CAP::<domain>::<action>::v<major>
     */
    register<TInput extends z.ZodTypeAny, TOutput extends z.ZodTypeAny>(
        capability: CapabilityDefinition<TInput, TOutput>,
    ): void {
        if (this.capabilities.has(capability.id)) {
            throw new Error(`Capability already registered: ${capability.id}`);
        }
        this.capabilities.set(capability.id, capability as unknown as CapabilityDefinition);
    }

    /**
     * Get a registered capability by ID.
     */
    get(id: string): CapabilityDefinition | undefined {
        return this.capabilities.get(id);
    }

    /**
     * Execute a capability handler with input validation.
     */
    async execute(id: string, input: unknown, context: HandlerContext): Promise<unknown> {
        const cap = this.capabilities.get(id);
        if (!cap) {
            throw new Error(`Unknown capability: ${id}`);
        }

        // Validate input against schema
        const parsed = cap.inputSchema.parse(input);

        // Execute handler
        const result = await cap.handler(parsed, context);

        // Validate output against schema
        const validatedOutput = cap.outputSchema.parse(result);
        return validatedOutput;
    }

    /**
     * Convert a capability ID to its HTTP endpoint path.
     * CAP::commerce::search_products::v1 -> /agent/capability/commerce/search_products/v1
     */
    private capIdToEndpoint(capId: string): CapabilityEndpoint {
        const parts = capId.replace('CAP::', '').split('::');
        const path = `/agent/capability/${parts.join('/')}`;
        return { method: 'POST', path };
    }

    /**
     * Build the full manifest object for GET /agent/manifest
     */
    buildManifest(): Manifest {
        const capabilities: ManifestCapability[] = [];

        for (const [, cap] of this.capabilities) {
            capabilities.push({
                id: cap.id,
                description: cap.description,
                input_schema: schemaToJson(cap.inputSchema),
                output_schema: schemaToJson(cap.outputSchema),
                risk: cap.risk,
                requires_approval: cap.requiresApproval,
                verify_fields: cap.verifyFields ?? [],
                endpoint: this.capIdToEndpoint(cap.id),
            });
        }

        return {
            app_name: this.appName,
            app_version: this.appVersion,
            capabilities,
        };
    }

    /**
     * Get all registered capability IDs.
     */
    listIds(): Array<string> {
        return Array.from(this.capabilities.keys());
    }
}
