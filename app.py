"""
Geometric Progression Nth Term Calculator
Python Flask REST API + SQLite Persistence
Cross-platform compatible (macOS, Windows, Linux)
"""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, Overflow, localcontext
from fractions import Fraction
from pathlib import Path
import math
import os
import sqlite3
import uuid
from typing import Any, Dict, List, Optional, Tuple

from flask import Flask, jsonify, make_response, render_template, request

# Portable paths using pathlib (works identically on macOS, Windows, and Linux)
BASE_DIR = Path(__file__).resolve().parent
DATABASE_DIR = BASE_DIR / "database"
DATABASE_PATH = DATABASE_DIR / "calculations.db"

MAX_POSITION = 1000
SESSION_COOKIE_NAME = "gp_session_id"
DEFAULT_API_SESSION = "api-default"

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static"),
)
app.config["JSON_SORT_KEYS"] = False


# ---------------------------------------------------------------------------
# Database Utilities
# ---------------------------------------------------------------------------

def get_db_connection() -> sqlite3.Connection:
    """Create a SQLite connection with row dictionary access."""
    DATABASE_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DATABASE_PATH), timeout=10.0)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Initialize SQLite database and ensure schema compatibility."""
    with get_db_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS calculations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL DEFAULT 'api-default',
                first_term TEXT NOT NULL,
                common_ratio TEXT NOT NULL,
                position INTEGER NOT NULL,
                nth_term TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        # Ensure session_id column exists if upgrading an older database
        columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(calculations)").fetchall()
        }
        if "session_id" not in columns:
            conn.execute(
                "ALTER TABLE calculations ADD COLUMN session_id TEXT NOT NULL DEFAULT 'api-default'"
            )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_calculations_session_id ON calculations(session_id, id DESC)"
        )
        conn.commit()


def get_session_id() -> str:
    """Resolve current user's isolated session ID from cookie or fallback for stateless API clients."""
    cookie_val = request.cookies.get(SESSION_COOKIE_NAME, "").strip()
    if cookie_val and len(cookie_val) <= 64:
        return cookie_val
    return DEFAULT_API_SESSION


# ---------------------------------------------------------------------------
# Mathematical Formatting & Computation Engine
# ---------------------------------------------------------------------------

SUBSCRIPT_MAP = str.maketrans("0123456789-", "₀₁₂₃₄₅₆₇₈₉₋")
SUPERSCRIPT_MAP = str.maketrans("0123456789-()", "⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁽⁾")


def to_subscript(value: Any) -> str:
    return str(value).translate(SUBSCRIPT_MAP)


def to_superscript(value: Any) -> str:
    return str(value).translate(SUPERSCRIPT_MAP)


def parse_number_input(raw: Any, field_label: str) -> Decimal:
    """
    Parse a numeric input into high-precision Decimal.
    Supports integers, decimals, scientific notation, and simple fractions (e.g. '1/2', '-3/4').
    """
    if raw is None:
        raise ValueError(f"{field_label} is required.")

    text = str(raw).strip()
    if not text:
        raise ValueError(f"{field_label} is required.")

    # Support fractional input like "1/2" or "-3/4"
    if "/" in text:
        parts = text.split("/")
        if len(parts) != 2:
            raise ValueError(f"{field_label} must be a valid number or fraction (e.g., 1/2).")
        try:
            frac = Fraction(text)
        except (ValueError, ZeroDivisionError) as exc:
            raise ValueError(
                f"{field_label} has an invalid fraction or division by zero."
            ) from exc
        with localcontext() as ctx:
            ctx.prec = 80
            dec = Decimal(frac.numerator) / Decimal(frac.denominator)
            return normalize_zero(dec)

    try:
        dec = Decimal(text)
    except InvalidOperation as exc:
        raise ValueError(f"{field_label} must be a valid real number.") from exc

    if not dec.is_finite():
        raise ValueError(f"{field_label} must be a finite real number.")

    return normalize_zero(dec)


def parse_position_input(raw: Any) -> int:
    """Parse and validate Nth Position (n) as a positive integer within supported limits."""
    if raw is None or str(raw).strip() == "":
        raise ValueError("Nth Position (n) is required.")

    text = str(raw).strip()
    try:
        dec = Decimal(text)
    except InvalidOperation as exc:
        raise ValueError("Nth Position (n) must be a positive whole number.") from exc

    if not dec.is_finite():
        raise ValueError("Nth Position (n) must be a finite positive integer.")

    if dec != dec.to_integral_value():
        raise ValueError("Nth Position (n) must be a whole integer without decimals.")

    n_val = int(dec)
    if n_val < 1:
        raise ValueError("Nth Position (n) must be a positive integer (n ≥ 1).")
    if n_val > MAX_POSITION:
        raise ValueError(f"Nth Position (n) cannot exceed {MAX_POSITION}.")

    return n_val


