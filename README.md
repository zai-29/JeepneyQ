# JeepneyQ

Slideshow-style dispatch website. The logic (doubly linked list, rush-hour check, ETA) is written in **Python** (`dispatch.py`)
and runs in the browser with **Pyodide**. HTML, CSS and JavaScript draw the screen.

## Files
- `index.html`, `style.css`, `script.js` : the website
- `dispatch.py` : the Python engine
- `fonts/` : put `Barabara.ttf` or `Barabara.woff2` here (see `fonts/README.txt`)

## Run it
The page must be opened through a web server (a browser blocks `dispatch.py` when you double-click `index.html`).
- **GitHub Pages / Netlify:** upload the folder; it works as is.
- **On your computer:** open a terminal in this folder and run `python -m http.server 8000`, then visit http://localhost:8000
  (or use the "Live Server" extension in VS Code).

An internet connection is needed the first time (Pyodide is loaded from cdn.jsdelivr.net, photos from Wikimedia Commons).

## Settings (top of dispatch.py)
`RUSH_WINDOWS`, `DEFAULT_HEADWAY_MIN`, `N_RECENT`, `MIN_GAP_MIN`, `MAX_GAP_MIN`.

## Testing rush hour
Click the clock's small timer button in the top bar and type a demo time such as `07:00` (rush) or `13:00` (normal).
Change the demo time between dispatches to create gaps for the ETA, e.g. dispatch at 07:00, set 07:06, dispatch again.
