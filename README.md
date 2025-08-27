# Basic Calculator

A simple, accessible, single-page calculator web app. It supports live results, history, memory operations, theme switching, keyboard input, and a few handy unary functions.

Open `index.html` in any modern browser to use it.

## Features
- Live result preview while typing
- Arithmetic operators: `+`, `−`, `×`, `/`
- Parentheses `(`, `)` with automatic balancing for evaluation
- Unary functions: square `x²`, square root `√`, percent `%` (postfix)
- Division button `÷` added to the keypad (third digit row)
- Memory operations: `MC`, `MR`, `M+`, `M−`
- Operators on keypad: `+`, `−`, `×`, `÷`
- History panel with click-to-reuse results; Clear history
- Light/Dark theme toggle with persistence
- Keyboard shortcuts for fast input
- Local persistence (theme and history) via `localStorage`

## Layout
- Top bar
  - History toggle button: shows/hides the history pane
  - Theme toggle button: switches between light/dark themes
  - Memory indicator (M): appears when memory holds a non‑zero value
- Left pane
  - Expression preview (small, top)
  - Main display (large, bottom): shows a live result when possible or the current input
  - Keypad: memory row, actions row, functions row, digit/operator grid
- Right pane (History)
  - List of previous calculations; click an entry to reuse its result
  - Clear button removes all history entries

## Buttons and Controls
- Memory
  - `MC` (Memory Clear): Clears memory (sets to 0)
  - `MR` (Memory Recall): Inserts the memory value into the current input (uses implicit multiplication if needed)
  - `M+` (Memory Add): Adds the current displayed value to memory
  - `M−` (Memory Subtract): Subtracts the current displayed value from memory
- Actions
  - `AC` (All Clear): Resets the current input and error state
  - `DEL` (Delete): Deletes the last character of the current number, or removes the last token
  - `+/-` (Toggle Sign): Changes the sign of the current number; if none, starts `-0`
  - `%` (Percent): Appends a postfix percent operator (e.g., `50 %` becomes `0.5`)
- Functions and Operators
  - `(`, `)`: Parentheses for grouping; the app balances missing `)` during evaluation
  - `x²` (Square): Squares the current number; can also apply as a postfix to the previous value/expression
  - `√` (Square Root): Square root of the current number; negative input triggers an error
  - `+`, `−`, `×`, `/`: Standard binary operators; operator precedence applies (× and / before + and −)
- Digits and evaluation
  - `0–9`: Enter numbers
  - `.`: Decimal point (starts `0.` when needed)
  - `+`: Addition operator (moved to bottom row)
  - `÷`: Division operator (third digit row)
  - `=`: Evaluates the expression, saves it to history, and replaces the input with the result

Notes:
- Implicit multiplication is inserted in common cases (e.g., `2(` becomes `2 * (`, `)3` becomes `) * 3`, `)MR` becomes `) * MR`).
- Parentheses are automatically balanced on evaluation if you have unmatched `(`.

## Keyboard Shortcuts
- Digits: `0–9`
- Decimal: `.`
- Parentheses: `(`, `)`
- Operators: `+`, `-`, `*`, `/`
- Evaluate: `Enter` or `=`
- Delete last: `Backspace`
- Clear all: `Escape`
- Hotkeys:
  - `A`: Insert last answer (Ans)
  - `Q`: Square (x²)
  - `R`: Square root (√)
  - `H`: Toggle History panel
  - `T`: Toggle Theme

## History
- Each evaluation appends an entry `{ expression = result }` to the top of the history.
- Click an entry to reuse its result as the current input.
- Up to 50 entries are kept; older entries are discarded.
- Use the Clear button to remove all history entries.

## Memory
- The memory indicator `M` lights up when memory is non‑zero.
- `MR` recalls memory into the current expression; if it follows `)` or `%`, the app inserts `*` automatically.

## Persistence
- Theme (`light`/`dark`) and history are saved to `localStorage`.
- If storage is unavailable, the app still functions without persistence.

## Error Handling and Limits
- Division by zero: shown as `Error`.
- Square root of a negative value: `Error`.
- Extremely small/large values switch to exponential formatting; very long results are trimmed for readability.

## Project Files
- `index.html` — Markup for layout and controls
- `style.css` — Theme variables, layout, and responsive styles
- `script.js` — Application logic (input handling, evaluation, history/memory/theme)
