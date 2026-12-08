/* ==========================================================================
   DANIE'S ARCADE - Block Blast Game Logic (js/blockblast.js)
   Features:
   - Editable LEVELS array (Levels 1-28) + Endless Mode after Level 28
   - Polyomino library (singles, 1x2..1x5, 2x2, 3x3, L, T, S, Z)
   - Fair piece generator (ensures at least one piece fits whenever possible)
   - Smooth Pointer Events drag-and-drop with touch finger offset
   - Ghost placement preview + row/column clear highlight
   - Pixel burst particle animation & combo multiplier
   - One-move Undo (reverses grid, score, combo, tray, AND level-ups)
   ========================================================================== */

(() => {
  /* ------------------------------------------------------------------------
     1. EDITABLE LEVELS CONFIGURATION (Levels 1 to 28)
     - target: cumulative score needed to complete this level
     - prefilled: number of pre-placed stone blocks added at the start of the level
     - pool: which shape tier to draw from ("easy", "medium", "hard", "expert")
     ------------------------------------------------------------------------ */
  const LEVELS = [
    { level: 1,  target: 300,   prefilled: 0,  pool: "easy" },
    { level: 2,  target: 700,   prefilled: 0,  pool: "easy" },
    { level: 3,  target: 1200,  prefilled: 0,  pool: "easy" },
    { level: 4,  target: 1800,  prefilled: 3,  pool: "easy" },
    { level: 5,  target: 2500,  prefilled: 4,  pool: "medium" },
    { level: 6,  target: 3300,  prefilled: 4,  pool: "medium" },
    { level: 7,  target: 4200,  prefilled: 5,  pool: "medium" },
    { level: 8,  target: 5200,  prefilled: 5,  pool: "medium" },
    { level: 9,  target: 6300,  prefilled: 6,  pool: "medium" },
    { level: 10, target: 7500,  prefilled: 6,  pool: "hard" },
    { level: 11, target: 8800,  prefilled: 6,  pool: "hard" },
    { level: 12, target: 10200, prefilled: 7,  pool: "hard" },
    { level: 13, target: 11700, prefilled: 7,  pool: "hard" },
    { level: 14, target: 13300, prefilled: 8,  pool: "hard" },
    { level: 15, target: 15000, prefilled: 8,  pool: "hard" },
    { level: 16, target: 16800, prefilled: 8,  pool: "hard" },
    { level: 17, target: 18700, prefilled: 9,  pool: "hard" },
    { level: 18, target: 20700, prefilled: 9,  pool: "hard" },
    { level: 19, target: 22800, prefilled: 9,  pool: "expert" },
    { level: 20, target: 25000, prefilled: 10, pool: "expert" },
    { level: 21, target: 27400, prefilled: 10, pool: "expert" },
    { level: 22, target: 30000, prefilled: 10, pool: "expert" },
    { level: 23, target: 32800, prefilled: 11, pool: "expert" },
    { level: 24, target: 35800, prefilled: 11, pool: "expert" },
    { level: 25, target: 39000, prefilled: 11, pool: "expert" },
    { level: 26, target: 42400, prefilled: 12, pool: "expert" },
    { level: 27, target: 46000, prefilled: 12, pool: "expert" },
    { level: 28, target: 50000, prefilled: 12, pool: "expert" }
  ];

  const GRID_SIZE = 8;

  /* ------------------------------------------------------------------------
     2. POLYOMINO SHAPES & COLOR PALETTE
     ------------------------------------------------------------------------ */
  const COLORS = [
    "block-gold",
    "block-crimson",
    "block-lilac",
    "block-purple",
    "block-cream",
    "block-teal",
    "block-coral"
  ];

  const SHAPES = {
    // Singles & Dominoes
    dot:   { tier: "easy",   matrix: [[1]] },
    h2:    { tier: "easy",   matrix: [[1, 1]] },
    v2:    { tier: "easy",   matrix: [[1], [1]] },
    // Trominoes
    h3:    { tier: "easy",   matrix: [[1, 1, 1]] },
    v3:    { tier: "easy",   matrix: [[1], [1], [1]] },
    c2a:   { tier: "easy",   matrix: [[1, 0], [1, 1]] },
    c2b:   { tier: "easy",   matrix: [[0, 1], [1, 1]] },
    c2c:   { tier: "easy",   matrix: [[1, 1], [1, 0]] },
    c2d:   { tier: "easy",   matrix: [[1, 1], [0, 1]] },
    // Squares & Lines
    sq2:   { tier: "easy",   matrix: [[1, 1], [1, 1]] },
    h4:    { tier: "medium", matrix: [[1, 1, 1, 1]] },
    v4:    { tier: "medium", matrix: [[1], [1], [1], [1]] },
    // Tetromino L, T, S, Z
    l1:    { tier: "medium", matrix: [[1, 0], [1, 0], [1, 1]] },
    l2:    { tier: "medium", matrix: [[0, 1], [0, 1], [1, 1]] },
    l3:    { tier: "medium", matrix: [[1, 1, 1], [1, 0, 0]] },
    l4:    { tier: "medium", matrix: [[1, 1, 1], [0, 0, 1]] },
    t1:    { tier: "medium", matrix: [[1, 1, 1], [0, 1, 0]] },
    t2:    { tier: "medium", matrix: [[0, 1, 0], [1, 1, 1]] },
    t3:    { tier: "medium", matrix: [[1, 0], [1, 1], [1, 0]] },
    t4:    { tier: "medium", matrix: [[0, 1], [1, 1], [0, 1]] },
    s1:    { tier: "medium", matrix: [[0, 1, 1], [1, 1, 0]] },
    s2:    { tier: "medium", matrix: [[1, 0], [1, 1], [0, 1]] },
    z1:    { tier: "medium", matrix: [[1, 1, 0], [0, 1, 1]] },
    z2:    { tier: "medium", matrix: [[0, 1], [1, 1], [1, 0]] },
    // Big 1x5, Big L corners & 3x3
    h5:    { tier: "hard",   matrix: [[1, 1, 1, 1, 1]] },
    v5:    { tier: "hard",   matrix: [[1], [1], [1], [1], [1]] },
    bigL1: { tier: "hard",   matrix: [[1, 0, 0], [1, 0, 0], [1, 1, 1]] },
    bigL2: { tier: "hard",   matrix: [[0, 0, 1], [0, 0, 1], [1, 1, 1]] },
    bigL3: { tier: "hard",   matrix: [[1, 1, 1], [1, 0, 0], [1, 0, 0]] },
    bigL4: { tier: "hard",   matrix: [[1, 1, 1], [0, 0, 1], [0, 0, 1]] },
    sq3:   { tier: "expert", matrix: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] }
  };

  const SHAPE_KEYS = Object.keys(SHAPES);

  /* ------------------------------------------------------------------------
     3. GAME STATE
     ------------------------------------------------------------------------ */
  let grid = createEmptyGrid();
  let tray = [null, null, null];
  let score = 0;
  let bestScore = Arcade.loadData("bb_best_score", 0);
  let highestLevel = Arcade.loadData("bb_highest_level", 1);
  let level = 1;
  let combo = 0; // Increments on consecutive line-clearing turns
  let endlessCelebrated = false;
  let undoSnapshot = null; // Stores state right before the previous placement

  // Dragging state
  let dragState = null; // { slotIndex, piece, pointerId, isTouch, cellSize }

  // DOM References
  const gridEl = document.getElementById("bb-grid");
  const trayEl = document.getElementById("bb-tray");
  const dragProxyEl = document.getElementById("bb-drag-proxy");
  const fxCanvas = document.getElementById("bb-fx-canvas");
  const fxCtx = fxCanvas.getContext("2d");
  const bannerEl = document.getElementById("bb-banner");

  const scoreEl = document.getElementById("bb-score");
  const bestEl = document.getElementById("bb-best");
  const comboEl = document.getElementById("bb-combo");
  const highLvEl = document.getElementById("bb-high-lv");
  const levelLabelEl = document.getElementById("bb-level-label");
  const targetLabelEl = document.getElementById("bb-target-label");
  const progressFillEl = document.getElementById("bb-progress-fill");
  const progressTrackEl = document.getElementById("bb-progress-track");

  const undoBtn = document.getElementById("bb-undo-btn");
  const restartBtn = document.getElementById("bb-restart-btn");
  const gameOverModal = document.getElementById("bb-gameover-modal");
  const victoryModal = document.getElementById("bb-victory-modal");

  let cellEls = []; // 8x8 cache of DOM cell elements
  let bannerTimer = null;

  /* ------------------------------------------------------------------------
     4. LEVEL HELPERS
     ------------------------------------------------------------------------ */
  function getLevelConfig(lv) {
    if (lv <= LEVELS.length) {
      return LEVELS[lv - 1];
    }
    // Endless mode after Level 28: target grows by 4,500 per level
    const extraLevels = lv - LEVELS.length;
    const base28 = LEVELS[LEVELS.length - 1].target;
    return {
      level: lv,
      target: base28 + extraLevels * 4500,
      prefilled: Math.min(16, 12 + Math.floor(extraLevels / 2)),
      pool: "expert"
    };
  }

  function getPrevLevelTarget(lv) {
    if (lv <= 1) return 0;
    return getLevelConfig(lv - 1).target;
  }

  function createEmptyGrid() {
    return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  }

  function cloneGrid(g) {
    return g.map((row) => [...row]);
  }

  // Adds pre-placed stone blocks at the start of Level 4+ without blocking full lines
  function applyLevelObstacles(count) {
    if (count <= 0) return;
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < 120) {
      attempts++;
      const r = Math.floor(Math.random() * GRID_SIZE);
      const c = Math.floor(Math.random() * GRID_SIZE);
      if (grid[r][c] !== null) continue;

      // Ensure row & col still have at least 3 open spaces so board stays fair
      const rowFilled = grid[r].filter(Boolean).length;
      let colFilled = 0;
      for (let i = 0; i < GRID_SIZE; i++) if (grid[i][c]) colFilled++;

      if (rowFilled < 5 && colFilled < 5) {
        grid[r][c] = "block-stone";
        placed++;
      }
    }
  }

  /* ------------------------------------------------------------------------
     5. PIECE GENERATION (Weighted by Level Tier + Fairness Check)
     ------------------------------------------------------------------------ */
  function pickShapeForPool(poolName) {
    const weights = {
      easy:   { easy: 75, medium: 22, hard: 3,  expert: 0 },
      medium: { easy: 45, medium: 42, hard: 11, expert: 2 },
      hard:   { easy: 28, medium: 42, hard: 22, expert: 8 },
      expert: { easy: 20, medium: 35, hard: 28, expert: 17 }
    }[poolName] || { easy: 40, medium: 35, hard: 18, expert: 7 };

    const weightedKeys = [];
    for (const key of SHAPE_KEYS) {
      const w = weights[SHAPES[key].tier] || 1;
      for (let i = 0; i < w; i++) weightedKeys.push(key);
    }

    const chosenKey = weightedKeys[Math.floor(Math.random() * weightedKeys.length)];
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    return {
      key: chosenKey,
      matrix: SHAPES[chosenKey].matrix.map((r) => [...r]),
      color
    };
  }

  function canPlacePieceAt(board, matrix, startR, startC) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const nr = startR + r;
        const nc = startC + c;
        if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return false;
        if (board[nr][nc] !== null) return false;
      }
    }
    return true;
  }

  function canPieceFitAnywhere(board, piece) {
    if (!piece) return false;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (canPlacePieceAt(board, piece.matrix, r, c)) return true;
      }
    }
    return false;
  }

  function refillTray() {
    const cfg = getLevelConfig(level);
    const nextPieces = [
      pickShapeForPool(cfg.pool),
      pickShapeForPool(cfg.pool),
      pickShapeForPool(cfg.pool)
    ];

    // Fairness guarantee: if none of the 3 pieces fit anywhere on the board,
    // search for any shape that does fit and swap it into slot 0.
    const anyFits = nextPieces.some((p) => canPieceFitAnywhere(grid, p));
    if (!anyFits) {
      const shuffledKeys = [...SHAPE_KEYS].sort(() => Math.random() - 0.5);
      for (const k of shuffledKeys) {
        const candidate = {
          key: k,
          matrix: SHAPES[k].matrix.map((r) => [...r]),
          color: COLORS[Math.floor(Math.random() * COLORS.length)]
        };
        if (canPieceFitAnywhere(grid, candidate)) {
          nextPieces[0] = candidate;
          break;
        }
      }
    }

    tray = nextPieces;
  }

  /* ------------------------------------------------------------------------
     6. RENDERING BOARD, TRAY & HUD
     ------------------------------------------------------------------------ */
  function buildBoardDOM() {
    gridEl.innerHTML = "";
    cellEls = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE));

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = document.createElement("div");
        cell.className = "bb-cell";
        cell.dataset.row = String(r);
        cell.dataset.col = String(c);
        gridEl.appendChild(cell);
        cellEls[r][c] = cell;
      }
    }
  }

  function renderBoard() {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = cellEls[r][c];
        const val = grid[r][c];
        cell.className = "bb-cell";
        if (val) {
          cell.classList.add("filled", val);
        }
      }
    }
  }

  function renderTray() {
    trayEl.innerHTML = "";

    tray.forEach((piece, index) => {
      const slot = document.createElement("div");
      slot.className = "bb-slot";
      slot.setAttribute("role", "button");
      slot.setAttribute("tabindex", piece ? "0" : "-1");

      if (!piece) {
        slot.classList.add("empty-slot");
        slot.setAttribute("aria-label", `Slot ${index + 1}: empty`);
        trayEl.appendChild(slot);
        return;
      }

      const fits = canPieceFitAnywhere(grid, piece);
      if (!fits) {
        slot.classList.add("unplaceable");
      }
      slot.setAttribute("aria-label", `Piece ${index + 1}${fits ? "" : " (cannot fit)"}`);

      const rows = piece.matrix.length;
      const cols = piece.matrix[0].length;
      const mini = document.createElement("div");
      mini.className = "bb-mini-piece";
      mini.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const mc = document.createElement("div");
          mc.className = piece.matrix[r][c]
            ? `bb-mini-cell ${piece.color}`
            : "bb-mini-cell empty";
          mini.appendChild(mc);
        }
      }

      slot.appendChild(mini);

      // Pointer Down starts drag (works identically for mouse & touch)
      slot.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        startDrag(e, index, slot);
      });

      trayEl.appendChild(slot);
    });
  }

  function updateHUD() {
    scoreEl.textContent = score.toLocaleString();
    bestEl.textContent = bestScore.toLocaleString();
    comboEl.textContent = `x${Math.max(1, combo)}`;
    highLvEl.textContent = highestLevel > 28 ? `∞ ${highestLevel}` : String(highestLevel);

    const cfg = getLevelConfig(level);
    const prevTarget = getPrevLevelTarget(level);
    const span = Math.max(1, cfg.target - prevTarget);
    const currentInLevel = Math.max(0, score - prevTarget);
    const pct = Math.min(100, Math.round((currentInLevel / span) * 100));

    levelLabelEl.textContent = level > 28 ? `Endless Lv ${level}` : `Level ${level} / 28`;
    targetLabelEl.textContent = `${score.toLocaleString()} / ${cfg.target.toLocaleString()}`;
    progressFillEl.style.width = `${pct}%`;
    progressTrackEl.setAttribute("aria-valuenow", String(pct));

    undoBtn.disabled = undoSnapshot === null;
  }

  function showBanner(text) {
    bannerEl.textContent = text;
    bannerEl.classList.remove("hidden");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      bannerEl.classList.add("hidden");
    }, 2400);
  }

  /* ------------------------------------------------------------------------
     7. DRAG-AND-DROP & GHOST PREVIEW
     ------------------------------------------------------------------------ */
  function startDrag(e, slotIndex, slotEl) {
    const piece = tray[slotIndex];
    if (!piece) return;

    e.preventDefault();
    Arcade.Sound.click();

    const boardRect = gridEl.getBoundingClientRect();
    const cellSize = (boardRect.width - 3 * (GRID_SIZE - 1)) / GRID_SIZE;
    const isTouch = e.pointerType === "touch" || e.pointerType === "pen";

    dragState = {
      slotIndex,
      piece,
      pointerId: e.pointerId,
      isTouch,
      cellSize,
      slotEl,
      hoverRow: null,
      hoverCol: null
    };

    slotEl.classList.add("dragging-source");

    // Build floating proxy matching actual grid cell dimensions
    const rows = piece.matrix.length;
    const cols = piece.matrix[0].length;
    dragProxyEl.innerHTML = "";
    dragProxyEl.style.gridTemplateColumns = `repeat(${cols}, ${cellSize}px)`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pc = document.createElement("div");
        pc.style.width = `${cellSize}px`;
        pc.style.height = `${cellSize}px`;
        pc.className = piece.matrix[r][c]
          ? `bb-proxy-cell ${piece.color}`
          : "bb-proxy-cell empty";
        dragProxyEl.appendChild(pc);
      }
    }

    dragProxyEl.classList.remove("hidden");
    moveDrag(e.clientX, e.clientY);
  }

  function moveDrag(clientX, clientY) {
    if (!dragState) return;

    // Lift piece slightly above finger on touchscreens so player can see where it lands
    const offsetY = dragState.isTouch ? dragState.cellSize * 1.45 : 0;
    const proxyCenterX = clientX;
    const proxyCenterY = clientY - offsetY;

    dragProxyEl.style.left = `${proxyCenterX}px`;
    dragProxyEl.style.top = `${proxyCenterY}px`;

    // Calculate top-left grid coordinate of the piece
    const boardRect = gridEl.getBoundingClientRect();
    const step = dragState.cellSize + 3; // cell + gap
    const rows = dragState.piece.matrix.length;
    const cols = dragState.piece.matrix[0].length;

    const pieceTopLeftX = proxyCenterX - (cols * step) / 2;
    const pieceTopLeftY = proxyCenterY - (rows * step) / 2;

    const targetCol = Math.round((pieceTopLeftX - boardRect.left) / step);
    const targetRow = Math.round((pieceTopLeftY - boardRect.top) / step);

    clearGhostHighlights();

    if (canPlacePieceAt(grid, dragState.piece.matrix, targetRow, targetCol)) {
      dragState.hoverRow = targetRow;
      dragState.hoverCol = targetCol;
      renderGhostAndLinePreview(dragState.piece, targetRow, targetCol);
    } else {
      dragState.hoverRow = null;
      dragState.hoverCol = null;
    }
  }

  function clearGhostHighlights() {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = cellEls[r][c];
        cell.classList.remove("ghost", "will-clear");
        if (!grid[r][c]) {
          cell.className = "bb-cell";
        }
      }
    }
  }

  function renderGhostAndLinePreview(piece, startR, startC) {
    // Build temporary board to detect which rows/cols would complete
    const sim = cloneGrid(grid);
    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[r].length; c++) {
        if (piece.matrix[r][c]) {
          const gr = startR + r;
          const gc = startC + c;
          sim[gr][gc] = piece.color;
          const cell = cellEls[gr][gc];
          cell.classList.add("ghost", piece.color);
        }
      }
    }

    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      if (sim[r].every((val) => val !== null)) fullRows.push(r);
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let colFull = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (sim[r][c] === null) {
          colFull = false;
          break;
        }
      }
      if (colFull) fullCols.push(c);
    }

    fullRows.forEach((r) => {
      for (let c = 0; c < GRID_SIZE; c++) cellEls[r][c].classList.add("will-clear");
    });
    fullCols.forEach((c) => {
      for (let r = 0; r < GRID_SIZE; r++) cellEls[r][c].classList.add("will-clear");
    });
  }

  function endDrag() {
    if (!dragState) return;

    const { slotIndex, piece, slotEl, hoverRow, hoverCol } = dragState;
    dragProxyEl.classList.add("hidden");
    slotEl.classList.remove("dragging-source");
    clearGhostHighlights();
    dragState = null;

    if (hoverRow !== null && hoverCol !== null) {
      placePiece(slotIndex, piece, hoverRow, hoverCol);
    }
  }

  window.addEventListener("pointermove", (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    moveDrag(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    endDrag();
  });

  window.addEventListener("pointercancel", () => {
    if (dragState) endDrag();
  });

  /* ------------------------------------------------------------------------
     8. PLACEMENT, LINE CLEARS, PIXEL BURSTS & LEVEL PROGRESSION
     ------------------------------------------------------------------------ */
  function placePiece(slotIndex, piece, startR, startC) {
    // Save snapshot for 1-move undo BEFORE mutating anything
    undoSnapshot = {
      grid: cloneGrid(grid),
      tray: tray.map((p) => (p ? { ...p, matrix: p.matrix.map((r) => [...r]) } : null)),
      score,
      level,
      combo,
      endlessCelebrated
    };

    // Place blocks onto grid
    let placedBlocks = 0;
    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[r].length; c++) {
        if (piece.matrix[r][c]) {
          grid[startR + r][startC + c] = piece.color;
          placedBlocks++;
        }
      }
    }

    tray[slotIndex] = null;
    Arcade.Sound.snap();

    // Detect completed rows & columns
    const fullRows = [];
    const fullCols = [];

    for (let r = 0; r < GRID_SIZE; r++) {
      if (grid[r].every((val) => val !== null)) fullRows.push(r);
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (grid[r][c] === null) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(c);
    }

    const totalLines = fullRows.length + fullCols.length;
    let earned = placedBlocks * 10;

    if (totalLines > 0) {
      combo++;
      // Multi-line bonus + combo multiplier
      const multiBonus = totalLines * totalLines * 100;
      earned += multiBonus * combo;

      // Spawn pixel burst particles for every cleared cell
      const burstCoords = new Set();
      fullRows.forEach((r) => {
        for (let c = 0; c < GRID_SIZE; c++) burstCoords.add(`${r},${c}`);
      });
      fullCols.forEach((c) => {
        for (let r = 0; r < GRID_SIZE; r++) burstCoords.add(`${r},${c}`);
      });

      spawnPixelBurst(burstCoords);

      // Clear cells
      burstCoords.forEach((coord) => {
        const [r, c] = coord.split(",").map(Number);
        grid[r][c] = null;
      });

      Arcade.Sound.clear();
      if (combo > 1 || totalLines > 1) {
        showBanner(`${totalLines} Line${totalLines > 1 ? "s" : ""}! Combo x${combo} (+${earned})`);
      }
    } else {
      combo = 0;
    }

    score += earned;
    if (score > bestScore) {
      bestScore = score;
      Arcade.saveData("bb_best_score", bestScore);
    }

    // Refill tray if all 3 pieces were placed
    if (tray.every((p) => p === null)) {
      refillTray();
    }

    // Check level-up progression
    checkLevelProgression();

    renderBoard();
    renderTray();
    updateHUD();

    // Check game over
    checkGameOver();
  }

  function checkLevelProgression() {
    let leveledUp = false;
    while (score >= getLevelConfig(level).target) {
      level++;
      leveledUp = true;
    }

    if (leveledUp) {
      if (level > highestLevel) {
        highestLevel = level;
        Arcade.saveData("bb_highest_level", highestLevel);
      }

      // Add pre-placed blocks for the new level on currently empty cells
      const cfg = getLevelConfig(level);
      applyLevelObstacles(cfg.prefilled);

      Arcade.Sound.win();
      Arcade.launchConfetti(2200);

      if (level === 29 && !endlessCelebrated) {
        endlessCelebrated = true;
        victoryModal.classList.remove("hidden");
      } else {
        showBanner(level > 28 ? `Endless Level ${level}!` : `Level Up! Welcome to Level ${level}`);
      }
    }
  }

  function checkGameOver() {
    const remaining = tray.filter(Boolean);
    if (remaining.length === 0) return;

    const anyMoveLeft = remaining.some((piece) => canPieceFitAnywhere(grid, piece));
    if (!anyMoveLeft) {
      document.getElementById("bb-go-score").textContent = score.toLocaleString();
      document.getElementById("bb-go-best").textContent = bestScore.toLocaleString();
      document.getElementById("bb-go-level").textContent =
        level > 28 ? `Endless Lv ${level}` : `Level ${level}`;
      document.getElementById("bb-go-highlv").textContent =
        highestLevel > 28 ? `Endless Lv ${highestLevel}` : `Level ${highestLevel}`;
      gameOverModal.classList.remove("hidden");
    }
  }

  /* ------------------------------------------------------------------------
     9. PIXEL BURST PARTICLE EFFECT ON LINE CLEAR
     ------------------------------------------------------------------------ */
  function spawnPixelBurst(coordSet) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = gridEl.getBoundingClientRect();
    fxCanvas.width = rect.width;
    fxCanvas.height = rect.height;

    const cellW = rect.width / GRID_SIZE;
    const cellH = rect.height / GRID_SIZE;
    const palette = ["#f2b934", "#f6efdc", "#9588d2", "#b0393f"];

    const particles = [];
    coordSet.forEach((key) => {
      const [r, c] = key.split(",").map(Number);
      const cx = (c + 0.5) * cellW;
      const cy = (r + 0.5) * cellH;
      for (let i = 0; i < 5; i++) {
        particles.push({
          x: cx,
          y: cy,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6 - 1.5,
          size: 5 + Math.floor(Math.random() * 4),
          color: palette[Math.floor(Math.random() * palette.length)],
          life: 1
        });
      }
    });

    function animate() {
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.25;
        p.life -= 0.045;
        fxCtx.globalAlpha = Math.max(0, p.life);
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      fxCtx.globalAlpha = 1;
      if (alive) {
        requestAnimationFrame(animate);
      } else {
        fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      }
    }

    requestAnimationFrame(animate);
  }

  /* ------------------------------------------------------------------------
     10. UNDO & NEW RUN CONTROLS
     ------------------------------------------------------------------------ */
  function handleUndo() {
    if (!undoSnapshot) return;
    Arcade.Sound.click();

    grid = undoSnapshot.grid;
    tray = undoSnapshot.tray;
    score = undoSnapshot.score;
    level = undoSnapshot.level;
    combo = undoSnapshot.combo;
    endlessCelebrated = undoSnapshot.endlessCelebrated;
    undoSnapshot = null;

    renderBoard();
    renderTray();
    updateHUD();
    showBanner("Move undone!");
  }

  function startNewGame() {
    Arcade.Sound.click();
    grid = createEmptyGrid();
    score = 0;
    level = 1;
    combo = 0;
    endlessCelebrated = false;
    undoSnapshot = null;

    gameOverModal.classList.add("hidden");
    victoryModal.classList.add("hidden");
    bannerEl.classList.add("hidden");

    refillTray();
    renderBoard();
    renderTray();
    updateHUD();
  }

  /* ------------------------------------------------------------------------
     11. INITIALIZATION
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    Arcade.initTopBar({ title: "Block Blast", showHome: true });
    buildBoardDOM();

    undoBtn.addEventListener("click", handleUndo);
    restartBtn.addEventListener("click", startNewGame);
    document.getElementById("bb-play-again-btn").addEventListener("click", startNewGame);
    document.getElementById("bb-continue-endless-btn").addEventListener("click", () => {
      Arcade.Sound.click();
      victoryModal.classList.add("hidden");
      showBanner("Endless Mode Active!");
    });

    window.addEventListener("arcade:playerchange", () => {
      bestScore = Arcade.loadData("bb_best_score", 0);
      highestLevel = Arcade.loadData("bb_highest_level", 1);
      startNewGame();
    });

    startNewGame();
  });
})();