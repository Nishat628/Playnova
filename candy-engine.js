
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
    this.matchCount = 0;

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

        } while (this.wouldCreateMatch(row, col, candy.type));

        this.grid[row][col] = candy;
      }
    }

    this.ensurePlayableBoard();

    this.emit("boardCreated", {
      grid: this.grid
    });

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

    const specialMatch =
      first.special === this.specialTypes.RAINBOW ||
      second.special === this.specialTypes.RAINBOW ||
      first.special !== this.specialTypes.NORMAL ||
      second.special !== this.specialTypes.NORMAL;

    let matches = this.findMatches();

    if (specialMatch) {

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

    await this.resolveMatches(matches);

    this.ensurePlayableBoard();

    this.busy = false;

    this.emit("turnComplete", {
      score: this.score,
      moves: this.moves,
      level: this.level
    });

    if (this.score >= this.target) {

      this.emit("levelComplete", {
        score: this.score,
        level: this.level
      });

    } else if (this.moves <= 0) {

      this.emit("gameOver", {
        score: this.score,
        level: this.level
      });
    }

    return true;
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
        matches.set(key, {
          row,
          col
        });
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

    const rainbowCandy =
      first.special === special.RAINBOW ? first :
      second.special === special.RAINBOW ? second :
      null;

    if (rainbowCandy) {

      const other = rainbowCandy === first ? second : first;

      return this.activateRainbow(other.type);
    }

    const result = new Map();

    matches.forEach(cell => {
      result.set(cell.row + "," + cell.col, cell);
    });

    [first, second].forEach((candy, index) => {

      if (candy.special === special.NORMAL) return;

      const pos = index === 0 ? a : b;

      this.getSpecialArea(
        pos.row,
        pos.col,
        candy.special
      ).forEach(cell => {

        result.set(
          cell.row + "," + cell.col,
          cell
        );

      });
    });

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

  /* MATCH RESOLUTION */

  async resolveMatches(matches) {

    this.combo = 0;

    while (matches.length > 0) {

      this.combo++;

      this.matchCount += matches.length;

      const special = this.chooseSpecial(
        matches.length,
        "horizontal"
      );

      let specialCreated = false;

      // Create a special candy on larger matches.
      if (
        special !== this.specialTypes.NORMAL &&
        matches.length >= 4
      ) {

        const center = matches[
          Math.floor(matches.length / 2)
        ];

        const candy = this.getCandy(
          center.row,
          center.col
        );

        if (candy) {

          candy.special = special;
          specialCreated = true;

          this.emit("specialCreated", {
            candy,
            position:center,
            special
          });
        }
      }

      const points = matches.length * 60 * this.combo;

      this.score += points;

      this.emit("match", {
        matches,
        points,
        combo:this.combo,
        score:this.score
      });

      const removal = matches.filter(cell => {

        const candy = this.getCandy(
          cell.row,
          cell.col
        );

        return candy &&
          !(specialCreated &&
            candy.special !== this.specialTypes.NORMAL);
      });

      removal.forEach(cell => {

        this.grid[cell.row][cell.col] = null;

      });

      this.emit("candiesRemoved", {
        cells:removal,
        score:this.score
      });

      await this.wait(180);

      this.applyGravity();

      this.emit("gravity", {
        grid:this.grid
      });

      await this.wait(150);

      this.refillBoard();

      this.emit("refilled", {
        grid:this.grid
      });

      await this.wait(180);

      matches = this.findMatches();

    }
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

  /* PLAYABLE BOARD */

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

          const valid = this.findMatches().length > 0;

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

    if (
      this.findMatches().length > 0 ||
      !this.hasPossibleMoves()
    ) {
      this.createBoard();
    }

    this.emit("boardReady", {
      grid:this.grid
    });
  }

  /* SHUFFLE */

  shuffle() {

    if (this.busy) return false;

    const candies = this.grid.flat();

    let attempts = 0;

    do {

      candies.sort(() => Math.random() - 0.5);

      this.grid = Array.from(
        {length:this.size},
        (_, row) =>
          candies.slice(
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

    this.emit("shuffled", {
      grid:this.grid
    });

    return true;
  }

  /* LEVEL SYSTEM */

  loadLevel(level) {

    this.level = Math.max(1, level);

    this.score = 0;

    this.moves = Math.max(
      15,
      25 - Math.floor((this.level - 1) / 5)
    );

    this.target = 1000 + (this.level - 1) * 400;

    this.combo = 0;
    this.matchCount = 0;

    this.createBoard();

    this.emit("levelLoaded", {
      level:this.level,
      score:this.score,
      moves:this.moves,
      target:this.target
    });
  }

  nextLevel() {

    this.loadLevel(this.level + 1);
  }

  /* UTILITIES */

  wait(ms) {

    return new Promise(resolve =>
      setTimeout(resolve, ms)
    );
  }

  getState() {

    return {
      grid:this.grid,
      score:this.score,
      moves:this.moves,
      target:this.target,
      level:this.level,
      busy:this.busy,
      combo:this.combo
    };
  }

  reset() {

    this.score = 0;
    this.moves = 25;
    this.combo = 0;
    this.matchCount = 0;
    this.selected = null;
    this.busy = false;

    this.createBoard();

    this.emit("reset", this.getState());
  }

}

/* EXPORT ENGINE */

if (typeof window !== "undefined") {

  window.CandyEngine = CandyEngine;

}
