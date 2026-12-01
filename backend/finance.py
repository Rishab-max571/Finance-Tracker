import csv
import io
from datetime import date, datetime, timezone
from flask import Blueprint, Response, g, jsonify, request

from auth import login_required
from db import get_db, seed_sample_finances

finance_bp = Blueprint("finance", __name__, url_prefix="/api")


def _row_to_dict(row):
    return dict(row) if row is not None else None


def _current_month() -> str:
    return date.today().strftime("%Y-%m")


def _recent_months(anchor_ym: str, count: int = 6):
    year, month = map(int, anchor_ym.split("-"))
    months = []
    for _ in range(count):
        months.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    months.reverse()
    return months


def _previous_month(ym: str) -> str:
    year, month = map(int, ym.split("-"))
    month -= 1
    if month == 0:
        month = 12
        year -= 1
    return f"{year:04d}-{month:02d}"


def _validate_transaction_payload(data):
    title = (data.get("title") or "").strip()
    tx_type = (data.get("type") or "").strip().lower()
    category = (data.get("category") or "").strip()
    tx_date = (data.get("date") or "").strip()
    notes = (data.get("notes") or "").strip()

    try:
        amount = float(data.get("amount"))
    except (TypeError, ValueError):
        return None, "Amount must be a valid number"

    if not title:
        return None, "Title is required"
    if amount <= 0:
        return None, "Amount must be greater than 0"
    if tx_type not in ("income", "expense"):
        return None, "Type must be 'income' or 'expense'"
    if not category:
        return None, "Category is required"
    try:
        datetime.strptime(tx_date, "%Y-%m-%d")
    except ValueError:
        return None, "Date must be in YYYY-MM-DD format"

    return {
        "title": title,
        "amount": round(amount, 2),
        "type": tx_type,
        "category": category,
        "date": tx_date,
        "notes": notes,
    }, None


# ---------------- Transactions ----------------

@finance_bp.get("/transactions")
@login_required
def list_transactions():
    user_id = g.current_user["id"]
    tx_type = (request.args.get("type") or "").strip().lower()
    category = (request.args.get("category") or "").strip()
    month = (request.args.get("month") or "").strip()
    search = (request.args.get("search") or "").strip()

    query = "SELECT * FROM transactions WHERE user_id = ?"
    params = [user_id]

    if tx_type in ("income", "expense"):
        query += " AND type = ?"
        params.append(tx_type)
    if category:
        query += " AND category = ?"
        params.append(category)
    if month:
        query += " AND substr(date, 1, 7) = ?"
        params.append(month)
    if search:
        query += " AND (LOWER(title) LIKE ? OR LOWER(notes) LIKE ? OR LOWER(category) LIKE ?)"
        like = f"%{search.lower()}%"
        params.extend([like, like, like])

    query += " ORDER BY date DESC, id DESC"
    rows = get_db().execute(query, params).fetchall()
    return jsonify({"transactions": [_row_to_dict(r) for r in rows]}), 200


