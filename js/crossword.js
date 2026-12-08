(() => {
  const SAVE_PREFIX = 'danie_arcade_ws_save_';
  const DIRECTIONS = [
    [0, 1], [1, 0], [1, 1], [-1, 1],
    [0, -1], [-1, 0], [-1, -1], [1, -1]
  ];

  let activePlayer = ArcadeProfile.getPlayer();
  let levels = [];
  let currentLevel = null;
  let size = 10;
  let board = [];
  let placements = [];
  let foundWords = new Set();
  let foundCells = new Set();

  let isDragging = false;
  let dragStart = null;
  let selectedCells = [];

  let timerSeconds = 0;
  let timerInterval = null;
  let hintsUsed = 0;
  let cellSize = 32;
  let fitGrid = false;
  let previousCellSize = cellSize;

  const selectScreen = document.getElementById('cw-select-screen');
  const playScreen = document.getElementById('cw-play-screen');
  const levelsGrid = document.getElementById('cw-levels-grid');
  const totalStarsPill = document.getElementById('cw-total-stars-pill');
  const activePlayerName = document.getElementById('cw-active-player-name');

  const backLevelsBtn = document.getElementById('cw-back-levels-btn');
  const levelBadge = document.getElementById('cw-level-badge');
  const levelTitle = document.getElementById('cw-level-title');
  const timerEl = document.getElementById('cw-timer');
  const activeClueBar = document.getElementById('cw-active-clue-bar');
  const foundCounter = document.getElementById('ws-found-counter');
  const gridEl = document.getElementById('cw-grid');
  const gridScrollEl = document.getElementById('cw-grid-scroll');
  const wordBankEl = document.getElementById('ws-word-bank');

  const hintBtn = document.getElementById('ws-hint-btn');
  const shuffleBtn = document.getElementById('ws-shuffle-btn');
  const zoomInBtn = document.getElementById('cw-zoom-in-btn');
  const zoomOutBtn = document.getElementById('cw-zoom-out-btn');
  const fitGridBtn = document.getElementById('cw-fit-grid-btn');

  const winModal = document.getElementById('cw-win-modal');
  const winTitle = document.getElementById('cw-win-title');
  const winStars = document.getElementById('cw-win-stars');
  const winTime = document.getElementById('cw-win-time');
  const winBest = document.getElementById('cw-win-best');
  const winHints = document.getElementById('cw-win-hints');
  const nextLevelBtn = document.getElementById('cw-next-level-btn');
  const modalLevelsBtn = document.getElementById('cw-modal-levels-btn');

  const finaleOverlay = document.getElementById('cw-finale-overlay');
  const finaleCanvas = document.getElementById('cw-finale-canvas');
  const finaleCloseBtn = document.getElementById('cw-finale-close-btn');

  function getStorageKey() {
    return `${SAVE_PREFIX}${activePlayer}`;
  }

  function loadProgress() {
    const savedProgress = Arcade.loadData('cw_progress', null);
    if (savedProgress && typeof savedProgress === 'object' && savedProgress.completed) {
      return {
        completed: savedProgress.completed,
        unlocked: Number(savedProgress.unlocked) || 1
      };
    }

    try {
      const raw = JSON.parse(localStorage.getItem(getStorageKey()));
      if (raw && typeof raw === 'object') {
        const progress = {
          completed: raw.completed || {},
          unlocked: Number(raw.unlocked) || 1
        };
        Arcade.saveData('cw_progress', progress);
        return progress;
      }
    } catch (err) {
      console.warn('[Crossword] Could not migrate saved progress:', err);
    }
    return { completed: {}, unlocked: 1 };
  }

  function saveProgress(data) {
    Arcade.saveData('cw_progress', data);
  }

  window.addEventListener('arcade:playerchange', (event) => {
    activePlayer = event.detail.player;
    renderLevelSelect();
  });

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  async function init() {
    try {
      const res = await fetch('data/crosswords.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      levels = await res.json();
      renderLevelSelect();
    } catch (err) {
      levelsGrid.innerHTML = `<p style="color:#ff8a8a;padding:1rem;">Could not load <code>data/crosswords.json</code> (${err.message}).</p>`;
    }
  }

  function renderLevelSelect() {
    const prog = loadProgress();
    if (activePlayerName) {
      activePlayerName.textContent = activePlayer === 'nikko' ? 'Nikko' : 'Danie';
    }
    // Highest unlocked level is 1 + number of consecutively completed levels from 1
    let maxUnlocked = 1;
    while (prog.completed[maxUnlocked] && maxUnlocked < levels.length) {
      maxUnlocked++;
    }

    const totalStars = Object.values(prog.completed).reduce((sum, item) => sum + (item.stars || 0), 0);
    if (totalStarsPill) {
      totalStarsPill.textContent = `${totalStars} / ${levels.length * 3} ★`;
    }

    levelsGrid.innerHTML = '';
    levels.forEach((lvl) => {
      const info = prog.completed[lvl.level];
      const isUnlocked = lvl.level <= maxUnlocked;
      const isSpecial = lvl.level >= 41;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = !isUnlocked;
      btn.className = `cw-level-card${info ? ' is-done' : ''}${isSpecial ? ' is-special' : ''}`;

      const starsStr = info
        ? '★'.repeat(info.stars) + '☆'.repeat(3 - info.stars)
        : isUnlocked
          ? '☆☆☆'
          : '🔒';

      const displayTitle = !isUnlocked && isSpecial ? '???' : lvl.title;

      btn.innerHTML = `
        <span class="cw-lvl-num">Level ${lvl.level}</span>
        <span class="cw-lvl-name">${displayTitle}</span>
        <span class="cw-lvl-stars">${starsStr}</span>
      `;

      if (isUnlocked) {
        btn.addEventListener('click', () => startLevel(lvl));
      }
      levelsGrid.appendChild(btn);
    });
  }

  function buildWordSearchGrid(wordsList) {
    size = 10;
    board = Array.from({ length: size }, () => Array(size).fill(''));
    placements = [];

    const sorted = [...wordsList].sort((a, b) => b.answer.length - a.answer.length);

    for (const item of sorted) {
      const word = item.answer.replace(/[^A-Za-z]/g, '').toUpperCase();
      let placed = false;

      for (let attempt = 0; attempt < 300 && !placed; attempt++) {
        const [dr, dc] = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
        const startR = Math.floor(Math.random() * size);
        const startC = Math.floor(Math.random() * size);
        const endR = startR + dr * (word.length - 1);
        const endC = startC + dc * (word.length - 1);

        if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;

        let fits = true;
        const coords = [];
        for (let i = 0; i < word.length; i++) {
          const r = startR + dr * i;
          const c = startC + dc * i;
          if (board[r][c] !== '' && board[r][c] !== word[i]) {
            fits = false;
            break;
          }
          coords.push([r, c]);
        }

        if (fits) {
          coords.forEach(([r, c], i) => {
            board[r][c] = word[i];
          });
          placements.push({ word, clue: item.clue, coords });
          placed = true;
        }
      }
    }

    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!board[r][c]) {
          board[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
        }
      }
    }
  }

  function startLevel(lvl) {
    currentLevel = lvl;
    hintsUsed = 0;
    timerSeconds = 0;
    foundWords.clear();
    foundCells.clear();

    buildWordSearchGrid(lvl.words);

    const playerName = activePlayer === 'danie' ? 'Danie' : 'Nikko';
    levelBadge.textContent = `${playerName} • Level ${lvl.level}`;
    levelTitle.textContent = lvl.title;
    timerEl.textContent = '00:00';
    activeClueBar.textContent = 'Drag across letters to find the hidden words below!';
    updateCounter();

    selectScreen.classList.add('hidden');
    playScreen.classList.remove('hidden');

    renderBoard();
    renderWordBank();

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      timerSeconds++;
      timerEl.textContent = formatTime(timerSeconds);
    }, 1000);
  }

  function updateCounter() {
    if (foundCounter) {
      foundCounter.textContent = `Found: ${foundWords.size} / ${placements.length}`;
    }
  }

  function getFitCellSize() {
    const gridStyles = getComputedStyle(gridEl);
    const gap = parseFloat(gridStyles.columnGap) || 0;
    const horizontalFrame = parseFloat(gridStyles.paddingLeft)
      + parseFloat(gridStyles.paddingRight)
      + parseFloat(gridStyles.borderLeftWidth)
      + parseFloat(gridStyles.borderRightWidth)
      + (size - 1) * gap;
    return Math.max(8, Math.floor((gridScrollEl.clientWidth - horizontalFrame) / size));
  }

  function updateFitGridButton() {
    if (!fitGridBtn) return;
    fitGridBtn.textContent = fitGrid ? 'Restore zoom' : 'Fit all';
    fitGridBtn.setAttribute('aria-pressed', String(fitGrid));
    fitGridBtn.setAttribute(
      'aria-label',
      fitGrid ? 'Restore the previous grid size' : 'Fit the entire grid on screen'
    );
  }

  function exitFitModeForZoom(change) {
    if (!fitGrid) return false;
    cellSize = Math.max(8, Math.min(44, getFitCellSize() + change));
    fitGrid = false;
    previousCellSize = cellSize;
    updateFitGridButton();
    return true;
  }

  function renderBoard() {
    const renderedCellSize = fitGrid ? getFitCellSize() : cellSize;
    gridEl.style.gridTemplateColumns = `repeat(${size}, ${renderedCellSize}px)`;
    gridEl.innerHTML = '';

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = document.createElement('div');
        cell.className = 'ws-cell';
        if (foundCells.has(`${r},${c}`)) cell.classList.add('is-found');
        cell.style.width = `${renderedCellSize}px`;
        cell.style.height = `${renderedCellSize}px`;
        cell.style.fontSize = `${Math.max(fitGrid ? 5 : 12, Math.floor(renderedCellSize * 0.52))}px`;
        cell.dataset.row = r;
        cell.dataset.col = c;
        cell.textContent = board[r][c];
        gridEl.appendChild(cell);
      }
    }
  }

  function renderWordBank() {
    wordBankEl.innerHTML = '';
    const alphabetical = [...placements].sort((a, b) => a.word.localeCompare(b.word));
    alphabetical.forEach((p) => {
      const div = document.createElement('div');
      div.className = `ws-word-item${foundWords.has(p.word) ? ' is-found' : ''}`;
      div.textContent = p.word;
      div.title = 'Click to see clue';
      div.addEventListener('click', () => {
        activeClueBar.textContent = `${p.word}: ${p.clue}`;
      });
      wordBankEl.appendChild(div);
    });
  }

  function getLineCells(r0, c0, r1, c1) {
    const dr = r1 - r0;
    const dc = c1 - c0;
    const absR = Math.abs(dr);
    const absC = Math.abs(dc);

    if (dr !== 0 && dc !== 0 && absR !== absC) return [];

    const steps = Math.max(absR, absC);
    const stepR = dr === 0 ? 0 : dr / absR;
    const stepC = dc === 0 ? 0 : dc / absC;

    const cells = [];
    for (let i = 0; i <= steps; i++) {
      cells.push([r0 + stepR * i, c0 + stepC * i]);
    }
    return cells;
  }

  function highlightSelection(cells) {
    gridEl.querySelectorAll('.ws-cell.is-selecting').forEach((el) => el.classList.remove('is-selecting'));
    cells.forEach(([r, c]) => {
      const el = gridEl.querySelector(`.ws-cell[data-row="${r}"][data-col="${c}"]`);
      if (el) el.classList.add('is-selecting');
    });
  }

  function getCellFromPoint(clientX, clientY) {
    const target = document.elementFromPoint(clientX, clientY);
    const cell = target?.closest('.ws-cell');
    if (!cell) return null;
    return [Number(cell.dataset.row), Number(cell.dataset.col)];
  }

  function handlePointerDown(e) {
    const coords = getCellFromPoint(e.clientX, e.clientY);
    if (!coords) return;
    isDragging = true;
    dragStart = coords;
    selectedCells = [coords];
    highlightSelection(selectedCells);
  }

  function handlePointerMove(e) {
    if (!isDragging || !dragStart) return;
    const coords = getCellFromPoint(e.clientX, e.clientY);
    if (!coords) return;
    const line = getLineCells(dragStart[0], dragStart[1], coords[0], coords[1]);
    if (line.length > 0) {
      selectedCells = line;
      highlightSelection(selectedCells);
    }
  }

  function handlePointerUp() {
    if (!isDragging) return;
    isDragging = false;

    const selectedStr = selectedCells.map(([r, c]) => board[r][c]).join('');
    const reversedStr = selectedStr.split('').reverse().join('');

    const match = placements.find(
      (p) => !foundWords.has(p.word) && (p.word === selectedStr || p.word === reversedStr)
    );

    if (match) {
      foundWords.add(match.word);
      selectedCells.forEach(([r, c]) => {
        foundCells.add(`${r},${c}`);
        const el = gridEl.querySelector(`.ws-cell[data-row="${r}"][data-col="${c}"]`);
        if (el) {
          el.classList.remove('is-hint');
          el.classList.add('is-found');
        }
      });
      activeClueBar.textContent = `Found ${match.word}! — ${match.clue}`;
      updateCounter();
      renderWordBank();
      checkVictory();
    }

    selectedCells = [];
    dragStart = null;
    highlightSelection([]);
  }

  gridEl.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', handlePointerUp);

  function checkVictory() {
    if (foundWords.size < placements.length) return;

    clearInterval(timerInterval);
    const stars = hintsUsed === 0 ? 3 : hintsUsed <= 2 ? 2 : 1;
    const prog = loadProgress();
    const prev = prog.completed[currentLevel.level];
    const bestTime = prev ? Math.min(prev.bestTime, timerSeconds) : timerSeconds;
    prog.completed[currentLevel.level] = {
      completed: true,
      stars: prev ? Math.max(prev.stars, stars) : stars,
      bestTime
    };
    prog.unlocked = Math.max(prog.unlocked || 1, currentLevel.level + 1);
    saveProgress(prog);

    if (currentLevel.level === 50 && finaleOverlay) {
      finaleOverlay.classList.remove('hidden');
      startFinaleStars();
    } else {
      winTitle.textContent = `Level ${currentLevel.level} Complete!`;
      winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      winTime.textContent = formatTime(timerSeconds);
      winBest.textContent = formatTime(bestTime);
      winHints.textContent = String(hintsUsed);
      winModal.classList.remove('hidden');
    }
  }

  function startFinaleStars() {
    if (!finaleCanvas) return;
    const ctx = finaleCanvas.getContext('2d');
    finaleCanvas.width = window.innerWidth;
    finaleCanvas.height = window.innerHeight;
    const stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * finaleCanvas.width,
      y: Math.random() * finaleCanvas.height,
      s: Math.random() > 0.7 ? 4 : 2,
      a: Math.random(),
      da: Math.random() * 0.03 + 0.01
    }));
    function draw() {
      if (finaleOverlay.classList.contains('hidden')) return;
      ctx.clearRect(0, 0, finaleCanvas.width, finaleCanvas.height);
      stars.forEach((st) => {
        st.a += st.da;
        if (st.a > 1 || st.a < 0.1) st.da *= -1;
        ctx.fillStyle = `rgba(255, 224, 130, ${st.a.toFixed(2)})`;
        ctx.fillRect(Math.floor(st.x), Math.floor(st.y), st.s, st.s);
      });
      requestAnimationFrame(draw);
    }
    draw();
  }

  hintBtn?.addEventListener('click', () => {
    const remaining = placements.filter((p) => !foundWords.has(p.word));
    if (!remaining.length) return;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    const [r, c] = pick.coords[0];
    hintsUsed++;
    const el = gridEl.querySelector(`.ws-cell[data-row="${r}"][data-col="${c}"]`);
    if (el) el.classList.add('is-hint');
    activeClueBar.textContent = `Hint: Look for "${pick.word}" (${pick.clue})`;
  });

  shuffleBtn?.addEventListener('click', () => {
    if (currentLevel) startLevel(currentLevel);
  });

  zoomInBtn?.addEventListener('click', () => {
    if (!exitFitModeForZoom(4)) cellSize = Math.min(44, cellSize + 4);
    renderBoard();
  });

  zoomOutBtn?.addEventListener('click', () => {
    if (!exitFitModeForZoom(-4)) {
      const minCellSize = cellSize < 22 ? 8 : 22;
      cellSize = Math.max(minCellSize, cellSize - 4);
    }
    renderBoard();
  });

  fitGridBtn?.addEventListener('click', () => {
    if (fitGrid) {
      fitGrid = false;
      cellSize = previousCellSize;
    } else {
      previousCellSize = cellSize;
      fitGrid = true;
    }
    updateFitGridButton();
    renderBoard();
  });

  window.addEventListener('resize', () => {
    if (fitGrid && !playScreen.classList.contains('hidden')) renderBoard();
  });

  function returnToLevels() {
    clearInterval(timerInterval);
    winModal.classList.add('hidden');
    finaleOverlay?.classList.add('hidden');
    playScreen.classList.add('hidden');
    selectScreen.classList.remove('hidden');
    renderLevelSelect();
  }

  backLevelsBtn?.addEventListener('click', returnToLevels);
  modalLevelsBtn?.addEventListener('click', returnToLevels);
  finaleCloseBtn?.addEventListener('click', returnToLevels);

  nextLevelBtn?.addEventListener('click', () => {
    winModal.classList.add('hidden');
    const next = levels.find((l) => l.level === currentLevel.level + 1);
    if (next) startLevel(next);
    else returnToLevels();
  });

  init();
})();