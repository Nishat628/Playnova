JavaScript

/* =========================================================
   PLAYNOVA - CANDY POP MANIA
   FILE 2: CANDY ENGINE
   Original Match-3 Game Engine
   ========================================================= */

"use strict";

class CandyEngine {

  constructor(options = {}) {

    this.size = options.size || 8;
    this.types = options.types || 6;

    this.grid = [];

    this.score = 0;
    this.moves = 25;
    this.target = 1000;

    this.busy = false;
    this.selected = null;
    this.level = 1;

    this.combo = 0;
    this.bestCombo = 0;
    this.matchCount = 0;

    this.stats = {
      chocolateCleared: 0,
      jellyCollected: 0,
      combosCreated: 0,
      bestCombo: 0,
      totalCandiesCleared: 0
    };

    this.specialTypes = {
      NORMAL: "normal",
      STRIPED_H: "striped-horizontal",
      STRIPED_V: "striped-vertical",
      RAINBOW: "rainbow",
      BOMB: "bomb"
    };

    this.events = {};

    this.createBoard();
  }

  /* EVENT SYSTEM */

  on(event, callback) {

    if (!this.events[event]) {
      this.events[event] = [];
    }

    this.events[event].push(callback);

    return this;
  }

  emit(event, data = {}) {

    if (!this.events[event]) return;

    this.events[event].forEach(callback => {
      try {
        callback(data);
      } catch(error) {
        console.error("Candy event error:", error);
      }
    });
  }

  /* CANDY CREATION */

  randomType() {
    return Math.floor(Math.random() * this.types);
  }

  createCandy(type = this.randomType()) {

    return {
      id: Math.random().toString(36).slice(2, 11),
      type,
      special: this.specialTypes.NORMAL,
      matched: false
    };
  }

  /* INITIAL BOARD */

  createBoard() {

    this.grid = [];

    for (let row = 0; row < this.size; row++) {

      this.grid[row] = [];

      for (let col = 0; col < this.size; col++) {

        let candy;

        do {
          candy = this.createCandy();
        } while (
          this.wouldCreateMatch(row, col, candy.type)
        );

        this.grid[row][col] = candy;
      }
    }

    this.emit("boardCreated", {
      grid: this.grid
    });

    this.ensurePlayableBoard();

    return this.grid;
  }

  wouldCreateMatch(row, col, type) {

    if (
      col >= 2 &&
      this.grid[row][col - 1]?.type === type &&
      this.grid[row][col - 2]?.type === type
    ) {
      return true;
    }

    if (
      row >= 2 &&
      this.grid[row - 1][col]?.type === type &&
      this.grid[row - 2][col]?.type === type
    ) {
      return true;
    }

    return false;
  }

  /* BOARD VALIDATION */

  isInside(row, col) {

    return (
      row >= 0 &&
      row < this.size &&
      col >= 0 &&
      col < this.size
    );
  }

  areAdjacent(a, b) {

    return (
      Math.abs(a.row - b.row) +
      Math.abs(a.col - b.col) === 1
    );
  }

  getCandy(row, col) {

    if (!this.isInside(row, col)) return null;

    return this.grid[row][col];
  }

  /* SWAP ENGINE */

  async swap(a, b) {

    if (this.busy) return false;

    if (!a || !b) return false;

    if (!this.isInside(a.row, a.col)) return false;
    if (!this.isInside(b.row, b.col)) return false;

    if (!this.areAdjacent(a, b)) return false;

    const first = this.getCandy(a.row, a.col);
    const second = this.getCandy(b.row, b.col);

    if (!first || !second) return false;

    this.busy = true;

    this.exchange(a, b);

    this.emit("swapped", {
      first,
      second,
      a,
      b
    });

    let matches = this.findMatches();

    const specialSwap =
      first.special !== this.specialTypes.NORMAL ||
      second.special !== this.specialTypes.NORMAL;

    if (specialSwap) {

      matches = this.resolveSpecialSwap(
        a,
        b,
        first,
        second,
        matches
      );
    }

    if (matches.length === 0) {

      this.exchange(a, b);

      this.busy = false;

      this.emit("invalidMove", {a, b});

      return false;
    }

    this.moves--;

    this.emit("moveUsed", {
      moves: this.moves
    });

    try {

      await this.resolveMatches(
        matches,
        specialSwap ? null : (matches.length >= 4 ? b : null)
      );

      this.ensurePlayableBoard();

      this.emit("turnComplete", {
        score: this.score,
        moves: this.moves,
        level: this.level,
        stats: {...this.stats}
      });

      this.checkGameStatus();

      return true;

    } finally {

      this.busy = false;

    }
  }

