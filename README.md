# KeyWord

A typing test that helps beginners improve.
COMP 3583 FA01 project by Uchenna Stanley Ikeh and El-Austin Ayim-Darke.

Each test is a goal: type a set number of words before time runs out. The first goal is 15 words in 30 seconds. Hit the goal and the next one is 2 words harder; miss it and the next one is 1 word easier. After each test you see your speed, your accuracy, how you did compared with your own average, a short tip in plain words, and a keyboard showing the keys you missed. Click a missed key to practise it.

## Run it

You need Python 3.8 or newer.

### Easiest on Windows: double-click

1. Unzip `KeyWord.zip` first: right-click it, then choose **Extract All**. Don't open `app.py` from inside the zip.
2. In the extracted folder, double-click `app.py`.
3. The first time, it asks to install Flask. Press Enter and wait about a minute.
4. KeyWord opens in your browser by itself. Keep the black window open while you use the app, and close it to stop KeyWord.

### From a terminal (any computer)

1. Open a terminal in this folder.
2. Install Flask (only needed once):
   ```
   pip install -r requirements.txt
   ```
3. Start the app:
   ```
   python app.py
   ```
4. KeyWord opens in your browser by itself. If it doesn't, go to **http://127.0.0.1:5050** in Chrome, Edge, Firefox, or Safari.

Press Ctrl+C in the terminal to stop it. Results are saved in `keyword.db`, which is created next to `app.py` the first time the app runs.

If `python` isn't recognised: on Windows use `py` (`py -m pip install -r requirements.txt`, then `py app.py`); on a Mac use `python3` and `pip3`.

## Run it in Spyder (Windows)

1. Unzip `KeyWord.zip` (right-click, then **Extract All**). Use the folder that contains `app.py`. If there's a `KeyWord` folder inside another `KeyWord` folder, use the inner one.
2. In Spyder, choose **File > Open** and open `app.py`.
3. Check that Flask is installed: in the IPython console (bottom right), type `import flask` and press Enter. No message means it's ready (Anaconda includes Flask). If you see "No module named 'flask'", type `%pip install flask`, press Enter, wait for it to finish, then choose **Consoles > Restart kernel**.
4. Press **F5** (or the green Run button). The console shows "KeyWord is running." The console stays busy while the app runs; that's normal.
5. KeyWord opens in your browser by itself (or go to **http://127.0.0.1:5050**).
6. To stop the app, choose **Consoles > Restart kernel** (or click in the console and press Ctrl+C).

To add demo data in Spyder, stop the app, open `seed_demo.py`, press F5, then open `app.py` and press F5 again.

## Using the app

| Key | What it does |
|---|---|
| Any letter | Starts the test (the timer starts with your first key) |
| Space | Moves to the next word |
| Backspace | Fixes the current word (Ctrl+Backspace, or Option+Backspace on a Mac, clears it) |
| Esc | Restarts the test; on other screens, goes back to the test |
| Enter | Starts the next test from the results screen |
| Tab | Moves between buttons, so everything works without a mouse |

## Demo data

```
python seed_demo.py
```

This adds 10 sample results so the History screen has a full chart for your presentation. Use **Clear history** in the app to remove them before real user tests.

## Project files

The owners follow the team roles in the proposal.

| File | What it does | Owner |
|---|---|---|
| `app.py` | Back end: serves the app and saves, lists, and clears results (SQLite) | Uchenna |
| `static/js/api.js` | Front-end calls to the three back-end routes | Uchenna |
| `static/js/history.js` | History screen: summary, progress chart, results table, clear history | Uchenna |
| `static/js/settings.js` | Settings screen: text size, colours, calm mode | Uchenna |
| `static/js/test.js` | The typing test: letter feedback, progress bars, timer, stats | El-Austin |
| `static/js/goals.js` | The goal that adjusts (+2 words after a pass, -1 after a miss) | El-Austin |
| `static/js/results.js` | Results screen: the tip and the clickable mistake keyboard | El-Austin |
| `static/js/words.js` | The word list and practice-round words | El-Austin |
| `static/js/main.js` | Connects the screens; keyboard shortcuts | Both |
| `templates/index.html` | The four screens: Test, Results, History, Settings | Both |
| `static/css/style.css` | Look and feel: themes, calm mode, small screens | Both |
| `seed_demo.py` | Optional sample data for demos | Both |

## Where the course theory shows up

Useful for the paper and presentation (matches section 3 of the proposal).

- **Visibility:** the timer, both progress bars, and the highlighted next letter are always on screen.
- **Feedback:** every key press marks the letter straight away (`renderWord` in `test.js`).
- **Constraints:** settings and the other screens are locked while a test is running (`setLocked` in `main.js`), and only keys you missed can be clicked (`makeKey` in `results.js`).
- **Consistency:** red with an underline means a mistake everywhere: in the test, on the mistake keyboard, and in the settings preview.
- **Affordance:** missed keys are raised keycaps that press down when clicked; keys with no mistakes lie flat.
- **Safety (usability goal):** Clear history asks first, and the safe choice ("Keep my history") is selected by default.
- **User experience goals:** the goal adjusts to stay challenging but fair, tips are encouraging, and calm mode hides the ticking numbers for people who feel pressured by timers.
- **Accessibility:** colour is never the only cue; text size and high-contrast settings; full keyboard use; screen-reader labels; Atkinson Hyperlegible fonts, which were designed for readers with low vision; and the app respects the computer's "reduce motion" setting.
- **Privacy:** no accounts and no leaderboards, so results stay on your own computer.

## For the user study (November 11-16)

1. Before each participant, go to History and click **Clear history**, so everyone starts at the same goal.
2. Tasks from the proposal: take a test, practise the key you missed most, compare a result with your average, and turn on calm mode.
3. All saved results, in a format that's easy to copy into a spreadsheet tool, are at http://127.0.0.1:5050/api/results.

## Back-end routes

| Method | Route | What it does |
|---|---|---|
| GET | `/api/results` | Lists all results, oldest first |
| POST | `/api/results` | Saves one result |
| DELETE | `/api/results` | Clears all results |

A saved result looks like this:

```json
{
  "id": 1,
  "created_at": "2026-10-20T14:03:00Z",
  "mode": "goal",
  "practice_key": null,
  "goal_words": 15,
  "goal_seconds": 30,
  "words_typed": 15,
  "reached_goal": true,
  "seconds_used": 24.3,
  "wpm": 37.2,
  "accuracy": 95.5,
  "missed_keys": { "r": 2, "u": 1, "space": 1 }
}
```

The back end checks every value it receives and rejects anything invalid with a clear error message.

## Troubleshooting

- **"Address already in use":** another program is using port 5050. Pick another port: `PORT=5051 python app.py` on Mac or Linux, or `$env:PORT=5051; python app.py` in Windows PowerShell. Avoid ports 5060 and 5061, which browsers block.
- **"Port 5050 is already in use" in Spyder:** KeyWord is probably still running from an earlier run. Either open http://127.0.0.1:5050, or choose **Consoles > Restart kernel** and press F5 again.
- **Yellow banner saying the server isn't running:** start it with `python app.py`, then reload the page.

## Credits

Fonts: Atkinson Hyperlegible Next and Atkinson Hyperlegible Mono by the Braille Institute, used under the SIL Open Font License (see `static/fonts/`).
