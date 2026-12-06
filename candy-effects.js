JavaScript

/* =========================================================
   PLAYNOVA - CANDY POP MANIA
   FILE 4: CANDY VISUAL EFFECTS ENGINE
   Premium 3D-Style Animations & Particles
   ========================================================= */

"use strict";

class CandyEffects {

  constructor(options = {}) {

    this.container = options.container || document.body;

    this.particleLimit = options.particleLimit || 100;

    this.particles = [];

    this.enabled = true;

    this.colors = [
      "#ff5ab8",
      "#ffdf61",
      "#63dfff",
      "#9c72ff",
      "#7df09b",
      "#ff965e",
      "#ffffff"
    ];

    this.injectStyles();
  }

  /* CREATE EFFECT STYLES */

  injectStyles() {

    if (document.getElementById("candy-effects-styles")) return;

    const style = document.createElement("style");

    style.id = "candy-effects-styles";

    style.textContent = `

      .cp-particle {
        position:absolute;
        pointer-events:none;
        z-index:50;
        border-radius:50%;
        will-change:transform,opacity;
      }

      .cp-score-float {
        position:absolute;
        z-index:60;
        pointer-events:none;
        font-family:Arial,sans-serif;
        font-weight:1000;
        font-size:20px;
        color:#ffe77a;
        text-shadow:0 2px 0 #b65b28,0 4px 10px #0008;
        animation:cpScoreFloat .9s ease-out forwards;
        white-space:nowrap;
      }

      @keyframes cpScoreFloat {
        0% {
          transform:translate(-50%,0) scale(.6);
          opacity:0;
        }
        20% {
          transform:translate(-50%,-12px) scale(1.2);
          opacity:1;
        }
        100% {
          transform:translate(-50%,-75px) scale(1);
          opacity:0;
        }
      }

      .cp-candy-pop {
        animation:cpCandyPop .3s ease-in forwards;
      }

      @keyframes cpCandyPop {
        0% {transform:scale(1);opacity:1}
        35% {transform:scale(1.35) rotate(10deg);opacity:1}
        100% {transform:scale(.05) rotate(-20deg);opacity:0}
      }

      .cp-rainbow-flash {
        position:absolute;
        inset:0;
        pointer-events:none;
        z-index:80;
        background:linear-gradient(
          90deg,
          #ff4d8d,
          #ffe66b,
          #6cffba,
          #5edcff,
          #a67aff,
          #ff4d8d
        );
        background-size:300% 100%;
        opacity:0;
        animation:cpRainbowFlash .7s ease-out forwards;
      }

      @keyframes cpRainbowFlash {
        0% {opacity:0;background-position:0% 50%}
        25% {opacity:.35}
        100% {opacity:0;background-position:100% 50%}
      }

      .cp-combo {
        position:absolute;
        left:50%;
        top:45%;
        transform:translate(-50%,-50%);
        z-index:90;
        pointer-events:none;
        color:#fff2a3;
        font-size:clamp(25px,7vw,48px);
        font-weight:1000;
        text-align:center;
        white-space:nowrap;
        text-shadow:
          0 3px 0 #c55c32,
          0 7px 18px #0009;
        animation:cpCombo .9s ease-out forwards;
      }

      @keyframes cpCombo {
        0% {
          opacity:0;
          transform:translate(-50%,-50%) scale(.2) rotate(-8deg);
        }
        25% {
          opacity:1;
          transform:translate(-50%,-50%) scale(1.25) rotate(3deg);
        }
        100% {
          opacity:0;
          transform:translate(-50%,-90%) scale(.9);
        }
      }

      .cp-shake {
        animation:cpShake .35s ease;
      }

      @keyframes cpShake {
        0%,100% {transform:translateX(0)}
        20% {transform:translateX(-5px)}
        40% {transform:translateX(5px)}
        60% {transform:translateX(-3px)}
        80% {transform:translateX(3px)}
      }

      .cp-sparkle {
        position:absolute;
        pointer-events:none;
        z-index:70;
        font-size:18px;
        animation:cpSparkle .65s ease-out forwards;
      }

      @keyframes cpSparkle {
        0% {
          transform:translate(-50%,-50%) scale(.2) rotate(0);
          opacity:0;
        }
        35% {
          opacity:1;
          transform:translate(-50%,-50%) scale(1.3) rotate(90deg);
        }
        100% {
          transform:translate(-50%,-90%) scale(.1) rotate(180deg);
          opacity:0;
        }
      }

      .cp-bomb-ring {
        position:absolute;
        width:20px;
        height:20px;
        border:5px solid #ffe27a;
        border-radius:50%;
        pointer-events:none;
        z-index:65;
        transform:translate(-50%,-50%);
        animation:cpBombRing .55s ease-out forwards;
      }

      @keyframes cpBombRing {
        0% {width:20px;height:20px;opacity:1}
        100% {width:230px;height:230px;opacity:0}
      }

    `;

    document.head.appendChild(style);
  }

