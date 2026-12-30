"""
KeyWord: a goal-based typing test for beginners.

This file is the whole back end. It does three jobs, as described in the
project proposal: save a result, list results, and clear results. Everything
else (the typing test, results screen, history chart, settings) runs in the
browser.

Routes
    GET    /              the app itself (templates/index.html)
    GET    /api/results   list every saved result, oldest first
    POST   /api/results   save one result (JSON body)
    DELETE /api/results   delete every saved result

Run it with:   python app.py
Then open:     http://127.0.0.1:5050
"""

import importlib
import json
import mimetypes
import os
import socket
import sqlite3
import subprocess
import sys
import threading
import traceback
import webbrowser
from contextlib import contextmanager
from datetime import datetime, timezone

try:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
except NameError:  # the code was pasted into an interactive console
    BASE_DIR = os.getcwd()


# ---------------------------------------------------------------------------
# Friendly start-up, so double-clicking app.py on Windows just works
# ---------------------------------------------------------------------------

def interactive():
    """True in a normal console window (double-click or Command Prompt), False in Spyder."""
    return sys.stdin is not None and sys.stdin.isatty()


def pause_before_closing():
    """A double-clicked window closes as soon as Python stops, so wait for Enter
    to give people time to read the message."""
    if interactive():
        try:
            input("\n  Press Enter to close this window.")
        except (EOFError, KeyboardInterrupt):
            pass


def install_flask_or_exit():
    """Flask isn't installed for this Python yet: offer to install it."""
    print("\n  KeyWord needs Flask, which isn't installed for this Python yet.")
    print(f"  (Python {sys.version.split()[0]}: {sys.executable})\n")
    if not interactive():
        print("  Install it, then run app.py again:")
        print("    In Spyder's console:  %pip install flask")
        print("    In Command Prompt:    py -m pip install -r requirements.txt\n")
        sys.exit(1)
    try:
        answer = input("  Install Flask now? It takes about a minute. [Y/n] ").strip().lower()
    except (EOFError, KeyboardInterrupt):
        answer = "n"
    if answer not in ("", "y", "yes"):
        print("\n  To install it later, run:  py -m pip install -r requirements.txt")
        pause_before_closing()
        sys.exit(1)
    print()
    if subprocess.call([sys.executable, "-m", "pip", "install", "flask>=2.3"]) != 0:
        print("\n  Flask couldn't be installed. Check your internet connection and try again.")
        pause_before_closing()
        sys.exit(1)
    importlib.invalidate_caches()
    print("\n  Flask is installed.")


def check_project_files():
    """Stop with a clear message if app.py was opened on its own, for example
    straight from inside KeyWord.zip, without the rest of the KeyWord folder."""
    if os.path.isfile(os.path.join(BASE_DIR, "templates", "index.html")):
        return
    print("\n  KeyWord's other files (the templates and static folders) aren't next to app.py.")
    print("  If you opened app.py from inside KeyWord.zip, extract the zip first:")
    print("  right-click KeyWord.zip > Extract All, then open app.py in the extracted folder.")
    pause_before_closing()
    sys.exit(1)


if __name__ == "__main__":
    check_project_files()

try:
    from flask import Flask, jsonify, render_template, request
except ImportError:
    if __name__ != "__main__":
        raise  # imported by another file (such as seed_demo.py), which handles it
    install_flask_or_exit()
    from flask import Flask, jsonify, render_template, request

# Some Windows computers tell Python that .js files are "text/plain", which
# stops browsers from loading JavaScript modules. Registering the correct
# types here means the app works the same on every computer.
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("font/woff2", ".woff2")

DB_PATH = os.environ.get("KEYWORD_DB", os.path.join(BASE_DIR, "keyword.db"))

# Port 5000 is taken by AirPlay on many Macs, so KeyWord uses 5050 by default.
DEFAULT_PORT = 5050

VALID_MODES = {"goal", "practice"}
VALID_KEYS = set("abcdefghijklmnopqrstuvwxyz") | {"space"}

# root_path tells Flask where the templates and static folders are, so the app
# works even when it's started from another folder (for example, from Spyder).
app = Flask(__name__, root_path=BASE_DIR)


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------

@contextmanager
def db():
    """Open the SQLite database, commit if everything worked, always close."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    """Create the results table the first time the app runs."""
    with db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS results (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at    TEXT    NOT NULL,   -- UTC time, ISO 8601
                mode          TEXT    NOT NULL,   -- 'goal' or 'practice'
                practice_key  TEXT,               -- e.g. 'r' or 'space' (practice only)
                goal_words    INTEGER NOT NULL,   -- words the user had to type
                goal_seconds  INTEGER NOT NULL,   -- time limit in seconds
                words_typed   INTEGER NOT NULL,   -- words actually finished
                reached_goal  INTEGER NOT NULL,   -- 1 = yes, 0 = no
                seconds_used  REAL    NOT NULL,
                wpm           REAL    NOT NULL,   -- words per minute
                accuracy      REAL    NOT NULL,   -- percent, 0-100
                missed_keys   TEXT    NOT NULL    -- JSON, e.g. {"r": 3, "u": 1}
            )
            """
        )