def normalize_zero(value: Decimal) -> Decimal:
    return Decimal("0") if value == 0 else value


def format_decimal(value: Decimal) -> str:
    """Format a Decimal cleanly without unnecessary trailing zeros or floating-point artifacts."""
    value = normalize_zero(value)
    if value == 0:
        return "0"

    abs_val = abs(value)

    # Exact integer or moderate decimal range -> standard fixed-point display
    if Decimal("1e-6") <= abs_val < Decimal("1e15"):
        # Round to 12 significant fractional places to avoid repeating fraction noise like 0.333333333...
        with localcontext() as ctx:
            ctx.prec = 60
            quantized = value.normalize()
            fixed_str = format(quantized, "f")
            if "." in fixed_str:
                int_part, frac_part = fixed_str.split(".", 1)
                if len(frac_part) > 10:
                    rounded = value.quantize(Decimal("0.0000000001"))
                    fixed_str = format(rounded.normalize(), "f")
                    if "." in fixed_str:
                        fixed_str = fixed_str.rstrip("0").rstrip(".")
                else:
                    fixed_str = fixed_str.rstrip("0").rstrip(".")
            return "0" if fixed_str == "-0" else fixed_str

    # Very large exact integers up to 20 digits stay unexpanded
    if value == value.to_integral_value() and abs_val < Decimal("1e20"):
        return format(value, "f").split(".")[0]

    # Scientific notation for extremely large or tiny magnitudes
    sci = f"{value:.6e}"
    mantissa, exponent = sci.split("e")
    mantissa = mantissa.rstrip("0").rstrip(".")
    exp_int = int(exponent)
    return f"{mantissa}e{exp_int:+d}"


def format_factor(value_str: str) -> str:
    """Wrap negative values in parentheses when used as a base or multiplier."""
    if value_str.startswith("-"):
        return f"({value_str})"
    return value_str


def classify_progression(a: Decimal, r: Decimal) -> Dict[str, str]:
    """Classify the mathematical behavior of the geometric progression."""
    if a == 0 or r == 0:
        return {
            "category": "zero",
            "label": "Zero / Degenerate",
            "description": "Terms collapse to zero after the initial term (or throughout when a = 0).",
        }
    if r == 1:
        return {
            "category": "constant",
            "label": "Constant",
            "description": "Every term equals the first term because multiplying by 1 preserves value.",
        }
    if r == -1:
        return {
            "category": "alternating",
            "label": "Alternating Constant",
            "description": "Terms alternate in sign between +a and −a with constant magnitude.",
        }
    if r < 0:
        return {
            "category": "alternating",
            "label": "Alternating",
            "description": "Consecutive terms flip sign because the common ratio is negative.",
        }
    if r > 1:
        return {
            "category": "growth",
            "label": "Exponential Growth",
            "description": "Term magnitudes increase geometrically with each step (r > 1).",
        }
    return {
        "category": "decay",
        "label": "Geometric Decay",
        "description": "Term magnitudes shrink toward zero with each step (0 < r < 1).",
    }


def decimal_to_safe_float(value: Decimal) -> Optional[float]:
    """Convert Decimal to finite float for SVG chart plotting, or None if out of float range."""
    try:
        f_val = float(value)
        if math.isfinite(f_val):
            return f_val
        return None
    except (OverflowError, ValueError):
        return None


