#!/usr/bin/env node

/**
 * Agent Runtime CLI
 * Usage: node dist/cli.js --base_url http://localhost:3000 --goal "buy Wireless Bluetooth Headphones qty 1"
 */

import crypto from 'crypto';
import type { Manifest, ManifestCapability } from 'agent-sdk';
import { AuditLogger } from './audit';
import { PolicyEngine } from './policy';
import { RuleBasedPlanner, type PlanContext } from './planner';
import { ApprovalClient } from './approval-client';

// ─── Argument Parsing ────────────────────────────────────────────────
function parseArgs(): { baseUrl: string; goal: string; autopilot: boolean; maxTotalUsd: number } {
    const args = process.argv.slice(2);
    let baseUrl = 'http://localhost:3000';
    let goal = 'buy Wireless Bluetooth Headphones qty 1';
    let autopilot = false;
    let maxTotalUsd = 100;

    for (let i = 0; i < args.length; i++) {
        switch (args[i]) {
            case '--base_url':
                baseUrl = args[++i];
                break;
            case '--goal':
                goal = args[++i];
                break;
            case '--autopilot':
                autopilot = args[++i] === 'true';
                break;
            case '--max_total_usd':
                maxTotalUsd = parseFloat(args[++i]);
                break;
        }
    }

    return { baseUrl, goal, autopilot, maxTotalUsd };
}

// ─── Colored Console Helpers ─────────────────────────────────────────
const c = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    bgBlue: '\x1b[44m',
    bgGreen: '\x1b[42m',
    bgYellow: '\x1b[43m',
    bgRed: '\x1b[41m',
};

function banner(text: string) {
    console.log(`\n${c.bgBlue}${c.white}${c.bold}  ${text}  ${c.reset}\n`);
}

function stepHeader(step: number, total: number, desc: string) {
    console.log(`${c.cyan}${c.bold}[${step}/${total}]${c.reset} ${c.white}${desc}${c.reset}`);
}

function info(label: string, value: string) {
    console.log(`  ${c.dim}${label}:${c.reset} ${value}`);
}

function success(msg: string) {
    console.log(`  ${c.green}✓${c.reset} ${msg}`);
}

function warn(msg: string) {
    console.log(`  ${c.yellow}⚠${c.reset} ${msg}`);
}

function error(msg: string) {
    console.log(`  ${c.red}✗${c.reset} ${msg}`);
}

// ─── Compute state hash from response ────────────────────────────────
function computeStateHash(result: Record<string, unknown>): string {
    return crypto.createHash('sha256').update(JSON.stringify(result)).digest('hex').substring(0, 16);
}

