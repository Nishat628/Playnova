JavaScript

/* =====================================================
   PLAYNOVA - CANDY POP MANIA
   FILE 3: LEVEL PROGRESSION SYSTEM
   50 ORIGINAL PUZZLE LEVELS
   ===================================================== */

"use strict";

class CandyLevels {

  constructor() {

    this.totalLevels = 50;
    this.currentLevel = 1;

    this.unlockedLevel = this.loadUnlockedLevel();

    this.progress = this.loadProgress();

    this.levels = this.createLevels();
  }

  /* LEVEL DATA */

  createLevels() {

    const levels = [];

    for (let level = 1; level <= 50; level++) {

      const chapter = Math.ceil(level / 10);

      let difficulty = "Easy";

      if (level > 10 && level <= 20) {
        difficulty = "Medium";
      }

      if (level > 20 && level <= 35) {
        difficulty = "Hard";
      }

      if (level > 35) {
        difficulty = "Expert";
      }

      const moves = Math.max(
        15,
        25 - Math.floor((level - 1) / 5)
      );

      const target = 1000 + (level - 1) * 400;

      let objective = {
        type: "score",
        target,
        description: `Reach ${target.toLocaleString()} points`
      };

      let obstacles = [];

      let title = "Sweet Beginnings";

      if (chapter === 1) {
        title = "Candy Garden";
      }

      if (chapter === 2) {
        title = "Chocolate Valley";

        obstacles = ["chocolate"];

        objective = {
          type: "chocolate",
          target: Math.min(5 + (level - 11) * 2, 20),
          description: "Clear chocolate blocks"
        };
      }

      if (chapter === 3) {
        title = "Jelly Kingdom";

        obstacles = ["jelly"];

        objective = {
          type: "jelly",
          target: Math.min(10 + (level - 21) * 2, 30),
          description: "Collect jelly tiles"
        };
      }

      if (chapter === 4) {
        title = "Sweet Storm";

        obstacles = ["chocolate", "jelly"];

        objective = {
          type: "score",
          target,
          description: `Reach ${target.toLocaleString()} points`
        };
      }

      if (chapter === 5) {
        title = "Candy Master";

        obstacles = [
          "chocolate",
          "jelly",
          "frozen"
        ];

        objective = {
          type: "combo",
          target: 5 + Math.floor((level - 41) / 3),
          description: "Create powerful combos"
        };
      }

      levels.push({

        id: level,

        chapter,

        title,

        difficulty,

        moves,

        target,

        objective,

        obstacles,

        stars: 0,

        unlocked: level === 1,

        completed: false

      });
    }

    return levels;
  }

  /* LOAD LEVEL */

  getLevel(levelNumber) {

    const level = this.levels[levelNumber - 1];

    if (!level) return null;

    return {
      ...level,
      unlocked: levelNumber <= this.unlockedLevel,
      completed: !!this.progress[levelNumber]
    };
  }

  getCurrentLevel() {

    return this.getLevel(this.currentLevel);
  }

  selectLevel(levelNumber) {

    if (
      levelNumber < 1 ||
      levelNumber > this.totalLevels
    ) {
      return false;
    }

    if (levelNumber > this.unlockedLevel) {
      return false;
    }

    this.currentLevel = levelNumber;

    return this.getLevel(levelNumber);
  }

  /* STAR RATING */

  calculateStars(score, target) {

    if (score < target) return 0;

    if (score >= target * 2.5) return 3;

    if (score >= target * 1.6) return 2;

    return 1;
  }

  /* COMPLETE LEVEL */

