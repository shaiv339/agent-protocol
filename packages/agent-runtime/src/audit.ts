import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AuditEvent, AuditEventType } from 'agent-sdk';

/**
 * AuditLogger — writes tamper-evident JSONL audit logs with hash chain + ed25519 signatures.
 */
export class AuditLogger {
    private logDir: string;
    private logFile: string;
    private privateKey: crypto.KeyObject;
    private publicKey: crypto.KeyObject;
    private prevHash: string = '0'.repeat(64); // Genesis hash

    constructor(sessionId: string) {
        this.logDir = path.join(process.cwd(), 'logs');
        if (!fs.existsSync(this.logDir)) {
            fs.mkdirSync(this.logDir, { recursive: true });
        }
        this.logFile = path.join(this.logDir, `audit_${sessionId}.jsonl`);

        // Generate or load keypair for ed25519 signing
        const keyDir = path.join(process.cwd(), '.keys');
        if (!fs.existsSync(keyDir)) fs.mkdirSync(keyDir, { recursive: true });

        const privPath = path.join(keyDir, 'runtime_private.pem');
        const pubPath = path.join(keyDir, 'runtime_public.pem');

        if (fs.existsSync(privPath) && fs.existsSync(pubPath)) {
            this.privateKey = crypto.createPrivateKey(fs.readFileSync(privPath, 'utf-8'));
            this.publicKey = crypto.createPublicKey(fs.readFileSync(pubPath, 'utf-8'));
        } else {
            const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
            fs.writeFileSync(privPath, privateKey.export({ type: 'pkcs8', format: 'pem' }) as string);
            fs.writeFileSync(pubPath, publicKey.export({ type: 'spki', format: 'pem' }) as string);
            this.privateKey = privateKey;
            this.publicKey = publicKey;
        }

        // Resume hash chain if log file exists
        if (fs.existsSync(this.logFile)) {
            const lines = fs.readFileSync(this.logFile, 'utf-8').trim().split('\n').filter(Boolean);
            if (lines.length > 0) {
                const lastEvent: AuditEvent = JSON.parse(lines[lines.length - 1]);
                this.prevHash = lastEvent.event_hash;
            }
        }
    }

    /**
     * Redact sensitive fields from request/response objects.
     */
    private redact(obj: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
        if (!obj) return undefined;
        const redacted = { ...obj };
        // Redact approval tokens (keep first 8 chars)
        if (typeof redacted.approval_token === 'string') {
            redacted.approval_token = (redacted.approval_token as string).substring(0, 8) + '...[REDACTED]';
        }
        // Redact any field that looks like a token/key
        for (const key of Object.keys(redacted)) {
            if (key.toLowerCase().includes('token') || key.toLowerCase().includes('secret') || key.toLowerCase().includes('password')) {
                if (typeof redacted[key] === 'string') {
                    redacted[key] = (redacted[key] as string).substring(0, 8) + '...[REDACTED]';
                }
            }
        }
        return redacted;
    }

    /**
     * Log an audit event with hash chain and signature.
     */
    log(
        sessionId: string,
        type: AuditEventType,
        capabilityId?: string,
        request?: Record<string, unknown>,
        response?: Record<string, unknown>,
        stateHashBefore?: string,
        stateHashAfter?: string,
    ): AuditEvent {
        const eventId = crypto.randomUUID();
        const timestamp = new Date().toISOString();

        // Compute event hash: H(prev_hash + event_id + timestamp + type + capability_id)
        const hashInput = [
            this.prevHash,
            eventId,
            timestamp,
            type,
            capabilityId || '',
            JSON.stringify(this.redact(request) || {}),
            JSON.stringify(this.redact(response) || {}),
            stateHashBefore || '',
            stateHashAfter || '',
        ].join('|');

        const eventHash = crypto.createHash('sha256').update(hashInput).digest('hex');

        // Sign the event hash
        const signature = crypto.sign(null, Buffer.from(eventHash), this.privateKey).toString('base64');

        const event: AuditEvent = {
            session_id: sessionId,
            event_id: eventId,
            timestamp,
            type,
            capability_id: capabilityId,
            request: this.redact(request),
            response: this.redact(response),
            state_hash_before: stateHashBefore,
            state_hash_after: stateHashAfter,
            prev_hash: this.prevHash,
            event_hash: eventHash,
            signature,
        };

        // Write to log
        fs.appendFileSync(this.logFile, JSON.stringify(event) + '\n');
        this.prevHash = eventHash;

        return event;
    }

    getLogFile(): string {
        return this.logFile;
    }

    getPublicKeyPem(): string {
        return this.publicKey.export({ type: 'spki', format: 'pem' }) as string;
    }
}
