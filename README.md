# Geometric Progression Calculator

A full-stack **Python Flask + SQLite** web application for computing the $n$-th term of any geometric progression ($a_n = a \times r^{(n-1)}$) with automatic five-step server-side algebraic derivations, SVG progression plots, and session-isolated calculation history.

## Cross-Platform Setup & Run

### macOS / Linux
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

### Windows (PowerShell / Command Prompt)
```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open **http://127.0.0.1:5055** in Chrome, Safari, or Edge.

> Port `5055` is used by default to avoid macOS AirPlay Receiver HTTP 403 conflicts on port `5000`. You can override it with `PORT=8000 python app.py`.

## REST API Endpoints

- `GET /api/health` — Server and SQLite connectivity check
- `POST /api/calculate` — Server-side GP computation, five-step derivation, and persistence
- `GET /api/history` — Retrieve saved calculations (`?search=&filter=`)
- `GET /api/history/<id>` — Inspect a saved record with its complete derivation
- `DELETE /api/history/<id>` — Delete an individual record
- `DELETE /api/history` — Clear all records for the current session