  /* UTILITY */

  random(min, max) {

    return Math.random() * (max - min) + min;
  }

  getBoard() {

    return this.container.querySelector("#board") ||
      document.getElementById("board");
  }

  getPosition(element) {

    const board = this.getBoard();

    if (!element || !board) return null;

    const rect = element.getBoundingClientRect();

    const boardRect = board.getBoundingClientRect();

    return {
      x: rect.left - boardRect.left + rect.width / 2,
      y: rect.top - boardRect.top + rect.height / 2
    };
  }

  createLayer() {

    const board = this.getBoard();

    if (!board) return null;

    if (getComputedStyle(board).position === "static") {
      board.style.position = "relative";
    }

    return board;
  }

  /* PARTICLE SYSTEM */

  createParticle(x, y, options = {}) {

    if (!this.enabled) return;

    if (this.particles.length >= this.particleLimit) {
      return;
    }

    const layer = this.createLayer();

    if (!layer) return;

    const particle = document.createElement("div");

    particle.className = "cp-particle";

    const size = options.size || this.random(5, 12);

    const color = options.color ||
      this.colors[Math.floor(Math.random() * this.colors.length)];

    particle.style.width = size + "px";
    particle.style.height = size + "px";
    particle.style.background = color;

    particle.style.boxShadow =
      "0 0 10px " + color;

    particle.style.left = x + "px";
    particle.style.top = y + "px";

    layer.appendChild(particle);

    const angle = Math.random() * Math.PI * 2;

    const distance = options.distance || this.random(35, 100);

    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;

    const animation = particle.animate([

      {
        transform:"translate(-50%,-50%) scale(1)",
        opacity:1
      },

      {
        transform:
          `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.05)`,
        opacity:0
      }

    ], {

      duration:options.duration || 650,

      easing:"cubic-bezier(.15,.65,.3,1)",

      fill:"forwards"

    });

    this.particles.push(particle);

    animation.onfinish = () => {

      particle.remove();

      this.particles =
        this.particles.filter(p => p !== particle);

    };
  }

  /* CANDY EXPLOSION */

  explosion(element, amount = 14) {

    if (!element || !this.enabled) return;

    const position = this.getPosition(element);

    if (!position) return;

    for (let i = 0; i < amount; i++) {

      this.createParticle(
        position.x,
        position.y,
        {
          size:this.random(5, 13),
          distance:this.random(35, 95)
        }
      );
    }

    this.sparkle(position.x, position.y);
  }

  /* SPARKLE */

  sparkle(x, y) {

    if (!this.enabled) return;

    const layer = this.createLayer();

    if (!layer) return;

    const sparkle = document.createElement("div");

    sparkle.className = "cp-sparkle";

    sparkle.textContent = "✦";

    sparkle.style.left = x + "px";
    sparkle.style.top = y + "px";

    layer.appendChild(sparkle);

    setTimeout(() => sparkle.remove(), 700);
  }

  /* FLOATING SCORE */

  showScore(element, points) {

    if (!element || !this.enabled) return;

    const position = this.getPosition(element);

    if (!position) return;

    const layer = this.createLayer();

    if (!layer) return;

    const label = document.createElement("div");

    label.className = "cp-score-float";

    label.textContent = "+" + points;

    label.style.left = position.x + "px";
    label.style.top = position.y + "px";

    layer.appendChild(label);

    setTimeout(() => label.remove(), 950);
  }

  /* COMBO ANNOUNCEMENT */

