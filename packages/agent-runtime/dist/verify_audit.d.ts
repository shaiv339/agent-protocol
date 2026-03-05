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
export {};
