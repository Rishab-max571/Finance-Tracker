import os
from datetime import timedelta
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from auth import auth_bp
from db import close_db, init_db
from finance import finance_bp


def create_app(test_config=None):
    base_dir = os.path.abspath(os.path.dirname(__file__))
    frontend_dist = os.path.abspath(os.path.join(base_dir, "..", "frontend", "dist"))

    app = Flask(
        __name__,
        static_folder=frontend_dist if os.path.isdir(frontend_dist) else None,
        static_url_path="/",
    )

    app.config.from_mapping(
        SECRET_KEY=os.environ.get("FLASK_SECRET_KEY", "dev-finance-tracker-secret-change-in-prod"),
        DATABASE=os.path.join(base_dir, "instance", "finance.db"),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        PERMANENT_SESSION_LIFETIME=timedelta(days=7),
    )

    if test_config is not None:
        app.config.update(test_config)

    CORS(
        app,
        resources={r"/api/*": {"origins": ["http://localhost:5173", "http://127.0.0.1:5173"]}},
        supports_credentials=True,
    )

    app.teardown_appcontext(close_db)
    app.register_blueprint(auth_bp)
    app.register_blueprint(finance_bp)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "finance-tracker-api"}), 200

    # Serve React SPA in production if frontend/dist exists
    if app.static_folder and os.path.isdir(app.static_folder):
        @app.get("/")
        def serve_index():
            return send_from_directory(app.static_folder, "index.html")

        @app.errorhandler(404)
        def spa_fallback(e):
            from flask import request
            if request.path.startswith("/api/"):
                return jsonify({"error": "Endpoint not found"}), 404
            return send_from_directory(app.static_folder, "index.html")

    with app.app_context():
        init_db()

    return app


if __name__ == "__main__":
    application = create_app()
    port = int(os.environ.get("PORT", 5001))
    application.run(host="127.0.0.1", port=port, debug=True)
