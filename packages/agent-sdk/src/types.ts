import { z } from 'zod';

// ─── Risk Level ──────────────────────────────────────────────────────
export type RiskLevel = 'low' | 'medium' | 'high';

// ─── Capability Endpoint ─────────────────────────────────────────────
export interface CapabilityEndpoint {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    path: string;
}

// ─── Capability Definition (used by developers to register) ──────────
export interface CapabilityDefinition<
    TInput extends z.ZodTypeAny = z.ZodTypeAny,
    TOutput extends z.ZodTypeAny = z.ZodTypeAny,
> {
    id: string; // e.g. CAP::commerce::search_products::v1
    description: string;
    inputSchema: TInput;
    outputSchema: TOutput;
    risk: RiskLevel;
    requiresApproval: boolean;
    verifyFields?: string[]; // fields to re-verify for high-risk ops
    handler: (input: z.infer<TInput>, context: HandlerContext) => Promise<z.infer<TOutput>>;
}

// ─── Handler Context (session info passed to capability handlers) ────
export interface HandlerContext {
    sessionId: string;
    approvalToken?: string;
}

// ─── Manifest Types (serialized for GET /agent/manifest) ─────────────
export interface ManifestCapability {
    id: string;
    description: string;
    input_schema: Record<string, unknown>;
    output_schema: Record<string, unknown>;
    risk: RiskLevel;
    requires_approval: boolean;
    verify_fields: string[];
    endpoint: CapabilityEndpoint;
}

export interface Manifest {
    app_name: string;
    app_version: string;
    capabilities: ManifestCapability[];
}

// ─── Approval Types ──────────────────────────────────────────────────
export interface ApprovalRequest {
    request_id: string;
    session_id: string;
    capability_id: string;
    base_url: string;
    summary: string;
    verify_snapshot: Record<string, unknown>;
    created_at: string;
    expires_at: string;
}

export interface ApprovalToken {
    request_id: string;
    session_id: string;
    capability_id: string;
    snapshot: Record<string, unknown>;
    approved_at: string;
    expires_at: string;
    signature: string;
}

// ─── Audit Event Types ───────────────────────────────────────────────
export type AuditEventType =
    | 'CAP_CALL'
    | 'APPROVAL_REQUEST'
    | 'APPROVAL_GRANTED'
    | 'APPROVAL_REJECTED'
    | 'POLICY_BLOCK';

export interface AuditEvent {
    session_id: string;
    event_id: string;
    timestamp: string;
    type: AuditEventType;
    capability_id?: string;
    request?: Record<string, unknown>;
    response?: Record<string, unknown>;
    state_hash_before?: string;
    state_hash_after?: string;
    prev_hash: string;
    event_hash: string;
    signature: string;
}

// ─── Policy Config ───────────────────────────────────────────────────
export interface PolicyConfig {
    max_total_usd: number;
    allowed_base_urls: string[];
    require_approval_for_high_risk: boolean;
}
