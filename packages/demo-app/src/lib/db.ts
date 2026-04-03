import crypto from 'crypto';

// ─── Product Data ────────────────────────────────────────────────────
export interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    image_url: string;
}

export const PRODUCTS: Product[] = [
    { id: 'P001', name: 'Wireless Bluetooth Headphones', description: 'Premium noise-cancelling over-ear headphones with 30hr battery', price: 79.99, category: 'Electronics', image_url: '/images/headphones.jpg' },
    { id: 'P002', name: 'Mechanical Keyboard', description: 'RGB backlit mechanical keyboard with Cherry MX switches', price: 129.99, category: 'Electronics', image_url: '/images/keyboard.jpg' },
    { id: 'P003', name: 'Ergonomic Mouse', description: 'Vertical ergonomic wireless mouse for comfortable computing', price: 39.99, category: 'Electronics', image_url: '/images/mouse.jpg' },
    { id: 'P004', name: 'USB-C Hub Adapter', description: '7-in-1 USB-C hub with HDMI, USB 3.0, and SD card slots', price: 49.99, category: 'Accessories', image_url: '/images/hub.jpg' },
    { id: 'P005', name: 'Laptop Stand', description: 'Adjustable aluminum laptop stand for better posture', price: 34.99, category: 'Accessories', image_url: '/images/stand.jpg' },
    { id: 'P006', name: 'Portable SSD 1TB', description: 'High-speed portable SSD with USB 3.2 Gen 2', price: 89.99, category: 'Storage', image_url: '/images/ssd.jpg' },
    { id: 'P007', name: 'Webcam HD 1080p', description: 'Full HD webcam with auto-focus and noise-cancelling mic', price: 59.99, category: 'Electronics', image_url: '/images/webcam.jpg' },
    { id: 'P008', name: 'Desk Lamp LED', description: 'Dimmable LED desk lamp with USB charging port', price: 29.99, category: 'Home Office', image_url: '/images/lamp.jpg' },
    { id: 'P009', name: 'Notebook Journal Pack', description: 'Set of 3 premium hardcover notebooks, dotted grid', price: 19.99, category: 'Stationery', image_url: '/images/notebook.jpg' },
    { id: 'P010', name: 'Wireless Charging Pad', description: 'Qi-compatible 15W fast wireless charger', price: 24.99, category: 'Accessories', image_url: '/images/charger.jpg' },
];

// ─── Cart ────────────────────────────────────────────────────────────
export interface CartItem {
    product_id: string;
    name: string;
    price: number;
    qty: number;
}

export interface CartState {
    items: CartItem[];
    total_price: number;
    items_hash: string;
}

// ─── Order ───────────────────────────────────────────────────────────
export interface Order {
    order_id: string;
    items: CartItem[];
    total_price: number;
    status: string;
    created_at: string;
}

// ─── In-Memory Session Store ─────────────────────────────────────────
interface SessionData {
    cart: CartItem[];
    checkout_done: boolean;
    last_checkout_snapshot: { total_price: number; items_hash: string } | null;
    orders: Order[];
}

// Use globalThis to survive Next.js HMR reloads in dev mode
const globalForSessions = globalThis as unknown as {
    __sessions: Map<string, SessionData> | undefined;
};

if (!globalForSessions.__sessions) {
    globalForSessions.__sessions = new Map();
}

const sessions: Map<string, SessionData> = globalForSessions.__sessions;

function getSession(sessionId: string): SessionData {
    if (!sessions.has(sessionId)) {
        sessions.set(sessionId, {
            cart: [],
            checkout_done: false,
            last_checkout_snapshot: null,
            orders: [],
        });
    }
    return sessions.get(sessionId)!;
}

// ─── Helper: compute items hash ──────────────────────────────────────
export function computeItemsHash(items: CartItem[]): string {
    const stable = items
        .map((i) => `${i.product_id}:${i.qty}:${i.price}`)
        .sort()
        .join('|');
    return crypto.createHash('sha256').update(stable).digest('hex').substring(0, 16);
}

// ─── Helper: compute cart total ──────────────────────────────────────
function cartTotal(items: CartItem[]): number {
    return Math.round(items.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100;
}

// ─── Helper: build cart state ────────────────────────────────────────
function buildCartState(items: CartItem[]): CartState {
    return {
        items,
        total_price: cartTotal(items),
        items_hash: computeItemsHash(items),
    };
}

// ─── DB Operations ───────────────────────────────────────────────────

export function searchProducts(query: string): Product[] {
    const q = query.toLowerCase();
    return PRODUCTS.filter(
        (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q),
    );
}

export function getProduct(productId: string): Product | undefined {
    return PRODUCTS.find((p) => p.id === productId);
}

export function addToCart(sessionId: string, productId: string, qty: number): CartState {
    const session = getSession(sessionId);
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) throw new Error(`Product not found: ${productId}`);
    if (qty < 1) throw new Error('Quantity must be at least 1');

    const existing = session.cart.find((i) => i.product_id === productId);
    if (existing) {
        existing.qty += qty;
    } else {
        session.cart.push({
            product_id: product.id,
            name: product.name,
            price: product.price,
            qty,
        });
    }
    // Reset checkout state when cart changes
    session.checkout_done = false;
    session.last_checkout_snapshot = null;

    return buildCartState(session.cart);
}

export function viewCart(sessionId: string): CartState {
    const session = getSession(sessionId);
    return buildCartState(session.cart);
}

export function checkoutPreview(sessionId: string): CartState {
    const session = getSession(sessionId);
    if (session.cart.length === 0) throw new Error('Cart is empty');

    const state = buildCartState(session.cart);
    session.checkout_done = true;
    session.last_checkout_snapshot = {
        total_price: state.total_price,
        items_hash: state.items_hash,
    };
    return state;
}

export function placeOrder(sessionId: string): Order {
    const session = getSession(sessionId);
    if (session.cart.length === 0) throw new Error('Cart is empty');
    if (!session.checkout_done) throw new Error('Must run checkout_preview before placing order');

    const order: Order = {
        order_id: `ORD-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        items: [...session.cart],
        total_price: cartTotal(session.cart),
        status: 'confirmed',
        created_at: new Date().toISOString(),
    };

    session.orders.push(order);
    session.cart = [];
    session.checkout_done = false;
    session.last_checkout_snapshot = null;

    return order;
}

export function getSessionSnapshot(sessionId: string): { total_price: number; items_hash: string } | null {
    const session = getSession(sessionId);
    return session.last_checkout_snapshot;
}

export function getOrders(sessionId: string): Order[] {
    const session = getSession(sessionId);
    return session.orders;
}
