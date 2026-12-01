import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps
from flask import Blueprint, g, jsonify, request, session
from werkzeug.security import check_password_hash

from db import get_db, hash_password, seed_default_categories

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

SUPPORTED_CURRENCIES = {"INR", "USD", "EUR", "GBP"}


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _serialize_user(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "currency": row["currency"],
        "created_at": row["created_at"],
    }


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user_id = session.get("user_id")
        if not user_id:
            return jsonify({"error": "Authentication required"}), 401
        db = get_db()
        user = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user:
            session.clear()
            return jsonify({"error": "Session expired"}), 401
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    currency = (data.get("currency") or "INR").strip().upper()

    if len(name) < 2:
        return jsonify({"error": "Name must be at least 2 characters"}), 400
    if "@" not in email or "." not in email.split("@")[-1]:
        return jsonify({"error": "Please enter a valid email address"}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400
    if currency not in SUPPORTED_CURRENCIES:
        currency = "INR"

    db = get_db()
    existing = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if existing:
        return jsonify({"error": "An account with this email already exists"}), 409

    now_iso = datetime.now(timezone.utc).isoformat()
    cur = db.execute(
        "INSERT INTO users (name, email, password_hash, currency, created_at) VALUES (?, ?, ?, ?, ?)",
        (name, email, hash_password(password), currency, now_iso),
    )
    user_id = cur.lastrowid
    seed_default_categories(db, user_id)
    db.commit()

    session.clear()
    session["user_id"] = user_id
    session.permanent = True

    user = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return jsonify({"user": _serialize_user(user)}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    db = get_db()
    user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid email or password"}), 401

    session.clear()
    session["user_id"] = user["id"]
    session.permanent = True

    return jsonify({"user": _serialize_user(user)}), 200


@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully"}), 200


@auth_bp.get("/me")
@login_required
def me():
    return jsonify({"user": _serialize_user(g.current_user)}), 200


@auth_bp.patch("/profile")
@login_required
def update_profile():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or g.current_user["name"]).strip()
    currency = (data.get("currency") or g.current_user["currency"]).strip().upper()

    if len(name) < 2:
        return jsonify({"error": "Name must be at least 2 characters"}), 400
    if currency not in SUPPORTED_CURRENCIES:
        return jsonify({"error": "Unsupported currency"}), 400

    db = get_db()
    db.execute(
        "UPDATE users SET name = ?, currency = ? WHERE id = ?",
        (name, currency, g.current_user["id"]),
    )
    db.commit()
    user = db.execute("SELECT * FROM users WHERE id = ?", (g.current_user["id"],)).fetchone()
    return jsonify({"user": _serialize_user(user)}), 200


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400

    db = get_db()
    user = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    response = {
        "message": "If an account exists for that email, a password reset code has been generated."
    }
    if user:
        raw_token = secrets.token_urlsafe(12)
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat()
        db.execute(
            "INSERT INTO password_resets (user_id, token_hash, expires_at, used) VALUES (?, ?, ?, 0)",
            (user["id"], _hash_token(raw_token), expires_at),
        )
        db.commit()
        # Provided in local/dev response so password recovery works without an external SMTP server
        response["demo_reset_token"] = raw_token

    return jsonify(response), 200


@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or "").strip()
    new_password = data.get("new_password") or ""

    if not token:
        return jsonify({"error": "Reset token is required"}), 400
    if len(new_password) < 6:
        return jsonify({"error": "New password must be at least 6 characters"}), 400

    db = get_db()
    row = db.execute(
        "SELECT * FROM password_resets WHERE token_hash = ? AND used = 0 ORDER BY id DESC LIMIT 1",
        (_hash_token(token),),
    ).fetchone()
    if not row:
        return jsonify({"error": "Invalid or already used reset token"}), 400

    expires_at = datetime.fromisoformat(row["expires_at"])
    if datetime.now(timezone.utc) > expires_at:
        return jsonify({"error": "Reset token has expired"}), 400

    db.execute(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        (hash_password(new_password), row["user_id"]),
    )
    db.execute("UPDATE password_resets SET used = 1 WHERE id = ?", (row["id"],))
    db.commit()

    return jsonify({"message": "Password reset successfully. You can now sign in."}), 200
