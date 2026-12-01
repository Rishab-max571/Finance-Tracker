import os
import sys
import tempfile
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app


@pytest.fixture
def client():
    db_fd, db_path = tempfile.mkstemp(suffix=".db")
    app = create_app({"TESTING": True, "DATABASE": db_path})
    with app.test_client() as test_client:
        yield test_client
    os.close(db_fd)
    if os.path.exists(db_path):
        os.unlink(db_path)


def register_user(client, name="Rishabh", email="rishabh@example.com", password="password123"):
    return client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password, "currency": "INR"},
    )


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["status"] == "ok"


def test_auth_lifecycle_and_password_reset(client):
    # Register
    res = register_user(client)
    assert res.status_code == 201
    user = res.get_json()["user"]
    assert user["email"] == "rishabh@example.com"

    # Duplicate register blocked
    dup = register_user(client)
    assert dup.status_code == 409

    # Me works while logged in
    me = client.get("/api/auth/me")
    assert me.status_code == 200

    # Logout clears session
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401

    # Forgot & Reset password
    forgot = client.post("/api/auth/forgot-password", json={"email": "rishabh@example.com"})
    assert forgot.status_code == 200
    token = forgot.get_json()["demo_reset_token"]

    reset = client.post(
        "/api/auth/reset-password",
        json={"token": token, "new_password": "newpass456"},
    )
    assert reset.status_code == 200

    # Old password fails, new password succeeds
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "rishabh@example.com", "password": "password123"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/auth/login",
        json={"email": "rishabh@example.com", "password": "newpass456"},
    )
    assert good_login.status_code == 200


def test_transactions_budgets_analytics_and_csv(client):
    register_user(client)

    # Create income & expense transactions
    t1 = client.post(
        "/api/transactions",
        json={
            "title": "Internship Stipend",
            "amount": 25000,
            "type": "income",
            "category": "Salary",
            "date": "2026-12-01",
            "notes": "Dec stipend",
        },
    )
    assert t1.status_code == 201
    t2 = client.post(
        "/api/transactions",
        json={
            "title": "Hostel Mess",
            "amount": 4500,
            "type": "expense",
            "category": "Food & Dining",
            "date": "2026-12-02",
        },
    )
    assert t2.status_code == 201
    tx_id = t2.get_json()["transaction"]["id"]

    # Update transaction
    upd = client.put(
        f"/api/transactions/{tx_id}",
        json={
            "title": "Hostel & Cafe",
            "amount": 5200,
            "type": "expense",
            "category": "Food & Dining",
            "date": "2026-12-02",
            "notes": "Updated",
        },
    )
    assert upd.status_code == 200
    assert upd.get_json()["transaction"]["amount"] == 5200.0

    # Budget tracking & warning/exceeded status
    b = client.post(
        "/api/budgets",
        json={"category": "Food & Dining", "month": "2026-12", "limit_amount": 5000},
    )
    assert b.status_code == 201

    budgets = client.get("/api/budgets?month=2026-12").get_json()["budgets"]
    assert len(budgets) == 1
    assert budgets[0]["spent_amount"] == 5200.0
    assert budgets[0]["status"] == "exceeded"

    # Analytics summary
    summary = client.get("/api/analytics/summary?month=2026-12").get_json()
    assert summary["monthly_income"] == 25000.0
    assert summary["monthly_expense"] == 5200.0
    assert summary["monthly_savings"] == 19800.0
    assert summary["total_balance"] == 19800.0

    # CSV export
    csv_res = client.get("/api/reports/export?month=2026-12")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type
    csv_text = csv_res.data.decode("utf-8")
    assert "Internship Stipend" in csv_text
    assert "Hostel & Cafe" in csv_text

    # Delete transaction
    del_res = client.delete(f"/api/transactions/{tx_id}")
    assert del_res.status_code == 200


def test_user_data_isolation(client):
    register_user(client, name="User A", email="a@example.com")
    client.post(
        "/api/transactions",
        json={
            "title": "Private Salary",
            "amount": 10000,
            "type": "income",
            "category": "Salary",
            "date": "2026-12-01",
        },
    )
    tx_id = client.get("/api/transactions").get_json()["transactions"][0]["id"]
    client.post("/api/auth/logout")

    # Register User B
    register_user(client, name="User B", email="b@example.com")
    b_txs = client.get("/api/transactions").get_json()["transactions"]
    assert len(b_txs) == 0
    assert client.delete(f"/api/transactions/{tx_id}").status_code == 404
