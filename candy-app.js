JavaScript

/* =========================================================
   PLAYNOVA — CANDY POP MANIA
   FILE 5: MAIN GAME CONTROLLER
   Connects:
   1. candy-engine.js
   2. candy-levels.js
   3. candy-effects.js

   Features:
   - Board rendering and candy selection
   - Touch-friendly adjacent swapping
   - Score, moves and progress HUD
   - Level progression and objective validation
   - Special candy visual effects
   - Sound effects
   - Restart, shuffle and modal controls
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

      if (
        !window.CandyEngine ||
        !window.CandyLevels ||
        !window.CandyEffects
      ) {
        console.error(
          "Candy Pop Mania: A required JavaScript module is missing."
        );
        return;
      }

      /* MODULES */

      this.engine = new window.CandyEngine();

      this.levels = new window.CandyLevels();

      this.effects = new window.CandyEffects({
        container: document.body,
        particleLimit: 100
      });

      /* GAME STATE */

      this.selected = null;

      this.started = false;
      this.paused = false;
      this.busy = false;

      this.levelCompleted = false;
      this.endWon = false;

      this.currentLevel = 1;
      this.currentLevelData = null;

      this.soundEnabled = true;
      this.audioContext = null;

      this.pendingNextLevel = null;

      /* DOM ELEMENTS */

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

    /* =====================================================
       INITIALIZATION
    ===================================================== */

    loadFirstLevel() {

      let savedLevel = 1;

      if (typeof this.levels.getCurrentLevel === "function") {

        const current = this.levels.getCurrentLevel();

        if (typeof current === "object" && current !== null) {

          savedLevel =
            current.id ||
            current.level ||
            1;

        } else {

          savedLevel = current || 1;

        }

      }

      this.loadLevel(Number(savedLevel) || 1);

    }

    loadLevel(levelNumber) {

      this.currentLevel = Math.max(
        1,
        Number(levelNumber) || 1
      );

      this.levelCompleted = false;

      this.pendingNextLevel = null;

      this.selected = null;

      this.busy = false;

      this.paused = false;

      this.currentLevelData = null;

      /* Get level configuration */

      if (typeof this.levels.getLevel === "function") {

        this.currentLevelData =
          this.levels.getLevel(this.currentLevel);

      }

      if (!this.currentLevelData) {

        console.warn(
          "Candy Pop Mania: Level configuration not found.",
          this.currentLevel
        );

      }

      /* Load engine */

      if (typeof this.engine.loadLevel === "function") {

        this.engine.loadLevel(
          this.currentLevelData || this.currentLevel
        );

      } else if (typeof this.engine.reset === "function") {

        this.engine.reset();

      }

      /* Clear previous effects */

      this.runEffect("clear");

      this.updateMessage(
        this.getObjectiveMessage()
      );

      this.render();

    }

    getObjectiveMessage() {

      const objective = this.currentLevelData?.objective;

      if (!objective) {
        return "Match 3 or more candies!";
      }

      const descriptions = {

        score: "Reach the target score!",

        chocolate: "Clear all required chocolate!",

        jelly: "Collect all required jelly!",

        combo: "Create powerful combos!"

      };

      return (
        objective.description ||
        descriptions[objective.type] ||
        "Match 3 or more candies!"
      );

    }

    /* =====================================================
       EVENT LISTENERS
    ===================================================== */

    bindEvents() {

      /* Candy selection */

      this.board.addEventListener("click", (event) => {

        const candy = event.target.closest(".candy");

        if (!candy || candy.disabled) return;

        const row = Number(candy.dataset.row);

        const col = Number(candy.dataset.col);

        this.handleCandyClick(row, col);

      });

      /* Start game */

      this.elements.startBtn?.addEventListener("click", () => {

        this.hideModal(this.elements.startModal);

        this.started = true;

        this.updateMessage("Let's pop some candy!");

        this.render();

        this.playSound("select");

      });

      /* Restart */

      this.elements.restartBtn?.addEventListener("click", () => {

        this.restartLevel();

      });

      /* Shuffle */

      this.elements.shuffleBtn?.addEventListener("click", () => {

        this.shuffleBoard();

      });

      /* Sound */

      this.elements.soundBtn?.addEventListener("click", () => {

        this.toggleSound();

      });

      /* Help */

      this.elements.helpBtn?.addEventListener("click", () => {

        this.showModal(this.elements.helpModal);

      });

      this.elements.closeHelp?.addEventListener("click", () => {

        this.hideModal(this.elements.helpModal);

      });

      /* End screen action */

      this.elements.playAgainBtn?.addEventListener("click", () => {

        this.handleEndScreenAction();

      });

      /* Close help by clicking outside */

      this.elements.helpModal?.addEventListener("click", (event) => {

        if (event.target === this.elements.helpModal) {

          this.hideModal(this.elements.helpModal);

        }

      });

      /* Escape closes help */

      document.addEventListener("keydown", (event) => {

        if (event.key === "Escape") {

          this.hideModal(this.elements.helpModal);

        }

      });

    }

    /* =====================================================
       ENGINE EVENT CONNECTIONS
    ===================================================== */

    bindEngineEvents() {

      const listen = (eventName, callback) => {

        if (typeof this.engine.on === "function") {

          this.engine.on(eventName, callback);

        }

      };

      listen("boardCreated", () => {

        this.render();

      });

      listen("boardReady", () => {

        this.render();

      });

      listen("levelLoaded", () => {

        this.selected = null;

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

      listen("moveUsed", () => {

        this.render();

      });

      listen("match", (data = {}) => {

        this.playSound("match");

        const combo = Number(data.combo || 1);

        this.updateMessage(
          combo > 1
            ? `${combo}x COMBO!`
            : "Sweet match!"
        );

        if (combo > 1) {

          this.runEffect("showCombo", combo);

        }

      });

      listen("specialCreated", (data = {}) => {

        this.playSound("special");

        const position = data.position;

        if (position) {

          const element = this.getCandyElement(
            position.row,
            position.col
          );

          if (element) {

            this.runEffect("explosion", element, 8);

          }

        }

      });

      listen("candiesRemoved", (data = {}) => {

        this.playSound("pop");

        this.handleCandyRemovalEffects(data);

      });

      listen("gravity", () => {

        this.render();

      });

      listen("refilled", () => {

        this.render();

      });

      listen("shuffled", () => {

        this.selected = null;

        this.render();

        this.updateMessage("Board shuffled!");

      });

      listen("objectiveProgress", () => {

        this.render();

      });

      /*
       * Check objectives after every completed turn.
       * Do not trust the engine's score-only completion
       * event for chocolate, jelly or combo levels.
       */

      listen("turnComplete", () => {

        this.busy = false;

        this.render();

        this.checkLevelObjective();

      });

      /*
       * The engine may emit levelComplete when its score
       * target is reached. CandyLevels performs the actual
       * objective validation.
       */

      listen("levelComplete", () => {

        this.checkLevelObjective();

      });

      listen("gameOver", () => {

        if (this.levelCompleted) return;

        this.showEndScreen(false);

      });

      listen("reset", () => {

        this.selected = null;

        this.busy = false;

        this.levelCompleted = false;

        this.render();

      });

    }

    /* =====================================================
       CANDY SELECTION AND SWAPPING
    ===================================================== */

    handleCandyClick(row, col) {

      if (
        !this.started ||
        this.paused ||
        this.busy ||
        this.levelCompleted
      ) {
        return;
      }

      const state = this.getState();

      if (!state.grid?.[row]?.[col]) return;

      /* First selection */

      if (!this.selected) {

        this.selected = { row, col };

        this.render();

        this.playSound("select");

        return;

      }

      const first = this.selected;

      const second = { row, col };

      /* Deselect same candy */

      if (
        first.row === second.row &&
        first.col === second.col
      ) {

        this.selected = null;

        this.render();

        return;

      }

      /* Check adjacency */

      const adjacent =
        Math.abs(first.row - second.row) +
        Math.abs(first.col - second.col) === 1;

      if (!adjacent) {

        this.selected = second;

        this.render();

        this.playSound("select");

        return;

      }

      /* Perform swap */

      this.selected = null;

      this.busy = true;

      this.render();

      try {

        const result = this.engine.swap(first, second);

        if (result && typeof result.then === "function") {

          result
            .catch((error) => {

              console.error("Candy swap error:", error);

              this.busy = false;

              this.render();

            })
            .finally(() => {

              this.busy = false;

              this.render();

              this.checkLevelObjective();

            });

        } else {

          this.busy = false;

          this.render();

          this.checkLevelObjective();

        }

      } catch (error) {

        console.error("Candy swap error:", error);

        this.busy = false;

        this.render();

      }

    }

    /* =====================================================
       ENGINE STATE
    ===================================================== */

    getState() {

      if (typeof this.engine.getState === "function") {

        return this.engine.getState() || {};

      }

      return this.engine.state || {};

    }

    /* =====================================================
       BOARD RENDERING
    ===================================================== */

    render() {

      if (!this.board) return;

      const state = this.getState();

      const grid = state.grid || [];

      /*
       * Remove only candy buttons.
       * Keep effect elements on the board so animations
       * are not immediately destroyed during rendering.
       */

      this.board
        .querySelectorAll(".candy")
        .forEach((element) => element.remove());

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

            cell.setAttribute(
              "aria-label",
              "Empty cell"
            );

            this.board.appendChild(cell);

            return;

          }

          const candyType = this.getCandyColor(candy);

          const specialType = this.getSpecialType(candy);

          cell.classList.add(`candy-${candyType}`);

          cell.textContent = this.getCandySymbol(candyType);

          if (specialType && specialType !== "normal") {

            cell.classList.add("special", specialType);

            cell.dataset.special = specialType;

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
            `${candyType} candy, row ${rowIndex + 1}, column ${colIndex + 1}`
          );

          this.board.appendChild(cell);

        });

      });

      this.updateHUD(state);

    }

    getCandyColor(candy) {

      const allowed = [
        "red",
        "strawberry",
        "orange",
        "yellow",
        "green",
        "blue",
        "purple",
        "pink",
        "cyan",
        "grape"
      ];

      const value =
        candy.color ||
        candy.type ||
        "pink";

      return allowed.includes(value)
        ? value
        : "pink";

    }

    getSpecialType(candy) {

      if (candy.special) {

        return candy.special;

      }

      const type = candy.type || "";

      if (
        type === "striped-horizontal" ||
        type === "striped-vertical" ||
        type === "rainbow" ||
        type === "bomb"
      ) {

        return type;

      }

      return "normal";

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

    getCandyElement(row, col) {

      if (
        row === undefined ||
        col === undefined
      ) {
        return null;
      }

      return this.board.querySelector(
        `.candy[data-row="${row}"][data-col="${col}"]`
      );

    }

    /* =====================================================
       CANDY REMOVAL EFFECTS
    ===================================================== */

    handleCandyRemovalEffects(data = {}) {

      const cells = Array.isArray(data.cells)
        ? data.cells
        : [];

      if (!cells.length) return;

      const pointsPerCandy = Math.max(
        10,
        Math.round(
          Number(data.points || 30) / cells.length
        )
      );

      cells.forEach((position, index) => {

        if (
          position.row === undefined ||
          position.col === undefined
        ) {
          return;
        }

        const element = this.getCandyElement(
          position.row,
          position.col
        );

        if (!element) return;

        const special = element.dataset.special || "";

        /* Special candy effects */

        if (special === "rainbow") {

          this.runEffect("rainbow");

        } else if (special === "bomb") {

          this.runEffect("bomb", element);

          this.runEffect("shake");

        } else if (special === "striped-horizontal") {

          this.runEffect(
            "striped",
            element,
            "horizontal"
          );

        } else if (special === "striped-vertical") {

          this.runEffect(
            "striped",
            element,
            "vertical"
          );

        }

        /* Candy explosion */

        this.runEffect(
          "explosion",
          element,
          5
        );

        /* Floating score on selected candies */

        if (index === 0) {

          this.runEffect(
            "showScore",
            element,
            pointsPerCandy * cells.length
          );

        }

      });

    }

    /* =====================================================
       SCORE AND HUD
    ===================================================== */

    updateHUD(state) {

      const score = Number(state.score || 0);

      const target = Number(state.target || 1000);

      const moves = Number(state.moves ?? 0);

      const percentage = target > 0
        ? Math.min(
            100,
            Math.round((score / target) * 100)
          )
        : 0;

      this.setText(
        this.elements.score,
        score.toLocaleString()
      );

      this.setText(
        this.elements.target,
        target.toLocaleString()
      );

      this.setText(
        this.elements.moves,
        moves
      );

      if (this.elements.progress) {

        this.elements.progress.style.width =
          `${percentage}%`;

        this.elements.progress.setAttribute(
          "aria-valuenow",
          String(percentage)
        );

      }

    }

    setText(element, value) {

      if (element) {

        element.textContent = String(value);

      }

    }

    updateMessage(message) {

      this.setText(
        this.elements.message,
        message
      );

    }

    /* =====================================================
       OBJECTIVE VALIDATION AND LEVEL COMPLETION
    ===================================================== */

    checkLevelObjective() {

      if (this.levelCompleted) return;

      if (
        !this.levels ||
        typeof this.levels.completeLevel !== "function"
      ) {
        return;
      }

      const state = this.getState();

      const engineStats = state.stats || {};

      /*
       * CandyLevels expects score and objective statistics.
       * Pass the actual values from CandyEngine.
       */

      const stats = {

        ...engineStats,

        score: Number(state.score || 0),

        chocolateCleared: Number(
          engineStats.chocolateCleared || 0
        ),

        jellyCollected: Number(
          engineStats.jellyCollected || 0
        ),

        bestCombo: Number(
          engineStats.bestCombo ||
          state.bestCombo ||
          0
        ),

        maxCombo: Number(
          engineStats.bestCombo ||
          state.bestCombo ||
          0
        )

      };

      let result;

      try {

        result = this.levels.completeLevel(
          stats.score,
          stats
        );

      } catch (error) {

        console.error(
          "Candy objective validation failed:",
          error
        );

        return;

      }

      /*
       * Do not show victory until the actual level
       * objective has been completed.
       */

      if (!result || result.success !== true) {

        return;

      }

      this.completeLevel(result);

    }

    completeLevel(result) {

      if (this.levelCompleted) return;

      this.levelCompleted = true;

      this.busy = false;

      this.selected = null;

      const state = this.getState();

      const score = Number(
        result.score ??
        state.score ??
        0
      );

      const stars = Math.max(
        0,
        Math.min(3, Number(result.stars || 0))
      );

      this.pendingNextLevel =
        result.nextLevel || null;

      this.playSound("win");

      this.runEffect("rainbow");

      this.updateMessage("Level completed!");

      this.showEndScreen(
        true,
        score,
        stars
      );

    }

    /* =====================================================
       END SCREEN
    ===================================================== */

    showEndScreen(won, score = 0, stars = 0) {

      const modal = this.elements.endModal;

      if (!modal) return;

      this.endWon = Boolean(won);

      this.setText(
        this.elements.endIcon,
        won ? "🏆" : "💔"
      );

      this.setText(
        this.elements.endTitle,
        won ? "LEVEL COMPLETE!" : "GAME OVER"
      );

      if (won) {

        const starDisplay =
          "★".repeat(stars) +
          "☆".repeat(3 - stars);

        this.setText(
          this.elements.endText,
          `Amazing! You scored ${score.toLocaleString()} points and earned ${starDisplay}`
        );

        this.setText(
          this.elements.playAgainBtn,
          this.pendingNextLevel
            ? "NEXT LEVEL"
            : "PLAY AGAIN"
        );

      } else {

        this.setText(
          this.elements.endText,
          "Out of moves! Try again and beat your best score."
        );

        this.setText(
          this.elements.playAgainBtn,
          "TRY AGAIN"
        );

      }

      this.showModal(modal);

    }

    handleEndScreenAction() {

      this.hideModal(this.elements.endModal);

      if (!this.endWon) {

        this.restartLevel();

        return;

      }

      if (this.pendingNextLevel) {

        const nextLevel =
          typeof this.pendingNextLevel === "object"
            ? (
                this.pendingNextLevel.id ||
                this.pendingNextLevel.level
              )
            : this.pendingNextLevel;

        if (nextLevel) {

          this.loadLevel(Number(nextLevel));

          return;

        }

      }

      /*
       * No next level means the player has completed
       * the available level sequence.
       */

      this.loadLevel(this.currentLevel);

      this.updateMessage(
        "Congratulations! Play again to improve your score."
      );

    }

    /* =====================================================
       RESTART AND SHUFFLE
    ===================================================== */

    restartLevel() {

      this.levelCompleted = false;

      this.selected = null;

      this.busy = false;

      this.runEffect("clear");

      this.loadLevel(this.currentLevel);

      this.playSound("restart");

    }

    shuffleBoard() {

      if (
        !this.started ||
        this.busy ||
        this.paused ||
        this.levelCompleted
      ) {
        return;
      }

      if (typeof this.engine.shuffle === "function") {

        this.engine.shuffle();

        this.playSound("shuffle");

      }

      this.selected = null;

      this.render();

    }

    /* =====================================================
       SOUND SYSTEM
    ===================================================== */

    toggleSound() {

      this.soundEnabled = !this.soundEnabled;

      if (this.elements.soundBtn) {

        this.elements.soundBtn.textContent =
          this.soundEnabled ? "🔊" : "🔇";

        this.elements.soundBtn.setAttribute(
          "aria-label",
          this.soundEnabled
            ? "Mute sound"
            : "Enable sound"
        );

      }

      if (!this.audioContext) return;

      if (!this.soundEnabled) {

        this.audioContext.suspend();

      } else {

        this.audioContext.resume();

      }

    }

    playSound(type) {

      if (!this.soundEnabled) return;

      try {

        const AudioContextClass =
          window.AudioContext ||
          window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!this.audioContext) {

          this.audioContext =
            new AudioContextClass();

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

          win: [1040, 0.30]

        };

        const [frequency, duration] =
          sounds[type] || sounds.match;

        const oscillator =
          this.audioContext.createOscillator();

        const gain =
          this.audioContext.createGain();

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

        gain.connect(
          this.audioContext.destination
        );

        oscillator.start();

        oscillator.stop(
          this.audioContext.currentTime + duration
        );

      } catch (error) {

        console.warn(
          "Candy sound could not play:",
          error
        );

      }

    }

    /* =====================================================
       VISUAL EFFECTS
    ===================================================== */

    runEffect(method, ...args) {

      if (
        !this.effects ||
        typeof this.effects[method] !== "function"
      ) {
        return;
      }

      try {

        this.effects[method](...args);

      } catch (error) {

        console.warn(
          `Candy effect "${method}" failed:`,
          error
        );

      }

    }

    /* =====================================================
       MODALS
    ===================================================== */

    showModal(modal) {

      if (!modal) return;

      modal.classList.add("show");

      modal.setAttribute(
        "aria-hidden",
        "false"
      );

    }

    hideModal(modal) {

      if (!modal) return;

      modal.classList.remove("show");

      modal.setAttribute(
        "aria-hidden",
        "true"
      );

    }

    /* =====================================================
       CLEANUP
    ===================================================== */

    destroy() {

      this.runEffect("destroy");

      if (this.audioContext) {

        this.audioContext.close();

        this.audioContext = null;

      }

    }

  }

  /* =======================================================
     START APPLICATION
  ======================================================= */

  function startCandyPopMania() {

    if (window.candyPopMania) return;

    window.candyPopMania = new CandyApp();

  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      startCandyPopMania,
      { once: true }
    );

  } else {

    startCandyPopMania();

  }

})();