  exchange(a, b) {

    const temp = this.grid[a.row][a.col];

    this.grid[a.row][a.col] =
      this.grid[b.row][b.col];

    this.grid[b.row][b.col] = temp;
  }

  /* MATCH DETECTION */

  findMatches() {

    const matches = new Map();

    const addMatch = (row, col) => {

      const key = row + "," + col;

      if (!matches.has(key)) {
        matches.set(key, {row, col});
      }
    };

    // Horizontal matches

    for (let row = 0; row < this.size; row++) {

      let start = 0;

      while (start < this.size) {

        const candy = this.grid[row][start];

        if (!candy) {
          start++;
          continue;
        }

        let end = start + 1;

        while (
          end < this.size &&
          this.grid[row][end]?.type === candy.type
        ) {
          end++;
        }

        if (end - start >= 3) {

          for (let col = start; col < end; col++) {
            addMatch(row, col);
          }
        }

        start = end;
      }
    }

    // Vertical matches

    for (let col = 0; col < this.size; col++) {

      let start = 0;

      while (start < this.size) {

        const candy = this.grid[start][col];

        if (!candy) {
          start++;
          continue;
        }

        let end = start + 1;

        while (
          end < this.size &&
          this.grid[end][col]?.type === candy.type
        ) {
          end++;
        }

        if (end - start >= 3) {

          for (let row = start; row < end; row++) {
            addMatch(row, col);
          }
        }

        start = end;
      }
    }

    return [...matches.values()];
  }

  /* SPECIAL SWAP LOGIC */

  resolveSpecialSwap(a, b, first, second, matches) {

    const special = this.specialTypes;

    const result = new Map();

    const add = (cells) => {
      cells.forEach(cell => {
        result.set(
          cell.row + "," + cell.col,
          cell
        );
      });
    };

    const rainbow =
      first.special === special.RAINBOW ? first :
      second.special === special.RAINBOW ? second :
      null;

    if (rainbow) {

      const other = rainbow === first ? second : first;

      if (other.special === special.RAINBOW) {

        for (let row = 0; row < this.size; row++) {
          for (let col = 0; col < this.size; col++) {
            result.set(row + "," + col, {row, col});
          }
        }

      } else {

        add(this.activateRainbow(other.type));
      }

    } else {

      add(matches);

      if (first.special !== special.NORMAL) {
        add(this.getSpecialArea(a.row, a.col, first.special));
      }

      if (second.special !== special.NORMAL) {
        add(this.getSpecialArea(b.row, b.col, second.special));
      }
    }

    return [...result.values()];
  }

  getSpecialArea(row, col, special) {

    const cells = [];

    if (special === this.specialTypes.STRIPED_H) {

      for (let c = 0; c < this.size; c++) {
        cells.push({row, col:c});
      }

    } else if (special === this.specialTypes.STRIPED_V) {

      for (let r = 0; r < this.size; r++) {
        cells.push({row:r, col});
      }

    } else if (special === this.specialTypes.BOMB) {

      for (let r = row - 1; r <= row + 1; r++) {

        for (let c = col - 1; c <= col + 1; c++) {

          if (this.isInside(r, c)) {
            cells.push({row:r, col:c});
          }
        }
      }
    }

    return cells;
  }

  activateRainbow(type) {

    const matches = [];

    for (let row = 0; row < this.size; row++) {

      for (let col = 0; col < this.size; col++) {

        const candy = this.grid[row][col];

        if (candy && candy.type === type) {
          matches.push({row, col});
        }
      }
    }

    return matches;
  }

  /* SPECIAL CANDY GENERATION */

  chooseSpecial(matchCount, direction) {

    if (matchCount >= 5) {
      return this.specialTypes.RAINBOW;
    }

    if (matchCount === 4) {

      return direction === "vertical"
        ? this.specialTypes.STRIPED_V
        : this.specialTypes.STRIPED_H;
    }

    return this.specialTypes.NORMAL;
  }

  detectMatchShape(matches) {

    const rows = new Set(matches.map(cell => cell.row));
    const cols = new Set(matches.map(cell => cell.col));

    if (rows.size === 1) return "horizontal";
    if (cols.size === 1) return "vertical";

    return "mixed";
  }

  /* MATCH RESOLUTION */