// ─── Main Execution ──────────────────────────────────────────────────
async function main() {
    const { baseUrl, goal, autopilot, maxTotalUsd } = parseArgs();
    const sessionId = `session-${Date.now()}`;

    banner('🤖 Agent Interaction Protocol — Runtime');
    info('Base URL', baseUrl);
    info('Goal', goal);
    info('Session', sessionId);
    info('Autopilot', String(autopilot));
    info('Max Spend', `$${maxTotalUsd}`);

    // ─── Initialize components ─────────────────────────────────────
    const policy = new PolicyEngine({
        max_total_usd: maxTotalUsd,
        allowed_base_urls: [baseUrl],
        require_approval_for_high_risk: true,
    });

    const audit = new AuditLogger(sessionId);
    const approvalClient = new ApprovalClient(baseUrl);
    const planner = new RuleBasedPlanner();

    // ─── 1. Check base URL allowlist ───────────────────────────────
    const urlCheck = policy.validateBaseUrl(baseUrl);
    if (!urlCheck.allowed) {
        error(`Policy block: ${urlCheck.reason}`);
        audit.log(sessionId, 'POLICY_BLOCK', undefined, { base_url: baseUrl }, undefined);
        process.exit(1);
    }

    // ─── 2. Load manifest ─────────────────────────────────────────
    banner('📋 Loading Manifest');
    let manifest: Manifest;
    try {
        const res = await fetch(`${baseUrl}/agent/manifest`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        manifest = (await res.json()) as Manifest;
        success(`Loaded manifest for "${manifest.app_name}" v${manifest.app_version}`);
        info('Capabilities', manifest.capabilities.map((c) => c.id).join(', '));
    } catch (err) {
        error(`Failed to load manifest: ${(err as Error).message}`);
        process.exit(1);
    }

    // ─── 3. Generate plan ─────────────────────────────────────────
    banner('🧠 Planning');
    const steps = planner.plan(manifest, goal);
    console.log(`  Plan: ${steps.length} steps`);
    steps.forEach((s, i) => {
        console.log(`  ${c.dim}${i + 1}.${c.reset} ${s.description}`);
    });

    // ─── 4. Execute plan ──────────────────────────────────────────
    banner('🚀 Executing Plan');
    const planContext: PlanContext = {
        goal,
        searchQuery: goal,
        results: new Map(),
    };

    let prevStateHash = '0'.repeat(16);

    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const stepNum = i + 1;
        stepHeader(stepNum, steps.length, step.description);

        // Find capability in manifest
        const capDef = manifest.capabilities.find((c) => c.id === step.capabilityId);
        if (!capDef) {
            error(`Capability not found in manifest: ${step.capabilityId}`);
            audit.log(sessionId, 'POLICY_BLOCK', step.capabilityId,
                { error: 'Capability not in manifest' });
            continue;
        }

        info('Capability', step.capabilityId);
        info('Risk', capDef.risk);

        // ─── Policy check ───────────────────────────────────────
        const totalPrice = planContext.checkoutState
            ? (planContext.checkoutState as Record<string, unknown>).total_price as number
            : undefined;

        const policyResult = policy.canExecute(capDef, { totalPrice });

        if (!policyResult.allowed) {
            error(`Policy block: ${policyResult.reason}`);
            audit.log(sessionId, 'POLICY_BLOCK', step.capabilityId,
                { reason: policyResult.reason });
            continue;
        }

        // ─── Approval flow ──────────────────────────────────────
        if (policyResult.requiresApproval) {
            warn('APPROVAL REQUIRED — This is a high-risk action');

            // Build human-readable summary
            const checkoutData = planContext.checkoutState as Record<string, unknown> | undefined;
            const items = checkoutData?.items as Array<Record<string, unknown>> | undefined;
            const summaryLines = [
                `Action: ${capDef.description}`,
                `Items: ${items?.map((it) => `${it.name} x${it.qty}`).join(', ') || 'unknown'}`,
                `Total: $${checkoutData?.total_price || 'unknown'}`,
            ];
            const summary = summaryLines.join('\n');

            const verifySnapshot: Record<string, unknown> = {};
            if (checkoutData) {
                verifySnapshot.total_price = checkoutData.total_price;
                verifySnapshot.items_hash = checkoutData.items_hash;
            }

            // Create approval request
            audit.log(sessionId, 'APPROVAL_REQUEST', step.capabilityId,
                { summary }, undefined, prevStateHash);

            try {
                const { requestId, approvalUrl, expiresAt } = await approvalClient.requestApproval(
                    sessionId, step.capabilityId, summary, verifySnapshot,
                );

                console.log('');
                console.log(`  ${c.bgYellow}${c.bold}  APPROVE IN BROWSER  ${c.reset}`);
                console.log(`  ${c.yellow}${c.bold}→ ${approvalUrl}${c.reset}`);
                console.log(`  ${c.dim}Expires: ${expiresAt}${c.reset}`);
                console.log(`  ${c.dim}Waiting for approval...${c.reset}`);
                console.log('');

                const approvalResult = await approvalClient.waitForApproval(requestId);

                if (!approvalResult.approved) {
                    error('Approval REJECTED by human');
                    audit.log(sessionId, 'APPROVAL_REJECTED', step.capabilityId);
                    console.log(`\n${c.red}${c.bold}Agent stopped: approval was rejected.${c.reset}\n`);
                    break;
                }

                success('Approval GRANTED');
                audit.log(sessionId, 'APPROVAL_GRANTED', step.capabilityId,
                    { request_id: requestId });

                planContext.approvalToken = approvalResult.token;

                // ─── Re-verify snapshot (read-only check) ────────────
                if (capDef.verify_fields.length > 0) {
                    info('Re-verification', `Checking fields: ${capDef.verify_fields.join(', ')}`);

                    // Use view_cart (read-only) to verify state hasn't changed
                    const cartRes = await fetch(`${baseUrl}/agent/capability/commerce/view_cart/v1`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'x-session-id': sessionId },
                        body: JSON.stringify({}),
                    });

                    if (cartRes.ok) {
                        const cartData = (await cartRes.json()) as Record<string, unknown>;
                        const freshResult = cartData.result as Record<string, unknown>;

                        // Parse the approval token to get the snapshot
                        const tokenData = JSON.parse(approvalResult.token!) as Record<string, unknown>;
                        const snapshot = tokenData.snapshot as Record<string, unknown>;

                        for (const field of capDef.verify_fields) {
                            const approved = snapshot[field];
                            const current = freshResult[field];
                            if (String(approved) !== String(current)) {
                                error(`Verification FAILED: ${field} changed from ${approved} to ${current}`);
                                error('Re-approval required — cart may have been modified');
                                audit.log(sessionId, 'POLICY_BLOCK', step.capabilityId, {
                                    reason: `verify_field mismatch: ${field}`,
                                    approved_value: approved,
                                    current_value: current,
                                });
                                process.exit(1);
                            }
                        }
                        success('All verify_fields match — proceeding');
                    }
                }
            } catch (err) {
                error(`Approval flow failed: ${(err as Error).message}`);
                break;
            }
        }

        // ─── Build input and execute capability ─────────────────
        let input: Record<string, unknown>;
        try {
            input = step.inputBuilder(planContext);
        } catch (err) {
            error(`Failed to build input: ${(err as Error).message}`);
            break;
        }

        // Remove session_id from input if present (sent via header)
        const { session_id: _, ...cleanInput } = input;

        try {
            const endpoint = capDef.endpoint;
            const url = `${baseUrl}${endpoint.path}`;

            const stateHashBefore = prevStateHash;

            const res = await fetch(url, {
                method: endpoint.method,
                headers: {
                    'Content-Type': 'application/json',
                    'x-session-id': sessionId,
                },
                body: JSON.stringify(cleanInput),
            });

            const responseData = (await res.json()) as Record<string, unknown>;

            if (!res.ok) {
                error(`Capability failed: ${JSON.stringify(responseData)}`);
                audit.log(sessionId, 'CAP_CALL', step.capabilityId,
                    cleanInput, responseData, stateHashBefore);
                break;
            }

            const result = responseData.result as Record<string, unknown>;
            const stateHashAfter = computeStateHash(result);

            // Log to audit
            audit.log(sessionId, 'CAP_CALL', step.capabilityId,
                cleanInput, result, stateHashBefore, stateHashAfter);

            // Update policy state
            policy.updateState(step.capabilityId, result);

            // Update plan context
            planContext.results.set(step.capabilityId, result);
            prevStateHash = stateHashAfter;

            // Extract results for subsequent steps
            if (step.capabilityId === 'CAP::commerce::search_products::v1') {
                const products = (result as Record<string, unknown>).products as Array<Record<string, unknown>>;
                if (products && products.length > 0) {
                    planContext.selectedProductId = products[0].id as string;
                    planContext.selectedProductName = products[0].name as string;
                    planContext.selectedProductPrice = products[0].price as number;
                    success(`Found ${products.length} products, selected: ${products[0].name} ($${products[0].price})`);
                } else {
                    error('No products found matching query');
                    break;
                }
            } else if (step.capabilityId === 'CAP::commerce::get_product::v1') {
                success(`Product: ${(result as Record<string, unknown>).name} - $${(result as Record<string, unknown>).price}`);
            } else if (step.capabilityId === 'CAP::commerce::add_to_cart::v1') {
                planContext.cartState = result;
                success(`Cart updated: ${(result as Record<string, unknown>).total_price} total`);
            } else if (step.capabilityId === 'CAP::commerce::view_cart::v1') {
                planContext.cartState = result;
                const items = (result as Record<string, unknown>).items as Array<Record<string, unknown>>;
                success(`Cart: ${items.length} item(s), $${(result as Record<string, unknown>).total_price}`);
            } else if (step.capabilityId === 'CAP::commerce::checkout_preview::v1') {
                planContext.checkoutState = result;
                success(`Checkout preview: $${(result as Record<string, unknown>).total_price} | hash: ${(result as Record<string, unknown>).items_hash}`);
            } else if (step.capabilityId === 'CAP::commerce::place_order::v1') {
                success(`Order placed! ID: ${(result as Record<string, unknown>).order_id}`);
                console.log(`\n${c.bgGreen}${c.white}${c.bold}  ✅ ORDER COMPLETE  ${c.reset}`);
                console.log(`  Order ID: ${(result as Record<string, unknown>).order_id}`);
                console.log(`  Total: $${(result as Record<string, unknown>).total_price}`);
                console.log(`  Status: ${(result as Record<string, unknown>).status}\n`);
            }
        } catch (err) {
            error(`HTTP error: ${(err as Error).message}`);
            audit.log(sessionId, 'CAP_CALL', step.capabilityId,
                cleanInput, { error: (err as Error).message }, prevStateHash);
            break;
        }
    }

    // ─── Summary ───────────────────────────────────────────────────
    banner('📊 Session Summary');
    info('Audit log', audit.getLogFile());
    info('Verify with', `node dist/verify_audit.js ${audit.getLogFile()}`);
    console.log('');
}

main().catch((err) => {
    console.error(`${c.red}Fatal error:${c.reset}`, err);
    process.exit(1);
});