def row_to_dict(row):
    """Turn a database row into the JSON shape the front end expects."""
    result = dict(row)
    result["reached_goal"] = bool(result["reached_goal"])
    result["missed_keys"] = json.loads(result["missed_keys"] or "{}")
    return result


# ---------------------------------------------------------------------------
# Input checking: never trust what arrives from the browser
# ---------------------------------------------------------------------------

def _number(data, name, low, high, whole=False):
    value = data.get(name)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"'{name}' must be a number.")
    if not low <= value <= high:
        raise ValueError(f"'{name}' must be between {low} and {high}.")
    return int(value) if whole else round(float(value), 2)


def clean_result(data):
    """Check a result sent by the browser and return a safe copy of it."""
    if not isinstance(data, dict):
        raise ValueError("Send the result as a JSON object.")

    mode = data.get("mode")
    if mode not in VALID_MODES:
        raise ValueError("'mode' must be 'goal' or 'practice'.")

    practice_key = None
    if mode == "practice":
        practice_key = data.get("practice_key")
        if practice_key not in VALID_KEYS:
            raise ValueError("'practice_key' must be a letter a-z or 'space'.")

    reached_goal = data.get("reached_goal")
    if not isinstance(reached_goal, bool):
        raise ValueError("'reached_goal' must be true or false.")

    missed = data.get("missed_keys", {})
    if not isinstance(missed, dict):
        raise ValueError("'missed_keys' must be an object like {\"r\": 2}.")
    clean_missed = {}
    for key, count in missed.items():
        if key not in VALID_KEYS:
            raise ValueError(f"'{key}' is not a key KeyWord tracks.")
        if isinstance(count, bool) or not isinstance(count, int) or not 0 <= count <= 1000:
            raise ValueError("Each missed-key count must be a whole number from 0 to 1000.")
        if count:
            clean_missed[key] = count

    return {
        "mode": mode,
        "practice_key": practice_key,
        "goal_words": _number(data, "goal_words", 1, 200, whole=True),
        "goal_seconds": _number(data, "goal_seconds", 5, 600, whole=True),
        "words_typed": _number(data, "words_typed", 0, 200, whole=True),
        "reached_goal": reached_goal,
        "seconds_used": _number(data, "seconds_used", 0, 600),
        "wpm": _number(data, "wpm", 0, 400),
        "accuracy": _number(data, "accuracy", 0, 100),
        "missed_keys": clean_missed,
    }


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/results", methods=["GET"])
def list_results():
    with db() as conn:
        rows = conn.execute("SELECT * FROM results ORDER BY id ASC").fetchall()
    return jsonify([row_to_dict(row) for row in rows])


@app.route("/api/results", methods=["POST"])
def save_result():
    try:
        result = clean_result(request.get_json(silent=True))
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    created_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO results (created_at, mode, practice_key, goal_words,
                goal_seconds, words_typed, reached_goal, seconds_used, wpm,
                accuracy, missed_keys)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                created_at,
                result["mode"],
                result["practice_key"],
                result["goal_words"],
                result["goal_seconds"],
                result["words_typed"],
                int(result["reached_goal"]),
                result["seconds_used"],
                result["wpm"],
                result["accuracy"],
                json.dumps(result["missed_keys"]),
            ),
        )
        row = conn.execute(
            "SELECT * FROM results WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()
    return jsonify(row_to_dict(row)), 201


@app.route("/api/results", methods=["DELETE"])
def clear_results():
    with db() as conn:
        deleted = conn.execute("DELETE FROM results").rowcount
    return jsonify({"deleted": deleted})


# Create the table as soon as the app loads (also works with "flask run").
try:
    init_db()
except sqlite3.Error as error:
    if __name__ != "__main__":
        raise
    print(f"\n  KeyWord couldn't create its database file at {DB_PATH}:\n  {error}")
    print("  Make sure the KeyWord folder isn't read-only, then try again.")
    pause_before_closing()
    sys.exit(1)

def port_is_free(port):
    """True if nothing else (such as an earlier copy of KeyWord) is using the port."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        if os.name != "nt":  # same rule Flask's server uses on Mac and Linux
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind(("127.0.0.1", port))
        except OSError:
            return False
    return True


def open_browser_soon(url):
    """Open KeyWord in the default browser once the server has had a moment to start."""
    if os.environ.get("KEYWORD_NO_BROWSER"):
        return
    timer = threading.Timer(1.2, webbrowser.open, args=[url])
    timer.daemon = True
    timer.start()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", DEFAULT_PORT))
    url = f"http://127.0.0.1:{port}"
    try:
        if not port_is_free(port):
            print(f"\n  Port {port} is already in use, probably by KeyWord itself.")
            print(f"  If KeyWord is already running, it's at {url}")
            print("  Otherwise, stop the other copy first. In Spyder: Consoles menu >")
            print("  Restart kernel, then run app.py again.")
            pause_before_closing()
        else:
            print(f"\n  KeyWord is running at {url} (it opens in your browser).")
            print("  Keep this window open while you use KeyWord.")
            print("  To stop it, close this window or press Ctrl+C")
            print("  (in Spyder: Consoles menu > Restart kernel).\n")
            open_browser_soon(url)
            app.run(host="127.0.0.1", port=port, debug=False)
    except Exception:
        # Show what went wrong instead of letting the window vanish.
        traceback.print_exc()
        pause_before_closing()
