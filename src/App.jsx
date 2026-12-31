import { useState, useEffect } from "react";

const API_URL = "http://127.0.0.1:5000/api";

export default function App() {
  const [view, setView] = useState("shop");
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");

  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem("ecom_cart");
    return saved ? JSON.parse(saved) : [];
  });

  const [orders, setOrders] = useState([]);

  const [method, setMethod] = useState("upi");
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [txnId, setTxnId] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/products`)
      .then((res) => res.json())
      .then((data) => {
        setProducts(data);
        setLoadingProducts(false);
      })
      .catch((err) => {
        console.error("Failed to fetch products:", err);
        setLoadingProducts(false);
      });

    fetch(`${API_URL}/orders`)
      .then((res) => res.json())
      .then((data) => setOrders(data))
      .catch((err) => console.error("Failed to fetch orders:", err));
  }, []);

  useEffect(() => {
    localStorage.setItem("ecom_cart", JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product) => {
    setCart((prev) => {
      const exists = prev.find((item) => item.id === product.id);
      if (exists) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const visibleProducts = products.filter((p) => {
    const matchesCategory = category === "All" || p.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.desc.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const handlePay = (e) => {
    e.preventDefault();
    setError("");

    if (method === "upi") {
      if (!upiId.includes("@") || upiId.trim().length < 5) {
        setError("Enter a valid UPI ID (e.g. name@okaxis).");
        return;
      }
    } else {
      const digits = cardNumber.replace(/\s+/g, "");
      if (digits.length !== 16 || !/^\d+$/.test(digits)) {
        setError("Card number must be 16 digits.");
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(expiry)) {
        setError("Expiry must be in MM/YY format.");
        return;
      }
      if (!/^\d{3,4}$/.test(cvv)) {
        setError("CVV must be 3 or 4 digits.");
        return;
      }
    }

    setProcessing(true);
    setTimeout(async () => {
      const shouldFail =
        (method === "upi" && upiId.toLowerCase().includes("fail")) ||
        (method === "card" && cardNumber.replace(/\s+/g, "").endsWith("0000"));

      if (shouldFail) {
        setProcessing(false);
        setView("failed");
        return;
      }

      try {
        const res = await fetch(`${API_URL}/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            method:
              method === "upi"
                ? `UPI (${upiId})`
                : `Card (•••• ${cardNumber.replace(/\s+/g, "").slice(-4)})`,
            items: cart.map((item) => ({
              name: item.name,
              qty: item.qty,
              price: item.price,
            })),
            total: totalAmount,
          }),
        });

        const newOrder = await res.json();
        setOrders((prev) => [newOrder, ...prev]);
        setTxnId(newOrder.id);
        setCart([]);
        setUpiId("");
        setCardNumber("");
        setExpiry("");
        setCvv("");
        setProcessing(false);
        setView("success");
      } catch (err) {
        console.error("Order failed:", err);
        setError("Could not reach the backend server. Make sure Flask is running.");
        setProcessing(false);
      }
    }, 1000);
  };

  const clearOrders = async () => {
    try {
      await fetch(`${API_URL}/orders`, { method: "DELETE" });
      setOrders([]);
    } catch (err) {
      console.error("Failed to clear orders:", err);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "8px",
    border: "1px solid #334155",
    background: "#0f172a",
    color: "#f8fafc",
    fontSize: "14px",
  };

  return (
    <div style={{ maxWidth: "960px", margin: "0 auto", padding: "24px 16px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "28px", paddingBottom: "16px", borderBottom: "1px solid #1e293b", flexWrap: "wrap", gap: "12px" }}>
        <h2
          onClick={() => setView("shop")}
          style={{ margin: 0, cursor: "pointer", color: "#38bdf8" }}
        >
          VoltCart
        </h2>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => setView("shop")}
            style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #334155", background: view === "shop" ? "#1e293b" : "transparent", color: "#f8fafc", cursor: "pointer" }}
          >
            Shop
          </button>
          <button
            onClick={() => setView("orders")}
            style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #334155", background: view === "orders" ? "#1e293b" : "transparent", color: "#f8fafc", cursor: "pointer" }}
          >
            Orders ({orders.length})
          </button>
          <button
            onClick={() => setView("cart")}
            style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#38bdf8", color: "#0f172a", fontWeight: 700, cursor: "pointer" }}
          >
            Cart ({totalItems})
          </button>
        </div>
      </header>

      {view === "shop" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "20px" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              {["All", "Electronics", "Tools"].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 600,
                    background: category === cat ? "#38bdf8" : "#1e293b",
                    color: category === cat ? "#0f172a" : "#f8fafc",
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                border: "1px solid #334155",
                background: "#1e293b",
                color: "#f8fafc",
                fontSize: "14px",
                minWidth: "220px",
              }}
            />
          </div>

          {loadingProducts ? (
            <p style={{ opacity: 0.75, textAlign: "center", marginTop: "40px" }}>
              Loading products from Flask API...
            </p>
          ) : visibleProducts.length === 0 ? (
            <p style={{ opacity: 0.75, textAlign: "center", marginTop: "40px" }}>
              No products match "{search}".
            </p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "16px" }}>
              {visibleProducts.map((p) => (
                <div
                  key={p.id}
                  style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "14px" }}
                >
                  <div>
                    <span style={{ fontSize: "11px", color: "#38bdf8", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      {p.category}
                    </span>
                    <h3 style={{ margin: "6px 0" }}>{p.name}</h3>
                    <p style={{ margin: 0, fontSize: "13px", opacity: 0.75 }}>{p.desc}</p>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "18px", fontWeight: 700 }}>₹{p.price}</span>
                    <button
                      onClick={() => addToCart(p)}
                      style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#22c55e", color: "#0f172a", fontWeight: 700, cursor: "pointer" }}
                    >
                      + Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "cart" && (
        <div style={{ maxWidth: "560px", margin: "0 auto", background: "#1e293b", border: "1px solid #334155", borderRadius: "14px", padding: "24px" }}>
          <h3 style={{ marginTop: 0 }}>Your Cart</h3>
          {cart.length === 0 ? (
            <p style={{ opacity: 0.75 }}>Your cart is empty. Add some items from the shop!</p>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "20px" }}>
                {cart.map((item) => (
                  <div
                    key={item.id}
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0f172a", padding: "12px", borderRadius: "8px" }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{item.name}</div>
                      <div style={{ fontSize: "12px", opacity: 0.75 }}>₹{item.price} each</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <button onClick={() => updateQty(item.id, -1)} style={{ padding: "4px 10px", borderRadius: "6px", border: "none", background: "#334155", color: "#f8fafc", cursor: "pointer" }}>-</button>
                      <span>{item.qty}</span>
                      <button onClick={() => updateQty(item.id, 1)} style={{ padding: "4px 10px", borderRadius: "6px", border: "none", background: "#334155", color: "#f8fafc", cursor: "pointer" }}>+</button>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: 700, marginBottom: "18px", paddingTop: "12px", borderTop: "1px solid #334155" }}>
                <span>Total</span>
                <span>₹{totalAmount.toFixed(2)}</span>
              </div>
              <button
                onClick={() => setView("checkout")}
                style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "none", background: "#22c55e", color: "#0f172a", fontWeight: 700, fontSize: "15px", cursor: "pointer" }}
              >
                Proceed to PayGate Checkout →
              </button>
            </>
          )}
        </div>
      )}

      {view === "orders" && (
        <div style={{ maxWidth: "620px", margin: "0 auto", background: "#1e293b", border: "1px solid #334155", borderRadius: "14px", padding: "24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
            <h3 style={{ margin: 0 }}>Order History (SQLite)</h3>
            {orders.length > 0 && (
              <button
                onClick={clearOrders}
                style={{ background: "transparent", border: "1px solid #475569", color: "#cbd5e1", fontSize: "12px", padding: "4px 10px", borderRadius: "6px", cursor: "pointer" }}
              >
                Clear
              </button>
            )}
          </div>

          {orders.length === 0 ? (
            <p style={{ opacity: 0.75 }}>No confirmed orders in the database yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {orders.map((order) => (
                <div
                  key={order.id}
                  style={{ background: "#0f172a", borderRadius: "10px", padding: "14px", border: "1px solid #334155" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "14px" }}>{order.id}</div>
                      <div style={{ fontSize: "12px", opacity: 0.65 }}>{order.date} • {order.method}</div>
                    </div>
                    <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "999px", background: "#14532d", color: "#4ade80" }}>
                      PAID
                    </span>
                  </div>
                  <div style={{ fontSize: "13px", opacity: 0.85, marginBottom: "8px", lineHeight: "1.6" }}>
                    {order.items.map((item, idx) => (
                      <div key={idx}>
                        {item.qty}× {item.name} — ₹{item.price * item.qty}
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "14px", paddingTop: "8px", borderTop: "1px solid #1e293b" }}>
                    <span>Total Paid</span>
                    <span>₹{order.total}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "checkout" && (
        <div style={{ maxWidth: "420px", margin: "0 auto", padding: "24px", borderRadius: "14px", background: "#1e293b", border: "1px solid #334155" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
            <div>
              <h2 style={{ margin: 0 }}>PayGate</h2>
              <span style={{ fontSize: "12px", opacity: 0.7 }}>VoltCart Order Total: ₹{totalAmount.toFixed(2)}</span>
            </div>
            <span style={{ fontSize: "11px", padding: "4px 8px", borderRadius: "6px", background: "#0f172a", color: "#38bdf8" }}>
              TEST MODE
            </span>
          </div>

          <form onSubmit={handlePay} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              {["upi", "card"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => { setMethod(tab); setError(""); }}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "8px",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 600,
                    background: method === tab ? "#38bdf8" : "#0f172a",
                    color: method === tab ? "#0f172a" : "#f8fafc",
                  }}
                >
                  {tab === "upi" ? "UPI" : "Card"}
                </button>
              ))}
            </div>

            {method === "upi" ? (
              <input type="text" placeholder="yourname@okaxis" value={upiId} onChange={(e) => setUpiId(e.target.value)} style={inputStyle} />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <input type="text" maxLength={19} placeholder="1234 5678 9012 3456" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} style={inputStyle} />
                <div style={{ display: "flex", gap: "10px" }}>
                  <input type="text" maxLength={5} placeholder="MM/YY" value={expiry} onChange={(e) => setExpiry(e.target.value)} style={inputStyle} />
                  <input type="password" maxLength={4} placeholder="CVV" value={cvv} onChange={(e) => setCvv(e.target.value)} style={inputStyle} />
                </div>
              </div>
            )}

            {error && <div style={{ color: "#f87171", fontSize: "13px" }}>{error}</div>}

            <button
              type="submit"
              disabled={processing}
              style={{
                padding: "12px",
                borderRadius: "8px",
                border: "none",
                background: processing ? "#475569" : "#22c55e",
                color: "#0f172a",
                fontWeight: 700,
                cursor: processing ? "not-allowed" : "pointer",
              }}
            >
              {processing ? "Processing..." : `Pay ₹${totalAmount.toFixed(2)}`}
            </button>
            <button
              type="button"
              onClick={() => setView("cart")}
              style={{ background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "13px" }}
            >
              ← Back to Cart
            </button>
          </form>
        </div>
      )}

      {view === "success" && (
        <div style={{ maxWidth: "420px", margin: "40px auto", padding: "28px", borderRadius: "14px", background: "#1e293b", textAlign: "center", border: "1px solid #334155" }}>
          <div style={{ fontSize: "42px", marginBottom: "8px" }}>✅</div>
          <h2 style={{ margin: "0 0 6px" }}>Order Confirmed!</h2>
          <p style={{ opacity: 0.75, fontSize: "14px" }}>Transaction ID: {txnId}</p>
          <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
            <button
              onClick={() => setView("orders")}
              style={{ flex: 1, padding: "12px", borderRadius: "8px", border: "1px solid #334155", background: "#0f172a", color: "#f8fafc", fontWeight: 700, cursor: "pointer" }}
            >
              View Orders
            </button>
            <button
              onClick={() => setView("shop")}
              style={{ flex: 1, padding: "12px", borderRadius: "8px", border: "none", background: "#38bdf8", color: "#0f172a", fontWeight: 700, cursor: "pointer" }}
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}

      {view === "failed" && (
        <div style={{ maxWidth: "420px", margin: "40px auto", padding: "28px", borderRadius: "14px", background: "#1e293b", textAlign: "center", border: "1px solid #334155" }}>
          <div style={{ fontSize: "42px", marginBottom: "8px" }}>❌</div>
          <h2 style={{ margin: "0 0 6px" }}>Payment Failed</h2>
          <p style={{ opacity: 0.75, fontSize: "14px" }}>Your items are still safely in your cart.</p>
          <button
            onClick={() => setView("checkout")}
            style={{ width: "100%", marginTop: "14px", padding: "12px", borderRadius: "8px", border: "none", background: "#ef4444", color: "#f8fafc", fontWeight: 700, cursor: "pointer" }}
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}