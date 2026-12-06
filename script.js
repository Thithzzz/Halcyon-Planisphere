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

  const keys = new Set();

  const siltRipples = [];
  const dustPuffs = [];
  const brineTrail = [];
  let rippleSpawnCooldown = 0;
  let dustSpawnCooldown = 0;
  let trailSpawnCooldown = 0;

  const player = {
    x: CANVAS_WIDTH * 0.5,
    y: CANVAS_HEIGHT * 0.5,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    radius: 17,
    facing: -Math.PI / 2,
    accel: 1450,
    maxSpeed: 280,
    walkPhase: 0,
  };

  const FRICTION_PROFILES = {
    high: {
      accel: 1850,
      damping: 9.5,
      maxSpeed: 245,
    },
    zero: {
      accel: 760,
      damping: 0.28,
      maxSpeed: 390,
    },
  };

  function toggleFrictionMode() {
    gameState.frictionMode =
      gameState.frictionMode === "high" ? "zero" : "high";
  }

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Space",
      ].includes(code)
    ) {
      e.preventDefault();
    }
    if (
      !e.repeat &&
      (code === "Space" || code === "ShiftLeft" || code === "ShiftRight")
    ) {
      toggleFrictionMode();
    }
    keys.add(code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  function getMovementInput() {
    let ix = 0;
    let iy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;

    const mag = Math.hypot(ix, iy);
    if (mag > 0) {
      ix /= mag;
      iy /= mag;
    }
    return { ix, iy, moving: mag > 0 };
  }

  function lerpAngle(current, target, t) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * t;
  }

  function updatePlayer(dt) {
    const { ix, iy, moving } = getMovementInput();
    const profile = FRICTION_PROFILES[gameState.frictionMode];

    player.ax = ix * profile.accel;
    player.ay = iy * profile.accel;

    player.vx += player.ax * dt;
    player.vy += player.ay * dt;

    // Exponential velocity damping: strong grip in "high", near-zero brine glide in "zero"
    const damping = Math.exp(-profile.damping * dt);
    player.vx *= damping;
    player.vy *= damping;

    if (!moving && gameState.frictionMode === "high" && Math.hypot(player.vx, player.vy) < 4) {
      player.vx = 0;
      player.vy = 0;
    }

    const speed = Math.hypot(player.vx, player.vy);
    if (speed > profile.maxSpeed) {
      const scale = profile.maxSpeed / speed;
      player.vx *= scale;
      player.vy *= scale;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Keep within canvas bounds
    const pad = player.radius + 16;
    player.x = Math.max(pad, Math.min(CANVAS_WIDTH - pad, player.x));
    player.y = Math.max(pad, Math.min(CANVAS_HEIGHT - pad, player.y));

    if (moving) {
      const targetAngle = Math.atan2(iy, ix);
      player.facing = lerpAngle(player.facing, targetAngle, Math.min(1, dt * 14));
      player.walkPhase += dt * (4 + speed * 0.03);
    } else if (speed > 18) {
      const velAngle = Math.atan2(player.vy, player.vx);
      player.facing = lerpAngle(player.facing, velAngle, Math.min(1, dt * 6));
    }

    updateFrictionEffects(dt, speed);
  }

  function updateFrictionEffects(dt, speed) {
    rippleSpawnCooldown -= dt;
    dustSpawnCooldown -= dt;
    trailSpawnCooldown -= dt;

    if (gameState.frictionMode === "high") {
      if (speed > 28 && rippleSpawnCooldown <= 0) {
        siltRipples.push({
          x: player.x + (Math.random() - 0.5) * 6,
          y: player.y + (Math.random() - 0.5) * 6,
          radius: player.radius * 0.65,
          maxRadius: player.radius * 1.9 + Math.random() * 6,
          life: 0,
          maxLife: 0.48,
        });
        rippleSpawnCooldown = 0.14;
      }
      if (speed > 42 && dustSpawnCooldown <= 0) {
        const backAngle = Math.atan2(-player.vy, -player.vx) + (Math.random() - 0.5) * 0.8;
        const puffSpeed = 18 + Math.random() * 28;
        dustPuffs.push({
          x: player.x - Math.cos(player.facing) * 8 + (Math.random() - 0.5) * 8,
          y: player.y - Math.sin(player.facing) * 8 + (Math.random() - 0.5) * 8,
          vx: Math.cos(backAngle) * puffSpeed,
          vy: Math.sin(backAngle) * puffSpeed,
          radius: 2.2 + Math.random() * 2.5,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.16,
        });
        dustSpawnCooldown = 0.055;
      }
    } else {
      if (speed > 20 && trailSpawnCooldown <= 0) {
        brineTrail.push({
          x: player.x,
          y: player.y,
          radius: player.radius * 0.85,
          facing: player.facing,
          life: 0,
          maxLife: 0.45,
        });
        trailSpawnCooldown = 0.025;
      }
    }

    for (let i = siltRipples.length - 1; i >= 0; i--) {
      const r = siltRipples[i];
      r.life += dt;
      if (r.life >= r.maxLife) siltRipples.splice(i, 1);
    }
    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const p = dustPuffs[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-4 * dt);
      p.vy *= Math.exp(-4 * dt);
      if (p.life >= p.maxLife) dustPuffs.splice(i, 1);
    }
    for (let i = brineTrail.length - 1; i >= 0; i--) {
      const t = brineTrail[i];
      t.life += dt;
      if (t.life >= t.maxLife) brineTrail.splice(i, 1);
    }
  }

  function update(dt) {
    gameState.elapsedTime += dt;
    updatePlayer(dt);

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

  function renderFrictionEffects(ctx) {
    // High-friction grainy silt ripples
    for (const r of siltRipples) {
      const t = r.life / r.maxLife;
      const rad = r.radius + (r.maxRadius - r.radius) * t;
      const alpha = (1 - t) * 0.42;
      ctx.save();
      ctx.strokeStyle = `rgba(208, 173, 112, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // High-friction short dust puffs
    for (const p of dustPuffs) {
      const t = p.life / p.maxLife;
      const alpha = (1 - t) * 0.48;
      ctx.fillStyle = `rgba(196, 168, 120, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * (1 + t * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }

    // Zero-friction fading brine motion trail
    if (brineTrail.length > 1) {
      for (const tr of brineTrail) {
        const t = tr.life / tr.maxLife;
        const alpha = (1 - t) * 0.34;
        const grad = ctx.createRadialGradient(tr.x, tr.y, 1, tr.x, tr.y, tr.radius);
        grad.addColorStop(0, `rgba(116, 244, 255, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, "rgba(62, 232, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.radius * (1 - t * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Zero-friction glassy cyan sheen under player
    if (gameState.frictionMode === "zero") {
      ctx.save();
      const pulse = 0.88 + Math.sin(gameState.elapsedTime * 5) * 0.12;
      const sheenGrad = ctx.createRadialGradient(
        player.x,
        player.y,
        4,
        player.x,
        player.y,
        player.radius * 2.1 * pulse
      );
      sheenGrad.addColorStop(0, "rgba(156, 248, 255, 0.36)");
      sheenGrad.addColorStop(0.55, "rgba(62, 232, 255, 0.16)");
      sheenGrad.addColorStop(1, "rgba(62, 232, 255, 0)");
      ctx.fillStyle = sheenGrad;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 2.1 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(130, 246, 255, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderPlayer(ctx) {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Soft underwater shadow
    ctx.fillStyle = "rgba(2, 8, 14, 0.45)";
    ctx.beginPath();
    ctx.ellipse(2, 6, player.radius * 0.98, player.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(player.facing);

    // Subtle headlamp cone in facing direction
    const beamGrad = ctx.createRadialGradient(8, 0, 2, 34, 0, 62);
    beamGrad.addColorStop(0, "rgba(255, 224, 148, 0.24)");
    beamGrad.addColorStop(1, "rgba(255, 224, 148, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(74, -26);
    ctx.lineTo(74, 26);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();

    // Animated flippers / boots
    const stride = Math.sin(player.walkPhase) * 3.5;
    ctx.fillStyle = "#223b4a";
    ctx.beginPath();
    ctx.ellipse(-11 + stride, -9, 6, 3.8, -0.25, 0, Math.PI * 2);
    ctx.ellipse(-11 - stride, 9, 6, 3.8, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Keeper coat & brass-trimmed shoulders
    ctx.fillStyle = "#1d3847";
    ctx.strokeStyle = "#967135";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 12.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Brass diving helmet dome
    const helmetGrad = ctx.createRadialGradient(2, -3, 2, 1, 0, 12);
    helmetGrad.addColorStop(0, "#f5d388");
    helmetGrad.addColorStop(0.55, "#c5933d");
    helmetGrad.addColorStop(1, "#6f4e1c");
    ctx.fillStyle = helmetGrad;
    ctx.beginPath();
    ctx.arc(2, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#4d3510";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Glowing viewport visor facing forward (+X)
    ctx.fillStyle = "#8cf3ff";
    ctx.beginPath();
    ctx.ellipse(9.2, 0, 3.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e6b865";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.restore();
  }

  function render(ctx) {
    renderBackground(ctx);
    renderFrictionEffects(ctx);
    renderPlayer(ctx);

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

  window.TidepoolGame = { gameState, player };
  requestAnimationFrame(gameLoop);
})();
