/* ==========================================================================
   DANIE'S ARCADE - Shared Core Engine (js/shared.js)
   Handles:
   1. Safe localStorage read/write helpers (wrapped in try/catch)
   2. Web Audio API retro synthesizer (muted until toggled ON)
   3. Pixel-art night sky canvas (twinkling stars & drifting pixel clouds)
   4. Pixel confetti burst celebration system
   5. Shared top-bar initialization & menu card pixel icons
   ========================================================================== */

const Arcade = (() => {
  /* ------------------------------------------------------------------------
     1. CONFIGURABLE SETTINGS (Edit these to tweak sky & storage)
     ------------------------------------------------------------------------ */
  const CONFIG = {
    STORAGE_PREFIX: "danies_arcade_",
    SKY_PIXEL_SCALE: 4,     // Higher = chunkier pixels (4 means 1 pixel = 4x4 screen px)
    STAR_COUNT: 75          // Number of twinkling stars in the night sky
  };

  // Detect user's reduced-motion preference
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion = motionQuery.matches;
  motionQuery.addEventListener("change", (e) => {
    reduceMotion = e.matches;
  });

  /* ------------------------------------------------------------------------
     2. SAFE LOCALSTORAGE HELPERS
     Every read and write is wrapped in try/catch so private browsing or
     restricted file:// contexts never throw uncaught errors.
     ------------------------------------------------------------------------ */
  function loadData(key, fallbackValue) {
    try {
      const storageKey = getPlayerStorageKey(key);
      let raw = window.localStorage.getItem(storageKey);
      const currentPlayer = window.ArcadeProfile ? window.ArcadeProfile.getPlayer() : "danie";
      if (raw === null && storageKey !== CONFIG.STORAGE_PREFIX + key && currentPlayer === "danie") {
        raw = window.localStorage.getItem(CONFIG.STORAGE_PREFIX + key);
      }
      if (raw === null) return fallbackValue;
      return JSON.parse(raw);
    } catch (err) {
      console.warn("[Arcade Storage] Read failed for:", key, err);
      return fallbackValue;
    }
  }

  function saveData(key, value) {
    try {
      window.localStorage.setItem(getPlayerStorageKey(key), JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn("[Arcade Storage] Write failed for:", key, err);
      return false;
    }
  }

  function getPlayerStorageKey(key) {
    if (key === "sound_enabled" || key === "music_volume" || key === "music_selected_file") {
      return CONFIG.STORAGE_PREFIX + key;
    }
    const player = window.ArcadeProfile ? window.ArcadeProfile.getPlayer() : "danie";
    return `${CONFIG.STORAGE_PREFIX}${key}_${player}`;
  }

  /* ------------------------------------------------------------------------
     3. WEB AUDIO API RETRO SOUND SYNTHESIZER
     Sound starts OFF by default until the player explicitly turns it on.
     ------------------------------------------------------------------------ */
  let audioCtx = null;
  let soundEnabled = Boolean(loadData("sound_enabled", false));

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration, type = "square", delay = 0, volume = 0.08) {
    if (!soundEnabled) return;
    ensureAudioContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Quick retro envelope so notes don't click harshly
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const Sound = {
    isEnabled() {
      return soundEnabled;
    },
    toggle() {
      soundEnabled = !soundEnabled;
      saveData("sound_enabled", soundEnabled);
      if (soundEnabled) {
        ensureAudioContext();
        this.click();
      }
      return soundEnabled;
    },
    click() {
      playTone(520, 0.06, "square", 0, 0.06);
    },
    snap() {
      playTone(440, 0.06, "triangle", 0, 0.09);
      playTone(660, 0.09, "triangle", 0.05, 0.09);
    },
    clear() {
      playTone(523.25, 0.08, "square", 0, 0.07);    // C5
      playTone(659.25, 0.08, "square", 0.06, 0.07); // E5
      playTone(783.99, 0.14, "square", 0.12, 0.08); // G5
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach((n, idx) => {
        playTone(n, idx === 3 ? 0.28 : 0.1, "square", idx * 0.09, 0.08);
      });
    }
  };

  /* ------------------------------------------------------------------------
     4. PIXEL NIGHT SKY CANVAS (Stars & Drifting Clouds)
     Drawn onto a tiny internal resolution and scaled up with CSS
     image-rendering: pixelated for authentic crisp pixel art.
     ------------------------------------------------------------------------ */
  function initNightSky() {
    let canvas = document.getElementById("sky-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "sky-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.prepend(canvas);
    }

    const ctx = canvas.getContext("2d");
    let lowW = 0;
    let lowH = 0;
    let stars = [];

    function resizeSky() {
      lowW = Math.max(80, Math.ceil(window.innerWidth / CONFIG.SKY_PIXEL_SCALE));
      lowH = Math.max(80, Math.ceil(window.innerHeight / CONFIG.SKY_PIXEL_SCALE));
      canvas.width = lowW;
      canvas.height = lowH;

      // Generate twinkling stars
      stars = Array.from({ length: CONFIG.STAR_COUNT }, () => ({
        x: Math.floor(Math.random() * lowW),
        y: Math.floor(Math.random() * (lowH * 0.85)),
        phase: Math.random() * Math.PI * 2,
        speed: 0.02 + Math.random() * 0.04,
        color: Math.random() > 0.25 ? "#ffe8ff" : "#ffb8ff",
        big: Math.random() > 0.82
      }));
    }

    function renderFrame() {
      ctx.clearRect(0, 0, lowW, lowH);

      // Draw stars
      for (const s of stars) {
        if (!reduceMotion) {
          s.phase += s.speed;
        }
        const brightness = reduceMotion ? 0.8 : (Math.sin(s.phase) + 1) / 2;
        if (brightness < 0.22) continue;

        ctx.fillStyle = s.color;
        if (s.big && brightness > 0.75) {
          // Cross sparkle pixel star
          ctx.fillRect(s.x, s.y - 1, 1, 3);
          ctx.fillRect(s.x - 1, s.y, 3, 1);
        } else {
          ctx.fillRect(s.x, s.y, 1, 1);
        }
      }

      if (!reduceMotion) {
        requestAnimationFrame(renderFrame);
      }
    }

    resizeSky();
    window.addEventListener("resize", () => {
      resizeSky();
      if (reduceMotion) renderFrame();
    });

    renderFrame();
  }

  /* ------------------------------------------------------------------------
     5. PIXEL CONFETTI BURST
     ------------------------------------------------------------------------ */
  function launchConfetti(durationMs = 2400) {
    if (reduceMotion) return;

    let canvas = document.getElementById("confetti-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "confetti-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
    }

    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#f2b934", "#b0393f", "#9588d2", "#f6efdc", "#594fa3"];
    const pieces = Array.from({ length: 75 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 140,
      size: 6 + Math.floor(Math.random() * 6),
      vx: (Math.random() - 0.5) * 4,
      vy: 2.5 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06; // light pixel gravity
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }

      if (elapsed < durationMs) {
        requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------------------
     6. SHARED TOP BAR & MENU ICON HELPERS
     ------------------------------------------------------------------------ */
  function initTopBar({ title, showHome = true }) {
    const header = document.getElementById("shared-top-bar");
    if (!header) return;

    header.className = "top-bar";
    header.innerHTML = "";

    if (showHome) {
      const homeLink = document.createElement("a");
      homeLink.href = "index.html";
      homeLink.className = "pixel-btn pixel-btn--sm";
      homeLink.textContent = "← Home";
      homeLink.setAttribute("aria-label", "Back to Danie's Arcade Home");
      homeLink.addEventListener("click", () => Sound.click());
      header.appendChild(homeLink);
    } else {
      // Spacer badge on home screen so title stays balanced
      const badge = document.createElement("span");
      badge.className = "pixel-btn pixel-btn--sm pixel-btn--lilac";
      badge.textContent = "★ ARCADE";
      badge.style.cursor = "default";
      header.appendChild(badge);
    }

    const heading = document.createElement("h1");
    heading.className = "top-bar-title";
    heading.textContent = title;
    header.appendChild(heading);

    const soundBtn = document.createElement("button");
    soundBtn.type = "button";
    soundBtn.className = "pixel-btn pixel-btn--sm pixel-btn--gold";
    soundBtn.setAttribute("aria-pressed", String(soundEnabled));

    function syncSoundLabel() {
      const on = Sound.isEnabled();
      soundBtn.textContent = on ? "SFX: ON" : "SFX: OFF";
      soundBtn.setAttribute("aria-pressed", String(on));
      soundBtn.classList.toggle("pixel-btn--gold", on);
      soundBtn.classList.toggle("pixel-btn--lilac", !on);
    }

    syncSoundLabel();
    soundBtn.addEventListener("click", () => {
      Sound.toggle();
      syncSoundLabel();
    });

    header.appendChild(soundBtn);
    if (window.ArcadeProfile && !document.body.hasAttribute('data-player-select')) {
      window.ArcadeProfile.mountSwitcher(header);
    }
  }

  // Draws crisp 12x12 pixel icons onto the main menu game cards
  function drawMenuIcons() {
    const iconConfigs = {
      "icon-blockblast": [
        "............",
        "..GGGG......",
        "..GGGG......",
        "..GG..CC....",
        "..GG..CC....",
        "......CCRR..",
        "..LLLL..RR..",
        "..LLLL..RR..",
        "........RR..",
        "............",
        "............",
        "............"
      ],
      "icon-jigsaw": [
        "............",
        "..LLLL.GGGG.",
        "..LLLLLGGGG.",
        "..LLLL.GGGG.",
        "...L.....G..",
        "..RRRR.CCCC.",
        "..RRRRRCCCC.",
        "..RRRR.CCCC.",
        "............",
        "............",
        "............",
        "............"
      ],
      "icon-crossword": [
        "............",
        ".CCCCCCCCCC.",
        ".C..C..C..C.",
        ".CCCCCCCCCC.",
        ".C..C.....C.",
        ".C..CCCCCCC.",
        ".C..C..C..C.",
        ".CCCCCCCCCC.",
        "............",
        "............",
        "............",
        "............"
      ]
    };

    const palette = {
      G: "#f2b934", // Gold
      C: "#f6efdc", // Cream
      R: "#b0393f", // Crimson
      L: "#9588d2"  // Lilac
    };

    Object.entries(iconConfigs).forEach(([canvasId, grid]) => {
      const c = document.getElementById(canvasId);
      if (!c) return;
      c.width = 12;
      c.height = 12;
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, 12, 12);

      for (let y = 0; y < 12; y++) {
        for (let x = 0; x < 12; x++) {
          const ch = grid[y][x];
          if (palette[ch]) {
            ctx.fillStyle = palette[ch];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });
  }

  // Helper to format seconds into MM:SS
  function formatTime(totalSeconds) {
    if (typeof totalSeconds !== "number" || totalSeconds < 0) return "--:--";
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  // Automatically start the pixel sky on every page
  document.addEventListener("DOMContentLoaded", () => {
    initNightSky();
  });

  return {
    CONFIG,
    loadData,
    saveData,
    Sound,
    launchConfetti,
    initTopBar,
    drawMenuIcons,
    formatTime
  };
})();

/* ==========================================================================
   GLOBAL 2-PLAYER SAVE SYSTEM (DANIE & NIKKO)
   ========================================================================== */
(() => {
  const ACTIVE_PLAYER_KEY = 'danie_arcade_active_player';

  window.ArcadeProfile = {
    getPlayer() {
      const saved = localStorage.getItem(ACTIVE_PLAYER_KEY);
      return saved === 'nikko' ? 'nikko' : 'danie';
    },

    getDisplayName() {
      return this.getPlayer() === 'nikko' ? 'Nikko' : 'Danie';
    },

    setPlayer(player) {
      const normalized = player === 'nikko' ? 'nikko' : 'danie';
      localStorage.setItem(ACTIVE_PLAYER_KEY, normalized);
      this.syncButtons();
      window.dispatchEvent(new CustomEvent('arcade:playerchange', {
        detail: { player: normalized }
      }));
    },

    getKey(baseKey) {
      return `${baseKey}_${this.getPlayer()}`;
    },

    load(baseKey, fallback = null) {
      try {
        const raw = localStorage.getItem(this.getKey(baseKey));
        return raw !== null ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    },

    save(baseKey, value) {
      localStorage.setItem(this.getKey(baseKey), JSON.stringify(value));
    },

    syncButtons() {
      const current = this.getPlayer();
      document.querySelectorAll('.arcade-player-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.player === current);
      });
    },

    mountSwitcher(container) {
      if (!container || container.querySelector('.arcade-player-switcher')) return;
      const wrap = document.createElement('div');
      wrap.className = 'arcade-player-switcher';
      wrap.setAttribute('aria-label', 'Switch Player Save');
      wrap.innerHTML = `
        <button type="button" class="arcade-player-btn" data-player="danie">♥ Danie</button>
        <button type="button" class="arcade-player-btn" data-player="nikko">★ Nikko</button>
      `;
      wrap.querySelectorAll('.arcade-player-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.setPlayer(btn.dataset.player));
      });
      container.appendChild(wrap);
      this.syncButtons();
    },

    mountHomeChooser() {
      if (!document.body.hasAttribute('data-player-select')) return;
      const overlay = document.createElement('section');
      overlay.className = 'arcade-player-home-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'arcade-player-home-title');
      overlay.innerHTML = `
        <div class="arcade-player-home-card">
          <span class="hero-badge">Danie's Arcade</span>
          <h2 id="arcade-player-home-title">Who's Playing?</h2>
          <p>Choose a player to open their own saved progress.</p>
          <div class="arcade-player-home-options">
            <button type="button" class="arcade-home-player-btn" data-player="danie">
              <span aria-hidden="true">♥</span><strong>Danie</strong>
              <small>Play with Danie's save</small>
            </button>
            <button type="button" class="arcade-home-player-btn" data-player="nikko">
              <span aria-hidden="true">★</span><strong>Nikko</strong>
              <small>Play with Nikko's save</small>
            </button>
          </div>
        </div>
      `;
      overlay.querySelectorAll('.arcade-home-player-btn').forEach((button) => {
        button.addEventListener('click', () => {
          this.setPlayer(button.dataset.player);
          overlay.remove();
        });
      });
      document.body.appendChild(overlay);
    },

    mountMusicPlayer() {
      if (document.querySelector('.arcade-music-widget')) return;
      const widget = document.createElement('aside');
      widget.className = 'arcade-music-widget';
      widget.innerHTML = `
        <button type="button" class="arcade-music-toggle pixel-btn pixel-btn--gold" aria-label="Open music player" aria-controls="arcade-music-panel" aria-expanded="false" title="Open music player">
          ♫
        </button>
        <div id="arcade-music-panel" class="arcade-music-panel" hidden>
          <label class="arcade-music-select-label">
            Song
            <select class="arcade-music-select" disabled>
              <option>Loading songs...</option>
            </select>
          </label>
          <p class="arcade-music-status" role="status" aria-live="polite">Loading the songs folder...</p>
          <div class="arcade-music-actions">
            <button type="button" class="arcade-music-play pixel-btn pixel-btn--sm pixel-btn--lilac" disabled>Play</button>
            <button type="button" class="arcade-music-next pixel-btn pixel-btn--sm" disabled>Next</button>
          </div>
          <label class="arcade-music-volume-label">
            Volume
            <input type="range" min="0" max="1" step="0.05" value="0.35">
          </label>
        </div>
      `;

      const toggle = widget.querySelector('.arcade-music-toggle');
      const panel = widget.querySelector('.arcade-music-panel');
      const songSelect = widget.querySelector('.arcade-music-select');
      const status = widget.querySelector('.arcade-music-status');
      const playButton = widget.querySelector('.arcade-music-play');
      const nextButton = widget.querySelector('.arcade-music-next');
      const volumeInput = widget.querySelector('input[type="range"]');
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      widget.appendChild(audio);

      let songs = [];
      let currentSongIndex = -1;
      let currentAudioUrl = null;
      let loadVersion = 0;
      let isLoadingSong = false;

      function selectSong(index, autoplay) {
        if (!songs.length) return;
        const version = ++loadVersion;
        currentSongIndex = (index + songs.length) % songs.length;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        if (currentAudioUrl) URL.revokeObjectURL(currentAudioUrl);
        currentAudioUrl = null;
        isLoadingSong = true;
        songSelect.value = String(currentSongIndex);
        playButton.disabled = true;
        nextButton.disabled = true;
        playButton.textContent = 'Play';
        status.textContent = `Loading: ${songs[currentSongIndex].title}`;
        Arcade.saveData('music_selected_file', songs[currentSongIndex].file);

        fetch(songs[currentSongIndex].url)
          .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.blob();
          })
          .then((blob) => {
            if (version !== loadVersion) return;
            isLoadingSong = false;
            const song = songs[currentSongIndex];
            const extension = song.file.split('.').pop().toLowerCase();
            const fallbackTypes = {
              mp3: 'audio/mpeg',
              wav: 'audio/wav',
              ogg: 'audio/ogg',
              oga: 'audio/ogg',
              m4a: 'audio/mp4',
              aac: 'audio/aac',
              webm: 'audio/webm'
            };
            const type = blob.type.startsWith('audio/') ? blob.type : fallbackTypes[extension];
            const playableBlob = type ? new Blob([blob], { type }) : blob;
            currentAudioUrl = URL.createObjectURL(playableBlob);
            audio.src = currentAudioUrl;
            audio.load();
            playButton.disabled = false;
            nextButton.disabled = songs.length < 2;
            status.textContent = `Ready: ${song.title}`;
            if (autoplay) playSong();
          })
          .catch((error) => {
            if (version !== loadVersion) return;
            isLoadingSong = false;
            status.textContent = `Could not load "${songs[currentSongIndex].title}": ${error.message}`;
          });
      }

      function playSong() {
        if (!currentAudioUrl) return;
        audio.play().catch((error) => {
          status.textContent = `Could not start playback: ${error.message}`;
        });
      }

      toggle.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
        toggle.setAttribute('aria-label', panel.hidden ? 'Open music player' : 'Close music player');
        toggle.setAttribute('title', panel.hidden ? 'Open music player' : 'Close music player');
      });

      playButton.addEventListener('click', () => {
        if (audio.paused) {
          playSong();
        } else {
          audio.pause();
          status.textContent = `Paused: ${songs[currentSongIndex].title}`;
        }
      });

      songSelect.addEventListener('change', () => {
        const index = Number(songSelect.value);
        if (Number.isInteger(index) && index >= 0 && index < songs.length) {
          selectSong(index, false);
        }
      });

      nextButton.addEventListener('click', () => {
        selectSong(currentSongIndex + 1, !audio.paused);
      });

      audio.addEventListener('play', () => {
        playButton.textContent = 'Pause';
        status.textContent = `Now playing: ${songs[currentSongIndex].title}`;
      });
      audio.addEventListener('pause', () => {
        playButton.textContent = 'Play';
      });
      audio.addEventListener('error', () => {
        if (!isLoadingSong && currentSongIndex >= 0 && songs[currentSongIndex]) {
          status.textContent = `Could not load "${songs[currentSongIndex].title}". Check the file in songs/.`;
        }
      });
      audio.addEventListener('ended', () => {
        if (songs.length > 1) selectSong(currentSongIndex + 1, true);
      });

      const savedVolume = Arcade.loadData('music_volume', 0.35);
      volumeInput.value = String(Math.max(0, Math.min(1, Number(savedVolume) || 0)));
      audio.volume = Number(volumeInput.value);
      volumeInput.addEventListener('input', () => {
        audio.volume = Number(volumeInput.value);
        Arcade.saveData('music_volume', audio.volume);
      });

      document.body.appendChild(widget);
      fetch('songs/manifest.json')
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        })
        .then((manifest) => {
          if (!manifest || !Array.isArray(manifest.songs)) {
            throw new Error('songs/manifest.json must contain a songs array.');
          }

          songs = manifest.songs.map((song, index) => {
            const title = typeof song.title === 'string' ? song.title.trim() : '';
            const file = typeof song.file === 'string' ? song.file.trim() : '';
            if (!title || !file || file === '.' || file === '..' || /[\\/]/.test(file)) {
              throw new Error(`Invalid song entry at position ${index + 1}.`);
            }
            return {
              title,
              file,
              url: new URL(`songs/${encodeURIComponent(file)}`, window.location.href).href
            };
          });

          songSelect.replaceChildren();
          if (!songs.length) {
            songSelect.add(new Option('No songs listed', ''));
            songSelect.disabled = true;
            status.textContent = 'No songs listed yet. Add files to songs/ and update songs/manifest.json.';
            return;
          }

          songs.forEach((song, index) => {
            songSelect.add(new Option(song.title, String(index)));
          });
          songSelect.disabled = false;
          const savedFile = Arcade.loadData('music_selected_file', '');
          const savedIndex = songs.findIndex((song) => song.file === savedFile);
          selectSong(savedIndex >= 0 ? savedIndex : 0, false);
        })
        .catch((error) => {
          songSelect.replaceChildren(new Option('Song list unavailable', ''));
          songSelect.disabled = true;
          playButton.disabled = true;
          nextButton.disabled = true;
          status.textContent = `Could not load songs/manifest.json: ${error.message}`;
        });
    }
  };

  function initSwitcher() {
    window.ArcadeProfile.mountHomeChooser();
    window.ArcadeProfile.mountMusicPlayer();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSwitcher);
  } else {
    initSwitcher();
  }
})();