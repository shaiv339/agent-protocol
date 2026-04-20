'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';

interface ApprovalDetails {
    request_id: string;
    session_id: string;
    capability_id: string;
    summary: string;
    verify_snapshot: Record<string, unknown>;
    expires_at: string;
}

function ApprovalContent() {
    const searchParams = useSearchParams();
    const requestId = searchParams.get('request_id');

    const [details, setDetails] = useState<ApprovalDetails | null>(null);
    const [status, setStatus] = useState<'loading' | 'pending' | 'approved' | 'rejected' | 'error'>('loading');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!requestId) {
            setStatus('error');
            setError('No request_id provided');
            return;
        }

        async function loadDetails() {
            try {
                const res = await fetch(`/api/approval?request_id=${requestId}`);
                const data = await res.json();

                if (data.status === 'pending') {
                    setDetails(data.request);
                    setStatus('pending');
                } else if (data.status === 'approved') {
                    setStatus('approved');
                } else if (data.status === 'rejected') {
                    setStatus('rejected');
                } else {
                    setStatus('error');
                    setError(data.error || 'Request not found');
                }
            } catch {
                setStatus('error');
                setError('Failed to load approval request');
            }
        }

        loadDetails();
    }, [requestId]);

    async function handleDecision(decision: 'approve' | 'reject') {
        setSubmitting(true);
        try {
            const res = await fetch('/api/approval/decide', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ request_id: requestId, decision }),
            });
            const data = await res.json();
            setStatus(data.status === 'approved' ? 'approved' : 'rejected');
        } catch {
            setError('Failed to submit decision');
        }
        setSubmitting(false);
    }

    return (
        <div style={{
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
            padding: '20px',
        }}>
            <div style={{
                background: 'rgba(255, 255, 255, 0.05)',
                backdropFilter: 'blur(20px)',
                borderRadius: '24px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                padding: '48px',
                maxWidth: '560px',
                width: '100%',
                color: '#fff',
                boxShadow: '0 32px 64px rgba(0, 0, 0, 0.4)',
            }}>
                {/* Header */}
                <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                    <div style={{
                        width: '64px', height: '64px', borderRadius: '16px',
                        background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        margin: '0 auto 16px', fontSize: '28px',
                    }}>🛡️</div>
                    <h1 style={{ fontSize: '24px', fontWeight: 700, margin: 0 }}>Agent Approval Required</h1>
                    <p style={{ color: 'rgba(255,255,255,0.5)', marginTop: '8px', fontSize: '14px' }}>
                        An AI agent is requesting permission to perform a high-risk action
                    </p>
                </div>

                {status === 'loading' && (
                    <div style={{ textAlign: 'center', padding: '40px 0' }}>
                        <div style={{
                            width: '40px', height: '40px', border: '3px solid rgba(255,255,255,0.1)',
                            borderTopColor: '#f093fb', borderRadius: '50%',
                            animation: 'spin 1s linear infinite', margin: '0 auto',
                        }} />
                        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
                        <p style={{ color: 'rgba(255,255,255,0.5)', marginTop: '16px' }}>Loading request...</p>
                    </div>
                )}

                {status === 'error' && (
                    <div style={{
                        background: 'rgba(245, 87, 108, 0.15)', border: '1px solid rgba(245, 87, 108, 0.3)',
                        borderRadius: '12px', padding: '16px', textAlign: 'center',
                    }}>
                        <p style={{ color: '#f5576c', margin: 0 }}>❌ {error}</p>
                    </div>
                )}

                {status === 'pending' && details && (
                    <>
                        {/* Capability info */}
                        <div style={{
                            background: 'rgba(255,255,255,0.05)', borderRadius: '12px',
                            padding: '20px', marginBottom: '20px',
                        }}>
                            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>Capability</div>
                            <code style={{
                                background: 'rgba(240, 147, 251, 0.15)', color: '#f093fb',
                                padding: '4px 10px', borderRadius: '6px', fontSize: '13px',
                            }}>{details.capability_id}</code>
                        </div>

                        {/* Summary */}
                        <div style={{
                            background: 'rgba(255,255,255,0.05)', borderRadius: '12px',
                            padding: '20px', marginBottom: '20px',
                        }}>
                            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>Summary</div>
                            <p style={{ margin: 0, lineHeight: 1.6, fontSize: '15px' }}>{details.summary}</p>
                        </div>

                        {/* Verify Snapshot */}
                        {Object.keys(details.verify_snapshot).length > 0 && (
                            <div style={{
                                background: 'rgba(255,255,255,0.05)', borderRadius: '12px',
                                padding: '20px', marginBottom: '20px',
                            }}>
                                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '12px' }}>Verification Snapshot</div>
                                {Object.entries(details.verify_snapshot).map(([key, val]) => (
                                    <div key={key} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                        <span style={{ color: 'rgba(255,255,255,0.6)' }}>{key}</span>
                                        <span style={{ fontFamily: 'monospace', color: '#a78bfa' }}>{String(val)}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Expiry */}
                        <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginBottom: '24px' }}>
                            Expires at: {new Date(details.expires_at).toLocaleString()}
                        </div>

                        {/* Buttons */}
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button
                                onClick={() => handleDecision('reject')}
                                disabled={submitting}
                                style={{
                                    flex: 1, padding: '14px 24px', borderRadius: '12px',
                                    border: '1px solid rgba(245, 87, 108, 0.4)', background: 'rgba(245, 87, 108, 0.1)',
                                    color: '#f5576c', fontSize: '15px', fontWeight: 600, cursor: 'pointer',
                                    transition: 'all 0.2s',
                                }}
                            >
                                ✕ Reject
                            </button>
                            <button
                                onClick={() => handleDecision('approve')}
                                disabled={submitting}
                                style={{
                                    flex: 1, padding: '14px 24px', borderRadius: '12px',
                                    border: 'none', background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
                                    color: '#fff', fontSize: '15px', fontWeight: 600, cursor: 'pointer',
                                    transition: 'all 0.2s', boxShadow: '0 4px 16px rgba(56, 239, 125, 0.3)',
                                }}
                            >
                                ✓ Approve
                            </button>
                        </div>
                    </>
                )}

                {status === 'approved' && (
                    <div style={{
                        background: 'rgba(56, 239, 125, 0.1)', border: '1px solid rgba(56, 239, 125, 0.3)',
                        borderRadius: '16px', padding: '32px', textAlign: 'center',
                    }}>
                        <div style={{ fontSize: '48px', marginBottom: '12px' }}>✅</div>
                        <h2 style={{ margin: '0 0 8px', fontSize: '20px' }}>Approved</h2>
                        <p style={{ color: 'rgba(255,255,255,0.5)', margin: 0, fontSize: '14px' }}>
                            The action has been approved. The agent will now proceed.
                        </p>
                    </div>
                )}

                {status === 'rejected' && (
                    <div style={{
                        background: 'rgba(245, 87, 108, 0.1)', border: '1px solid rgba(245, 87, 108, 0.3)',
                        borderRadius: '16px', padding: '32px', textAlign: 'center',
                    }}>
                        <div style={{ fontSize: '48px', marginBottom: '12px' }}>❌</div>
                        <h2 style={{ margin: '0 0 8px', fontSize: '20px' }}>Rejected</h2>
                        <p style={{ color: 'rgba(255,255,255,0.5)', margin: 0, fontSize: '14px' }}>
                            The action has been rejected. The agent will be notified.
                        </p>
                    </div>
                )}

                {/* Footer */}
                <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '12px', color: 'rgba(255,255,255,0.3)' }}>
                    Agent Interaction Protocol • Tamper-evident audit logging enabled
                </div>
            </div>
        </div>
    );
}

export default function ApprovePage() {
    return (
        <Suspense fallback={
            <div style={{
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontFamily: "'Inter', -apple-system, sans-serif",
            }}>
                Loading...
            </div>
        }>
            <ApprovalContent />
        </Suspense>
    );
}
