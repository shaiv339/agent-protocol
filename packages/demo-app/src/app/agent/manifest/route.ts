import { NextResponse } from 'next/server';
import { getRegistry } from '@/lib/registry-singleton';

/**
 * GET /agent/manifest
 * Returns the full capability manifest for agent discovery.
 */
export async function GET() {
    const registry = getRegistry();
    const manifest = registry.buildManifest();
    return NextResponse.json(manifest, {
        headers: { 'Cache-Control': 'no-store' },
    });
}
