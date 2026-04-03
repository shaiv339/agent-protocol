import { z } from 'zod';
import { CapabilityRegistry } from 'agent-sdk';
import * as db from './db';

/**
 * Create and configure the capability registry with all commerce capabilities.
 */
export function createRegistry(): CapabilityRegistry {
    const registry = new CapabilityRegistry('Agent Store Demo', '1.0.0');

    // ─── CAP::commerce::search_products::v1 ────────────────────────────
    registry.register({
        id: 'CAP::commerce::search_products::v1',
        description: 'Search for products by keyword query',
        inputSchema: z.object({
            query: z.string().describe('Search query string (empty returns all products)'),
        }),
        outputSchema: z.object({
            products: z.array(
                z.object({
                    id: z.string(),
                    name: z.string(),
                    price: z.number(),
                    category: z.string(),
                    description: z.string(),
                }),
            ),
            count: z.number(),
        }),
        risk: 'low',
        requiresApproval: false,
        handler: async (input, _ctx) => {
            const products = db.searchProducts(input.query);
            return {
                products: products.map((p) => ({
                    id: p.id,
                    name: p.name,
                    price: p.price,
                    category: p.category,
                    description: p.description,
                })),
                count: products.length,
            };
        },
    });

    // ─── CAP::commerce::get_product::v1 ────────────────────────────────
    registry.register({
        id: 'CAP::commerce::get_product::v1',
        description: 'Get detailed information about a specific product',
        inputSchema: z.object({
            product_id: z.string().describe('Product ID'),
        }),
        outputSchema: z.object({
            id: z.string(),
            name: z.string(),
            description: z.string(),
            price: z.number(),
            category: z.string(),
            image_url: z.string(),
        }),
        risk: 'low',
        requiresApproval: false,
        handler: async (input, _ctx) => {
            const product = db.getProduct(input.product_id);
            if (!product) throw new Error(`Product not found: ${input.product_id}`);
            return product;
        },
    });

    // ─── CAP::commerce::add_to_cart::v1 ────────────────────────────────
    registry.register({
        id: 'CAP::commerce::add_to_cart::v1',
        description: 'Add a product to the shopping cart',
        inputSchema: z.object({
            product_id: z.string().describe('Product ID to add'),
            qty: z.number().int().min(1).describe('Quantity to add'),
        }),
        outputSchema: z.object({
            items: z.array(
                z.object({
                    product_id: z.string(),
                    name: z.string(),
                    price: z.number(),
                    qty: z.number(),
                }),
            ),
            total_price: z.number(),
            items_hash: z.string(),
        }),
        risk: 'medium',
        requiresApproval: false,
        handler: async (input, ctx) => {
            return db.addToCart(ctx.sessionId, input.product_id, input.qty);
        },
    });

    // ─── CAP::commerce::view_cart::v1 ──────────────────────────────────
    registry.register({
        id: 'CAP::commerce::view_cart::v1',
        description: 'View the current shopping cart contents',
        inputSchema: z.object({}),
        outputSchema: z.object({
            items: z.array(
                z.object({
                    product_id: z.string(),
                    name: z.string(),
                    price: z.number(),
                    qty: z.number(),
                }),
            ),
            total_price: z.number(),
            items_hash: z.string(),
        }),
        risk: 'low',
        requiresApproval: false,
        handler: async (_input, ctx) => {
            return db.viewCart(ctx.sessionId);
        },
    });

    // ─── CAP::commerce::checkout_preview::v1 ───────────────────────────
    registry.register({
        id: 'CAP::commerce::checkout_preview::v1',
        description: 'Preview checkout with itemized totals and generate verification snapshot',
        inputSchema: z.object({}),
        outputSchema: z.object({
            items: z.array(
                z.object({
                    product_id: z.string(),
                    name: z.string(),
                    price: z.number(),
                    qty: z.number(),
                }),
            ),
            total_price: z.number(),
            items_hash: z.string(),
        }),
        risk: 'medium',
        requiresApproval: false,
        handler: async (_input, ctx) => {
            return db.checkoutPreview(ctx.sessionId);
        },
    });

    // ─── CAP::commerce::place_order::v1 ────────────────────────────────
    registry.register({
        id: 'CAP::commerce::place_order::v1',
        description: 'Place the order (HIGH RISK — requires approval token)',
        inputSchema: z.object({
            approval_token: z.string().describe('Signed approval token from the approval flow'),
        }),
        outputSchema: z.object({
            order_id: z.string(),
            items: z.array(
                z.object({
                    product_id: z.string(),
                    name: z.string(),
                    price: z.number(),
                    qty: z.number(),
                }),
            ),
            total_price: z.number(),
            status: z.string(),
            created_at: z.string(),
        }),
        risk: 'high',
        requiresApproval: true,
        verifyFields: ['total_price', 'items_hash'],
        handler: async (input, ctx) => {
            // Token validation happens in the API route before reaching here
            // The handler just places the order
            const order = db.placeOrder(ctx.sessionId);
            return order;
        },
    });

    return registry;
}