  async resolveMatches(matches, preferredPosition = null) {

    this.combo = 0;

    let pending = matches;

    while (pending.length > 0) {

      this.combo++;

      this.bestCombo = Math.max(
        this.bestCombo,
        this.combo
      );

      this.stats.bestCombo = this.bestCombo;
      this.stats.combosCreated++;

      this.matchCount += pending.length;

      const shape = this.detectMatchShape(pending);

      const special = this.chooseSpecial(
        pending.length,
        shape === "vertical" ? "vertical" : "horizontal"
      );

      let specialPosition = null;

      if (
        special !== this.specialTypes.NORMAL &&
        pending.length >= 4
      ) {

        specialPosition =
          this.findSpecialPosition(pending, preferredPosition);

        const candy = this.getCandy(
          specialPosition.row,
          specialPosition.col
        );

        if (candy) {

          candy.special = special;

          this.emit("specialCreated", {
            candy,
            position: specialPosition,
            special
          });
        }
      }

      const points = pending.length * 60 * this.combo;

      this.score += points;

      this.emit("match", {
        matches: pending,
        points,
        combo: this.combo,
        score: this.score,
        stats: {...this.stats}
      });

      // Include any special candies hit by this match.
      const expanded = this.expandSpecialMatches(pending);

      const removal = expanded.filter(cell => {

        if (
          specialPosition &&
          cell.row === specialPosition.row &&
          cell.col === specialPosition.col
        ) {
          return false;
        }

        return !!this.getCandy(cell.row, cell.col);
      });

      removal.forEach(cell => {
        this.grid[cell.row][cell.col] = null;
      });

      this.stats.totalCandiesCleared += removal.length;

      this.emit("candiesRemoved", {
        cells: removal,
        score: this.score,
        stats: {...this.stats}
      });

      this.emit("objectiveProgress", {
        stats: {...this.stats},
        score: this.score
      });

      await this.wait(180);

      this.applyGravity();

      this.emit("gravity", {
        grid: this.grid
      });

      await this.wait(150);

      this.refillBoard();

      this.emit("refilled", {
        grid: this.grid
      });

      await this.wait(180);

      pending = this.findMatches();

      preferredPosition = null;
    }
  }

  findSpecialPosition(matches, preferredPosition) {

    if (
      preferredPosition &&
      matches.some(cell =>
        cell.row === preferredPosition.row &&
        cell.col === preferredPosition.col
      )
    ) {
      return preferredPosition;
    }

    return matches[Math.floor(matches.length / 2)];
  }

  expandSpecialMatches(matches) {

    const result = new Map();

    const queue = [...matches];

    const add = (cell) => {
      if (!this.isInside(cell.row, cell.col)) return;

      const key = cell.row + "," + cell.col;

      if (!result.has(key)) {
        result.set(key, cell);
      }
    };

    while (queue.length > 0) {

      const cell = queue.shift();

      const key = cell.row + "," + cell.col;

      if (result.has(key)) continue;

      add(cell);

      const candy = this.getCandy(cell.row, cell.col);

      if (!candy || candy.special === this.specialTypes.NORMAL) {
        continue;
      }

      const area = candy.special === this.specialTypes.RAINBOW
        ? this.activateRainbow(candy.type)
        : this.getSpecialArea(
            cell.row,
            cell.col,
            candy.special
          );

      area.forEach(next => {
        const nextKey = next.row + "," + next.col;

        if (!result.has(nextKey)) {
          queue.push(next);
        }
      });
    }

    return [...result.values()];
  }

  /* GRAVITY */

  applyGravity() {

    for (let col = 0; col < this.size; col++) {

      let write = this.size - 1;

      for (let row = this.size - 1; row >= 0; row--) {

        const candy = this.grid[row][col];

        if (candy !== null) {

          this.grid[write][col] = candy;

          if (write !== row) {
            this.grid[row][col] = null;
          }

          write--;
        }
      }

      for (let row = write; row >= 0; row--) {
        this.grid[row][col] = null;
      }
    }
  }

  /* REFILL */

  refillBoard() {

    for (let row = 0; row < this.size; row++) {

      for (let col = 0; col < this.size; col++) {

        if (this.grid[row][col] === null) {
          this.grid[row][col] = this.createCandy();
        }
      }
    }
  }

  /* POSSIBLE MOVES */

  hasPossibleMoves() {

    for (let row = 0; row < this.size; row++) {

      for (let col = 0; col < this.size; col++) {

        for (const [dr, dc] of [[0,1],[1,0]]) {

          const nr = row + dr;
          const nc = col + dc;

          if (!this.isInside(nr, nc)) continue;

          this.exchange(
            {row, col},
            {row:nr, col:nc}
          );

          const valid =
            this.findMatches().length > 0 ||
            this.grid[row][col]?.special !== this.specialTypes.NORMAL ||
            this.grid[nr][nc]?.special !== this.specialTypes.NORMAL;

          this.exchange(
            {row, col},
            {row:nr, col:nc}
          );

          if (valid) return true;
        }
      }
    }

    return false;
  }

  /* PLAYABLE BOARD */

