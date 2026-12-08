/* ==========================================================================
   DANIE'S ARCADE - Jigsaw Puzzle Game Logic (js/jigsaw.js)
   Features:
   - 4 built-in procedural pixel-art scenes (Starry Night Sky, Train Window,
     Twilight Village, Cozy Study Room) + custom user photo upload
   - 3 difficulties: Easy (3x3), Medium (4x6), Hard (6x8)
   - True interlocking jigsaw tabs & blanks cut via Bezier canvas paths
   - Scattered pieces below/around board; Pointer Events drag with proximity snap
   - Pop animation on snap, Peek preview button, timer, move counter & best times
   ========================================================================== */

(() => {
  /* ------------------------------------------------------------------------
     1. DIFFICULTY PRESETS & SCENE REGISTRY
     To add a new built-in picture later:
     1) Write a drawMyScene(ctx, w, h) function in Section 2
     2) Add an entry to SCENES below
     3) Add a matching <option> in jigsaw.html
     ------------------------------------------------------------------------ */
  const DIFFICULTIES = {
    easy:   { label: "Easy (3×3)",   rows: 3, cols: 3 },
    medium: { label: "Medium (4×6)", rows: 4, cols: 6 },
    hard:   { label: "Hard (6×8)",   rows: 6, cols: 8 }
  };

  const SCENES = {
    nightsky: { name: "Starry Night Sky", draw: drawNightSkyScene },
    train:    { name: "Train Window View", draw: drawTrainWindowScene },
    village:  { name: "Twilight Village", draw: drawVillageScene },
    cozyroom: { name: "Cozy Study Room",  draw: drawCozyRoomScene }
  };

  /* ------------------------------------------------------------------------
     2. PROCEDURAL PIXEL-ART SCENE GENERATORS
     Drawn onto a low-res pixel grid (192x144) so every scene has crisp,
     handcrafted pixel art edges when scaled onto jigsaw pieces.
     ------------------------------------------------------------------------ */
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }

  // Scene 1: Starry Night Sky over Lilac Hills & Observatory
  function drawNightSkyScene(ctx, w, h) {
    // Deep purple gradient bands
    px(ctx, 0, 0, w, h, "#140e2b");
    px(ctx, 0, h * 0.28, w, h * 0.72, "#24194d");
    px(ctx, 0, h * 0.55, w, h * 0.45, "#3b2a73");

    // Glowing crescent moon & halo
    px(ctx, 34, 20, 22, 22, "#35286b");
    px(ctx, 37, 23, 16, 16, "#f2b934");
    px(ctx, 43, 21, 12, 13, "#140e2b");

    // Pixel stars & constellations
    const stars = [
      [14, 16], [76, 14], [98, 28], [126, 12], [154, 22], [176, 16],
      [20, 48], [68, 44], [114, 46], [142, 38], [170, 50], [88, 62]
    ];
    stars.forEach(([sx, sy], idx) => {
      px(ctx, sx, sy, 2, 2, idx % 2 === 0 ? "#f6efdc" : "#f2b934");
      if (idx % 3 === 0) {
        px(ctx, sx - 2, sy, 6, 1, "#f6efdc");
        px(ctx, sx, sy - 2, 1, 6, "#f6efdc");
      }
    });

    // Shooting star trail
    px(ctx, 118, 24, 24, 2, "#f2b934");
    px(ctx, 112, 26, 14, 1, "#f6efdc");
    px(ctx, 141, 23, 3, 3, "#ffffff");

    // Distant lilac mountains
    for (let x = 0; x < w; x++) {
      const hill1 = 88 + Math.sin(x * 0.04) * 14 + Math.cos(x * 0.09) * 6;
      px(ctx, x, hill1, 1, h - hill1, "#4c3d8f");
      const hill2 = 104 + Math.cos(x * 0.035 + 1) * 10;
      px(ctx, x, hill2, 1, h - hill2, "#2c2159");
    }

    // Hilltop Observatory Dome
    px(ctx, 128, 82, 26, 22, "#f6efdc");
    px(ctx, 131, 74, 20, 8, "#9588d2");
    px(ctx, 135, 70, 12, 4, "#9588d2");
    px(ctx, 146, 66, 8, 4, "#f2b934"); // Telescope barrel
    px(ctx, 138, 92, 6, 12, "#1f1740"); // Door

    // Foreground dark silhouettes & pine trees
    px(ctx, 0, 122, w, 22, "#1f1740");
    [16, 30, 54, 168, 180].forEach((tx) => {
      px(ctx, tx + 3, 108, 2, 14, "#1f1740");
      px(ctx, tx, 112, 8, 4, "#1f1740");
      px(ctx, tx + 1, 107, 6, 5, "#1f1740");
      px(ctx, tx + 2, 103, 4, 4, "#1f1740");
    });
  }

  // Scene 2: Cozy Train Window View at Sunset
  function drawTrainWindowScene(ctx, w, h) {
    // Sunset sky outside window
    px(ctx, 0, 0, w, h, "#3a2563");
    px(ctx, 0, 32, w, 28, "#7c4578");
    px(ctx, 0, 60, w, 26, "#c9625b");
    px(ctx, 0, 86, w, 24, "#f2b934");

    // Setting sun over distant sea/fields
    px(ctx, 78, 72, 26, 22, "#f6efdc");
    px(ctx, 0, 96, w, 48, "#29395c");
    // Sun reflection ripples
    px(ctx, 82, 100, 18, 2, "#f2b934");
    px(ctx, 85, 106, 12, 2, "#f2b934");
    px(ctx, 88, 112, 6, 2, "#f6efdc");

    // Passing telephone poles & wires
    px(ctx, 36, 44, 3, 66, "#1f1740");
    px(ctx, 31, 50, 13, 2, "#1f1740");
    px(ctx, 152, 48, 3, 62, "#1f1740");
    px(ctx, 147, 54, 13, 2, "#1f1740");
    px(ctx, 0, 51, w, 1, "#1f1740");

    // Train interior wooden window frame
    px(ctx, 0, 0, w, 14, "#4a2c2a");
    px(ctx, 0, 0, 16, h, "#4a2c2a");
    px(ctx, w - 16, 0, 16, h, "#4a2c2a");
    px(ctx, 0, h - 22, w, 22, "#5e3835");
    px(ctx, 14, 12, w - 28, 3, "#1f1740");
    px(ctx, 14, h - 24, w - 28, 3, "#1f1740");

    // Lilac curtains tied on sides
    px(ctx, 16, 14, 14, 84, "#594fa3");
    px(ctx, 16, 14, 5, 84, "#9588d2");
    px(ctx, w - 30, 14, 14, 84, "#594fa3");
    px(ctx, w - 21, 14, 5, 84, "#9588d2");

    // Warm coffee mug & ticket on the train windowsill
    px(ctx, 48, h - 34, 12, 10, "#f6efdc");
    px(ctx, 60, h - 32, 3, 6, "#f6efdc");
    px(ctx, 51, h - 41, 2, 5, "#f6efdc"); // Steam
    px(ctx, 55, h - 43, 2, 6, "#f6efdc");
    px(ctx, 112, h - 28, 18, 5, "#f2b934"); // Train ticket
  }

  // Scene 3: Twilight Lantern Village
  function drawVillageScene(ctx, w, h) {
    // Evening sky
    px(ctx, 0, 0, w, h, "#1e1742");
    px(ctx, 0, 40, w, 55, "#463882");

    // Stars & clouds
    px(ctx, 24, 16, 2, 2, "#f2b934");
    px(ctx, 148, 18, 2, 2, "#f6efdc");
    px(ctx, 94, 12, 2, 2, "#f2b934");
    px(ctx, 46, 26, 28, 6, "#594fa3");
    px(ctx, 120, 30, 32, 6, "#594fa3");

    // Cobblestone ground
    px(ctx, 0, 108, w, 36, "#2c2254");
    for (let y = 112; y < h; y += 7) {
      for (let x = (y % 14 === 0 ? 4 : 12); x < w; x += 18) {
        px(ctx, x, y, 10, 4, "#3f3273");
      }
    }

    // Left Cottage (Cream wall, Crimson roof)
    px(ctx, 16, 66, 46, 42, "#f6efdc");
    px(ctx, 12, 56, 54, 10, "#b0393f");
    px(ctx, 18, 48, 42, 8, "#b0393f");
    px(ctx, 25, 42, 28, 6, "#85252a");
    px(ctx, 24, 76, 10, 10, "#f2b934"); // Glowing window
    px(ctx, 42, 84, 10, 24, "#5e3835"); // Door

    // Center Clocktower / Bakery
    px(ctx, 74, 46, 42, 62, "#e6dcc3");
    px(ctx, 70, 36, 50, 10, "#594fa3");
    px(ctx, 78, 26, 34, 10, "#594fa3");
    px(ctx, 88, 52, 14, 14, "#1f1740"); // Clock face
    px(ctx, 90, 54, 10, 10, "#f6efdc");
    px(ctx, 94, 55, 2, 5, "#b0393f");
    px(ctx, 82, 76, 26, 12, "#f2b934"); // Bakery shop window

    // Right Cottage
    px(ctx, 128, 70, 48, 38, "#f6efdc");
    px(ctx, 124, 60, 56, 10, "#b0393f");
    px(ctx, 132, 52, 40, 8, "#85252a");
    px(ctx, 136, 80, 12, 10, "#f2b934");
    px(ctx, 156, 80, 12, 10, "#f2b934");

    // Warm streetlamp in front
    px(ctx, 66, 82, 3, 26, "#1f1740");
    px(ctx, 63, 76, 9, 7, "#f2b934");
  }

  // Scene 4: Cozy Study Room with Cat & Bookshelf
  function drawCozyRoomScene(ctx, w, h) {
    // Warm lilac wallpaper & wooden floor
    px(ctx, 0, 0, w, 106, "#4c3e8a");
    px(ctx, 0, 106, w, 38, "#6b4238");
    px(ctx, 0, 104, w, 3, "#1f1740");

    // Night window with stars & moon
    px(ctx, 20, 18, 48, 52, "#1f1740");
    px(ctx, 23, 21, 42, 46, "#140e2b");
    px(ctx, 30, 28, 7, 7, "#f2b934");
    px(ctx, 50, 34, 2, 2, "#f6efdc");
    px(ctx, 42, 48, 2, 2, "#f6efdc");
    // Window crossbars
    px(ctx, 43, 21, 2, 46, "#f6efdc");
    px(ctx, 23, 43, 42, 2, "#f6efdc");

    // Tall Bookshelf on the right
    px(ctx, 126, 16, 50, 90, "#4a2c2a");
    px(ctx, 130, 20, 42, 82, "#2b1918");
    [38, 60, 82].forEach((shelfY) => {
      px(ctx, 128, shelfY, 46, 3, "#6b4238");
    });
    // Colorful pixel books
    const bookColors = ["#b0393f", "#f2b934", "#9588d2", "#f6efdc", "#4aa39c"];
    for (let row = 0; row < 3; row++) {
      let bx = 132;
      for (let b = 0; b < 6; b++) {
        const bw = 4 + ((row + b) % 3);
        px(ctx, bx, 24 + row * 22, bw, 14, bookColors[(row + b) % bookColors.length]);
        bx += bw + 1;
      }
    }

    // Study Desk & Glowing Lamp
    px(ctx, 22, 84, 88, 6, "#8c584c");
    px(ctx, 28, 90, 6, 24, "#5e3835");
    px(ctx, 98, 90, 6, 24, "#5e3835");

    // Desk Lamp
    px(ctx, 34, 80, 10, 4, "#f2b934");
    px(ctx, 38, 68, 2, 12, "#f2b934");
    px(ctx, 32, 62, 14, 7, "#b0393f");
    px(ctx, 34, 69, 10, 3, "#f6efdc"); // Lamp bulb glow

    // Open Notebook & Laptop on desk
    px(ctx, 56, 70, 24, 14, "#9588d2"); // Laptop screen
    px(ctx, 58, 72, 20, 10, "#f6efdc");
    px(ctx, 52, 82, 32, 2, "#1f1740");

    // Cozy rug & sleeping pixel cat
    px(ctx, 48, 116, 86, 18, "#b0393f");
    px(ctx, 52, 119, 78, 12, "#9588d2");
    // Sleeping orange/gold cat
    px(ctx, 82, 118, 16, 9, "#f2b934");
    px(ctx, 80, 114, 8, 7, "#f2b934");
    px(ctx, 80, 112, 2, 2, "#f2b934"); // Ear
    px(ctx, 86, 112, 2, 2, "#f2b934"); // Ear
    px(ctx, 98, 122, 6, 3, "#f2b934"); // Tail
  }

  /* ------------------------------------------------------------------------
     3. GAME STATE & DOM REFERENCES
     ------------------------------------------------------------------------ */
  let currentSceneKey = "nightsky";
  let currentDiffKey = "easy";
  let customUploadedImage = null; // Stores HTMLImageElement if user uploads a photo

  let pieces = [];
  let totalPieces = 0;
  let snappedCount = 0;
  let moves = 0;
  let elapsedSeconds = 0;
  let timerInterval = null;
  let timerStarted = false;
  let activeDrag = null; // { piece, offsetX, offsetY, pointerId }
  let topZIndex = 10;

  // Board geometry in workspace pixels
  let boardGeom = { x: 0, y: 14, width: 260, height: 195, rows: 3, cols: 3, cellW: 0, cellH: 0 };

  const sceneSelect = document.getElementById("jg-scene-select");
  const diffSelect = document.getElementById("jg-diff-select");
  const uploadInput = document.getElementById("jg-upload-input");
  const customOption = document.getElementById("jg-custom-option");

  const timerEl = document.getElementById("jg-timer");
  const movesEl = document.getElementById("jg-moves");
  const bestTimeEl = document.getElementById("jg-best-time");
  const peekBtn = document.getElementById("jg-peek-btn");
  const shuffleBtn = document.getElementById("jg-shuffle-btn");

  const workspaceEl = document.getElementById("jg-workspace");
  const boardBoxEl = document.getElementById("jg-board-box");
  const peekCanvas = document.getElementById("jg-peek-canvas");
  const snapGridEl = document.getElementById("jg-snap-grid");
  const piecesLayerEl = document.getElementById("jg-pieces-layer");
  const winModal = document.getElementById("jg-win-modal");

  /* ------------------------------------------------------------------------
     4. BEST TIME STORAGE HELPERS
     ------------------------------------------------------------------------ */
  function getRecordKey() {
    return `${currentSceneKey}_${currentDiffKey}`;
  }

  function getBestTimeForCurrent() {
    const records = Arcade.loadData("jigsaw_records", { solvedCount: 0, bestTimes: {} });
    const val = records.bestTimes ? records.bestTimes[getRecordKey()] : null;
    return typeof val === "number" && val > 0 ? val : null;
  }

  function recordCompletion(seconds) {
    const records = Arcade.loadData("jigsaw_records", { solvedCount: 0, bestTimes: {} });
    records.solvedCount = (records.solvedCount || 0) + 1;
    records.bestTimes = records.bestTimes || {};

    const key = getRecordKey();
    const prevBest = records.bestTimes[key];
    let isNewRecord = false;

    if (!prevBest || seconds < prevBest) {
      records.bestTimes[key] = seconds;
      isNewRecord = true;
    }

    Arcade.saveData("jigsaw_records", records);
    return { best: records.bestTimes[key], isNewRecord };
  }

  /* ------------------------------------------------------------------------
     5. SOURCE IMAGE RENDERER & JIGSAW TAB PATH GENERATOR
     ------------------------------------------------------------------------ */
  function buildSourceCanvas(targetW, targetH) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (currentSceneKey === "custom" && customUploadedImage) {
      canvas.width = targetW;
      canvas.height = targetH;
      // Cover-crop uploaded photo cleanly into the board aspect ratio
      const img = customUploadedImage;
      const scale = Math.max(targetW / img.width, targetH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = (targetW - drawW) / 2;
      const offsetY = (targetH - drawH) / 2;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    } else {
      // Draw procedural pixel art onto a crisp 192x144 pixel grid
      canvas.width = 192;
      canvas.height = 144;
      ctx.imageSmoothingEnabled = false;
      const generator = SCENES[currentSceneKey] ? SCENES[currentSceneKey].draw : drawNightSkyScene;
      generator(ctx, 192, 144);
    }

    return canvas;
  }

  /**
   * Builds a closed Path2D for one jigsaw piece with real interlocking tabs (+1),
   * blanks (-1), or flat outer edges (0) on top, right, bottom, and left.
   */
  function createPiecePath(ox, oy, w, h, edges) {
    const path = new Path2D();
    const tabW = Math.min(w, h) * 0.24;
    const tabH = Math.min(w, h) * 0.22;

    path.moveTo(ox, oy);

    // Top edge (left -> right)
    if (edges.top === 0) {
      path.lineTo(ox + w, oy);
    } else {
      const dir = -edges.top; // -1 protrudes upward (outward), +1 indents inward
      const mid = ox + w * 0.5;
      path.lineTo(mid - tabW * 0.65, oy);
      path.bezierCurveTo(
        mid - tabW * 1.1, oy + dir * tabH * 1.15,
        mid + tabW * 1.1, oy + dir * tabH * 1.15,
        mid + tabW * 0.65, oy
      );
      path.lineTo(ox + w, oy);
    }

    // Right edge (top -> bottom)
    if (edges.right === 0) {
      path.lineTo(ox + w, oy + h);
    } else {
      const dir = edges.right; // +1 protrudes rightward, -1 indents leftward
      const mid = oy + h * 0.5;
      path.lineTo(ox + w, mid - tabW * 0.65);
      path.bezierCurveTo(
        ox + w + dir * tabH * 1.15, mid - tabW * 1.1,
        ox + w + dir * tabH * 1.15, mid + tabW * 1.1,
        ox + w, mid + tabW * 0.65
      );
      path.lineTo(ox + w, oy + h);
    }

    // Bottom edge (right -> left)
    if (edges.bottom === 0) {
      path.lineTo(ox, oy + h);
    } else {
      const dir = edges.bottom; // +1 protrudes downward, -1 indents upward
      const mid = ox + w * 0.5;
      path.lineTo(mid + tabW * 0.65, oy + h);
      path.bezierCurveTo(
        mid + tabW * 1.1, oy + h + dir * tabH * 1.15,
        mid - tabW * 1.1, oy + h + dir * tabH * 1.15,
        mid - tabW * 0.65, oy + h
      );
      path.lineTo(ox, oy + h);
    }

    // Left edge (bottom -> top)
    if (edges.left === 0) {
      path.lineTo(ox, oy);
    } else {
      const dir = -edges.left; // -1 protrudes leftward, +1 indents rightward
      const mid = oy + h * 0.5;
      path.lineTo(ox, mid + tabW * 0.65);
      path.bezierCurveTo(
        ox + dir * tabH * 1.15, mid + tabW * 1.1,
        ox + dir * tabH * 1.15, mid - tabW * 1.1,
        ox, mid - tabW * 0.65
      );
      path.lineTo(ox, oy);
    }

    path.closePath();
    return path;
  }

  /* ------------------------------------------------------------------------
     6. PUZZLE GENERATION & SCATTERING
     ------------------------------------------------------------------------ */
  function startPuzzle() {
    clearInterval(timerInterval);
    timerInterval = null;
    timerStarted = false;
    elapsedSeconds = 0;
    moves = 0;
    snappedCount = 0;
    activeDrag = null;
    topZIndex = 10;

    winModal.classList.add("hidden");
    peekCanvas.classList.add("hidden");
    peekBtn.setAttribute("aria-pressed", "false");

    const diff = DIFFICULTIES[currentDiffKey];
    const rows = diff.rows;
    const cols = diff.cols;
    totalPieces = rows * cols;

    // Fit 4:3 board comfortably inside the upper half of workspace
    const wsRect = workspaceEl.getBoundingClientRect();
    const maxBoardW = Math.min(wsRect.width - 28, 340);
    const maxBoardH = Math.floor(wsRect.height * 0.48);
    let boardW = maxBoardW;
    let boardH = Math.round(boardW * 0.75);
    if (boardH > maxBoardH) {
      boardH = maxBoardH;
      boardW = Math.round(boardH * (4 / 3));
    }

    const boardX = Math.round((wsRect.width - boardW) / 2);
    const boardY = 12;

    boardGeom = {
      x: boardX,
      y: boardY,
      width: boardW,
      height: boardH,
      rows,
      cols,
      cellW: boardW / cols,
      cellH: boardH / rows
    };

    // Size board container & faint guide grid
    boardBoxEl.style.width = `${boardW}px`;
    boardBoxEl.style.height = `${boardH}px`;
    boardBoxEl.style.top = `${boardY}px`;

    snapGridEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    snapGridEl.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    snapGridEl.innerHTML = "";
    for (let i = 0; i < totalPieces; i++) {
      const cell = document.createElement("div");
      cell.className = "jg-snap-cell";
      snapGridEl.appendChild(cell);
    }

    // Build source artwork & draw it onto the peek canvas
    const sourceCanvas = buildSourceCanvas(boardW, boardH);
    peekCanvas.width = boardW;
    peekCanvas.height = boardH;
    const peekCtx = peekCanvas.getContext("2d");
    peekCtx.imageSmoothingEnabled = currentSceneKey === "custom";
    peekCtx.drawImage(sourceCanvas, 0, 0, boardW, boardH);

    // Pre-generate interlocking tab/blank edge polarity for every internal seam.
    // Store the positive direction on the seam once, then assign opposite
    // polarities to the two neighboring pieces.
    const hEdges = Array.from({ length: rows + 1 }, () => Array(cols).fill(0));
    const vEdges = Array.from({ length: rows }, () => Array(cols + 1).fill(0));

    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        hEdges[r][c] = Math.random() > 0.5 ? 1 : -1;
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 1; c < cols; c++) {
        vEdges[r][c] = Math.random() > 0.5 ? 1 : -1;
      }
    }

    // Padding around each piece canvas so protruding tabs aren't clipped
    const pad = Math.ceil(Math.min(boardGeom.cellW, boardGeom.cellH) * 0.32);
    piecesLayerEl.innerHTML = "";
    pieces = [];

    // Tray region below the board where pieces start scattered
    const trayTop = boardY + boardH + 14;
    const trayBottom = Math.max(trayTop + 40, wsRect.height - boardGeom.cellH - pad * 2 - 8);
    const trayLeft = 6;
    const trayRight = Math.max(trayLeft + 20, wsRect.width - boardGeom.cellW - pad * 2 - 6);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const edges = {
          top: r === 0 ? 0 : -hEdges[r][c],
          bottom: r === rows - 1 ? 0 : hEdges[r + 1][c],
          left: c === 0 ? 0 : -vEdges[r][c],
          right: c === cols - 1 ? 0 : vEdges[r][c + 1]
        };

        const pieceCanvas = document.createElement("canvas");
        pieceCanvas.width = Math.ceil(boardGeom.cellW + pad * 2);
        pieceCanvas.height = Math.ceil(boardGeom.cellH + pad * 2);
        pieceCanvas.className = "jg-piece";
        pieceCanvas.setAttribute("role", "button");
        pieceCanvas.setAttribute("aria-label", `Jigsaw piece row ${r + 1} column ${c + 1}`);

        const pCtx = pieceCanvas.getContext("2d");
        pCtx.imageSmoothingEnabled = currentSceneKey === "custom";

        const path = createPiecePath(pad, pad, boardGeom.cellW, boardGeom.cellH, edges);

        pCtx.save();
        pCtx.clip(path);
        // Map full source image relative to this piece's (r, c) offset
        pCtx.drawImage(
          sourceCanvas,
          pad - c * boardGeom.cellW,
          pad - r * boardGeom.cellH,
          boardW,
          boardH
        );
        pCtx.restore();

        // Crisp dark ink outline around tabs and edges
        pCtx.strokeStyle = "#1f1740";
        pCtx.lineWidth = 2;
        pCtx.stroke(path);

        // Exact snapped target coordinates inside workspace
        const targetX = boardX + c * boardGeom.cellW - pad;
        const targetY = boardY + r * boardGeom.cellH - pad;

        // Random initial position in the lower tray area
        const startX = trayLeft + Math.random() * (trayRight - trayLeft);
        const startY = trayTop + Math.random() * (trayBottom - trayTop);

        const pieceObj = {
          id: `${r}_${c}`,
          row: r,
          col: c,
          canvas: pieceCanvas,
          x: startX,
          y: startY,
          targetX,
          targetY,
          snapped: false
        };

        updatePiecePosition(pieceObj, startX, startY);
        pieceCanvas.style.zIndex = String(10 + Math.floor(Math.random() * 20));

        pieceCanvas.addEventListener("pointerdown", (e) => onPiecePointerDown(e, pieceObj));

        piecesLayerEl.appendChild(pieceCanvas);
        pieces.push(pieceObj);
      }
    }

    updateStatsUI();
  }

  function updatePiecePosition(piece, x, y) {
    piece.x = x;
    piece.y = y;
    piece.canvas.style.left = `${Math.round(x)}px`;
    piece.canvas.style.top = `${Math.round(y)}px`;
  }

  /* ------------------------------------------------------------------------
     7. POINTER DRAGGING & PROXIMITY SNAPPING
     ------------------------------------------------------------------------ */
  function startTimerIfNeeded() {
    if (timerStarted) return;
    timerStarted = true;
    timerInterval = setInterval(() => {
      elapsedSeconds++;
      timerEl.textContent = Arcade.formatTime(elapsedSeconds);
    }, 1000);
  }

  function onPiecePointerDown(e, piece) {
    if (piece.snapped) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    e.preventDefault();
    startTimerIfNeeded();
    Arcade.Sound.click();

    topZIndex++;
    piece.canvas.style.zIndex = String(topZIndex);
    piece.canvas.classList.add("dragging");

    const wsRect = workspaceEl.getBoundingClientRect();
    activeDrag = {
      piece,
      pointerId: e.pointerId,
      grabOffsetX: e.clientX - wsRect.left - piece.x,
      grabOffsetY: e.clientY - wsRect.top - piece.y
    };
  }

  window.addEventListener("pointermove", (e) => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;

    const wsRect = workspaceEl.getBoundingClientRect();
    const { piece, grabOffsetX, grabOffsetY } = activeDrag;

    let nextX = e.clientX - wsRect.left - grabOffsetX;
    let nextY = e.clientY - wsRect.top - grabOffsetY;

    // Keep piece inside workspace bounds
    const maxX = wsRect.width - piece.canvas.width * 0.65;
    const maxY = wsRect.height - piece.canvas.height * 0.65;
    nextX = Math.max(-piece.canvas.width * 0.35, Math.min(maxX, nextX));
    nextY = Math.max(-piece.canvas.height * 0.35, Math.min(maxY, nextY));

    updatePiecePosition(piece, nextX, nextY);
  });

  window.addEventListener("pointerup", (e) => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;

    const { piece } = activeDrag;
    piece.canvas.classList.remove("dragging");
    activeDrag = null;

    moves++;
    movesEl.textContent = String(moves);

    // Check distance to target slot
    const dx = piece.x - piece.targetX;
    const dy = piece.y - piece.targetY;
    const dist = Math.hypot(dx, dy);
    const snapTolerance = Math.max(20, Math.min(boardGeom.cellW, boardGeom.cellH) * 0.38);

    if (dist <= snapTolerance) {
      snapPieceIntoPlace(piece);
    }
  });

  window.addEventListener("pointercancel", () => {
    if (activeDrag) {
      activeDrag.piece.canvas.classList.remove("dragging");
      activeDrag = null;
    }
  });

  function snapPieceIntoPlace(piece) {
    piece.snapped = true;
    updatePiecePosition(piece, piece.targetX, piece.targetY);
    piece.canvas.classList.add("snapped", "snap-pop");
    Arcade.Sound.snap();

    snappedCount++;
    if (snappedCount === totalPieces) {
      handlePuzzleComplete();
    }
  }

  function handlePuzzleComplete() {
    clearInterval(timerInterval);
    timerInterval = null;

    Arcade.Sound.win();
    Arcade.launchConfetti(2600);

    const { best, isNewRecord } = recordCompletion(elapsedSeconds);
    bestTimeEl.textContent = Arcade.formatTime(best);

    const sceneName =
      currentSceneKey === "custom"
        ? "Uploaded Photo"
        : SCENES[currentSceneKey].name;
    const diffLabel = DIFFICULTIES[currentDiffKey].label;

    document.getElementById("jg-win-mode").textContent = `${sceneName} — ${diffLabel}`;
    document.getElementById("jg-win-time").textContent = Arcade.formatTime(elapsedSeconds);
    document.getElementById("jg-win-best").textContent = Arcade.formatTime(best);
    document.getElementById("jg-win-moves").textContent = String(moves);

    const badge = document.getElementById("jg-new-record-badge");
    badge.classList.toggle("hidden", !isNewRecord);

    setTimeout(() => {
      winModal.classList.remove("hidden");
    }, 450);
  }

  function updateStatsUI() {
    timerEl.textContent = Arcade.formatTime(elapsedSeconds);
    movesEl.textContent = String(moves);
    const best = getBestTimeForCurrent();
    bestTimeEl.textContent = best ? Arcade.formatTime(best) : "--:--";
  }

  /* ------------------------------------------------------------------------
     8. EVENT LISTENERS (Scene, Difficulty, Upload, Peek, Reset)
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    Arcade.initTopBar({ title: "Jigsaw Puzzle", showHome: true });

    window.addEventListener("arcade:playerchange", updateStatsUI);

    sceneSelect.addEventListener("change", () => {
      Arcade.Sound.click();
      currentSceneKey = sceneSelect.value;
      startPuzzle();
    });

    diffSelect.addEventListener("change", () => {
      Arcade.Sound.click();
      currentDiffKey = diffSelect.value;
      startPuzzle();
    });

    // Upload custom photo from device
    uploadInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          customUploadedImage = img;
          customOption.disabled = false;
          customOption.textContent = `Custom: ${file.name.slice(0, 14)}`;
          sceneSelect.value = "custom";
          currentSceneKey = "custom";
          Arcade.Sound.snap();
          startPuzzle();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    // Toggle Peek preview overlay
    peekBtn.addEventListener("click", () => {
      Arcade.Sound.click();
      const willShow = peekCanvas.classList.contains("hidden");
      peekCanvas.classList.toggle("hidden", !willShow);
      peekBtn.setAttribute("aria-pressed", String(willShow));
    });

    shuffleBtn.addEventListener("click", () => {
      Arcade.Sound.click();
      startPuzzle();
    });

    document.getElementById("jg-again-btn").addEventListener("click", () => {
      Arcade.Sound.click();
      startPuzzle();
    });

    startPuzzle();
  });
})();