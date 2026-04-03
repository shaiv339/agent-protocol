import { createRegistry } from './capabilities';
import type { CapabilityRegistry } from 'agent-sdk';

/**
 * Singleton registry so all API routes share the same instance.
 * Uses a global variable to survive HMR in Next.js dev mode.
 */
const globalForRegistry = globalThis as unknown as {
    __capabilityRegistry: CapabilityRegistry | undefined;
};

export function getRegistry(): CapabilityRegistry {
    if (!globalForRegistry.__capabilityRegistry) {
        globalForRegistry.__capabilityRegistry = createRegistry();
    }
    return globalForRegistry.__capabilityRegistry;
}
