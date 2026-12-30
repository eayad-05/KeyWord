"""
Add sample results so the History screen has something to show in a demo.

    python seed_demo.py

Before a real user test, clear these out with "Clear history" in the app.
"""

import json
import os
import random
import sys
from datetime import datetime, timedelta, timezone

# Make "import app" work even when this file is run from another folder
# (for example, from Spyder).
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    from app import db, init_db, pause_before_closing  # noqa: E402
except ImportError:
    print("\n  Flask isn't installed for this Python yet. Double-click app.py once")
    print("  (it offers to install Flask), or run:  py -m pip install -r requirements.txt")
    if sys.stdin is not None and sys.stdin.isatty():
        try:
            input("\n  Press Enter to close this window.")
        except (EOFError, KeyboardInterrupt):
            pass
    sys.exit(1)

random.seed(3583)  # same sample data every time


def missed_keys():
    letters = random.sample("etaoinsrhlud", k=random.randint(1, 3))
    return {letter: random.randint(1, 3) for letter in letters}


def main():
    init_db()
    now = datetime.now(timezone.utc)
    rows = []

    # Eight goal tests that follow the app's own rule:
    # reach the goal -> +2 words next time, miss it -> -1 word.
    goal = 15
    outcomes = [True, True, False, True, True, False, True, True]
    for day, reached in enumerate(outcomes):
        when = now - timedelta(days=len(outcomes) - day, hours=random.randint(0, 5))
        typed = goal if reached else goal - random.randint(1, 3)
        seconds = round(random.uniform(22, 29), 1) if reached else 30.0
        wpm = round(typed * 60 / seconds * random.uniform(0.92, 0.98), 1)
        rows.append((when, "goal", None, goal, typed, reached, seconds, wpm,
                     round(random.uniform(88, 97), 1), missed_keys()))
        goal = goal + 2 if reached else goal - 1

    # Two practice rounds.
    for offset, key in [(5, "r"), (2, "u")]:
        when = now - timedelta(days=offset, minutes=20)
        rows.append((when, "practice", key, 10, 10, True, 24.0, 27.5, 93.0, {key: 1}))

    rows.sort(key=lambda row: row[0])
    with db() as conn:
        for when, mode, key, goal_words, typed, reached, seconds, wpm, accuracy, missed in rows:
            conn.execute(
                """
                INSERT INTO results (created_at, mode, practice_key, goal_words,
                    goal_seconds, words_typed, reached_goal, seconds_used, wpm,
                    accuracy, missed_keys)
                VALUES (?, ?, ?, ?, 30, ?, ?, ?, ?, ?, ?)
                """,
                (when.strftime("%Y-%m-%dT%H:%M:%SZ"), mode, key, goal_words, typed,
                 int(reached), seconds, wpm, accuracy, json.dumps(missed)),
            )
    print(f"Added {len(rows)} sample results. Start the app with: python app.py")
    pause_before_closing()


if __name__ == "__main__":
    main()
