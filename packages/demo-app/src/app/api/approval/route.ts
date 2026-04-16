import { NextRequest, NextResponse } from 'next/server';
import {
    createApprovalRequest,
    getApprovalRequest,
    approveRequest,
    rejectRequest,
    getApprovalResult,
} from '@/lib/approval';

/**
 * POST /api/approval — Create a new approval request
 * Body: { session_id, capability_id, base_url, summary, verify_snapshot }
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { session_id, capability_id, base_url, summary, verify_snapshot } = body;

        if (!session_id || !capability_id || !summary) {
            return NextResponse.json(
                { error: 'Missing required fields: session_id, capability_id, summary' },
                { status: 400 },
            );
        }

        const approvalReq = createApprovalRequest(
            session_id,
            capability_id,
            base_url || '',
            summary,
            verify_snapshot || {},
        );

        return NextResponse.json({
            request_id: approvalReq.request_id,
            approval_url: `/approve?request_id=${approvalReq.request_id}`,
            expires_at: approvalReq.expires_at,
        });
    } catch (err) {
        return NextResponse.json(
            { error: (err as Error).message },
            { status: 500 },
        );
    }
}

/**
 * GET /api/approval?request_id=... — Get approval request details or check result
 */
export async function GET(request: NextRequest) {
    const requestId = request.nextUrl.searchParams.get('request_id');
    if (!requestId) {
        return NextResponse.json({ error: 'Missing request_id' }, { status: 400 });
    }

    // Check if there's a result first
    const result = getApprovalResult(requestId);
    if (result) {
        return NextResponse.json({
            status: result.approved ? 'approved' : 'rejected',
            token: result.token ? JSON.stringify(result.token) : undefined,
        });
    }

    // Check if still pending
    const pending = getApprovalRequest(requestId);
    if (pending) {
        return NextResponse.json({
            status: 'pending',
            request: pending,
        });
    }

    return NextResponse.json({ error: 'Approval request not found' }, { status: 404 });
}