@finance_bp.post("/transactions")
@login_required
def create_transaction():
    data = request.get_json(silent=True) or {}
    cleaned, err = _validate_transaction_payload(data)
    if err:
        return jsonify({"error": err}), 400

    db = get_db()
    now_iso = datetime.now(timezone.utc).isoformat()
    cur = db.execute(
        """
        INSERT INTO transactions (user_id, title, amount, type, category, date, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            g.current_user["id"],
            cleaned["title"],
            cleaned["amount"],
            cleaned["type"],
            cleaned["category"],
            cleaned["date"],
            cleaned["notes"],
            now_iso,
        ),
    )
    # Ensure custom category exists in user's category list
    db.execute(
        "INSERT OR IGNORE INTO categories (user_id, name, type, color) VALUES (?, ?, ?, ?)",
        (g.current_user["id"], cleaned["category"], cleaned["type"], "#64748b"),
    )
    db.commit()

    row = db.execute("SELECT * FROM transactions WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"transaction": _row_to_dict(row)}), 201


@finance_bp.put("/transactions/<int:tx_id>")
@login_required
def update_transaction(tx_id: int):
    db = get_db()
    existing = db.execute(
        "SELECT * FROM transactions WHERE id = ? AND user_id = ?",
        (tx_id, g.current_user["id"]),
    ).fetchone()
    if not existing:
        return jsonify({"error": "Transaction not found"}), 404

    data = request.get_json(silent=True) or {}
    cleaned, err = _validate_transaction_payload(data)
    if err:
        return jsonify({"error": err}), 400

    db.execute(
        """
        UPDATE transactions
        SET title = ?, amount = ?, type = ?, category = ?, date = ?, notes = ?
        WHERE id = ? AND user_id = ?
        """,
        (
            cleaned["title"],
            cleaned["amount"],
            cleaned["type"],
            cleaned["category"],
            cleaned["date"],
            cleaned["notes"],
            tx_id,
            g.current_user["id"],
        ),
    )
    db.commit()
    updated = db.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone()
    return jsonify({"transaction": _row_to_dict(updated)}), 200


@finance_bp.delete("/transactions/<int:tx_id>")
@login_required
def delete_transaction(tx_id: int):
    db = get_db()
    cur = db.execute(
        "DELETE FROM transactions WHERE id = ? AND user_id = ?",
        (tx_id, g.current_user["id"]),
    )
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "Transaction not found"}), 404
    return jsonify({"message": "Transaction deleted"}), 200


# ---------------- Categories ----------------

@finance_bp.get("/categories")
@login_required
def list_categories():
    rows = get_db().execute(
        "SELECT * FROM categories WHERE user_id = ? ORDER BY type, name",
        (g.current_user["id"],),
    ).fetchall()
    return jsonify({"categories": [_row_to_dict(r) for r in rows]}), 200


@finance_bp.post("/categories")
@login_required
def create_category():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    cat_type = (data.get("type") or "expense").strip().lower()
    color = (data.get("color") or "#10b981").strip()

    if not name:
        return jsonify({"error": "Category name is required"}), 400
    if cat_type not in ("income", "expense"):
        return jsonify({"error": "Type must be 'income' or 'expense'"}), 400

    db = get_db()
    try:
        cur = db.execute(
            "INSERT INTO categories (user_id, name, type, color) VALUES (?, ?, ?, ?)",
            (g.current_user["id"], name, cat_type, color),
        )
        db.commit()
    except Exception:
        return jsonify({"error": "Category already exists"}), 409

    row = db.execute("SELECT * FROM categories WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"category": _row_to_dict(row)}), 201


@finance_bp.delete("/categories/<int:cat_id>")
@login_required
def delete_category(cat_id: int):
    db = get_db()
    cur = db.execute(
        "DELETE FROM categories WHERE id = ? AND user_id = ?",
        (cat_id, g.current_user["id"]),
    )
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "Category not found"}), 404
    return jsonify({"message": "Category deleted"}), 200


# ---------------- Budgets ----------------

@finance_bp.get("/budgets")
@login_required
def list_budgets():
    month = (request.args.get("month") or _current_month()).strip()
    user_id = g.current_user["id"]
    db = get_db()

    budget_rows = db.execute(
        "SELECT * FROM budgets WHERE user_id = ? AND month = ? ORDER BY category",
        (user_id, month),
    ).fetchall()
    spent_rows = db.execute(
        """
        SELECT category, COALESCE(SUM(amount), 0) AS spent
        FROM transactions
        WHERE user_id = ? AND type = 'expense' AND substr(date, 1, 7) = ?
        GROUP BY category
        """,
        (user_id, month),
    ).fetchall()
    spent_map = {r["category"]: round(r["spent"], 2) for r in spent_rows}

    budgets = []
    for row in budget_rows:
        limit_amount = round(row["limit_amount"], 2)
        spent = spent_map.get(row["category"], 0.0)
        percent = round((spent / limit_amount) * 100, 1) if limit_amount > 0 else 0.0
        status = "exceeded" if spent > limit_amount else ("warning" if percent >= 80 else "healthy")
        budgets.append(
            {
                "id": row["id"],
                "category": row["category"],
                "month": row["month"],
                "limit_amount": limit_amount,
                "spent_amount": spent,
                "remaining_amount": round(limit_amount - spent, 2),
                "percent_used": percent,
                "status": status,
            }
        )

    return jsonify({"month": month, "budgets": budgets}), 200


@finance_bp.post("/budgets")
@login_required
def upsert_budget():
    data = request.get_json(silent=True) or {}
    category = (data.get("category") or "").strip()
    month = (data.get("month") or _current_month()).strip()
    try:
        limit_amount = float(data.get("limit_amount"))
    except (TypeError, ValueError):
        return jsonify({"error": "Budget limit must be a valid number"}), 400

    if not category:
        return jsonify({"error": "Category is required"}), 400
    if len(month) != 7 or month[4] != "-":
        return jsonify({"error": "Month must be YYYY-MM"}), 400
    if limit_amount <= 0:
        return jsonify({"error": "Budget limit must be greater than 0"}), 400

    db = get_db()
    db.execute(
        """
        INSERT INTO budgets (user_id, category, month, limit_amount)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, category, month)
        DO UPDATE SET limit_amount = excluded.limit_amount
        """,
        (g.current_user["id"], category, month, round(limit_amount, 2)),
    )
    db.commit()

    row = db.execute(
        "SELECT * FROM budgets WHERE user_id = ? AND category = ? AND month = ?",
        (g.current_user["id"], category, month),
    ).fetchone()
    return jsonify({"budget": _row_to_dict(row)}), 201


@finance_bp.delete("/budgets/<int:budget_id>")
@login_required
def delete_budget(budget_id: int):
    db = get_db()
    cur = db.execute(
        "DELETE FROM budgets WHERE id = ? AND user_id = ?",
        (budget_id, g.current_user["id"]),
    )
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "Budget not found"}), 404
    return jsonify({"message": "Budget deleted"}), 200


# ---------------- Savings Goals ----------------

@finance_bp.get("/goals")
@login_required
def list_goals():
    rows = get_db().execute(
        "SELECT * FROM savings_goals WHERE user_id = ? ORDER BY id DESC",
        (g.current_user["id"],),
    ).fetchall()
    return jsonify({"goals": [_row_to_dict(r) for r in rows]}), 200


@finance_bp.post("/goals")
@login_required
def create_goal():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    deadline = (data.get("deadline") or "").strip()
    try:
        target_amount = float(data.get("target_amount"))
        current_amount = float(data.get("current_amount") or 0)
    except (TypeError, ValueError):
        return jsonify({"error": "Amounts must be valid numbers"}), 400

    if not name:
        return jsonify({"error": "Goal name is required"}), 400
    if target_amount <= 0 or current_amount < 0:
        return jsonify({"error": "Invalid target or current amount"}), 400

    db = get_db()
    now_iso = datetime.now(timezone.utc).isoformat()
    cur = db.execute(
        """
        INSERT INTO savings_goals (user_id, name, target_amount, current_amount, deadline, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (g.current_user["id"], name, round(target_amount, 2), round(current_amount, 2), deadline, now_iso),
    )
    db.commit()
    row = db.execute("SELECT * FROM savings_goals WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"goal": _row_to_dict(row)}), 201


@finance_bp.put("/goals/<int:goal_id>")
@login_required
def update_goal(goal_id: int):
    db = get_db()
    existing = db.execute(
        "SELECT * FROM savings_goals WHERE id = ? AND user_id = ?",
        (goal_id, g.current_user["id"]),
    ).fetchone()
    if not existing:
        return jsonify({"error": "Savings goal not found"}), 404

    data = request.get_json(silent=True) or {}
    name = (data.get("name") or existing["name"]).strip()
    deadline = (data.get("deadline") if "deadline" in data else existing["deadline"]) or ""
    try:
        target_amount = float(data.get("target_amount", existing["target_amount"]))
        current_amount = float(data.get("current_amount", existing["current_amount"]))
    except (TypeError, ValueError):
        return jsonify({"error": "Amounts must be valid numbers"}), 400

    if not name or target_amount <= 0 or current_amount < 0:
        return jsonify({"error": "Invalid goal parameters"}), 400

    db.execute(
        """
        UPDATE savings_goals
        SET name = ?, target_amount = ?, current_amount = ?, deadline = ?
        WHERE id = ? AND user_id = ?
        """,
        (name, round(target_amount, 2), round(current_amount, 2), deadline, goal_id, g.current_user["id"]),
    )
    db.commit()
    row = db.execute("SELECT * FROM savings_goals WHERE id = ?", (goal_id,)).fetchone()
    return jsonify({"goal": _row_to_dict(row)}), 200


@finance_bp.delete("/goals/<int:goal_id>")
@login_required
def delete_goal(goal_id: int):
    db = get_db()
    cur = db.execute(
        "DELETE FROM savings_goals WHERE id = ? AND user_id = ?",
        (goal_id, g.current_user["id"]),
    )
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "Savings goal not found"}), 404
    return jsonify({"message": "Savings goal deleted"}), 200


