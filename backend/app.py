from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import json
import random
from datetime import datetime

app = Flask(__name__)
CORS(app)

DB_PATH = "voltcart.db"

SEED_PRODUCTS = [
    ("ESP32 DevKit V1", "Electronics", 499, "Wi-Fi + Bluetooth microcontroller board"),
    ("L298N Motor Driver", "Electronics", 189, "Dual H-bridge DC & stepper driver"),
    ("Soldering Iron Kit", "Tools", 799, "60W adjustable temperature with stand"),
    ("Breadboard 830-Point", "Electronics", 149, "Solderless prototyping board"),
    ("Digital Multimeter", "Tools", 649, "AC/DC voltage, current & resistance"),
    ("USB-C Logic Analyzer", "Tools", 999, "8-channel 24MHz debugging tool"),
]

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            price INTEGER NOT NULL,
            desc TEXT NOT NULL
        )
    """)

    cur.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            method TEXT NOT NULL,
            items_json TEXT NOT NULL,
            total REAL NOT NULL
        )
    """)

    # Seed products only if table is empty
    cur.execute("SELECT COUNT(*) FROM products")
    if cur.fetchone()[0] == 0:
        cur.executemany(
            "INSERT INTO products (name, category, price, desc) VALUES (?, ?, ?, ?)",
            SEED_PRODUCTS,
        )

    conn.commit()
    conn.close()

@app.route("/api/products", methods=["GET"])
def get_products():
    conn = get_db()
    rows = conn.execute("SELECT * FROM products").fetchall()
    conn.close()
    return jsonify([dict(row) for row in rows])

@app.route("/api/orders", methods=["GET"])
def get_orders():
    conn = get_db()
    rows = conn.execute("SELECT * FROM orders ORDER BY rowid DESC").fetchall()
    conn.close()

    orders = []
    for row in rows:
        orders.append({
            "id": row["id"],
            "date": row["date"],
            "method": row["method"],
            "items": json.loads(row["items_json"]),
            "total": f"{row['total']:.2f}",
        })
    return jsonify(orders)

@app.route("/api/orders", methods=["POST"])
def create_order():
    data = request.get_json()
    items = data.get("items", [])
    method = data.get("method", "Unknown")
    total = float(data.get("total", 0))

    if not items or total <= 0:
        return jsonify({"error": "Invalid order data"}), 400

    txn_id = "TXN" + str(random.randint(100000000, 999999999))
    date_str = datetime.now().strftime("%b %d, %Y, %I:%M %p")

    conn = get_db()
    conn.execute(
        "INSERT INTO orders (id, date, method, items_json, total) VALUES (?, ?, ?, ?, ?)",
        (txn_id, date_str, method, json.dumps(items), total),
    )
    conn.commit()
    conn.close()

    return jsonify({
        "id": txn_id,
        "date": date_str,
        "method": method,
        "items": items,
        "total": f"{total:.2f}",
    }), 201

@app.route("/api/orders", methods=["DELETE"])
def clear_orders():
    conn = get_db()
    conn.execute("DELETE FROM orders")
    conn.commit()
    conn.close()
    return jsonify({"message": "All orders cleared"})

if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5000)