import { NextRequest, NextResponse } from 'next/server';
import { getRegistry } from '@/lib/registry-singleton';
import { validateApprovalToken, getApprovalRequest } from '@/lib/approval';
import { getSessionSnapshot } from '@/lib/db';

/**
 * POST /agent/capability/[...path]
 * Dynamic route that handles all capability invocations.
 * Path segments map to the capability ID:
 *   /agent/capability/commerce/search_products/v1 -> CAP::commerce::search_products::v1
 */
export async function POST(
    request: NextRequest,
    { params }: { params: { path: string[] } },
) {
    try {
        const pathSegments = params.path;
        const capabilityId = `CAP::${pathSegments.join('::')}`;

        const registry = getRegistry();
        const capability = registry.buildManifest().capabilities.find((c) => c.id === capabilityId);

        if (!capability) {
            return NextResponse.json(
                { error: `Unknown capability: ${capabilityId}` },
                { status: 404 },
            );
        }

        const body = await request.json().catch(() => ({}));

        // Extract session_id from header or body
        const sessionId =
            request.headers.get('x-session-id') || (body as Record<string, string>).session_id || 'default';

        // For high-risk capabilities that require approval, validate the token
        if (capability.requires_approval) {
            const approvalTokenStr = (body as Record<string, string>).approval_token;
            if (!approvalTokenStr) {
                return NextResponse.json(
                    { error: 'Approval token required for this capability' },
                    { status: 403 },
                );
            }

            try {
                const token = validateApprovalToken(approvalTokenStr);

                // Verify the token matches this capability
                if (token.capability_id !== capabilityId) {
                    return NextResponse.json(
                        { error: 'Approval token is for a different capability' },
                        { status: 403 },
                    );
                }

                // Verify snapshot fields match current state
                if (capability.verify_fields.length > 0) {
                    const currentSnapshot = getSessionSnapshot(sessionId);
                    if (!currentSnapshot) {
                        return NextResponse.json(
                            { error: 'No checkout snapshot available — run checkout_preview first' },
                            { status: 400 },
                        );
                    }

                    for (const field of capability.verify_fields) {
                        const snapshotValue = token.snapshot[field];
                        const currentValue = (currentSnapshot as Record<string, unknown>)[field];
                        if (String(snapshotValue) !== String(currentValue)) {
                            return NextResponse.json(
                                {
                                    error: `Verification field mismatch: ${field}`,
                                    expected: snapshotValue,
                                    actual: currentValue,
                                },
                                { status: 409 },
                            );
                        }
                    }
                }
            } catch (err) {
                return NextResponse.json(
                    { error: `Token validation failed: ${(err as Error).message}` },
                    { status: 403 },
                );
            }
        }

        // Execute the capability
        const result = await registry.execute(capabilityId, body, {
            sessionId,
            approvalToken: (body as Record<string, string>).approval_token,
        });

        return NextResponse.json({
            capability_id: capabilityId,
            session_id: sessionId,
            result,
        });
    } catch (err) {
        const message = (err as Error).message || 'Internal server error';
        return NextResponse.json({ error: message }, { status: 400 });
    }
}
