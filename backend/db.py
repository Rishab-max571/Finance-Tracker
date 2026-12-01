import os
import sqlite3
from datetime import date, datetime, timedelta, timezone
from flask import current_app, g
from werkzeug.security import generate_password_hash

DEFAULT_CATEGORIES = [
    ("Salary", "income", "#10b981"),
    ("Freelance", "income", "#06b6d4"),
    ("Investments", "income", "#3b82f6"),
    ("Other Income", "income", "#8b5cf6"),
    ("Housing & Rent", "expense", "#ef4444"),
    ("Food & Dining", "expense", "#f97316"),
    ("Transportation", "expense", "#eab308"),
    ("Utilities & Bills", "expense", "#ec4899"),
    ("Shopping", "expense", "#8b5cf6"),
    ("Healthcare", "expense", "#14b8a6"),
    ("Entertainment", "expense", "#6366f1"),
    ("Education", "expense", "#0ea5e9"),
]

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    color TEXT NOT NULL DEFAULT '#10b981',
    UNIQUE(user_id, name, type),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    amount REAL NOT NULL CHECK(amount > 0),
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    month TEXT NOT NULL,
    limit_amount REAL NOT NULL CHECK(limit_amount > 0),
    UNIQUE(user_id, category, month),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS savings_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    target_amount REAL NOT NULL CHECK(target_amount > 0),
    current_amount REAL NOT NULL DEFAULT 0 CHECK(current_amount >= 0),
    deadline TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
"""


def get_db():
    if "db" not in g:
        db_path = current_app.config["DATABASE"]
        os.makedirs(os.path.dirname(db_path), exist_ok=True)
        conn = sqlite3.connect(db_path, detect_types=sqlite3.PARSE_DECLTYPES)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        g.db = conn
    return g.db


def close_db(e=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def seed_default_categories(db, user_id: int):
    for name, cat_type, color in DEFAULT_CATEGORIES:
        db.execute(
            "INSERT OR IGNORE INTO categories (user_id, name, type, color) VALUES (?, ?, ?, ?)",
            (user_id, name, cat_type, color),
        )


def _shift_month(base: date, months_back: int) -> date:
    year = base.year
    month = base.month - months_back
    while month <= 0:
        month += 12
        year -= 1
    day = min(base.day, 28)
    return date(year, month, day)


def seed_sample_finances(db, user_id: int):
    """Populate realistic multi-month sample transactions, budgets, and goals for a user."""
    now_iso = datetime.now(timezone.utc).isoformat()
    today = date.today()

    # Clear existing sample/user data only when explicitly requested via demo seed
    sample_txs = []
    for m_back in range(5, -1, -1):
        m_date = _shift_month(today, m_back)
        ym = m_date.strftime("%Y-%m")
        sample_txs.extend(
            [
                ("Monthly Tech Salary", 85000, "income", "Salary", f"{ym}-01", "Primary payroll deposit"),
                ("UI/UX Freelance Sprint", 18000 if m_back % 2 == 0 else 12000, "income", "Freelance", f"{ym}-14", "Client milestone"),
                ("Apartment Rent", 22000, "expense", "Housing & Rent", f"{ym}-03", "Monthly rent"),
                ("Grocery & Dining", 9200 + (m_back * 450), "expense", "Food & Dining", f"{ym}-07", "Supermarket and cafes"),
                ("Metro & Cab Commute", 3600 + (m_back * 200), "expense", "Transportation", f"{ym}-11", "Daily travel"),
                ("Electricity & Fiber WiFi", 3400, "expense", "Utilities & Bills", f"{ym}-15", "Monthly utilities"),
                ("Cloud & Courses", 2500, "expense", "Education", f"{ym}-18", "B.Tech study tools"),
                ("Weekend Outing", 3100 + (m_back * 300), "expense", "Entertainment", f"{ym}-22", "Movies & dinner"),
            ]
        )

    # Extra current-month transactions so recent transactions look rich
    cur_ym = today.strftime("%Y-%m")
    sample_txs.extend(
        [
            ("Mutual Fund Dividend", 4500, "income", "Investments", f"{cur_ym}-05", "Quarterly payout"),
            ("Running Shoes", 4800, "expense", "Shopping", f"{cur_ym}-09", "Fitness gear"),
            ("Dental Checkup", 1800, "expense", "Healthcare", f"{cur_ym}-12", "Routine visit"),
        ]
    )

    for title, amount, tx_type, category, tx_date, notes in sample_txs:
        db.execute(
            """
            INSERT INTO transactions (user_id, title, amount, type, category, date, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, title, amount, tx_type, category, tx_date, notes, now_iso),
        )

    sample_budgets = [
        ("Housing & Rent", cur_ym, 24000),
        ("Food & Dining", cur_ym, 12000),
        ("Transportation", cur_ym, 5000),
        ("Utilities & Bills", cur_ym, 4000),
        ("Shopping", cur_ym, 4500),
        ("Entertainment", cur_ym, 4000),
    ]
    for category, month, limit_amount in sample_budgets:
        db.execute(
            """
            INSERT OR REPLACE INTO budgets (user_id, category, month, limit_amount)
            VALUES (?, ?, ?, ?)
            """,
            (user_id, category, month, limit_amount),
        )

    sample_goals = [
        ("Emergency Fund", 150000, 96000, (today + timedelta(days=180)).isoformat()),
        ("MacBook Pro Upgrade", 180000, 115000, (today + timedelta(days=120)).isoformat()),
        ("Goa Graduation Trip", 45000, 32000, (today + timedelta(days=90)).isoformat()),
    ]
    for name, target_amount, current_amount, deadline in sample_goals:
        db.execute(
            """
            INSERT INTO savings_goals (user_id, name, target_amount, current_amount, deadline, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, name, target_amount, current_amount, deadline, now_iso),
        )


def hash_password(password: str) -> str:
    # Use pbkdf2:sha256 so hashing works across OpenSSL and macOS LibreSSL Python builds.
    return generate_password_hash(password, method="pbkdf2:sha256")


def init_db():
    db = get_db()
    db.executescript(SCHEMA_SQL)

    # Seed a ready-to-try demo account if it does not exist yet
    demo_email = "demo@fintrack.edu"
    existing = db.execute("SELECT id FROM users WHERE email = ?", (demo_email,)).fetchone()
    if not existing:
        now_iso = datetime.now(timezone.utc).isoformat()
        cur = db.execute(
            "INSERT INTO users (name, email, password_hash, currency, created_at) VALUES (?, ?, ?, ?, ?)",
            ("Aarav Sharma", demo_email, hash_password("Demo@1234"), "INR", now_iso),
        )
        demo_id = cur.lastrowid
        seed_default_categories(db, demo_id)
        seed_sample_finances(db, demo_id)

    db.commit()
