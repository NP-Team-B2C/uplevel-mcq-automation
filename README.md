# Uplevel MCQ Creation & Addition

A Node.js browser-automation script that bulk-creates multiple-choice questions (MCQs) on the **Uplevel** (Interview Kickstart) platform. For each row in a CSV, it opens Uplevel's "Create MCQ" page and fills out the question name, topic, genre, question text, four options (with explanations), and the correct answer, then saves it. The outcome of every row (Completed / Failed) is logged to a status CSV.

> Internal package name: `ik_video_creation`

---

## Table of Contents

- [How It Works](#how-it-works)
- [Requirements](#requirements)
- [Installation](#installation)
- [Connecting to Chrome (Required)](#connecting-to-chrome-required)
- [Input File](#input-file)
- [Usage](#usage)
- [Output](#output)
- [Configuration Reference](#configuration-reference)
- [Project Structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Notes & Caveats](#notes--caveats)

---

## How It Works

The script (`mcq_automation.js`) runs as a single asynchronous routine that processes the input CSV row by row. For each row it performs the following steps:

1. **Load the CSV** — reads `input.csv` into memory using `csv-parser`.
2. **Reset the status log** — overwrites `status.csv` with a fresh header at the start of each run.
3. **Connect to Chrome** — attaches to an *already running* Chrome instance over the Chrome DevTools Protocol (CDP) at `http://127.0.0.1:9222`, reusing its existing browser context (and therefore your existing logged-in session).
4. **Open the Create MCQ page** — navigates to `https://uplevel.interviewkickstart.com/create_mcq/` for the first question, or clicks the "Create new MCQ" link for subsequent ones.
5. **Fill the MCQ name, topic, and genre** — using the page's text field and select2 dropdowns.
6. **Fill the question** — typed into the Quill rich-text editor via `quill.setText(...)`.
7. **Add the 4 options** — opens the "Add Option" popup and, for each option, fills the option text and explanation (via the page's Quill option/explanation editors), and checks the "correct answer" checkbox for whichever option matches `correct_answer`.
8. **Save** — saves each option in turn, then clicks the final MCQ save button and waits until the page returns to `/mcqs/`.
9. **Record status** — appends a row to `status.csv` marking the question `Completed`, or `Failed` if any step threw an error (and stops processing further rows on the first failure).

Because the script connects to your own Chrome session rather than launching a fresh, unauthenticated browser, it relies on you already being logged in to Uplevel.

---

## Requirements

- **Node.js** (with npm) — a current LTS release is recommended.
- **Google Chrome** — launched with remote debugging enabled (see below).
- An **authenticated Uplevel session** in that Chrome instance.

### Dependencies

| Package | Version | Purpose |
|---|---|---|
| `playwright` | ^1.63.0 | Browser automation / CDP connection |
| `csv-parser` | ^3.2.1 | Reading the input CSV |
| `csv-writer` | ^1.6.0 | Declared dependency (status logging in `mcq_automation.js` currently uses plain `fs` writes) |
| `googleapis` | ^171.4.0 | Declared dependency (not used by `mcq_automation.js` in its current form) |

---

## Installation

```bash
# Clone the repository
git clone https://github.com/<your-username>/uplevel-mcq-automation.git
cd uplevel-mcq-automation

# Install dependencies
npm install
```

> The script connects to an external Chrome instance over CDP, so you typically do **not** need Playwright's bundled browsers. If you adapt the script to launch its own browser, run `npx playwright install chromium` as well.

---

## Connecting to Chrome (Required)

The script does **not** open its own browser. It expects a Chrome instance to already be listening for DevTools connections on port `9222`. Start Chrome with remote debugging **before** running the script, then log in to Uplevel in that window.

**macOS**
```bash
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
  --remote-debugging-port=9222 \
  --user-data-dir="/tmp/chrome-debug"
```

**Windows (PowerShell)**
```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" `
  --remote-debugging-port=9222 `
  --user-data-dir="C:\temp\chrome-debug"
```

**Linux**
```bash
google-chrome \
  --remote-debugging-port=9222 \
  --user-data-dir="/tmp/chrome-debug"
```

Using a separate `--user-data-dir` keeps this debugging session isolated from your normal profile. Once Chrome is open, sign in to Uplevel so the automation inherits your session.

---

## Input File

Create or edit `input.csv` in the project root. It must contain a header row followed by one row per MCQ:

```csv
mcq_name,topic,genre,question,option_1,explanation_1,option_2,explanation_2,option_3,explanation_3,option_4,explanation_4,correct_answer,solution
Automation test 2,Python Basics,"Yes, Optional",What is the output of print(2 + 3)?,4,4 is incorrect,5,5 is correct,6,6 is incorrect,7,7 is incorrect,option_2,The answer is 5.
```

| Column | Description |
|---|---|
| `mcq_name` | The name to assign to the new MCQ on Uplevel. |
| `topic` | The topic option to select from the topic dropdown. |
| `genre` | The genre to select from the genre dropdown (searched and pressed Enter). |
| `question` | The question text, typed into the question's rich-text editor. |
| `option_1` … `option_4` | The text for each of the four answer options. |
| `explanation_1` … `explanation_4` | The explanation shown for each corresponding option. |
| `correct_answer` | Which option is correct, given as `option_1`, `option_2`, `option_3`, or `option_4`. |
| `solution` | Present in the input file for reference; not currently read by the script. |

---

## Usage

With Chrome running in debug mode and `input.csv` populated:

```bash
node mcq_automation.js
```

You'll see progress in the console, for example:

```
Total questions found: 3

========================================
Working on question 1/3
Question name: Automation test 2
========================================

MCQ name added: Automation test 2
Topic selected: Python Basics
Genre selected: Yes, Optional
Question added: What is the output of print(2 + 3)?
Option 1: 4 | Correct: false
...
MCQ saved successfully
Returned to MCQs page
Status updated: 1 - Automation test 2 - Completed
```

The script reuses a single browser tab and page across all rows, navigating between the MCQ list and the create form for each question.

---

## Output

Results are written to **`status.csv`**, which is reset at the start of every run and then appended to as each question is processed:

```csv
question_number,question_name,status
1,"Automation test 2",Completed
2,"Automation test 3",Completed
3,"Automation test 4",Completed
```

| Status | Meaning |
|---|---|
| `Completed` | The MCQ form was filled and saved without errors. |
| `Failed` | An error occurred while processing that question (details are printed to the console, and the script stops processing further rows). |

---

## Configuration Reference

These values are currently hard-coded in `mcq_automation.js`. Edit the source to change them.

| Setting | Value | Location |
|---|---|---|
| Input file | `input.csv` | CSV read at the top of the script |
| Output file | `status.csv` | `updateStatus()` / initial `fs.writeFileSync(...)` |
| CDP endpoint | `http://127.0.0.1:9222` | `chromium.connectOverCDP(...)` |
| Create-MCQ page | `https://uplevel.interviewkickstart.com/create_mcq/` | first-question navigation |
| Number of options per question | `4` | option loop (`for (let i = 1; i <= 4; i++)`) |

The script targets form fields and controls by their element IDs (`#id_mcq_name`, `#id_ddl_topics_search`, `#id_mcq_genre`, `#id_question_editor`, `#id_modal_option_editor`, `#id_cb_correct_option`, `#id_btn_mcq_save`) and by page-level JavaScript helpers exposed by Uplevel (`openAddOptionEditor()`, `saveOptionAndCreate()`, `saveOption()`, and the global `Quill`/`quillOptionObj`/`quillExplanationObj` objects).

---

## Project Structure

```
uplevel-mcq-automation/
├── mcq_automation.js    # The automation script (entry point)
├── input.csv            # Input: one row per MCQ (see Input File above)
├── status.csv           # Output: per-row Completed/Failed log (reset and rewritten each run)
├── package.json         # Project metadata and dependencies
├── package-lock.json    # Locked dependency tree
├── .gitignore           # Excludes node_modules/, logs, OS/editor files, etc.
└── README.md            # This file
```

---

## Troubleshooting

**`connect ECONNREFUSED 127.0.0.1:9222`**
Chrome isn't running with `--remote-debugging-port=9222`. Start it using the commands in [Connecting to Chrome](#connecting-to-chrome-required) before running the script.

**`Total questions found: 0`**
`input.csv` has only the header or is missing data rows. Add at least one row.

**Every row is marked `Failed`**
Likely causes: you aren't logged in to Uplevel in the debug Chrome session; the page layout (element IDs, JS helper function names, or dropdown options) has changed; or a step needs more time than the current waits allow. Check the console output for the specific error.

**Options or explanations don't appear correctly**
The script relies on Uplevel's `Quill` editor instances (`quillOptionObj`, `quillExplanationObj`) being available on the page when each option popup opens. If Uplevel's markup or JS changes, these calls may need updating.

---

## Notes & Caveats

- **Session-dependent:** The script reuses an existing Chrome session and assumes you are already authenticated to Uplevel.
- **Element-ID and global-function fragility:** Targeting specific element IDs and relying on page-exposed JS functions/globals (`Quill`, `openAddOptionEditor`, etc.) means UI or implementation changes on Uplevel may break automation and require script updates.
- **Reset-on-run logging:** `status.csv` is rewritten from scratch at the start of every run, so previous run history is not preserved unless copied elsewhere first.
- **Stops on first failure:** The script breaks out of the processing loop as soon as one question fails, rather than continuing to the remaining rows.
- **Unused dependencies:** `googleapis` and `csv-writer` are listed in `package.json` but are not referenced in `mcq_automation.js` as written.
- **Specific to Uplevel / Interview Kickstart:** URLs and the form workflow are tailored to `uplevel.interviewkickstart.com`.
