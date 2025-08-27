(function() {
  /**
   * Basic Calculator app script
   * - Maintains a tokenized expression state and computes live results.
   * - Supports memory operations (MC/MR/M+/M-), history, and theme persistence.
   * - Converts infix tokens to RPN (Shunting-yard) and evaluates RPN safely.
   */
  const displayEl = document.getElementById('display');
  const exprEl = document.getElementById('expression');
  const keysEl = document.querySelector('.keys');
  const toggleThemeBtn = document.getElementById('toggle-theme');
  const toggleHistoryBtn = document.getElementById('toggle-history');
  const historyPane = document.getElementById('history');
  const historyList = document.getElementById('history-list');
  const clearHistoryBtn = document.getElementById('clear-history');
  const memoryIndicator = document.getElementById('memory-indicator');

  /**
   * Global UI + calculation state.
   * - tokens: expression tokens (numbers, '+', '-', '*', '/', '(', ')', '%', 'sqrt', 'sqr').
   * - memory: numeric memory register.
   * - error: true indicates an evaluation error (e.g., division by zero).
   * - lastResult: string representation of the last computed value.
   * - history: list of { expr, result } objects for the history panel.
   */
  const state = {
    tokens: [], // tokens are strings: number literals, operators '+', '-', '*', '/', '(', ')', '%'
    memory: 0,
    error: false,
    lastResult: null,
    history: [], // { expr: string, result: string }
  };

  // Utilities
  function isOperator(t) { return t === '+' || t === '-' || t === '*' || t === '/'; }
  function isParen(t) { return t === '(' || t === ')'; }
  function isPercent(t) { return t === '%'; }
  function isPostfix(t) { return t === '%' || t === 'sqrt' || t === 'sqr'; }
  function isNumberToken(t) { return t != null && !isOperator(t) && !isParen(t) && !isPercent(t) && !isPostfix(t); }

  /**
   * Convert token list into a human-friendly expression string for the UI.
   * Replaces internal postfix markers with visual glyphs (√, ²) and spaces nicely.
   */
  function tokensToString(tokens = state.tokens) {
    const mapped = tokens.map(t => t === 'sqrt' ? '√' : t === 'sqr' ? '²' : t);
    return mapped.join(' ')
      .replace(/\s*\(/g, ' (')
      .replace(/\)\s*/g, ') ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Returns the currently edited number token, if the last token is a number; otherwise null.
   */
  function currentNumberToken() {
    const t = state.tokens[state.tokens.length - 1];
    return isNumberToken(t) ? t : null;
  }

  /**
   * Sets or appends the current number token intelligently.
   * If the last token is a number, it replaces it; otherwise, it pushes a new number token.
   */
  function setCurrentNumberToken(val) {
    if (isNumberToken(state.tokens[state.tokens.length - 1])) state.tokens[state.tokens.length - 1] = val;
    else state.tokens.push(val);
  }

  /**
   * Clean and normalize tokens for live evaluation:
   * - Trim trailing operators or lone '(' that would break parsing.
   * - Balance unmatched opening parentheses by appending closing ones.
   */
  function prepareTokensForEval(tokens) {
    const toks = tokens.slice();
    // Remove trailing operators or lone '('
    while (toks.length) {
      const last = toks[toks.length - 1];
      if (isOperator(last) || last === '(') { toks.pop(); continue; }
      break;
    }
    // Balance parentheses
    const open = toks.filter(t => t === '(').length;
    const close = toks.filter(t => t === ')').length;
    const extra = open - close;
    if (extra > 0) for (let i = 0; i < extra; i++) toks.push(')');
    return toks;
  }

  /**
   * Computes a formatted live result string from the current tokens, if possible.
   * Returns null when expression is empty or not evaluable yet.
   */
  function computeLiveResultString() {
    if (state.tokens.length === 0) return null;
    const toks = prepareTokensForEval(state.tokens);
    if (toks.length === 0) return null;
    const rpn = toRpn(toks);
    const result = evalRpn(rpn);
    if (!isFinite(result)) return null;
    return formatNumberForDisplay(result);
  }

  /**
   * Updates the expression preview and main display.
   * Prefers showing a live result when available; otherwise shows last number or zero.
   */
  function updateDisplays() {
    const exprStr = tokensToString();
    exprEl.textContent = exprStr;

    if (state.error) {
      displayEl.textContent = 'Error';
      return;
    }

    // Prefer dynamic live result when possible
    const live = computeLiveResultString();

    // Special case: single in-progress number with trailing decimal -> show raw input
    if (state.tokens.length === 1 && isNumberToken(state.tokens[0]) && /\.$/.test(state.tokens[0])) {
      displayEl.textContent = state.tokens[0];
      return;
    }

    if (live != null) {
      displayEl.textContent = live;
      return;
    }

    if (state.tokens.length === 0) {
      displayEl.textContent = '0';
      return;
    }

    const lastNum = [...state.tokens].reverse().find(isNumberToken);
    displayEl.textContent = lastNum != null ? lastNum : '0';
  }

  /**
   * Formats a number into a display-friendly string.
   * Uses precision and exponential formatting for very small/large values.
   */
  function formatNumberForDisplay(num) {
    if (!isFinite(num)) return 'Error';
    const abs = Math.abs(num);
    let str;
    if ((abs !== 0 && abs < 1e-6) || abs >= 1e12) {
      str = num.toExponential(10);
    } else {
      str = Number(num.toPrecision(12)).toString();
    }
    if (str.length > 16) str = num.toExponential(10);
    return str;
  }

  /**
   * Resets the current input and error state, leaving history and memory intact.
   */
  function clearAll() {
    state.tokens = [];
    state.error = false;
    updateDisplays();
  }

  /**
   * Deletes the last token or last character within the current number token.
   */
  function deleteLast() {
    if (state.tokens.length === 0) return;
    const last = state.tokens[state.tokens.length - 1];
    if (isNumberToken(last)) {
      if (last.length <= 1 || (last.length === 2 && last.startsWith('-'))) state.tokens.pop();
      else state.tokens[state.tokens.length - 1] = last.slice(0, -1);
    } else {
      state.tokens.pop();
    }
    updateDisplays();
  }

  /**
   * Toggles the sign of the current number token.
   * If no number is active, starts a new signed zero ("-0") for subsequent input.
   */
  function toggleSign() {
    const cur = currentNumberToken();
    if (cur == null) {
      const prev = state.tokens[state.tokens.length - 1];
      if (!prev || prev === '(' || isOperator(prev)) {
        setCurrentNumberToken('-0');
      }
    } else {
      if (cur.startsWith('-')) setCurrentNumberToken(cur.slice(1));
      else setCurrentNumberToken('-' + cur);
    }
    updateDisplays();
  }

  /**
   * Handles digit input, creating or extending the current number token.
   * Auto-inserts implicit multiplication before digits following ')' or postfix ops.
   */
  function inputDigit(d) {
    if (state.error) { state.error = false; clearAll(); }
    const cur = currentNumberToken();
    if (cur == null) {
      const prev = state.tokens[state.tokens.length - 1];
      if (prev === ')' || isPostfix(prev)) state.tokens.push('*');
      setCurrentNumberToken(String(d));
    } else {
      if (cur === '0' || cur === '-0') {
        setCurrentNumberToken((cur.startsWith('-') ? '-' : '') + String(d));
      } else {
        setCurrentNumberToken(cur + String(d));
      }
    }
    updateDisplays();
  }

  /**
   * Inserts a decimal point in the current number token or starts a new fractional number.
   */
  function inputDecimal() {
    const cur = currentNumberToken();
    if (cur == null) {
      const prev = state.tokens[state.tokens.length - 1];
      if (prev === '-') {
        state.tokens[state.tokens.length - 1] = '-0.';
      } else {
        if (prev === ')' || isPostfix(prev)) state.tokens.push('*');
        setCurrentNumberToken('0.');
      }
    } else if (!cur.includes('.')) {
      setCurrentNumberToken(cur + '.');
    }
    updateDisplays();
  }

  /**
   * Handles binary operators: '+', '-', '*', '/'.
   * - Replaces an existing trailing operator.
   * - Allows negative numbers after '('.
   */
  function inputOperator(op) {
    if (state.error) return;
    const last = state.tokens[state.tokens.length - 1];
    if (state.tokens.length === 0) return; // disallow leading operator

    if (isOperator(last)) {
      state.tokens[state.tokens.length - 1] = op;
    } else if (last === '(') {
      if (op === '-') setCurrentNumberToken('-0');
    } else {
      state.tokens.push(op);
    }
    updateDisplays();
  }

  /**
   * Inserts an opening parenthesis. Adds implicit multiplication when needed (e.g., '2(' -> '2 * (').
   */
  function openParen() {
    const last = state.tokens[state.tokens.length - 1];
    if (isNumberToken(last) || last === ')' || isPostfix(last)) state.tokens.push('*');
    state.tokens.push('(');
    updateDisplays();
  }

  /**
   * Inserts a closing parenthesis if there is an unmatched opening one
   * and the previous token forms a valid closure (number, ')', or postfix).
   */
  function closeParen() {
    const openCount = state.tokens.filter(t => t === '(').length;
    const closeCount = state.tokens.filter(t => t === ')').length;
    const last = state.tokens[state.tokens.length - 1];
    if (openCount > closeCount && (isNumberToken(last) || last === ')' || isPostfix(last))) {
      state.tokens.push(')');
      updateDisplays();
    }
  }

  /**
   * Appends a percent postfix operator to the current value/expression when valid.
   */
  function inputPercent() {
    const last = state.tokens[state.tokens.length - 1];
    if (isNumberToken(last) || last === ')' || isPostfix(last)) {
      state.tokens.push('%');
      updateDisplays();
    }
  }

  /**
   * Applies square root:
   * - If editing a number, applies immediately to that token.
   * - If expression empty, uses last result (or 0) and applies sqrt.
   * - Otherwise, adds a postfix 'sqrt' to the previous value/expression.
   * Negative inputs trigger an error state.
   */
  function inputSqrt() {
    // If currently entering a number, apply immediately to that number token
    const cur = currentNumberToken();
    if (cur != null) {
      const n = parseFloat(cur);
      if (Number.isFinite(n)) {
        if (n < 0) { state.error = true; updateDisplays(); return; }
        const res = Math.sqrt(n);
        setCurrentNumberToken(formatNumberForDisplay(res));
        updateDisplays();
        return;
      }
    }

    const last = state.tokens[state.tokens.length - 1];
    if (state.tokens.length === 0) {
      if (state.lastResult != null) { state.tokens.push(state.lastResult); }
      else { state.tokens.push('0'); }
      // after inserting base value, turn it into sqrt immediately
      const inserted = state.tokens[state.tokens.length - 1];
      const n = parseFloat(inserted);
      if (Number.isFinite(n)) {
        if (n < 0) { state.error = true; updateDisplays(); return; }
        const res = Math.sqrt(n);
        setCurrentNumberToken(formatNumberForDisplay(res));
        updateDisplays();
        return;
      }
    }

    // Otherwise, treat as postfix on preceding expression/number
    if (isNumberToken(last) || last === ')' || isPostfix(last)) {
      state.tokens.push('sqrt');
      updateDisplays();
    }
  }

  /**
   * Applies square:
   * - If editing a number, applies immediately to that token.
   * - If expression empty, uses last result (or 0) and applies square.
   * - Otherwise, adds a postfix 'sqr' to the previous value/expression.
   */
  function inputSquare() {
    // If currently entering a number, apply immediately to that number token
    const cur = currentNumberToken();
    if (cur != null) {
      const n = parseFloat(cur);
      if (Number.isFinite(n)) {
        const res = n * n;
        setCurrentNumberToken(formatNumberForDisplay(res));
        updateDisplays();
        return;
      }
    }

    const last = state.tokens[state.tokens.length - 1];
    if (state.tokens.length === 0) {
      if (state.lastResult != null) { state.tokens.push(state.lastResult); }
      else { state.tokens.push('0'); }
      // square it immediately
      const inserted = state.tokens[state.tokens.length - 1];
      const n = parseFloat(inserted);
      if (Number.isFinite(n)) {
        const res = n * n;
        setCurrentNumberToken(formatNumberForDisplay(res));
        updateDisplays();
        return;
      }
    }

    // Otherwise postfix
    if (isNumberToken(last) || last === ')' || isPostfix(last)) {
      state.tokens.push('sqr');
      updateDisplays();
    }
  }

  /**
   * Inserts the last computed result into the current expression.
   * Handles merging with a trailing '-' (to form a negative number).
   */
  function inputAns() {
    if (state.lastResult == null) return;
    const last = state.tokens[state.tokens.length - 1];
    // If last token is a partial sign-only number '-', merge with Ans
    if (last === '-') {
      const val = state.lastResult.startsWith('-') ? state.lastResult.slice(1) : '-' + state.lastResult;
      setCurrentNumberToken(val);
      updateDisplays();
      return;
    }
    if (isNumberToken(last) || last === ')' || isPostfix(last)) state.tokens.push('*');
    state.tokens.push(state.lastResult);
    updateDisplays();
  }

  // Shunting-yard: convert infix tokens to RPN
  /**
   * Converts infix tokens to Reverse Polish Notation (RPN) using the Shunting-yard algorithm.
   * Postfix operators ('%', 'sqrt', 'sqr') pass straight to output.
   */
  function toRpn(tokens) {
    const out = [];
    const ops = [];
    const prec = { '+':1, '-':1, '*':2, '/':2 };

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (isNumberToken(t)) {
        out.push(t);
      } else if (isPostfix(t)) {
        out.push(t); // postfix operator
      } else if (isOperator(t)) {
        while (ops.length) {
          const top = ops[ops.length - 1];
          if (isOperator(top) && prec[top] >= prec[t]) {
            out.push(ops.pop());
          } else break;
        }
        ops.push(t);
      } else if (t === '(') {
        ops.push(t);
      } else if (t === ')') {
        while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop());
        if (ops.length && ops[ops.length - 1] === '(') ops.pop();
      }
    }
    while (ops.length) out.push(ops.pop());
    return out;
  }

  // Evaluate RPN, with % as postfix operator dividing by 100.
  /**
   * Evaluates a Reverse Polish Notation expression.
   * Handles postfix %, sqrt, and sqr. Returns NaN on invalid stacks.
   */
  function evalRpn(rpn) {
    const stack = [];
    for (let i = 0; i < rpn.length; i++) {
      const t = rpn[i];
      if (isNumberToken(t)) {
        const n = parseFloat(t);
        if (Number.isNaN(n)) return NaN;
        stack.push(n);
      } else if (t === '%') {
        if (stack.length < 1) return NaN;
        const x = stack.pop();
        stack.push(x / 100);
      } else if (t === 'sqrt') {
        if (stack.length < 1) return NaN;
        const x = stack.pop();
        if (x < 0) return NaN;
        stack.push(Math.sqrt(x));
      } else if (t === 'sqr') {
        if (stack.length < 1) return NaN;
        const x = stack.pop();
        stack.push(x * x);
      } else if (isOperator(t)) {
        if (stack.length < 2) return NaN;
        const b = stack.pop();
        const a = stack.pop();
        let res;
        if (t === '+') res = a + b;
        else if (t === '-') res = a - b;
        else if (t === '*') res = a * b;
        else if (t === '/') res = (b === 0 ? Infinity : a / b); // Avoid crash; Infinity is handled as error upstream
        stack.push(res);
      }
    }
    return stack.length === 1 ? stack[0] : NaN;
  }

  /**
   * Balances unmatched '(' by appending ')' for final evaluation.
   */
  function balanceParens(tokens) {
    const open = tokens.filter(t => t === '(').length;
    const close = tokens.filter(t => t === ')').length;
    const extra = open - close;
    if (extra > 0) return tokens.concat(Array(extra).fill(')'));
    return tokens.slice();
  }

  /**
   * Finalizes the expression:
   * - Trims trailing invalid tokens and balances parentheses.
   * - Evaluates and formats result.
   * - Persists to history (max 50), updates lastResult, and replaces input with result.
   */
  function equals() {
    if (state.tokens.length === 0) return;
    const toks = state.tokens.slice();
    const last = toks[toks.length - 1];
    if (isOperator(last) || last === '(') toks.pop();

    const balanced = balanceParens(toks);
    const rpn = toRpn(balanced);
    let result = evalRpn(rpn);

    if (!isFinite(result)) {
      state.error = true;
      displayEl.textContent = 'Error';
      return;
    }

    const displayStr = formatNumberForDisplay(result);
    const exprStr = tokensToString(balanced);

    // Save history (persist last 10) — newest appended to the end (chronological order)
    state.history.push({ expr: exprStr, result: displayStr });
    if (state.history.length > 10) state.history.shift();
    renderHistory();
    persistHistory();

    state.lastResult = displayStr;
    state.tokens = [displayStr];
    updateDisplays();
  }

  // History UI
  /**
   * Re-renders the history list UI and attaches click/keyboard handlers per entry.
   */
  function renderHistory() {
    /**
     * Renders history so newest is at the top. Also:
     * - Auto-scroll to the top so the latest is immediately visible.
     * - Double-click an entry to copy "expr = result" to clipboard and highlight briefly.
     */
    historyList.innerHTML = '';
    // Render with the most recent calculation next in sequence (top of the list).
    for (const item of [...state.history].reverse()) {
      // Ensure the top (newest) item is visible after re-render
      if (historyList.scrollTop !== 0) historyList.scrollTop = 0;
      const li = document.createElement('li');
      li.className = 'history-item';
      li.tabIndex = 0;
      li.innerHTML = `<span class="lhs">${escapeHtml(item.expr)}</span> <span class="rhs">= ${escapeHtml(item.result)}</span>`;
      li.addEventListener('click', () => {
        state.tokens = [item.result];
        updateDisplays();
      });
      li.addEventListener('dblclick', async () => {
        const text = `${item.expr} = ${item.result}`;
        try { await navigator.clipboard.writeText(text); } catch {}
        li.classList.add('copied');
        setTimeout(() => li.classList.remove('copied'), 600);
      });
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); }
      });
      historyList.appendChild(li);
    }
  }

  /**
   * Minimal HTML escaping to safely render expressions and results in the history.
   */
  function escapeHtml(s) {
    const map = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
    return String(s).replace(/[&<>"']/g, c => map[c] || c);
  }

  // Memory operations
  /**
   * Updates the visual memory indicator ("M") to reflect non-zero memory.
   */
  function updateMemoryIndicator() {
    memoryIndicator.classList.toggle('active', state.memory !== 0);
  }
  /** Clears the memory register and updates the indicator. */
  function mc() { state.memory = 0; updateMemoryIndicator(); }
  /** Recalls the memory value into the current expression, inserting implicit multiplication when appropriate. */
  function mr() {
    const val = formatNumberForDisplay(state.memory);
    const last = state.tokens[state.tokens.length - 1];
    if (isNumberToken(last)) setCurrentNumberToken(val);
    else if (last === ')' || last === '%') { state.tokens.push('*'); /* implicit multiplication */ state.tokens.push(val); }
    else state.tokens.push(val);
    updateDisplays();
  }
  /** Adds the current displayed value to memory. */
  function mplus() {
    const cur = parseFloat(displayEl.textContent) || 0;
    state.memory += cur;
    updateMemoryIndicator();
  }
  /** Subtracts the current displayed value from memory. */
  function mminus() {
    const cur = parseFloat(displayEl.textContent) || 0;
    state.memory -= cur;
    updateMemoryIndicator();
  }

  // Theme handling
  /** Applies the given theme to the document and updates the toggle icon. */
  function applyTheme(theme) {
    document.body.setAttribute('data-theme', theme);
    toggleThemeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  /** Persists theme preference to localStorage (best-effort). */
  function persistTheme(theme) {
    try { localStorage.setItem('calc_theme', theme); } catch {}
  }
  /** Loads the theme preference from localStorage and applies it. */
  function loadTheme() {
    let theme = 'light';
    try {
      theme = localStorage.getItem('calc_theme') || theme;
    } catch {}
    applyTheme(theme);
  }

  // History persistence
  /** Persists the history array to localStorage (best-effort). */
  function persistHistory() {
    try { localStorage.setItem('calc_history', JSON.stringify(state.history)); } catch {}
  }
  /** Loads history from localStorage, if present, and renders it. */
  function loadHistory() {
    try {
      const raw = localStorage.getItem('calc_history');
      if (raw) state.history = JSON.parse(raw);
    } catch {}
    renderHistory();
  }

  // Event handling for clicks
  keysEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    const value = btn.dataset.value;
    const action = btn.dataset.action;

    if (action === 'clear') { clearAll(); return; }
    if (action === 'delete') { deleteLast(); return; }
    if (action === 'sign') { toggleSign(); return; }
    if (action === 'percent') { inputPercent(); return; }
    if (action === 'open-paren') { openParen(); return; }
    if (action === 'close-paren') { closeParen(); return; }
    if (action === 'ans') { inputAns(); return; }
    if (action === 'sqrt') { inputSqrt(); return; }
    if (action === 'square') { inputSquare(); return; }
    if (action === 'decimal') { inputDecimal(); return; }
    if (action === 'equals') { equals(); return; }

    if (action === 'mc') { mc(); return; }
    if (action === 'mr') { mr(); return; }
    if (action === 'mplus') { mplus(); return; }
    if (action === 'mminus') { mminus(); return; }

    if (btn.classList.contains('operator')) { inputOperator(value); return; }

    if (value !== undefined) {
      if (value === '.') inputDecimal();
      else inputDigit(value);
    }
  });

  // Keyboard support: number keys, operators, Enter/=, Backspace, Escape; and hotkeys: A=Ans, Q=square, R=sqrt, H=history toggle, T=theme toggle
  window.addEventListener('keydown', (e) => {
    const { key } = e;
    if (key >= '0' && key <= '9') { inputDigit(key); e.preventDefault(); return; }
    if (key === '.') { inputDecimal(); e.preventDefault(); return; }
    if (key === '(') { openParen(); e.preventDefault(); return; }
    if (key === ')') { closeParen(); e.preventDefault(); return; }
    if (key === '%') { inputPercent(); e.preventDefault(); return; }
    if (key.toLowerCase() === 'a') { inputAns(); e.preventDefault(); return; }
    if (key.toLowerCase() === 'q') { inputSquare(); e.preventDefault(); return; }
    if (key.toLowerCase() === 'r') { inputSqrt(); e.preventDefault(); return; }

    if (key === '+' || key === '-' || key === '*' || key === '/') { inputOperator(key); e.preventDefault(); return; }

    if (key === 'Enter' || key === '=') { equals(); e.preventDefault(); return; }
    if (key === 'Backspace') { deleteLast(); e.preventDefault(); return; }
    if (key === 'Escape') { clearAll(); e.preventDefault(); return; }

    if (key.toLowerCase() === 'h') { toggleHistoryBtn.click(); e.preventDefault(); return; }
    if (key.toLowerCase() === 't') { toggleThemeBtn.click(); e.preventDefault(); return; }
  });

  // Top bar controls (includes division via '/' key and ÷ button in UI)
  toggleThemeBtn.addEventListener('click', () => {
    const current = document.body.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    persistTheme(next);
  });

  toggleHistoryBtn.addEventListener('click', () => {
    const isHidden = historyPane.hasAttribute('hidden');
    if (isHidden) historyPane.removeAttribute('hidden');
    else historyPane.setAttribute('hidden', '');
    toggleHistoryBtn.setAttribute('aria-expanded', String(isHidden));
  });

  clearHistoryBtn.addEventListener('click', () => {
    state.history = [];
    renderHistory();
    persistHistory();
  });

  // Init
  loadTheme();
  loadHistory();
  updateMemoryIndicator();
  updateDisplays();
})();