def compute_gp(a_raw: Any, r_raw: Any, n_raw: Any) -> Dict[str, Any]:
    """
    Validate inputs, compute the Nth term of a geometric progression on the server,
    build the complete 5-step mathematical derivation, and generate progression chart data.
    """
    a = parse_number_input(a_raw, "First Term (a)")
    r = parse_number_input(r_raw, "Common Ratio (r)")
    n = parse_position_input(n_raw)

    exponent = n - 1

    with localcontext() as ctx:
        ctx.prec = 80
        ctx.Emax = 999999
        ctx.Emin = -999999
        try:
            if r == 0 and exponent == 0:
                # By convention in geometric progressions, a_1 = a * r^0 = a
                r_power = Decimal("1")
            else:
                r_power = r ** exponent
            nth_term = normalize_zero(a * r_power)
        except (Overflow, InvalidOperation) as exc:
            raise ValueError(
                "The computed value exceeds supported numerical precision limits. Try a smaller ratio or position."
            ) from exc

    a_str = format_decimal(a)
    r_str = format_decimal(r)
    r_base = format_factor(r_str)
    r_power_str = format_decimal(r_power)
    nth_str = format_decimal(nth_term)

    n_sub = to_subscript(n)
    exp_sub_expr = to_superscript(f"({n}-1)")
    exp_sup = to_superscript(exponent)

    steps = [
        {
            "step_number": 1,
            "title": "General Formula",
            "description": "Start with the standard closed-form formula for the nth term of a geometric progression.",
            "expression": "aₙ = a × r⁽ⁿ⁻¹⁾",
            "lhs": "a",
            "lhs_sub": "n",
            "rhs_parts": {"type": "general"},
        },
        {
            "step_number": 2,
            "title": "Substitute the values",
            "description": f"Substitute a = {a_str}, r = {r_str}, and n = {n} into the formula.",
            "expression": f"a{n_sub} = {a_str} × {r_base}{exp_sub_expr}",
            "lhs": "a",
            "lhs_sub": str(n),
            "rhs_parts": {
                "type": "substitute",
                "a": a_str,
                "r": r_base,
                "n": str(n),
            },
        },
        {
            "step_number": 3,
            "title": "Simplify the exponent",
            "description": f"Evaluate the exponent (n − 1) = ({n} − 1) = {exponent}.",
            "expression": f"a{n_sub} = {a_str} × {r_base}{exp_sup}",
            "lhs": "a",
            "lhs_sub": str(n),
            "rhs_parts": {
                "type": "exponent",
                "a": a_str,
                "r": r_base,
                "exp": str(exponent),
            },
        },
        {
            "step_number": 4,
            "title": "Calculate the power",
            "description": f"Compute {r_base}{exp_sup} = {r_power_str}.",
            "expression": f"a{n_sub} = {a_str} × {format_factor(r_power_str)}",
            "lhs": "a",
            "lhs_sub": str(n),
            "rhs_parts": {
                "type": "power",
                "a": a_str,
                "power": format_factor(r_power_str),
            },
        },
        {
            "step_number": 5,
            "title": "Final Answer",
            "description": f"Multiply {a_str} by {format_factor(r_power_str)} to obtain term {n}.",
            "expression": f"a{n_sub} = {nth_str}",
            "lhs": "a",
            "lhs_sub": str(n),
            "rhs_parts": {
                "type": "final",
                "result": nth_str,
            },
        },
    ]

    # Build sequence points for plotting (up to 12 representative terms ending at n)
    if n <= 12:
        positions = list(range(1, n + 1))
    else:
        # Evenly sampled positions from 1..n guaranteeing 1 and n are included
        sample_count = 12
        positions = sorted(
            {
                1,
                n,
                *[
                    round(1 + i * (n - 1) / (sample_count - 1))
                    for i in range(sample_count)
                ],
            }
        )

    sequence_points: List[Dict[str, Any]] = []
    with localcontext() as ctx:
        ctx.prec = 60
        ctx.Emax = 999999
        ctx.Emin = -999999
        for k in positions:
            try:
                term_pow = Decimal("1") if (r == 0 and k == 1) else (r ** (k - 1))
                term_val = normalize_zero(a * term_pow)
                sequence_points.append(
                    {
                        "k": k,
                        "value": format_decimal(term_val),
                        "numeric": decimal_to_safe_float(term_val),
                        "is_target": k == n,
                    }
                )
            except (Overflow, InvalidOperation):
                sequence_points.append(
                    {
                        "k": k,
                        "value": "Overflow",
                        "numeric": None,
                        "is_target": k == n,
                    }
                )

    behavior = classify_progression(a, r)

    return {
        "first_term": a_str,
        "common_ratio": r_str,
        "position": n,
        "exponent": exponent,
        "power_value": r_power_str,
        "nth_term": nth_str,
        "behavior": behavior,
        "formula_used": "aₙ = a × r⁽ⁿ⁻¹⁾",
        "substitution": f"a{n_sub} = {a_str} × {r_base}{exp_sub_expr}",
        "exponent_step": f"a{n_sub} = {a_str} × {r_base}{exp_sup}",
        "power_step": f"a{n_sub} = {a_str} × {format_factor(r_power_str)}",
        "final_equation": f"a{n_sub} = {nth_str}",
        "steps": steps,
        "sequence": sequence_points,
    }


