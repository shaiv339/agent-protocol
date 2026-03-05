/**
 * ApprovalClient — handles the approval flow by creating approval requests
 * and polling for results from the demo-app's approval API.
 */
export declare class ApprovalClient {
    private baseUrl;
    constructor(baseUrl: string);
    /**
     * Create an approval request and return the URL for human approval.
     */
    requestApproval(sessionId: string, capabilityId: string, summary: string, verifySnapshot: Record<string, unknown>): Promise<{
        requestId: string;
        approvalUrl: string;
        expiresAt: string;
    }>;
    /**
     * Poll for approval result until approved, rejected, or timeout.
     */
    waitForApproval(requestId: string, timeoutMs?: number, // 5 minutes
    pollIntervalMs?: number): Promise<{
        approved: boolean;
        token?: string;
    }>;
}