  showCombo(combo) {

    if (!this.enabled || combo < 2) return;

    const layer = this.createLayer();

    if (!layer) return;

    const label = document.createElement("div");

    label.className = "cp-combo";

    label.textContent =
      combo >= 5
        ? "INCREDIBLE! x" + combo
        : combo >= 3
          ? "SUPER COMBO! x" + combo
          : "COMBO x" + combo;

    layer.appendChild(label);

    setTimeout(() => label.remove(), 950);
  }

  /* RAINBOW EFFECT */

  rainbow() {

    if (!this.enabled) return;

    const layer = this.createLayer();

    if (!layer) return;

    const flash = document.createElement("div");

    flash.className = "cp-rainbow-flash";

    layer.appendChild(flash);

    for (let i = 0; i < 35; i++) {

      const x = this.random(0, layer.clientWidth);

      const y = this.random(0, layer.clientHeight);

      this.createParticle(x, y, {
        color:this.colors[i % this.colors.length],
        size:this.random(6, 12),
        distance:this.random(45, 130)
      });
    }

    setTimeout(() => flash.remove(), 750);
  }

  /* BOMB EFFECT */

  bomb(element) {

    if (!element || !this.enabled) return;

    const position = this.getPosition(element);

    if (!position) return;

    const layer = this.createLayer();

    if (!layer) return;

    const ring = document.createElement("div");

    ring.className = "cp-bomb-ring";

    ring.style.left = position.x + "px";
    ring.style.top = position.y + "px";

    layer.appendChild(ring);

    for (let i = 0; i < 25; i++) {

      this.createParticle(
        position.x,
        position.y,
        {
          color:i % 2 ? "#ffe27a" : "#ff6c91",
          size:this.random(5, 14),
          distance:this.random(50, 150)
        }
      );
    }

    setTimeout(() => ring.remove(), 600);
  }

  /* STRIPED BLAST */

  striped(element, direction = "horizontal") {

    if (!element || !this.enabled) return;

    const position = this.getPosition(element);

    if (!position) return;

    const layer = this.createLayer();

    if (!layer) return;

    const blast = document.createElement("div");

    blast.style.position = "absolute";

    blast.style.pointerEvents = "none";

    blast.style.zIndex = "75";

    blast.style.left = "0";
    blast.style.top = "0";

    blast.style.background =
      "linear-gradient(90deg,transparent,#fff7c9,transparent)";

    if (direction === "horizontal") {

      blast.style.width = "100%";
      blast.style.height = "9px";
      blast.style.top = position.y + "px";

    } else {

      blast.style.width = "9px";
      blast.style.height = "100%";
      blast.style.left = position.x + "px";
      blast.style.background =
        "linear-gradient(180deg,transparent,#fff7c9,transparent)";
    }

    blast.animate([

      {opacity:0,transform:"scale(.2)"},

      {opacity:1,transform:"scale(1)"},

      {opacity:0,transform:"scale(1.1)"}

    ], {

      duration:450,
      easing:"ease-out"

    });

    layer.appendChild(blast);

    setTimeout(() => blast.remove(), 500);
  }

  /* BOARD SHAKE */

  shake() {

    if (!this.enabled) return;

    const board = this.getBoard();

    if (!board) return;

    board.classList.remove("cp-shake");

    void board.offsetWidth;

    board.classList.add("cp-shake");

    setTimeout(() => {
      board.classList.remove("cp-shake");
    }, 400);
  }

  /* CLEAR EFFECTS */

  clear() {

    this.particles.forEach(particle => {
      particle.remove();
    });

    this.particles = [];

    const board = this.getBoard();

    if (board) {

      board.querySelectorAll(
        ".cp-score-float,.cp-combo,.cp-sparkle,.cp-bomb-ring,.cp-rainbow-flash"
      ).forEach(element => element.remove());

    }
  }

  /* ENABLE / DISABLE */

  setEnabled(value) {

    this.enabled = Boolean(value);

    if (!this.enabled) {
      this.clear();
    }
  }

  /* CLEANUP */

  destroy() {

    this.clear();

    this.enabled = false;

  }

}

/* GLOBAL EXPORT */

if (typeof window !== "undefined") {

  window.CandyEffects = CandyEffects;

}
