"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApprovalClient = void 0;
/**
 * ApprovalClient — handles the approval flow by creating approval requests
 * and polling for results from the demo-app's approval API.
 */
class ApprovalClient {
    baseUrl;
    constructor(baseUrl) {
        this.baseUrl = baseUrl;
    }
    /**
     * Create an approval request and return the URL for human approval.
     */
    async requestApproval(sessionId, capabilityId, summary, verifySnapshot) {
        const res = await fetch(`${this.baseUrl}/api/approval`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                session_id: sessionId,
                capability_id: capabilityId,
                base_url: this.baseUrl,
                summary,
                verify_snapshot: verifySnapshot,
            }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(`Failed to create approval request: ${err.error || res.statusText}`);
        }
        const data = await res.json();
        return {
            requestId: data.request_id,
            approvalUrl: `${this.baseUrl}${data.approval_url}`,
            expiresAt: data.expires_at,
        };
    }
    /**
     * Poll for approval result until approved, rejected, or timeout.
     */
    async waitForApproval(requestId, timeoutMs = 300000, // 5 minutes
    pollIntervalMs = 2000) {
        const startTime = Date.now();
        while (Date.now() - startTime < timeoutMs) {
            const res = await fetch(`${this.baseUrl}/api/approval?request_id=${requestId}`);
            if (!res.ok) {
                throw new Error(`Failed to check approval status: ${res.statusText}`);
            }
            const data = await res.json();
            if (data.status === 'approved') {
                return { approved: true, token: data.token };
            }
            if (data.status === 'rejected') {
                return { approved: false };
            }
            // Still pending, wait and retry
            await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
        }
        throw new Error('Approval request timed out');
    }
}
exports.ApprovalClient = ApprovalClient;
