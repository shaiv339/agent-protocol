import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import type { ApprovalRequest, ApprovalToken } from 'agent-sdk';

// ─── Key Management (dev keypair using ed25519) ──────────────────────
const KEYS_DIR = path.join(process.cwd(), '.keys');

function ensureKeysDir(): void {
    if (!fs.existsSync(KEYS_DIR)) {
        fs.mkdirSync(KEYS_DIR, { recursive: true });
    }
}

function getOrCreateKeypair(): { publicKey: crypto.KeyObject; privateKey: crypto.KeyObject } {
    ensureKeysDir();
    const privPath = path.join(KEYS_DIR, 'dev_private.pem');
    const pubPath = path.join(KEYS_DIR, 'dev_public.pem');

    if (fs.existsSync(privPath) && fs.existsSync(pubPath)) {
        return {
            privateKey: crypto.createPrivateKey(fs.readFileSync(privPath, 'utf-8')),
            publicKey: crypto.createPublicKey(fs.readFileSync(pubPath, 'utf-8')),
        };
    }

    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    fs.writeFileSync(
        privPath,
        privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
    );
    fs.writeFileSync(
        pubPath,
        publicKey.export({ type: 'spki', format: 'pem' }) as string,
    );
    return { publicKey, privateKey };
}

// ─── Signing & Verification ──────────────────────────────────────────

export function signData(data: string): string {
    const { privateKey } = getOrCreateKeypair();
    const signature = crypto.sign(null, Buffer.from(data), privateKey);
    return signature.toString('base64');
}

export function verifySignature(data: string, signature: string): boolean {
    const { publicKey } = getOrCreateKeypair();
    return crypto.verify(null, Buffer.from(data), publicKey, Buffer.from(signature, 'base64'));
}

export function getPublicKeyPem(): string {
    const { publicKey } = getOrCreateKeypair();
    return publicKey.export({ type: 'spki', format: 'pem' }) as string;
}

// ─── Approval Request Storage (in-memory for demo) ──────────────────
const pendingApprovals: Map<string, ApprovalRequest> = new Map();
const approvalResults: Map<string, { approved: boolean; token?: ApprovalToken }> = new Map();

export function createApprovalRequest(
    sessionId: string,
    capabilityId: string,
    baseUrl: string,
    summary: string,
    verifySnapshot: Record<string, unknown>,
): ApprovalRequest {
    const requestId = crypto.randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000); // 10 minutes to approve

    const request: ApprovalRequest = {
        request_id: requestId,
        session_id: sessionId,
        capability_id: capabilityId,
        base_url: baseUrl,
        summary,
        verify_snapshot: verifySnapshot,
        created_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
    };

    pendingApprovals.set(requestId, request);
    return request;
}

export function getApprovalRequest(requestId: string): ApprovalRequest | undefined {
    return pendingApprovals.get(requestId);
}

export function approveRequest(requestId: string): ApprovalToken {
    const request = pendingApprovals.get(requestId);
    if (!request) throw new Error(`Approval request not found: ${requestId}`);

    const now = new Date();
    if (now > new Date(request.expires_at)) {
        throw new Error('Approval request has expired');
    }

    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // Token valid for 5 minutes

    const tokenData = {
        request_id: request.request_id,
        session_id: request.session_id,
        capability_id: request.capability_id,
        snapshot: request.verify_snapshot,
        approved_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
    };

    const dataToSign = JSON.stringify(tokenData);
    const signature = signData(dataToSign);

    const token: ApprovalToken = { ...tokenData, signature };

    approvalResults.set(requestId, { approved: true, token });
    pendingApprovals.delete(requestId);

    return token;
}

export function rejectRequest(requestId: string): void {
    const request = pendingApprovals.get(requestId);
    if (!request) throw new Error(`Approval request not found: ${requestId}`);

    approvalResults.set(requestId, { approved: false });
    pendingApprovals.delete(requestId);
}

export function getApprovalResult(requestId: string): { approved: boolean; token?: ApprovalToken } | undefined {
    return approvalResults.get(requestId);
}

export function validateApprovalToken(tokenJson: string): ApprovalToken {
    const token: ApprovalToken = JSON.parse(tokenJson);

    // Verify expiry
    if (new Date() > new Date(token.expires_at)) {
        throw new Error('Approval token has expired');
    }

    // Verify signature
    const { signature, ...tokenData } = token;
    const dataToVerify = JSON.stringify(tokenData);
    if (!verifySignature(dataToVerify, signature)) {
        throw new Error('Invalid approval token signature');
    }

    return token;
}