def serialize_history_row(row: sqlite3.Row, include_derivation: bool = False) -> Dict[str, Any]:
    """Serialize a SQLite row to JSON, optionally attaching the full server derivation."""
    record: Dict[str, Any] = {
        "id": row["id"],
        "first_term": row["first_term"],
        "common_ratio": row["common_ratio"],
        "position": row["position"],
        "nth_term": row["nth_term"],
        "created_at": row["created_at"],
    }
    try:
        a_dec = parse_number_input(row["first_term"], "a")
        r_dec = parse_number_input(row["common_ratio"], "r")
        record["behavior"] = classify_progression(a_dec, r_dec)
    except ValueError:
        record["behavior"] = {"category": "other", "label": "Standard", "description": ""}

    if include_derivation:
        try:
            computed = compute_gp(row["first_term"], row["common_ratio"], row["position"])
            record["derivation"] = computed
        except ValueError:
            record["derivation"] = None

    return record


# ---------------------------------------------------------------------------
# CORS & Response Headers
# ---------------------------------------------------------------------------

@app.after_request
def add_api_headers(response):
    """Ensure clean JSON API responses without accidental CORS or caching issues."""
    if request.path.startswith("/api/"):
        origin = request.headers.get("Origin")
        if origin:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Vary"] = "Origin"
        else:
            response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Accept"
        response.headers["Cache-Control"] = "no-store"
    return response


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/", methods=["GET"])
def index():
    """Serve the single-page web application and assign an isolated browser session cookie."""
    response = make_response(render_template("index.html"))
    if not request.cookies.get(SESSION_COOKIE_NAME):
        response.set_cookie(
            SESSION_COOKIE_NAME,
            uuid.uuid4().hex,
            max_age=60 * 60 * 24 * 365,
            httponly=True,
            samesite="Lax",
        )
    return response