  ensurePlayableBoard() {

    let attempts = 0;

    while (
      (
        this.findMatches().length > 0 ||
        !this.hasPossibleMoves()
      ) &&
      attempts < 100
    ) {

      const candies = this.grid
        .flat()
        .sort(() => Math.random() - 0.5);

      this.grid = Array.from(
        {length:this.size},
        (_, row) =>
          candies.slice(
            row * this.size,
            (row + 1) * this.size
          )
      );

      attempts++;
    }

    // Safe fallback: create a fresh board without recursion.
    if (
      this.findMatches().length > 0 ||
      !this.hasPossibleMoves()
    ) {
      this.grid = [];

      for (let row = 0; row < this.size; row++) {

        this.grid[row] = [];

        for (let col = 0; col < this.size; col++) {

          let candy;

          do {
            candy = this.createCandy();
          } while (
            this.wouldCreateMatch(row, col, candy.type)
          );

          this.grid[row][col] = candy;
        }
      }
    }

    this.emit("boardReady", {
      grid: this.grid
    });
  }

  /* SHUFFLE */

  shuffle() {

    if (this.busy) return false;

    const candies = this.grid.flat();

    let attempts = 0;

    do {

      const shuffled = [...candies];

      for (let i = shuffled.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [shuffled[i], shuffled[j]] =
          [shuffled[j], shuffled[i]];
      }

      this.grid = Array.from(
        {length:this.size},
        (_, row) =>
          shuffled.slice(
            row * this.size,
            (row + 1) * this.size
          )
      );

      attempts++;

    } while (
      (
        this.findMatches().length > 0 ||
        !this.hasPossibleMoves()
      ) &&
      attempts < 100
    );

    if (
      this.findMatches().length > 0 ||
      !this.hasPossibleMoves()
    ) {
      this.createBoard();
    }

    this.emit("shuffled", {
      grid: this.grid
    });

    return true;
  }

  /* LEVEL SYSTEM */

  loadLevel(level, config = {}) {

    this.level = Math.max(1, Number(level) || 1);

    this.score = 0;

    this.moves = config.moves || Math.max(
      15,
      25 - Math.floor((this.level - 1) / 5)
    );

    this.target = config.target || (
      1000 + (this.level - 1) * 400
    );

    this.combo = 0;
    this.bestCombo = 0;
    this.matchCount = 0;

    this.stats = {
      chocolateCleared: 0,
      jellyCollected: 0,
      combosCreated: 0,
      bestCombo: 0,
      totalCandiesCleared: 0
    };

    this.createBoard();

    this.emit("levelLoaded", {
      level: this.level,
      score: this.score,
      moves: this.moves,
      target: this.target,
      config,
      stats: {...this.stats}
    });
  }

  nextLevel() {
    this.loadLevel(this.level + 1);
  }

  /* OBJECTIVE PROGRESS */

  recordChocolateCleared(amount = 1) {

    this.stats.chocolateCleared += Math.max(
      0,
      Number(amount) || 0
    );

    this.emit("objectiveProgress", {
      stats: {...this.stats},
      score: this.score
    });
  }

  recordJellyCollected(amount = 1) {

    this.stats.jellyCollected += Math.max(
      0,
      Number(amount) || 0
    );

    this.emit("objectiveProgress", {
      stats: {...this.stats},
      score: this.score
    });
  }

  checkGameStatus() {

    this.emit("turnComplete", {
      score: this.score,
      moves: this.moves,
      level: this.level,
      stats: {...this.stats}
    });

    if (this.score >= this.target) {

      this.emit("levelComplete", {
        score: this.score,
        level: this.level,
        stats: {...this.stats}
      });

    } else if (this.moves <= 0) {

      this.emit("gameOver", {
        score: this.score,
        level: this.level,
        stats: {...this.stats}
      });
    }
  }

  /* UTILITIES */

  wait(ms) {

    return new Promise(resolve =>
      setTimeout(resolve, ms)
    );
  }

  getState() {

    return {
      grid: this.grid,
      score: this.score,
      moves: this.moves,
      target: this.target,
      level: this.level,
      busy: this.busy,
      combo: this.combo,
      bestCombo: this.bestCombo,
      matchCount: this.matchCount,
      stats: {...this.stats}
    };
  }

  reset() {

    this.score = 0;
    this.moves = 25;
    this.combo = 0;
    this.bestCombo = 0;
    this.matchCount = 0;
    this.selected = null;
    this.busy = false;

    this.stats = {
      chocolateCleared: 0,
      jellyCollected: 0,
      combosCreated: 0,
      bestCombo: 0,
      totalCandiesCleared: 0
    };

    this.createBoard();

    this.emit("reset", this.getState());
  }

}

/* EXPORT ENGINE */

if (typeof window !== "undefined") {
  window.CandyEngine = CandyEngine;
}
