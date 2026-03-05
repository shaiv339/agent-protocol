"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditLogger = void 0;
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * AuditLogger — writes tamper-evident JSONL audit logs with hash chain + ed25519 signatures.
 */
class AuditLogger {
    logDir;
    logFile;
    privateKey;
    publicKey;
    prevHash = '0'.repeat(64); // Genesis hash
    constructor(sessionId) {
        this.logDir = path_1.default.join(process.cwd(), 'logs');
        if (!fs_1.default.existsSync(this.logDir)) {
            fs_1.default.mkdirSync(this.logDir, { recursive: true });
        }
        this.logFile = path_1.default.join(this.logDir, `audit_${sessionId}.jsonl`);
        // Generate or load keypair
        const keyDir = path_1.default.join(process.cwd(), '.keys');
        if (!fs_1.default.existsSync(keyDir))
            fs_1.default.mkdirSync(keyDir, { recursive: true });
        const privPath = path_1.default.join(keyDir, 'runtime_private.pem');
        const pubPath = path_1.default.join(keyDir, 'runtime_public.pem');
        if (fs_1.default.existsSync(privPath) && fs_1.default.existsSync(pubPath)) {
            this.privateKey = crypto_1.default.createPrivateKey(fs_1.default.readFileSync(privPath, 'utf-8'));
            this.publicKey = crypto_1.default.createPublicKey(fs_1.default.readFileSync(pubPath, 'utf-8'));
        }
        else {
            const { publicKey, privateKey } = crypto_1.default.generateKeyPairSync('ed25519');
            fs_1.default.writeFileSync(privPath, privateKey.export({ type: 'pkcs8', format: 'pem' }));
            fs_1.default.writeFileSync(pubPath, publicKey.export({ type: 'spki', format: 'pem' }));
            this.privateKey = privateKey;
            this.publicKey = publicKey;
        }
        // Resume hash chain if log file exists
        if (fs_1.default.existsSync(this.logFile)) {
            const lines = fs_1.default.readFileSync(this.logFile, 'utf-8').trim().split('\n').filter(Boolean);
            if (lines.length > 0) {
                const lastEvent = JSON.parse(lines[lines.length - 1]);
                this.prevHash = lastEvent.event_hash;
            }
        }
    }
    /**
     * Redact sensitive fields from request/response objects.
     */
    redact(obj) {
        if (!obj)
            return undefined;
        const redacted = { ...obj };
        // Redact approval tokens (keep first 8 chars)
        if (typeof redacted.approval_token === 'string') {
            redacted.approval_token = redacted.approval_token.substring(0, 8) + '...[REDACTED]';
        }
        // Redact any field that looks like a token/key
        for (const key of Object.keys(redacted)) {
            if (key.toLowerCase().includes('token') || key.toLowerCase().includes('secret') || key.toLowerCase().includes('password')) {
                if (typeof redacted[key] === 'string') {
                    redacted[key] = redacted[key].substring(0, 8) + '...[REDACTED]';
                }
            }
        }
        return redacted;
    }
    /**
     * Log an audit event with hash chain and signature.
     */
    log(sessionId, type, capabilityId, request, response, stateHashBefore, stateHashAfter) {
        const eventId = crypto_1.default.randomUUID();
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
        const eventHash = crypto_1.default.createHash('sha256').update(hashInput).digest('hex');
        // Sign the event hash
        const signature = crypto_1.default.sign(null, Buffer.from(eventHash), this.privateKey).toString('base64');
        const event = {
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
        fs_1.default.appendFileSync(this.logFile, JSON.stringify(event) + '\n');
        this.prevHash = eventHash;
        return event;
    }
    getLogFile() {
        return this.logFile;
    }
    getPublicKeyPem() {
        return this.publicKey.export({ type: 'spki', format: 'pem' });
    }
}
exports.AuditLogger = AuditLogger;
