import type { AuditEvent, AuditEventType } from 'agent-sdk';
/**
 * AuditLogger — writes tamper-evident JSONL audit logs with hash chain + ed25519 signatures.
 */
export declare class AuditLogger {
    private logDir;
    private logFile;
    private privateKey;
    private publicKey;
    private prevHash;
    constructor(sessionId: string);
    /**
     * Redact sensitive fields from request/response objects.
     */
    private redact;
    /**
     * Log an audit event with hash chain and signature.
     */
    log(sessionId: string, type: AuditEventType, capabilityId?: string, request?: Record<string, unknown>, response?: Record<string, unknown>, stateHashBefore?: string, stateHashAfter?: string): AuditEvent;
    getLogFile(): string;
    getPublicKeyPem(): string;
}
