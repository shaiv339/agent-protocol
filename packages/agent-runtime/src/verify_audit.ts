#!/usr/bin/env node

/**
 * verify_audit.ts — Verify tamper-evident audit log chain and signatures.
 *
 * Usage: node dist/verify_audit.js <path-to-jsonl-log>
 *
 * Checks:
 * 1. Each event's prev_hash matches the previous event's event_hash
 * 2. Each event_hash is correctly computed from its fields
 * 3. Each signature is valid for the event_hash
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AuditEvent } from 'agent-sdk';

const c = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    cyan: '\x1b[36m',
    bgGreen: '\x1b[42m',
    bgRed: '\x1b[41m',
    white: '\x1b[37m',
};

function main() {
    const logPath = process.argv[2];

    if (!logPath) {
        console.log(`\n${c.yellow}Usage:${c.reset} node dist/verify_audit.js <path-to-jsonl-log>\n`);
        console.log(`${c.dim}Example: node dist/verify_audit.js logs/audit_session-123.jsonl${c.reset}\n`);
        process.exit(1);
    }

    if (!fs.existsSync(logPath)) {
        console.error(`${c.red}Error:${c.reset} File not found: ${logPath}`);
        process.exit(1);
    }

    // Load public key
    const keyDir = path.join(process.cwd(), '.keys');
    const pubPath = path.join(keyDir, 'runtime_public.pem');
    if (!fs.existsSync(pubPath)) {
        console.error(`${c.red}Error:${c.reset} Public key not found at ${pubPath}`);
        process.exit(1);
    }
    const publicKey = crypto.createPublicKey(fs.readFileSync(pubPath, 'utf-8'));

    // Read log file
    const lines = fs
        .readFileSync(logPath, 'utf-8')
        .trim()
        .split('\n')
        .filter(Boolean);

    if (lines.length === 0) {
        console.log(`${c.yellow}Warning:${c.reset} Empty log file`);
        process.exit(0);
    }

    console.log(`\n${c.cyan}${c.bold}🔍 Verifying Audit Log${c.reset}`);
    console.log(`${c.dim}File: ${logPath}${c.reset}`);
    console.log(`${c.dim}Events: ${lines.length}${c.reset}\n`);

    let prevHash = '0'.repeat(64); // Genesis hash
    let errors = 0;
    let warnings = 0;

    for (let i = 0; i < lines.length; i++) {
        const event: AuditEvent = JSON.parse(lines[i]);
        const eventNum = i + 1;
        const prefix = `  [${String(eventNum).padStart(3)}]`;

        // ─── Check 1: Hash chain continuity ──────────────────────
        if (event.prev_hash !== prevHash) {
            console.log(
                `${prefix} ${c.red}✗ CHAIN BREAK${c.reset} — prev_hash mismatch at event ${event.event_id}`,
            );
            console.log(
                `        Expected: ${prevHash.substring(0, 16)}...`,
            );
            console.log(
                `        Got:      ${event.prev_hash.substring(0, 16)}...`,
            );
            errors++;
        }

        // ─── Check 2: Event hash recomputation ───────────────────
        const hashInput = [
            event.prev_hash,
            event.event_id,
            event.timestamp,
            event.type,
            event.capability_id || '',
            JSON.stringify(event.request || {}),
            JSON.stringify(event.response || {}),
            event.state_hash_before || '',
            event.state_hash_after || '',
        ].join('|');

        const recomputedHash = crypto.createHash('sha256').update(hashInput).digest('hex');

        if (recomputedHash !== event.event_hash) {
            console.log(
                `${prefix} ${c.red}✗ HASH MISMATCH${c.reset} — event ${event.event_id} hash doesn't match recomputation`,
            );
            errors++;
        }

        // ─── Check 3: Signature verification ─────────────────────
        try {
            const valid = crypto.verify(
                null,
                Buffer.from(event.event_hash),
                publicKey,
                Buffer.from(event.signature, 'base64'),
            );

            if (!valid) {
                console.log(
                    `${prefix} ${c.red}✗ INVALID SIGNATURE${c.reset} — event ${event.event_id}`,
                );
                errors++;
            }
        } catch {
            console.log(
                `${prefix} ${c.red}✗ SIGNATURE ERROR${c.reset} — could not verify event ${event.event_id}`,
            );
            errors++;
        }

        // ─── Success output ──────────────────────────────────────
        if (errors === 0 || i > 0) {
            const typeColor =
                event.type === 'POLICY_BLOCK'
                    ? c.red
                    : event.type.includes('APPROVAL')
                        ? c.yellow
                        : c.cyan;

            console.log(
                `${prefix} ${c.green}✓${c.reset} ${typeColor}${event.type.padEnd(20)}${c.reset} ${c.dim}${event.capability_id || '-'}${c.reset}`,
            );
        }

        prevHash = event.event_hash;
    }

    // ─── Summary ───────────────────────────────────────────────
    console.log('');
    if (errors === 0) {
        console.log(
            `${c.bgGreen}${c.white}${c.bold}  ✅ VERIFICATION PASSED  ${c.reset}`,
        );
        console.log(
            `${c.green}All ${lines.length} events verified: chain intact, hashes correct, signatures valid.${c.reset}\n`,
        );
    } else {
        console.log(
            `${c.bgRed}${c.white}${c.bold}  ❌ VERIFICATION FAILED  ${c.reset}`,
        );
        console.log(
            `${c.red}${errors} error(s) found in ${lines.length} events.${c.reset}\n`,
        );
        process.exit(1);
    }
}

main();
