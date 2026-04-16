import { NextRequest, NextResponse } from 'next/server';
import { approveRequest, rejectRequest } from '@/lib/approval';

/**
 * POST /api/approval/decide — Approve or reject a pending request
 * Body: { request_id, decision: 'approve' | 'reject' }
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { request_id, decision } = body;

        if (!request_id || !decision) {
            return NextResponse.json(
                { error: 'Missing required fields: request_id, decision' },
                { status: 400 },
            );
        }

        if (decision === 'approve') {
            const token = approveRequest(request_id);
            return NextResponse.json({
                status: 'approved',
                token: JSON.stringify(token),
            });
        } else if (decision === 'reject') {
            rejectRequest(request_id);
            return NextResponse.json({ status: 'rejected' });
        } else {
            return NextResponse.json(
                { error: 'Invalid decision. Must be "approve" or "reject"' },
                { status: 400 },
            );
        }
    } catch (err) {
        return NextResponse.json(
            { error: (err as Error).message },
            { status: 500 },
        );
    }
}
