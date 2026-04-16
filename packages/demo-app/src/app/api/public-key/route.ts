import { NextResponse } from 'next/server';
import { getPublicKeyPem } from '@/lib/approval';

/**
 * GET /api/public-key — Returns the public key for token signature verification
 */
export async function GET() {
    return NextResponse.json({
        algorithm: 'ed25519',
        public_key_pem: getPublicKeyPem(),
    });
}
