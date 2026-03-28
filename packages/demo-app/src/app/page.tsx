'use client';

import { useState, useEffect } from 'react';

interface Product {
    id: string;
    name: string;
    description: string;
    price: number;
    category: string;
}

interface CartItem {
    product_id: string;
    name: string;
    price: number;
    qty: number;
}

interface CartState {
    items: CartItem[];
    total_price: number;
    items_hash: string;
}

const SESSION_ID = 'demo-session-001';

export default function StorePage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [cart, setCart] = useState<CartState | null>(null);
    const [view, setView] = useState<'store' | 'cart' | 'checkout'>('store');
    const [notification, setNotification] = useState('');
    const [orderResult, setOrderResult] = useState<string | null>(null);

    // Load all products on mount
    useEffect(() => {
        searchProducts('');
    }, []);

    function showNotification(msg: string) {
        setNotification(msg);
        setTimeout(() => setNotification(''), 3000);
    }

    async function searchProducts(query: string) {
        const res = await fetch('/agent/capability/commerce/search_products/v1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-session-id': SESSION_ID },
            body: JSON.stringify({ query: query || '' }),
        });
        const data = await res.json();
        if (data.result) setProducts(data.result.products);
    }

    async function addToCart(productId: string) {
        const res = await fetch('/agent/capability/commerce/add_to_cart/v1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-session-id': SESSION_ID },
            body: JSON.stringify({ product_id: productId, qty: 1 }),
        });
        const data = await res.json();
        if (data.result) {
            setCart(data.result);
            showNotification('Added to cart!');
        }
    }

    async function loadCart() {
        const res = await fetch('/agent/capability/commerce/view_cart/v1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-session-id': SESSION_ID },
            body: JSON.stringify({}),
        });
        const data = await res.json();
        if (data.result) setCart(data.result);
    }

    async function checkoutPreview() {
        const res = await fetch('/agent/capability/commerce/checkout_preview/v1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-session-id': SESSION_ID },
            body: JSON.stringify({}),
        });
        const data = await res.json();
        if (data.result) {
            setCart(data.result);
            setView('checkout');
        }
    }

    const cartItemCount = cart?.items.reduce((s, i) => s + i.qty, 0) || 0;

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
            {/* Notification Toast */}
            {notification && (
                <div style={{
                    position: 'fixed', top: '20px', right: '20px', zIndex: 100,
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    color: '#fff', padding: '12px 24px', borderRadius: '12px',
                    boxShadow: '0 8px 32px rgba(16, 185, 129, 0.4)',
                    fontWeight: 600, fontSize: '14px',
                    animation: 'slideIn 0.3s ease',
                }}>
                    {notification}
                </div>
            )}
            <style>{`
        @keyframes slideIn { from { transform: translateX(100px); opacity: 0 } to { transform: translateX(0); opacity: 1 } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: translateY(0) } }
      `}</style>

            {/* Navigation */}
            <nav style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '16px 32px',
                background: 'rgba(255,255,255,0.03)',
                borderBottom: '1px solid var(--border-subtle)',
                backdropFilter: 'blur(12px)',
                position: 'sticky', top: 0, zIndex: 50,
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }} onClick={() => { setView('store'); setOrderResult(null); }}>
                    <div style={{
                        width: '36px', height: '36px', borderRadius: '10px',
                        background: 'var(--accent-gradient)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '18px',
                    }}>🏪</div>
                    <span style={{ fontWeight: 700, fontSize: '18px' }}>Agent Store</span>
                    <span style={{
                        fontSize: '11px', padding: '2px 8px', borderRadius: '6px',
                        background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8',
                        fontWeight: 600,
                    }}>DEMO</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <button
                        onClick={() => { loadCart(); setView('cart'); setOrderResult(null); }}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '8px',
                            padding: '8px 16px', borderRadius: '10px',
                            background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-subtle)',
                            color: 'var(--text-primary)', cursor: 'pointer', fontSize: '14px', fontWeight: 500,
                            transition: 'all 0.2s',
                        }}
                    >
                        🛒 Cart
                        {cartItemCount > 0 && (
                            <span style={{
                                background: 'var(--accent-pink)', color: '#fff',
                                borderRadius: '10px', padding: '1px 8px', fontSize: '12px', fontWeight: 700,
                            }}>{cartItemCount}</span>
                        )}
                    </button>
                </div>
            </nav>

            <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '32px' }}>
                {/* ─── STORE VIEW ────────────────────────────────────────── */}
                {view === 'store' && !orderResult && (
                    <>
                        <div style={{ marginBottom: '32px' }}>
                            <h1 style={{ fontSize: '32px', fontWeight: 800, marginBottom: '8px' }}>
                                Browse Products
                            </h1>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                                Agent-powered commerce demo with capability manifests &amp; approval gating
                            </p>
                        </div>

                        {/* Search */}
                        <div style={{ marginBottom: '32px' }}>
                            <div style={{ display: 'flex', gap: '12px' }}>
                                <input
                                    type="text"
                                    placeholder="Search products..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && searchProducts(searchQuery)}
                                    style={{
                                        flex: 1, padding: '12px 20px', borderRadius: '12px',
                                        background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)',
                                        color: 'var(--text-primary)', fontSize: '15px', outline: 'none',
                                        transition: 'border-color 0.2s',
                                    }}
                                />
                                <button
                                    onClick={() => searchProducts(searchQuery)}
                                    style={{
                                        padding: '12px 24px', borderRadius: '12px', border: 'none',
                                        background: 'var(--accent-gradient)', color: '#fff',
                                        fontWeight: 600, cursor: 'pointer', fontSize: '14px',
                                        boxShadow: '0 4px 16px rgba(99, 102, 241, 0.3)',
                                    }}
                                >
                                    Search
                                </button>
                            </div>
                        </div>

                        {/* Products Grid */}
                        <div style={{
                            display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                            gap: '20px',
                        }}>
                            {products.map((p, i) => (
                                <div key={p.id} style={{
                                    background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
                                    border: '1px solid var(--border-subtle)', padding: '24px',
                                    transition: 'all 0.3s', cursor: 'pointer',
                                    animation: `fadeIn 0.3s ease ${i * 0.05}s both`,
                                }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.borderColor = 'var(--border-hover)';
                                        e.currentTarget.style.background = 'var(--bg-card-hover)';
                                        e.currentTarget.style.transform = 'translateY(-2px)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.borderColor = 'var(--border-subtle)';
                                        e.currentTarget.style.background = 'var(--bg-card)';
                                        e.currentTarget.style.transform = 'translateY(0)';
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                                        <span style={{
                                            fontSize: '11px', padding: '3px 8px', borderRadius: '6px',
                                            background: 'rgba(168, 85, 247, 0.12)', color: '#c084fc',
                                            fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px',
                                        }}>{p.category}</span>
                                        <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{p.id}</span>
                                    </div>

                                    <h3 style={{ fontSize: '17px', fontWeight: 700, marginBottom: '8px', lineHeight: 1.3 }}>{p.name}</h3>
                                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.5 }}>{p.description}</p>

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '22px', fontWeight: 800, color: '#10b981' }}>
                                            ${p.price.toFixed(2)}
                                        </span>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); addToCart(p.id); }}
                                            style={{
                                                padding: '8px 16px', borderRadius: '10px', border: 'none',
                                                background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8',
                                                fontWeight: 600, cursor: 'pointer', fontSize: '13px',
                                                transition: 'all 0.2s',
                                            }}
                                            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(99, 102, 241, 0.25)'; }}
                                            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(99, 102, 241, 0.15)'; }}
                                        >
                                            Add to Cart
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {/* ─── CART VIEW ─────────────────────────────────────────── */}
                {view === 'cart' && (
                    <>
                        <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '24px' }}>🛒 Your Cart</h1>
                        {(!cart || cart.items.length === 0) ? (
                            <div style={{
                                textAlign: 'center', padding: '60px 20px',
                                background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
                                border: '1px solid var(--border-subtle)',
                            }}>
                                <p style={{ fontSize: '48px', marginBottom: '12px' }}>🛒</p>
                                <p style={{ color: 'var(--text-secondary)' }}>Your cart is empty</p>
                                <button onClick={() => setView('store')} style={{
                                    marginTop: '16px', padding: '10px 24px', borderRadius: '10px', border: 'none',
                                    background: 'var(--accent-gradient)', color: '#fff', fontWeight: 600, cursor: 'pointer',
                                }}>
                                    Browse Products
                                </button>
                            </div>
                        ) : (
                            <div>
                                {cart.items.map((item) => (
                                    <div key={item.product_id} style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        padding: '20px 24px', marginBottom: '12px',
                                        background: 'var(--bg-card)', borderRadius: 'var(--radius-md)',
                                        border: '1px solid var(--border-subtle)',
                                    }}>
                                        <div>
                                            <h3 style={{ fontWeight: 600, marginBottom: '4px' }}>{item.name}</h3>
                                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                                                Qty: {item.qty} × ${item.price.toFixed(2)}
                                            </span>
                                        </div>
                                        <span style={{ fontSize: '18px', fontWeight: 700, color: '#10b981' }}>
                                            ${(item.price * item.qty).toFixed(2)}
                                        </span>
                                    </div>
                                ))}
                                <div style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '20px 24px', marginTop: '8px',
                                    background: 'rgba(99, 102, 241, 0.08)', borderRadius: 'var(--radius-md)',
                                    border: '1px solid rgba(99, 102, 241, 0.2)',
                                }}>
                                    <span style={{ fontWeight: 700, fontSize: '18px' }}>Total</span>
                                    <span style={{ fontSize: '24px', fontWeight: 800, color: '#10b981' }}>
                                        ${cart.total_price.toFixed(2)}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                                    <button onClick={() => setView('store')} style={{
                                        flex: 1, padding: '14px', borderRadius: '12px',
                                        background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-subtle)',
                                        color: 'var(--text-primary)', fontWeight: 600, cursor: 'pointer', fontSize: '15px',
                                    }}>
                                        Continue Shopping
                                    </button>
                                    <button onClick={checkoutPreview} style={{
                                        flex: 1, padding: '14px', borderRadius: '12px', border: 'none',
                                        background: 'var(--accent-gradient)', color: '#fff',
                                        fontWeight: 600, cursor: 'pointer', fontSize: '15px',
                                        boxShadow: '0 4px 16px rgba(99, 102, 241, 0.3)',
                                    }}>
                                        Checkout Preview →
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* ─── CHECKOUT VIEW ─────────────────────────────────────── */}
                {view === 'checkout' && cart && (
                    <>
                        <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '24px' }}>📦 Checkout Preview</h1>
                        <div style={{
                            background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
                            border: '1px solid var(--border-subtle)', padding: '32px',
                            marginBottom: '20px',
                        }}>
                            <h3 style={{ fontWeight: 700, marginBottom: '16px', color: 'var(--text-secondary)', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '1px' }}>Order Summary</h3>
                            {cart.items.map((item) => (
                                <div key={item.product_id} style={{
                                    display: 'flex', justifyContent: 'space-between', padding: '10px 0',
                                    borderBottom: '1px solid var(--border-subtle)',
                                }}>
                                    <span>{item.name} × {item.qty}</span>
                                    <span style={{ fontWeight: 600 }}>${(item.price * item.qty).toFixed(2)}</span>
                                </div>
                            ))}
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 0 0', fontSize: '20px', fontWeight: 800 }}>
                                <span>Total</span>
                                <span style={{ color: '#10b981' }}>${cart.total_price.toFixed(2)}</span>
                            </div>
                        </div>

                        <div style={{
                            background: 'rgba(245, 158, 11, 0.08)', borderRadius: 'var(--radius-md)',
                            border: '1px solid rgba(245, 158, 11, 0.2)', padding: '20px',
                            marginBottom: '20px',
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                <span style={{ fontSize: '18px' }}>⚠️</span>
                                <span style={{ fontWeight: 700, color: '#f59e0b' }}>Approval Required</span>
                            </div>
                            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
                                Placing an order is a <strong>high-risk</strong> capability. When the agent executes this action,
                                it will pause and request your approval through the approval UI.
                            </p>
                        </div>

                        <div style={{
                            background: 'rgba(99, 102, 241, 0.08)', borderRadius: 'var(--radius-md)',
                            border: '1px solid rgba(99, 102, 241, 0.2)', padding: '20px',
                            marginBottom: '24px',
                        }}>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '12px' }}>Verification Hash</div>
                            <code style={{ fontSize: '13px', color: '#818cf8', wordBreak: 'break-all' }}>{cart.items_hash}</code>
                        </div>

                        <button onClick={() => setView('cart')} style={{
                            padding: '14px 32px', borderRadius: '12px',
                            background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-subtle)',
                            color: 'var(--text-primary)', fontWeight: 600, cursor: 'pointer', fontSize: '15px', width: '100%',
                        }}>
                            ← Back to Cart
                        </button>
                    </>
                )}

                {/* ─── ORDER RESULT ──────────────────────────────────────── */}
                {orderResult && (
                    <div style={{
                        textAlign: 'center', padding: '60px 20px',
                        background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)',
                        border: '1px solid var(--border-subtle)',
                    }}>
                        <div style={{ fontSize: '64px', marginBottom: '16px' }}>✅</div>
                        <h2 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '12px' }}>Order Placed!</h2>
                        <pre style={{
                            background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '12px',
                            fontSize: '13px', textAlign: 'left', overflow: 'auto', maxWidth: '500px', margin: '0 auto',
                            color: 'var(--text-secondary)',
                        }}>
                            {orderResult}
                        </pre>
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer style={{
                textAlign: 'center', padding: '32px', borderTop: '1px solid var(--border-subtle)',
                color: 'var(--text-muted)', fontSize: '13px',
            }}>
                Agent Interaction Protocol Demo •{' '}
                <a href="/agent/manifest" target="_blank" style={{ color: '#818cf8' }}>View Manifest</a>
            </footer>
        </div>
    );
}
