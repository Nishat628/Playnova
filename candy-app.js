
/* =========================================================
   PLAYNOVA — CANDY POP MANIA
   File 5: Main Game Controller
   Connects:
   1. candy-engine.js
   2. candy-levels.js
   3. candy-effects.js
========================================================= */

(() => {
  "use strict";

  class CandyApp {
    constructor() {
      this.board = document.getElementById("board");

      if (!this.board) {
        console.error("Candy Pop Mania: #board element not found.");
        return;
      }

      if (!window.CandyEngine || !window.CandyLevels || !window.CandyEffects) {
        console.error(
          "Candy Pop Mania: One or more game files are missing. Check script paths."
        );
        return;
      }

      this.engine = new CandyEngine();
      this.levels = new CandyLevels();
      this.effects = new CandyEffects(this.board);

      this.selected = null;
      this.started = false;
      this.paused = false;
      this.busy = false;
      this.soundEnabled = true;
      this.audioContext = null;
      this.currentLevel = 1;
      this.lastScore = 0;

      this.elements = {
        soundBtn: document.getElementById("soundBtn"),
        helpBtn: document.getElementById("helpBtn"),
        score: document.getElementById("score"),
        target: document.getElementById("target"),
        moves: document.getElementById("moves"),
        progress: document.getElementById("progress"),
        message: document.getElementById("message"),
        restartBtn: document.getElementById("restartBtn"),
        shuffleBtn: document.getElementById("shuffleBtn"),

        startModal: document.getElementById("startModal"),
        startBtn: document.getElementById("startBtn"),

        helpModal: document.getElementById("helpModal"),
        closeHelp: document.getElementById("closeHelp"),

        endModal: document.getElementById("endModal"),
        endIcon: document.getElementById("endIcon"),
        endTitle: document.getElementById("endTitle"),
        endText: document.getElementById("endText"),
        playAgainBtn: document.getElementById("playAgainBtn")
      };

      this.bindEvents();
      this.bindEngineEvents();
      this.loadFirstLevel();
    }

    /* -----------------------------------------------------
       LEVEL INITIALIZATION
    ----------------------------------------------------- */

    loadFirstLevel() {
      const savedLevel =
        typeof this.levels.getCurrentLevel === "function"
          ? this.levels.getCurrentLevel()
          : 1;

      const levelNumber =
        typeof savedLevel === "object"
          ? (savedLevel.id || savedLevel.level || 1)
          : savedLevel;

      this.loadLevel(Number(levelNumber) || 1);
      this.render();
    }

    loadLevel(levelNumber) {
      this.currentLevel = Math.max(1, Number(levelNumber) || 1);

      let levelData = null;

      if (typeof this.levels.getLevel === "function") {
        levelData = this.levels.getLevel(this.currentLevel);
      }

      if (!levelData && typeof this.levels.getCurrentLevel === "function") {
        levelData = this.levels.getCurrentLevel();
      }

      if (typeof this.engine.loadLevel === "function") {
        this.engine.loadLevel(levelData || this.currentLevel);
      } else if (typeof this.engine.reset === "function") {
        this.engine.reset();
      }

      this.selected = null;
      this.busy = false;
      this.paused = false;
      this.lastScore = 0;

      this.updateMessage("Match 3 or more candies!");
      this.render();
    }

    /* -----------------------------------------------------
       EVENT LISTENERS
    ----------------------------------------------------- */

    bindEvents() {
      this.board.addEventListener("click", (event) => {
        const candy = event.target.closest(".candy");
        if (!candy) return;

        const row = Number(candy.dataset.row);
        const col = Number(candy.dataset.col);

        this.handleCandyClick(row, col);
      });

      this.elements.startBtn?.addEventListener("click", () => {
        this.hideModal(this.elements.startModal);
        this.started = true;
        this.updateMessage("Let's pop some candy!");
        this.render();
      });

      this.elements.restartBtn?.addEventListener("click", () => {
        this.restartLevel();
      });

      this.elements.shuffleBtn?.addEventListener("click", () => {
        this.shuffleBoard();
      });

      this.elements.soundBtn?.addEventListener("click", () => {
        this.toggleSound();
      });

      this.elements.helpBtn?.addEventListener("click", () => {
        this.showModal(this.elements.helpModal);
      });

      this.elements.closeHelp?.addEventListener("click", () => {
        this.hideModal(this.elements.helpModal);
      });

      this.elements.playAgainBtn?.addEventListener("click", () => {
        this.hideModal(this.elements.endModal);
        this.restartLevel();
      });

      [this.elements.startModal, this.elements.helpModal, this.elements.endModal]
        .forEach((modal) => {
          modal?.addEventListener("click", (event) => {
            if (event.target === modal && modal === this.elements.helpModal) {
              this.hideModal(modal);
            }
          });
        });

      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          this.hideModal(this.elements.helpModal);
        }
      });
    }

    /* -----------------------------------------------------
       ENGINE EVENTS
    ----------------------------------------------------- */

    bindEngineEvents() {
      const listen = (eventName, callback) => {
        if (typeof this.engine.on === "function") {
          this.engine.on(eventName, callback);
        }
      };

      listen("boardCreated", () => this.render());
      listen("boardReady", () => {
        this.busy = false;
        this.render();
      });

      listen("swapped", () => {
        this.playSound("swap");
        this.render();
      });

      listen("invalidMove", () => {
        this.playSound("invalid");
        this.updateMessage("That move is not possible!");
        this.render();
      });

      listen("moveUsed", () => this.render());

      listen("match", (data = {}) => {
        this.playSound("match");
        this.updateMessage(
          data.combo > 1 ? `${data.combo}x COMBO!` : "Sweet match!"
        );

        if (data.combo > 1) {
          this.runEffect("combo", data.combo);
        }
      });

      listen("specialCreated", (data = {}) => {
        this.playSound("special");
        this.runEffect("sparkle", data.position);
      });

      listen("candiesRemoved", (data = {}) => {
        this.render();
        this.playSound("pop");

        if (data.cells?.length) {
          this.runEffect("explosion", data.cells);
        }
      });

      listen("gravity", () => this.render());
      listen("refilled", () => this.render());
      listen("shuffled", () => {
        this.selected = null;
        this.render();
        this.updateMessage("Board shuffled!");
      });

      listen("levelLoaded", () => {
        this.selected = null;
        this.render();
      });

      listen("turnComplete", (data = {}) => {
        this.busy = false;
        this.render();

        const score = Number(data.score ?? this.getState().score ?? 0);
        const target = Number(this.getState().target || 0);

        if (target > 0 && score >= target) {
          this.completeLevel(score);
        }
      });

      listen("levelComplete", (data = {}) => {
        this.completeLevel(Number(data.score || this.getState().score || 0));
      });

      listen("gameOver", () => {
        this.showEndScreen(false);
      });

      listen("reset", () => {
        this.selected = null;
        this.busy = false;
        this.render();
      });
    }

    /* -----------------------------------------------------
       CANDY SELECTION AND SWAPPING
    ----------------------------------------------------- */

    handleCandyClick(row, col) {
      if (!this.started || this.paused || this.busy) return;

      const state = this.getState();
      if (!state.grid?.[row]?.[col]) return;

      if (!this.selected) {
        this.selected = { row, col };
        this.render();
        this.playSound("select");
        return;
      }

      const first = this.selected;
      const second = { row, col };

      if (first.row === row && first.col === col) {
        this.selected = null;
        this.render();
        return;
      }

      const adjacent =
        Math.abs(first.row - second.row) +
        Math.abs(first.col - second.col) === 1;

      if (!adjacent) {
        this.selected = second;
        this.render();
        this.playSound("select");
        return;
      }

      this.selected = null;
      this.busy = true;
      this.render();

      try {
        const result = this.engine.swap(first, second);

        if (result && typeof result.then === "function") {
          result.finally(() => {
            this.busy = false;
            this.render();
          });
        }
      } catch (error) {
        console.error("Candy swap error:", error);
        this.busy = false;
        this.render();
      }
    }

    /* -----------------------------------------------------
       BOARD RENDERING
    ----------------------------------------------------- */

    getState() {
      if (typeof this.engine.getState === "function") {
        return this.engine.getState() || {};
      }

      return this.engine.state || {};
    }

    render() {
      const state = this.getState();
      const grid = state.grid || [];

      this.board.innerHTML = "";

      grid.forEach((row, rowIndex) => {
        row.forEach((candy, colIndex) => {
          const cell = document.createElement("button");

          cell.type = "button";
          cell.className = "candy";
          cell.dataset.row = rowIndex;
          cell.dataset.col = colIndex;

          if (!candy) {
            cell.classList.add("empty");
            cell.disabled = true;
            cell.setAttribute("aria-label", "Empty cell");
            this.board.appendChild(cell);
            return;
          }

          const candyType = candy.type || "red";
          const candySymbol = this.getCandySymbol(candyType);

          cell.classList.add(`candy-${candyType}`);
          cell.textContent = candySymbol;

          if (candy.special && candy.special !== "normal") {
            cell.classList.add("special", candy.special);
            cell.dataset.special = candy.special;
          }

          if (
            this.selected &&
            this.selected.row === rowIndex &&
            this.selected.col === colIndex
          ) {
            cell.classList.add("selected");
          }

          cell.setAttribute(
            "aria-label",
            `Candy at row ${rowIndex + 1}, column ${colIndex + 1}`
          );

          this.board.appendChild(cell);
        });
      });

      this.updateHUD(state);
    }

    getCandySymbol(type) {
      const symbols = {
        red: "🍓",
        strawberry: "🍓",
        orange: "🍊",
        yellow: "🍋",
        green: "🍏",
        blue: "🫐",
        purple: "🍇",
        pink: "🍬",
        cyan: "💎",
        grape: "🍇"
      };

      return symbols[type] || "🍬";
    }

    /* -----------------------------------------------------
       SCORE AND PROGRESS
    ----------------------------------------------------- */

    updateHUD(state) {
      const score = Number(state.score || 0);
      const target = Number(state.target || 1000);
      const moves = Number(state.moves ?? 0);
      const percentage = target > 0
        ? Math.min(100, Math.round((score / target) * 100))
        : 0;

      this.setText(this.elements.score, score.toLocaleString());
      this.setText(this.elements.target, target.toLocaleString());
      this.setText(this.elements.moves, moves);

      if (this.elements.progress) {
        this.elements.progress.style.width = `${percentage}%`;
        this.elements.progress.setAttribute(
          "aria-valuenow",
          String(percentage)
        );
      }
    }

    setText(element, value) {
      if (element) element.textContent = String(value);
    }

    updateMessage(message) {
      this.setText(this.elements.message, message);
    }

    /* -----------------------------------------------------
       LEVEL COMPLETION AND PROGRESSION
    ----------------------------------------------------- */

    completeLevel(score) {
      if (this.levelCompleted) return;
      this.levelCompleted = true;

      const levelData =
        typeof this.levels.getLevel === "function"
          ? this.levels.getLevel(this.currentLevel)
          : null;

      let stars = 1;

      if (typeof this.levels.calculateStars === "function") {
        stars = this.levels.calculateStars(score, levelData);
      } else {
        stars = score >= (Number(this.getState().target || 0) * 2) ? 3 : 2;
      }

      if (typeof this.levels.completeLevel === "function") {
        this.levels.completeLevel(this.currentLevel, score);
      }

      this.playSound("win");
      this.runEffect("rainbow");

      this.showEndScreen(true, score, stars);
    }

    showEndScreen(won, score = 0, stars = 0) {
      const modal = this.elements.endModal;
      if (!modal) return;

      this.setText(
        this.elements.endIcon,
        won ? "🏆" : "💔"
      );

      this.setText(
        this.elements.endTitle,
        won ? "LEVEL COMPLETE!" : "GAME OVER"
      );

      this.setText(
        this.elements.endText,
        won
          ? `Amazing! You scored ${score.toLocaleString()} points and earned ${"★".repeat(stars)}${"☆".repeat(3 - stars)}`
          : "Out of moves! Try again and beat your best score."
      );

      if (this.elements.playAgainBtn) {
        this.elements.playAgainBtn.textContent = won
          ? "NEXT LEVEL"
          : "TRY AGAIN";
      }

      this.elements.playAgainBtn?.replaceWith(
        this.elements.playAgainBtn.cloneNode(true)
      );

      this.elements.playAgainBtn = document.getElementById("playAgainBtn");

      this.elements.playAgainBtn?.addEventListener("click", () => {
        this.hideModal(modal);

        if (won) {
          this.levelCompleted = false;
          this.loadLevel(this.currentLevel + 1);
        } else {
          this.restartLevel();
        }
      });

      this.showModal(modal);
    }

    /* -----------------------------------------------------
       RESTART AND SHUFFLE
    ----------------------------------------------------- */

    restartLevel() {
      this.levelCompleted = false;
      this.selected = null;
      this.busy = false;
      this.loadLevel(this.currentLevel);
      this.playSound("restart");
    }

    shuffleBoard() {
      if (!this.started || this.busy || this.paused) return;

      if (typeof this.engine.shuffle === "function") {
        this.engine.shuffle();
        this.playSound("shuffle");
      }

      this.selected = null;
      this.render();
    }

    /* -----------------------------------------------------
       SOUND SYSTEM
    ----------------------------------------------------- */

    toggleSound() {
      this.soundEnabled = !this.soundEnabled;

      if (this.elements.soundBtn) {
        this.elements.soundBtn.textContent =
          this.soundEnabled ? "🔊" : "🔇";

        this.elements.soundBtn.setAttribute(
          "aria-label",
          this.soundEnabled ? "Mute sound" : "Enable sound"
        );
      }

      if (!this.soundEnabled && this.audioContext) {
        this.audioContext.suspend();
      } else if (this.soundEnabled && this.audioContext) {
        this.audioContext.resume();
      }
    }

    playSound(type) {
      if (!this.soundEnabled) return;

      try {
        const AudioContextClass =
          window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!this.audioContext) {
          this.audioContext = new AudioContextClass();
        }

        if (this.audioContext.state === "suspended") {
          this.audioContext.resume();
        }

        const sounds = {
          select: [420, 0.06],
          swap: [520, 0.08],
          invalid: [150, 0.12],
          match: [660, 0.12],
          pop: [780, 0.09],
          special: [920, 0.16],
          shuffle: [480, 0.18],
          restart: [360, 0.12],
          win: [1040, 0.3]
        };

        const [frequency, duration] = sounds[type] || sounds.match;
        const oscillator = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(
          frequency,
          this.audioContext.currentTime
        );

        gain.gain.setValueAtTime(
          0.08,
          this.audioContext.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
          0.001,
          this.audioContext.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(this.audioContext.destination);

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + duration);
      } catch (error) {
        console.warn("Sound could not play:", error);
      }
    }

    /* -----------------------------------------------------
       VISUAL EFFECTS
    ----------------------------------------------------- */

    runEffect(method, ...args) {
      if (!this.effects || typeof this.effects[method] !== "function") {
        return;
      }

      try {
        this.effects[method](...args);
      } catch (error) {
        console.warn(`Candy effect "${method}" failed:`, error);
      }
    }

    /* -----------------------------------------------------
       MODALS
    ----------------------------------------------------- */

    showModal(modal) {
      if (!modal) return;
      modal.classList.add("active");
      modal.setAttribute("aria-hidden", "false");
    }

    hideModal(modal) {
      if (!modal) return;
      modal.classList.remove("active");
      modal.setAttribute("aria-hidden", "true");
    }
  }

  /* -------------------------------------------------------
     START APPLICATION
  ------------------------------------------------------- */

  function startCandyPopMania() {
    if (window.candyPopMania) return;

    window.candyPopMania = new CandyApp();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startCandyPopMania);
  } else {
    startCandyPopMania();
  }

})();
