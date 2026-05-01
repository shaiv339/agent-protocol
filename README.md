# Agent Interaction Protocol

A monorepo implementing a safe, auditable AI agent interaction system with capability manifests, policy enforcement, approval gating, and tamper-evident audit logs.

## Architecture

```
agent-protocol/
├── packages/
│   ├── agent-sdk/        # TypeScript SDK for capability registration
│   ├── agent-runtime/    # CLI executor with policy engine & audit
│   └── demo-app/         # Next.js store app with approval UI
└── README.md
```

## Quick Start

### 1. Install Dependencies

```bash
cd agent-protocol
npm install
```

### 2. Build Packages

```bash
npm run build
```

### 3. Start Demo App

```bash
npm run dev:demo
# → http://localhost:3000
```

### 4. Run Agent Runtime

In a new terminal:

```bash
cd packages/agent-runtime
node dist/cli.js \
  --base_url http://localhost:3000 \
  --goal "buy Wireless Bluetooth Headphones qty 1"
```

### 5. Approve in Browser

When the agent reaches `place_order`, it will pause and print an approval URL:

```
→ http://localhost:3000/approve?request_id=...
```

Open this URL to approve or reject the action.

### 6. Verify Audit Logs

```bash
cd packages/agent-runtime
node dist/verify_audit.js logs/audit_session-*.jsonl
```

## Core Concepts

### Capability IDs

```
CAP::<domain>::<action>::v<major>
```

| Capability | Risk | Approval |
|---|---|---|
| `CAP::commerce::search_products::v1` | low | No |
| `CAP::commerce::get_product::v1` | low | No |
| `CAP::commerce::add_to_cart::v1` | medium | No |
| `CAP::commerce::view_cart::v1` | low | No |
| `CAP::commerce::checkout_preview::v1` | medium | No |
| `CAP::commerce::place_order::v1` | **high** | **Yes** |

### API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/agent/manifest` | Capability manifest |
| POST | `/agent/capability/{domain}/{action}/{version}` | Invoke capability |
| POST | `/api/approval` | Create approval request |
| GET | `/api/approval?request_id=...` | Check approval status |
| POST | `/api/approval/decide` | Submit approve/reject |
| GET | `/api/public-key` | Ed25519 public key |

### Policy Engine

- **Spending limit**: Configurable `max_total_usd` (default: $100)
- **URL allowlist**: Only permitted base URLs can be called
- **Preconditions**: `place_order` requires `checkout_preview` first
- **Verify fields**: `total_price` and `items_hash` are re-verified before order placement

### Audit Trail

- JSONL format with hash chain (each event links to previous via `prev_hash`)
- Ed25519 digital signatures on every event
- Event types: `CAP_CALL`, `APPROVAL_REQUEST`, `APPROVAL_GRANTED`, `APPROVAL_REJECTED`, `POLICY_BLOCK`
- Sensitive data (tokens, passwords) automatically redacted
- Verification script checks chain integrity + signatures

### Approval Flow

1. Runtime detects high-risk capability
2. Creates approval request via API
3. Prints approval URL to terminal
4. Human approves/rejects in browser
5. Token signed with ed25519, 5-minute expiry
6. Runtime verifies snapshot fields haven't changed
7. Proceeds with capability execution

## Extending

### Adding a Planner

The `IPlanner` interface allows swapping the rule-based planner for an LLM-based one:

```typescript
import { IPlanner, PlanStep } from 'agent-runtime';

class LLMPlanner implements IPlanner {
  plan(manifest: Manifest, goal: string): PlanStep[] {
    // Call Claude/GPT to generate steps
  }
}
```

### Adding Capabilities

Register new capabilities in `demo-app/src/lib/capabilities.ts`:

```typescript
registry.register({
  id: 'CAP::commerce::remove_from_cart::v1',
  description: 'Remove item from cart',
  inputSchema: z.object({ product_id: z.string() }),
  outputSchema: z.object({ /* ... */ }),
  risk: 'medium',
  requiresApproval: false,
  handler: async (input, ctx) => { /* ... */ },
});
```

## Security

- Approval tokens are ed25519-signed with 5-minute expiry
- Tokens are validated server-side before execution
- Audit logs use hash chains to detect tampering
- Sensitive fields are redacted in logs
- Base URL allowlist prevents unauthorized access
