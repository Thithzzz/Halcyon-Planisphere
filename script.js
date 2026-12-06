(() => {
  "use strict";

  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 600;
  const MAX_DT = 0.05;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const hudModeEl = document.getElementById("hudMode");
  const hudLevelEl = document.getElementById("hudLevel");

  const gameState = {
    mode: "playing",
    frictionMode: "high",
    tideTimer: 0,
    tidePeriod: 28,
    tideLevel: 0,
    levelIndex: 0,
    portalsOpened: 0,
    totalPortals: 0,
    elapsedTime: 0,
  };

  function update(dt) {
    gameState.elapsedTime += dt;
    if (hudModeEl) {
      hudModeEl.textContent =
        gameState.frictionMode === "high" ? "HIGH FRICTION" : "ZERO FRICTION";
      hudModeEl.classList.toggle(
        "zero-friction",
        gameState.frictionMode === "zero"
      );
    }
    if (hudLevelEl) {
      hudLevelEl.textContent = String(gameState.levelIndex + 1);
    }
  }

  function renderBackground(ctx) {
    const waterGrad = ctx.createRadialGradient(
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.48,
      60,
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.5,
      620
    );
    waterGrad.addColorStop(0, "#102b3b");
    waterGrad.addColorStop(0.6, "#0b1e2b");
    waterGrad.addColorStop(1, "#061018");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle ambient coastal water caustic rings
    ctx.save();
    ctx.strokeStyle = "rgba(116, 198, 224, 0.05)";
    ctx.lineWidth = 1.25;
    for (let i = 0; i < 6; i++) {
      const waveOffset = Math.sin(gameState.elapsedTime * 0.7 + i * 1.1) * 8;
      ctx.beginPath();
      ctx.ellipse(
        CANVAS_WIDTH * 0.5 + Math.cos(i * 1.7) * 140,
        CANVAS_HEIGHT * 0.5 + Math.sin(i * 1.3) * 90,
        110 + i * 38 + waveOffset,
        68 + i * 24 - waveOffset * 0.5,
        i * 0.35,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function render(ctx) {
    renderBackground(ctx);

    ctx.save();
    ctx.fillStyle = "rgba(230, 238, 244, 0.55)";
    ctx.font = "13px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.fillText(
      `MODE: ${gameState.mode.toUpperCase()} | FRICTION: ${gameState.frictionMode.toUpperCase()}`,
      22,
      30
    );
    ctx.restore();
  }

  let lastTime = 0;
  function gameLoop(timestamp) {
    if (!lastTime) {
      lastTime = timestamp;
    }
    const rawDt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);

    update(dt);
    render(ctx);

    requestAnimationFrame(gameLoop);
  }

  window.TidepoolGame = { gameState };
  requestAnimationFrame(gameLoop);
})();
