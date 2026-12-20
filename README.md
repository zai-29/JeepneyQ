# JeepneyQ

**A Linked List-Based Digital Dispatch and ETA System for a Jeepney/Tricycle Terminal**

DSA Final Project | Data Structures and Algorithms | BSCpE 2-3
Polytechnic University of the Philippines, College of Engineering, Computer Engineering Department
Instructor: Engr. Godofredo T. Avena | December 2026

## Group Members

- Bisente, Remoz
- Calasang, Gabriel Carl
- Delos Reyes, Airolle
- Garcia, Stephanie
- Ilagan, Charles
- Jugo, Osiris Racaza
- Lemindog, Manchor Jr
- Martin, Prince
- Sanchez, Bradley
- Santos, Erwin Jhay

## Project Description

At many jeepney and tricycle terminals, the order of drivers is written on a blackboard with a placard for each unit. Entries get erased, drivers dispute whose turn is next, nothing is recorded, and passengers cannot know how long they must wait.

JeepneyQ replaces the blackboard with a digital dispatch line. The line is a **doubly linked list** written in **Python** (`dispatch.py`). Units join at the tail, leave from the head, and can be removed or skipped from any position by relinking only their neighboring nodes. Every departure is saved in a log, and the system estimates an **ETA** for each unit as:

> ETA = current time + position × average gap between recent departures

The average gap is kept separately for **rush hour** (6:00–9:00 AM and 4:30–7:30 PM) and **normal hours**.

## Features

- Add a unit at the rear of the line (placard number and driver name), with input checks and duplicate rejection
- Dispatch the unit at the head and record its time in and time out
- Remove a unit from any position, or skip it (move back one place)
- Departure log with time in, time out, and period (RUSH or NORMAL)
- Top bar with the terminal name, a live clock, a RUSH/NORMAL badge, and the ETA of the next jeep
- Demo time button to test rush hour and normal hours at any time of day
- Slide-style interface with a jeepney-themed introduction
- The line and log are saved in the browser on the device being used

## Technologies

- **Python 3** (standard library only: `datetime`, `re`, `json`) for the data structure, algorithms, and ETA
- **Pyodide 0.26.4** to run the Python code inside the browser
- **HTML, CSS, and JavaScript** for the interface
- Visual Studio Code, Git, GitHub, and GitHub Pages

## Installation and Running

JeepneyQ needs **no installation**. It runs in a web browser.

### Option 1: Open the live website (easiest)

Open **https://zai-29.github.io/JeepneyQ/** in Google Chrome, Microsoft Edge, Firefox, or Safari. Wait until the start button says **Start**, then press it.

### Option 2: Run it on your computer

1. Install [Python 3](https://www.python.org/downloads/) (only needed for the local server).
2. Download or clone this repository:
   ```
   git clone https://github.com/zai-29/JeepneyQ.git
   cd JeepneyQ
   ```
3. Start a local web server in the project folder:
   ```
   python -m http.server 8000
   ```
4. Open **http://localhost:8000** in your browser.

You can also use the **Live Server** extension in Visual Studio Code instead of step 3.

> Do not open `index.html` by double-clicking it. The browser blocks `dispatch.py` when the page is opened as a file, so the page must be served through a web server.

An internet connection is needed the first time the page loads, because the Python engine (Pyodide) and the introduction photographs are downloaded.

## How to Use

1. Press **Start** on the greeting screen.
2. Move between slides with the bottom bar (Line, Add, Dispatch, Remove, Log, About), the arrow buttons, the arrow keys, or a swipe.
3. **Add:** type a placard number (1–6 letters or numbers) and a driver name, then press *Add to rear of line*.
4. **Dispatch:** press *Dispatch* to send off the unit at the head of the line.
5. **Remove:** type a placard number and press *Remove from line*, or press *Skip* to move it back one place.
6. **Line / Log:** view the order, ETAs, and departures.
7. **Test rush hour:** press the small timer button beside the clock and type a time such as `07:00` (RUSH) or `13:00` (NORMAL). Leave it blank to return to the real time.
8. *Load sample data* fills an empty line with three sample units, and pressing *Reset line* twice clears the line and the log.

Use sample data only.

## Project Structure

```
JeepneyQ/
├── index.html     # page structure (introduction, top bar, slides)
├── style.css      # design and animations
├── script.js      # interface logic and calls to the Python functions
├── dispatch.py    # Python engine: Node, DispatchList, rush-hour check, ETA
├── perf.py        # timing test for the main operations
├── fonts/         # place the Barabara font here (optional)
└── README.md
```

## Testing

All 11 test cases passed: 7 functional tests (add, dispatch, remove, empty line, invalid and duplicate input) and 4 ETA tests (normal hours, rush hour, no data, and boundary times). To repeat the timing test, run this in the project folder:

```
python perf.py
```

It prints the time in milliseconds of AddUnit, ComputeETA, DisplayLine, RemoveUnit, and DispatchNext for 100, 1,000, and 10,000 units. In our run, every operation took less than 5 ms.

## Limitations

- No login or PIN
- Data is saved only in the browser of one device
- One terminal at a time, tested with sample data only
- The ETA is an estimate based on past departures (no traffic or GPS)
- Internet is needed the first time the page loads

## Video Presentation and Documentation

- **Video presentation:** [(https://drive.google.com/file/d/1-2CebODidGIXhXTkU9HO0Ps_8B3gNiyt/view?usp=drivesdk)]
- **Final project documentation:** [https://docs.google.com/document/d/1uUSNoGpSXmfTks3ZdXQL7TeGyTE-ezpJfQDr60nYt6U/edit?usp=sharing]

## Credits

- Jeepney photographs: Wikimedia Commons contributors (see each file page for author and license)
- Titles use the Barabara typeface from the Department of Tourism; body text uses Futura
- Pyodide: https://pyodide.org