  completeLevel(score, stats = {}) {

    const level = this.getLevel(this.currentLevel);

    if (!level) return null;

    const stars = this.calculateStars(
      score,
      level.target
    );

    if (stars === 0) {
      return {
        success: false,
        stars: 0,
        score
      };
    }

    const previous = this.progress[level.id] || {
      stars: 0,
      bestScore: 0
    };

    const bestStars = Math.max(
      previous.stars,
      stars
    );

    const bestScore = Math.max(
      previous.bestScore,
      score
    );

    this.progress[level.id] = {
      stars: bestStars,
      bestScore,
      completed: true
    };

    this.unlockedLevel = Math.min(
      this.totalLevels,
      Math.max(
        this.unlockedLevel,
        level.id + 1
      )
    );

    this.saveProgress();

    const result = {

      success: true,

      level: level.id,

      stars,

      bestStars,

      score,

      bestScore,

      nextLevel:
        level.id < this.totalLevels
          ? level.id + 1
          : null,

      totalStars: this.getTotalStars(),

      stats

    };

    return result;
  }

  /* PROGRESS */

  getTotalStars() {

    return Object.values(this.progress)
      .reduce(
        (total, item) => total + (item.stars || 0),
        0
      );
  }

  getCompletedLevels() {

    return Object.keys(this.progress).length;
  }

  getCompletionPercentage() {

    return Math.round(
      this.getCompletedLevels() /
      this.totalLevels * 100
    );
  }

  getChapterProgress(chapter) {

    const first = (chapter - 1) * 10 + 1;

    const last = Math.min(
      chapter * 10,
      this.totalLevels
    );

    let completed = 0;

    for (let i = first; i <= last; i++) {

      if (this.progress[i]) completed++;

    }

    return {
      chapter,
      completed,
      total: last - first + 1,
      percentage: Math.round(
        completed / (last - first + 1) * 100
      )
    };
  }

  /* LEVEL LIST */

  getAllLevels() {

    return this.levels.map(level => {

      const saved = this.progress[level.id];

      return {
        ...level,

        unlocked:
          level.id <= this.unlockedLevel,

        completed:
          !!saved,

        stars:
          saved?.stars || 0,

        bestScore:
          saved?.bestScore || 0
      };
    });
  }

  /* STORAGE */

  loadUnlockedLevel() {

    try {

      const value = Number(
        localStorage.getItem(
          "playnova_candy_unlocked"
        )
      );

      return Number.isInteger(value) &&
        value >= 1 &&
        value <= this.totalLevels
          ? value
          : 1;

    } catch(error) {

      return 1;

    }
  }

  loadProgress() {

    try {

      const saved = JSON.parse(
        localStorage.getItem(
          "playnova_candy_progress"
        ) || "{}"
      );

      if (
        !saved ||
        typeof saved !== "object" ||
        Array.isArray(saved)
      ) {
        return {};
      }

      const clean = {};

      Object.entries(saved).forEach(([key,value]) => {

        const id = Number(key);

        if (
          Number.isInteger(id) &&
          id >= 1 &&
          id <= this.totalLevels &&
          value &&
          typeof value === "object"
        ) {

          clean[id] = {

            stars: Math.max(
              0,
              Math.min(3, Number(value.stars) || 0)
            ),

            bestScore: Math.max(
              0,
              Number(value.bestScore) || 0
            ),

            completed: !!value.completed

          };
        }

      });

      return clean;

    } catch(error) {

      return {};

    }
  }

  saveProgress() {

    try {

      localStorage.setItem(
        "playnova_candy_progress",
        JSON.stringify(this.progress)
      );

      localStorage.setItem(
        "playnova_candy_unlocked",
        String(this.unlockedLevel)
      );

      return true;

    } catch(error) {

      console.warn(
        "Could not save Candy Pop Mania progress",
        error
      );

      return false;

    }
  }

  /* RESET PROGRESS */

  resetProgress() {

    this.progress = {};

    this.unlockedLevel = 1;

    this.currentLevel = 1;

    try {

      localStorage.removeItem(
        "playnova_candy_progress"
      );

      localStorage.removeItem(
        "playnova_candy_unlocked"
      );

    } catch(error) {}

    return true;
  }

}

/* GLOBAL EXPORT */

if (typeof window !== "undefined") {

  window.CandyLevels = CandyLevels;

}