# ---------------- Analytics & Reports ----------------

@finance_bp.get("/analytics/summary")
@login_required
def analytics_summary():
    user_id = g.current_user["id"]
    month = (request.args.get("month") or _current_month()).strip()
    prev_month = _previous_month(month)
    db = get_db()

    totals_row = db.execute(
        """
        SELECT
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS all_income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS all_expense
        FROM transactions
        WHERE user_id = ?
        """,
        (user_id,),
    ).fetchone()
    total_balance = round(totals_row["all_income"] - totals_row["all_expense"], 2)

    def _month_totals(target_ym: str):
        row = db.execute(
            """
            SELECT
                COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
                COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
            FROM transactions
            WHERE user_id = ? AND substr(date, 1, 7) = ?
            """,
            (user_id, target_ym),
        ).fetchone()
        inc = round(row["income"], 2)
        exp = round(row["expense"], 2)
        return inc, exp, round(inc - exp, 2)

    m_income, m_expense, m_savings = _month_totals(month)
    p_income, p_expense, _ = _month_totals(prev_month)

    savings_rate = round((m_savings / m_income) * 100, 1) if m_income > 0 else 0.0

    # Category colors map
    cat_rows = db.execute(
        "SELECT name, type, color FROM categories WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    color_map = {(r["name"], r["type"]): r["color"] for r in cat_rows}

    cat_breakdown_rows = db.execute(
        """
        SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
        FROM transactions
        WHERE user_id = ? AND type = 'expense' AND substr(date, 1, 7) = ?
        GROUP BY category
        ORDER BY total DESC
        """,
        (user_id, month),
    ).fetchall()
    expense_by_category = [
        {
            "category": r["category"],
            "total": round(r["total"], 2),
            "count": r["count"],
            "color": color_map.get((r["category"], "expense"), "#64748b"),
        }
        for r in cat_breakdown_rows
    ]

    # 6-month trend ending at selected month
    months = _recent_months(month, 6)
    trend_rows = db.execute(
        """
        SELECT substr(date, 1, 7) AS ym,
               COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
               COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
        FROM transactions
        WHERE user_id = ? AND substr(date, 1, 7) IN ({})
        GROUP BY ym
        """.format(",".join(["?"] * len(months))),
        [user_id, *months],
    ).fetchall()
    trend_map = {r["ym"]: r for r in trend_rows}
    monthly_trend = []
    for ym in months:
        r = trend_map.get(ym)
        inc = round(r["income"], 2) if r else 0.0
        exp = round(r["expense"], 2) if r else 0.0
        monthly_trend.append(
            {
                "month": ym,
                "income": inc,
                "expense": exp,
                "savings": round(inc - exp, 2),
            }
        )

    recent_rows = db.execute(
        "SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 6",
        (user_id,),
    ).fetchall()

    return jsonify(
        {
            "month": month,
            "total_balance": total_balance,
            "all_time_income": round(totals_row["all_income"], 2),
            "all_time_expense": round(totals_row["all_expense"], 2),
            "monthly_income": m_income,
            "monthly_expense": m_expense,
            "monthly_savings": m_savings,
            "savings_rate": savings_rate,
            "prev_month_income": p_income,
            "prev_month_expense": p_expense,
            "expense_by_category": expense_by_category,
            "monthly_trend": monthly_trend,
            "recent_transactions": [_row_to_dict(r) for r in recent_rows],
        }
    ), 200


@finance_bp.get("/reports/export")
@login_required
def export_csv():
    user_id = g.current_user["id"]
    month = (request.args.get("month") or "").strip()
    tx_type = (request.args.get("type") or "").strip().lower()
    category = (request.args.get("category") or "").strip()

    query = "SELECT date, title, category, type, amount, notes FROM transactions WHERE user_id = ?"
    params = [user_id]
    if month:
        query += " AND substr(date, 1, 7) = ?"
        params.append(month)
    if tx_type in ("income", "expense"):
        query += " AND type = ?"
        params.append(tx_type)
    if category:
        query += " AND category = ?"
        params.append(category)
    query += " ORDER BY date DESC, id DESC"

    rows = get_db().execute(query, params).fetchall()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "Title", "Category", "Type", "Amount", "Notes"])
    for r in rows:
        writer.writerow([r["date"], r["title"], r["category"], r["type"], f"{r['amount']:.2f}", r["notes"]])

    filename = f"finance-report-{month or 'all'}.csv"
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@finance_bp.post("/demo/seed")
@login_required
def seed_for_current_user():
    db = get_db()
    existing_count = db.execute(
        "SELECT COUNT(*) AS cnt FROM transactions WHERE user_id = ?",
        (g.current_user["id"],),
    ).fetchone()["cnt"]
    if existing_count > 0:
        return jsonify({"error": "Account already has transactions. Clear them first or use a fresh account."}), 400
    seed_sample_finances(db, g.current_user["id"])
    db.commit()
    return jsonify({"message": "Sample financial data added to your account"}), 201