@app.route("/api/health", methods=["GET", "OPTIONS"])
def api_health():
    """Verify Flask server and SQLite database connectivity."""
    if request.method == "OPTIONS":
        return "", 204
    try:
        with get_db_connection() as conn:
            conn.execute("SELECT 1").fetchone()
        return jsonify(
            {
                "status": "ok",
                "database": "connected",
                "max_position": MAX_POSITION,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        ), 200
    except sqlite3.Error as exc:
        return jsonify(
            {
                "status": "error",
                "database": "disconnected",
                "error": str(exc),
            }
        ), 500


@app.route("/api/calculate", methods=["POST", "OPTIONS"])
def api_calculate():
    """
    Calculate the Nth term of a geometric progression on the server,
    persist the record in SQLite, and return the result with full 5-step derivation.
    """
    if request.method == "OPTIONS":
        return "", 204

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify(
            {
                "status": "error",
                "error": "Invalid JSON request body. Expected first term (a), common ratio (r), and position (n).",
            }
        ), 400

    a_raw = payload.get("a") if "a" in payload else payload.get("first_term")
    r_raw = payload.get("r") if "r" in payload else payload.get("common_ratio")
    n_raw = payload.get("n") if "n" in payload else payload.get("position")

    try:
        computed = compute_gp(a_raw, r_raw, n_raw)
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400

    session_id = get_session_id()
    created_at = datetime.now(timezone.utc).isoformat()

    try:
        with get_db_connection() as conn:
            cursor = conn.execute(
                """
                INSERT INTO calculations (session_id, first_term, common_ratio, position, nth_term, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    session_id,
                    computed["first_term"],
                    computed["common_ratio"],
                    computed["position"],
                    computed["nth_term"],
                    created_at,
                ),
            )
            record_id = cursor.lastrowid
            conn.commit()
    except sqlite3.Error as exc:
        return jsonify(
            {
                "status": "error",
                "error": f"Database write failed: {exc}",
            }
        ), 500

    return jsonify(
        {
            "status": "success",
            "id": record_id,
            "created_at": created_at,
            "calculation": {
                "id": record_id,
                "first_term": computed["first_term"],
                "common_ratio": computed["common_ratio"],
                "position": computed["position"],
                "nth_term": computed["nth_term"],
                "created_at": created_at,
                "behavior": computed["behavior"],
            },
            "derivation": computed,
        }
    ), 200


@app.route("/api/history", methods=["GET", "DELETE", "OPTIONS"])
def api_history():
    """Retrieve or clear calculation history for the current session."""
    if request.method == "OPTIONS":
        return "", 204

    session_id = get_session_id()

    if request.method == "DELETE":
        try:
            with get_db_connection() as conn:
                cursor = conn.execute(
                    "DELETE FROM calculations WHERE session_id = ?",
                    (session_id,),
                )
                deleted = cursor.rowcount
                conn.commit()
            return jsonify(
                {
                    "status": "success",
                    "deleted": deleted,
                    "message": f"Cleared {deleted} calculation record(s).",
                }
            ), 200
        except sqlite3.Error as exc:
            return jsonify({"status": "error", "error": f"Database error: {exc}"}), 500

    # GET /api/history
    search_query = request.args.get("search", "").strip().lower()
    category_filter = request.args.get("filter", "all").strip().lower()

    try:
        with get_db_connection() as conn:
            rows = conn.execute(
                """
                SELECT id, first_term, common_ratio, position, nth_term, created_at
                FROM calculations
                WHERE session_id = ?
                ORDER BY id DESC
                """,
                (session_id,),
            ).fetchall()
    except sqlite3.Error as exc:
        return jsonify({"status": "error", "error": f"Database read failed: {exc}"}), 500

    records = [serialize_history_row(row, include_derivation=False) for row in rows]

    if category_filter and category_filter != "all":
        records = [
            rec
            for rec in records
            if rec.get("behavior", {}).get("category") == category_filter
        ]

    if search_query:
        records = [
            rec
            for rec in records
            if (
                search_query in str(rec["id"]).lower()
                or search_query in str(rec["first_term"]).lower()
                or search_query in str(rec["common_ratio"]).lower()
                or search_query in str(rec["position"]).lower()
                or search_query in str(rec["nth_term"]).lower()
                or search_query in str(rec["created_at"]).lower()
            )
        ]

    return jsonify(
        {
            "status": "success",
            "count": len(records),
            "history": records,
        }
    ), 200


@app.route("/api/history/<int:record_id>", methods=["GET", "DELETE", "OPTIONS"])
def api_history_item(record_id: int):
    """Inspect or delete an individual calculation record for the current session."""
    if request.method == "OPTIONS":
        return "", 204

    session_id = get_session_id()

    if request.method == "DELETE":
        try:
            with get_db_connection() as conn:
                cursor = conn.execute(
                    "DELETE FROM calculations WHERE id = ? AND session_id = ?",
                    (record_id, session_id),
                )
                deleted = cursor.rowcount
                conn.commit()
            if deleted == 0:
                return jsonify(
                    {"status": "error", "error": f"Calculation #{record_id} not found."}
                ), 404
            return jsonify(
                {
                    "status": "success",
                    "deleted_id": record_id,
                    "message": f"Deleted calculation #{record_id}.",
                }
            ), 200
        except sqlite3.Error as exc:
            return jsonify({"status": "error", "error": f"Database error: {exc}"}), 500

    # GET /api/history/<id> — inspect with full server-side derivation
    try:
        with get_db_connection() as conn:
            row = conn.execute(
                """
                SELECT id, first_term, common_ratio, position, nth_term, created_at
                FROM calculations
                WHERE id = ? AND session_id = ?
                """,
                (record_id, session_id),
            ).fetchone()
    except sqlite3.Error as exc:
        return jsonify({"status": "error", "error": f"Database error: {exc}"}), 500

    if row is None:
        return jsonify(
            {"status": "error", "error": f"Calculation #{record_id} not found."}
        ), 404

    return jsonify(
        {
            "status": "success",
            "record": serialize_history_row(row, include_derivation=True),
        }
    ), 200


@app.errorhandler(404)
def handle_404(_err):
    if request.path.startswith("/api/"):
        return jsonify({"status": "error", "error": "API endpoint not found."}), 404
    return render_template("index.html"), 200


@app.errorhandler(405)
def handle_405(_err):
    return jsonify({"status": "error", "error": "HTTP method not allowed."}), 405


@app.errorhandler(500)
def handle_500(_err):
    return jsonify({"status": "error", "error": "Internal server error."}), 500


# Initialize SQLite schema on module import (supports both `python app.py` and WSGI servers)
init_db()


if __name__ == "__main__":
    init_db()
    host = os.environ.get("HOST", "127.0.0.1")
    # Default to 5055 to avoid macOS AirPlay Receiver HTTP 403 conflicts on port 5000
    port = int(os.environ.get("PORT", "5055"))
    debug = os.environ.get("FLASK_DEBUG", "0").lower() in ("1", "true", "yes")
    print(f"Starting Geometric Progression Calculator at http://{host}:{port}")
    app.run(host=host, port=port, debug=debug)
