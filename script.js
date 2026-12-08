(() => {
  "use strict";

  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 600;
  const MAX_DT = 0.05;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const hudModeEl = document.getElementById("hudMode");
  const hudTideEl = document.getElementById("hudTide");
  const hudPortalsEl = document.getElementById("hudPortals");
  const hudLevelEl = document.getElementById("hudLevel");

  const gameState = {
    mode: "playing",
    frictionMode: "high",
    tideTimer: 0,
    tidePeriod: 28,
    tideLevel: 0,
    tideReceding: true,
    sealWarningActive: false,
    sealCountdown: 0,
    levelIndex: 0,
    portalsOpened: 0,
    totalPortals: 2,
    roomTimer: 0,
    softLocked: false,
    softLockTimer: 0,
    muted: false,
    elapsedTime: 0,
  };

  // --- Phase 22: Zero-Dependency Procedural Web Audio Synthesizer ---
  const AudioEngine = (() => {
    let ctx = null;
    let noiseBuffer = null;
    let lastRatchetTime = 0;

    function ensureContext() {
      if (gameState.muted) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      if (!noiseBuffer && ctx) {
        const len = Math.floor(ctx.sampleRate * 0.4);
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return ctx;
    }

    function playFrictionWhoosh(mode) {
      const ac = ensureContext();
      if (!ac || !noiseBuffer) return;
      const now = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      if (mode === "zero") {
        filter.frequency.setValueAtTime(220, now);
        filter.frequency.exponentialRampToValueAtTime(1650, now + 0.16);
      } else {
        filter.frequency.setValueAtTime(1250, now);
        filter.frequency.exponentialRampToValueAtTime(180, now + 0.18);
      }

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(now);
      src.stop(now + 0.22);
    }

    function playRatchetClick() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      if (now - lastRatchetTime < 0.085) return;
      lastRatchetTime = now;

      const osc = ac.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.028);

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    }

    function playAlignEnterChime() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    function playPortalIgnite() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const freqs = [523.25, 659.25, 783.99, 1046.5];
      freqs.forEach((f, idx) => {
        const osc = ac.createOscillator();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now + idx * 0.055);
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0.001, now + idx * 0.055);
        gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.055 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.55);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.58);
      });
    }

    function playTideWarning() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(76, now + 0.55);

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.65);
    }

    function playWarpChime() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      [659.25, 987.77, 1318.5].forEach((f, idx) => {
        const osc = ac.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + idx * 0.04);
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0.07, now + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.28);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.3);
      });
    }

    return {
      unlock: ensureContext,
      playFrictionWhoosh,
      playRatchetClick,
      playAlignEnterChime,
      playPortalIgnite,
      playTideWarning,
      playWarpChime,
    };
  })();

  const keys = new Set();

  const pointer = {
    down: false,
    button: 0,
    x: 0,
    y: 0,
    lastAngle: null,
    dragged: false,
    angularDelta: 0,
  };

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("mousedown", (e) => {
    AudioEngine.unlock();
    const pos = getCanvasCoords(e);
    pointer.down = true;
    pointer.button = e.button;
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.dragged = false;
    pointer.angularDelta = 0;
    const activeRig = getActiveRig();
    if (activeRig) {
      pointer.lastAngle = Math.atan2(pos.y - activeRig.y, pos.x - activeRig.x);
    } else {
      pointer.lastAngle = null;
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (!pointer.down) return;
    const pos = getCanvasCoords(e);
    const moveDist = Math.hypot(pos.x - pointer.x, pos.y - pointer.y);
    pointer.x = pos.x;
    pointer.y = pos.y;
    if (moveDist > 2.5) {
      pointer.dragged = true;
    }
    const activeRig = getActiveRig();
    if (activeRig && pointer.lastAngle !== null) {
      const nextAngle = Math.atan2(pos.y - activeRig.y, pos.x - activeRig.x);
      let delta = nextAngle - pointer.lastAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      pointer.angularDelta += delta;
      pointer.lastAngle = nextAngle;
    }
  });

  window.addEventListener("mouseup", () => {
    pointer.down = false;
    pointer.lastAngle = null;
    pointer.dragged = false;
    pointer.angularDelta = 0;
  });

  const siltRipples = [];
  const dustPuffs = [];
  const brineTrail = [];
  const splashParticles = [];
  const skyPortals = [];
  const starlightParticles = [];
  const kelpFronds = [];
  const planktonMotes = [];
  let rippleSpawnCooldown = 0;
  let dustSpawnCooldown = 0;
  let trailSpawnCooldown = 0;

  const cameraShake = {
    intensity: 0,
    x: 0,
    y: 0,
  };

  const player = {
    x: 112,
    y: 300,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    radius: 17,
    facing: 0,
    accel: 1450,
    maxSpeed: 280,
    walkPhase: 0,
    braced: false,
    impactSquash: 0,
    stretchX: 1,
    stretchY: 1,
  };

  const TIDE_HAZARD_THRESHOLD = 0.65;

  const coveWalls = [];
  const seaStacks = [];
  const rockBumpers = [];
  const eddyZones = [];
  const sandbars = [];
  const whirlpools = [];
  const rigs = [];

  function createRig(
    id,
    x,
    y,
    name,
    starOffsets,
    edges,
    initialMaskAngle,
    targetAngle,
    linkedRigId = null,
    warpTo = null
  ) {
    const cutouts = starOffsets.map((s) => {
      const starAngle = Math.atan2(s.dy, s.dx);
      return {
        angle: starAngle - targetAngle,
        dist: Math.hypot(s.dx, s.dy),
        r: (s.r || 4.5) + 6.5,
      };
    });
    return {
      id,
      x,
      y,
      name,
      radius: 54,
      interactRadius: 88,
      stars: starOffsets.map((s) => ({
        dx: s.dx,
        dy: s.dy,
        r: s.r || 4.2,
      })),
      edges,
      maskAngle: initialMaskAngle,
      targetAngle,
      cutoutAngles: cutouts.map((c) => c.angle),
      cutouts,
      linkedRigId,
      warpTo,
      aligned: false,
      lockProgress: 0,
      portalPulse: 0,
    };
  }

  const levels = [
    {
      name: "Lantern Tidepool",
      parTime: 18,
      playerStart: { x: 185, y: 318 },
      tidePeriod: 32,
      walls: [
        { x: 0, y: 0, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: CANVAS_HEIGHT - 24, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: CANVAS_WIDTH - 24, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
      ],
      seaStacks: [
        { x: 320, y: 165, radius: 34, restitution: 0.42, kind: "seastack" },
        { x: 760, y: 445, radius: 34, restitution: 0.42, kind: "seastack" },
      ],
      rockBumpers: [
        { x: 560, y: 214, radius: 21, restitution: 0.82, kind: "bumper" },
        { x: 560, y: 416, radius: 21, restitution: 0.82, kind: "bumper" },
      ],
      eddyZones: [
        { x: 268, y: 266, w: 175, h: 100, fx: 165, fy: 0, label: "Gentle Surge" },
      ],
      sandbars: [],
      whirlpools: [],
      rigs: () => [
        createRig(
          "tut-rig",
          560,
          316,
          "Vesper Star",
          [
            { dx: 30, dy: -6, r: 4.6 },
            { dx: -14, dy: 28, r: 4.4 },
            { dx: -24, dy: -18, r: 4.6 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          1.45,
          0.15
        ),
      ],
    },
    {
      name: "Crescent Shallows",
      parTime: 28,
      playerStart: { x: 112, y: 312 },
      tidePeriod: 28,
      walls: [
        { x: 0, y: 0, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: CANVAS_HEIGHT - 24, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: CANVAS_WIDTH - 24, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: 446, y: 58, w: 48, h: 146, kind: "cliff" },
        { x: 446, y: 404, w: 48, h: 172, kind: "cliff" },
      ],
      seaStacks: [
        { x: 138, y: 146, radius: 32, restitution: 0.42, kind: "seastack" },
        { x: 340, y: 472, radius: 28, restitution: 0.42, kind: "seastack" },
        { x: 615, y: 140, radius: 30, restitution: 0.42, kind: "seastack" },
        { x: 825, y: 462, radius: 34, restitution: 0.42, kind: "seastack" },
      ],
      rockBumpers: [
        { x: 258, y: 204, radius: 20, restitution: 0.82, kind: "bumper" },
        { x: 258, y: 412, radius: 20, restitution: 0.82, kind: "bumper" },
        { x: 694, y: 212, radius: 21, restitution: 0.82, kind: "bumper" },
        { x: 694, y: 402, radius: 21, restitution: 0.82, kind: "bumper" },
      ],
      eddyZones: [
        { x: 396, y: 242, w: 150, h: 122, fx: -310, fy: 0, label: "Ebb Channel" },
        { x: 190, y: 80, w: 210, h: 64, fx: 230, fy: 38, label: "North Drift" },
        { x: 540, y: 472, w: 215, h: 64, fx: -230, fy: -32, label: "South Undertow" },
      ],
      sandbars: [
        { x: 448, y: 204, w: 44, h: 98, tideThreshold: 0.65, label: "Channel Sandbar" },
      ],
      whirlpools: [
        { x: 470, y: 352, radius: 34, auraRadius: 68, spin: 0, dir: 1, tideThreshold: 0.65 },
      ],
      rigs: () => [
        createRig(
          "west-rig",
          258,
          308,
          "Lyra Tide",
          [
            { dx: 30, dy: -8, r: 4.5 },
            { dx: -12, dy: 28, r: 4.2 },
            { dx: -26, dy: -16, r: 4.8 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          1.35,
          0.25,
          null,
          { x: 572, y: 308, label: "East Shallows" }
        ),
        createRig(
          "east-rig",
          694,
          308,
          "Pelagia Crown",
          [
            { dx: 0, dy: -31, r: 4.8 },
            { dx: 29, dy: 12, r: 4.2 },
            { dx: -24, dy: 20, r: 4.5 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          -1.1,
          0.85
        ),
      ],
    },
    {
      name: "Twin Astrolabes",
      parTime: 36,
      playerStart: { x: 112, y: 316 },
      tidePeriod: 26,
      walls: [
        { x: 0, y: 0, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: CANVAS_HEIGHT - 24, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: CANVAS_WIDTH - 24, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: 454, y: 58, w: 46, h: 152, kind: "cliff" },
        { x: 454, y: 400, w: 46, h: 176, kind: "cliff" },
      ],
      seaStacks: [
        { x: 144, y: 146, radius: 30, restitution: 0.42, kind: "seastack" },
        { x: 144, y: 476, radius: 30, restitution: 0.42, kind: "seastack" },
        { x: 818, y: 146, radius: 30, restitution: 0.42, kind: "seastack" },
        { x: 818, y: 476, radius: 30, restitution: 0.42, kind: "seastack" },
      ],
      rockBumpers: [
        { x: 266, y: 210, radius: 20, restitution: 0.85, kind: "bumper" },
        { x: 266, y: 418, radius: 20, restitution: 0.85, kind: "bumper" },
        { x: 690, y: 210, radius: 20, restitution: 0.85, kind: "bumper" },
        { x: 690, y: 418, radius: 20, restitution: 0.85, kind: "bumper" },
      ],
      eddyZones: [
        { x: 398, y: 240, w: 158, h: 128, fx: 325, fy: 0, label: "Twin Surge" },
        { x: 560, y: 92, w: 200, h: 66, fx: -250, fy: 45, label: "Return Current" },
      ],
      sandbars: [
        { x: 456, y: 210, w: 42, h: 96, tideThreshold: 0.65, label: "Twin Sandbar" },
      ],
      whirlpools: [
        { x: 477, y: 356, radius: 34, auraRadius: 68, spin: 0, dir: -1, tideThreshold: 0.65 },
      ],
      rigs: () => [
        createRig(
          "twin-west",
          266,
          314,
          "Castor Dial",
          [
            { dx: 30, dy: 0, r: 4.5 },
            { dx: -15, dy: 26, r: 4.5 },
            { dx: -15, dy: -26, r: 4.5 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          -1.4,
          0.35,
          "twin-east",
          { x: 566, y: 314, label: "Pollux Pool" }
        ),
        createRig(
          "twin-east",
          690,
          314,
          "Pollux Dial",
          [
            { dx: 0, dy: -30, r: 4.5 },
            { dx: 26, dy: 16, r: 4.5 },
            { dx: -26, dy: 16, r: 4.5 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          1.75,
          -0.45,
          "twin-west"
        ),
      ],
    },
    {
      name: "Eddy Labyrinth",
      parTime: 48,
      playerStart: { x: 96, y: 314 },
      tidePeriod: 24,
      walls: [
        { x: 0, y: 0, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: CANVAS_HEIGHT - 24, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: CANVAS_WIDTH - 24, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: 312, y: 58, w: 42, h: 146, kind: "cliff" },
        { x: 312, y: 400, w: 42, h: 176, kind: "cliff" },
        { x: 608, y: 58, w: 42, h: 146, kind: "cliff" },
        { x: 608, y: 400, w: 42, h: 176, kind: "cliff" },
      ],
      seaStacks: [
        { x: 108, y: 136, radius: 28, restitution: 0.42, kind: "seastack" },
        { x: 112, y: 478, radius: 28, restitution: 0.42, kind: "seastack" },
        { x: 480, y: 128, radius: 26, restitution: 0.42, kind: "seastack" },
        { x: 842, y: 140, radius: 30, restitution: 0.42, kind: "seastack" },
        { x: 842, y: 474, radius: 30, restitution: 0.42, kind: "seastack" },
      ],
      rockBumpers: [
        { x: 188, y: 210, radius: 19, restitution: 0.84, kind: "bumper" },
        { x: 188, y: 416, radius: 19, restitution: 0.84, kind: "bumper" },
        { x: 480, y: 218, radius: 19, restitution: 0.84, kind: "bumper" },
        { x: 480, y: 420, radius: 19, restitution: 0.84, kind: "bumper" },
        { x: 778, y: 210, radius: 19, restitution: 0.84, kind: "bumper" },
        { x: 778, y: 416, radius: 19, restitution: 0.84, kind: "bumper" },
      ],
      eddyZones: [
        { x: 274, y: 242, w: 124, h: 122, fx: -340, fy: 0, label: "West Ebb" },
        { x: 568, y: 242, w: 124, h: 122, fx: 340, fy: 0, label: "East Surge" },
      ],
      sandbars: [
        { x: 314, y: 204, w: 38, h: 98, tideThreshold: 0.54, label: "West Sandbar" },
        { x: 610, y: 302, w: 38, h: 98, tideThreshold: 0.72, label: "East Sandbar" },
      ],
      whirlpools: [
        { x: 333, y: 352, radius: 32, auraRadius: 62, spin: 0, dir: 1, tideThreshold: 0.54 },
        { x: 629, y: 252, radius: 32, auraRadius: 62, spin: 0, dir: -1, tideThreshold: 0.72 },
      ],
      rigs: () => [
        createRig(
          "obs-west",
          188,
          312,
          "Orion Basin",
          [
            { dx: 30, dy: 0, r: 4.5 },
            { dx: -15, dy: 26, r: 4.4 },
            { dx: -15, dy: -26, r: 4.4 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          -1.6,
          0.4,
          "obs-mid",
          { x: 416, y: 318, label: "Central Basin" }
        ),
        createRig(
          "obs-mid",
          480,
          318,
          "Nautilus Arc",
          [
            { dx: 0, dy: -31, r: 4.6 },
            { dx: 28, dy: 16, r: 4.4 },
            { dx: -28, dy: 16, r: 4.4 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          2.0,
          -0.65,
          "obs-west",
          { x: 704, y: 312, label: "East Spire" }
        ),
        createRig(
          "obs-east",
          778,
          312,
          "Aurelia Spire",
          [
            { dx: 27, dy: -16, r: 4.5 },
            { dx: 0, dy: 30, r: 4.5 },
            { dx: -28, dy: -14, r: 4.5 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          0.95,
          -1.25
        ),
      ],
    },
    {
      name: "Abyssal Observatory",
      parTime: 64,
      playerStart: { x: 94, y: 174 },
      tidePeriod: 22,
      walls: [
        { x: 0, y: 0, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: CANVAS_HEIGHT - 24, w: CANVAS_WIDTH, h: 24, kind: "perimeter" },
        { x: 0, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        { x: CANVAS_WIDTH - 24, y: 0, w: 24, h: CANVAS_HEIGHT, kind: "perimeter" },
        // Quadrant reefs
        { x: 458, y: 58, w: 44, h: 86, kind: "cliff" },
        { x: 458, y: 242, w: 44, h: 120, kind: "cliff" },
        { x: 458, y: 472, w: 44, h: 104, kind: "cliff" },
        { x: 24, y: 286, w: 146, h: 36, kind: "cliff" },
        { x: 790, y: 286, w: 146, h: 36, kind: "cliff" },
      ],
      seaStacks: [
        { x: 356, y: 124, radius: 24, restitution: 0.42, kind: "seastack" },
        { x: 604, y: 124, radius: 24, restitution: 0.42, kind: "seastack" },
        { x: 356, y: 488, radius: 24, restitution: 0.42, kind: "seastack" },
        { x: 604, y: 488, radius: 24, restitution: 0.42, kind: "seastack" },
      ],
      rockBumpers: [
        { x: 246, y: 98, radius: 18, restitution: 0.85, kind: "bumper" },
        { x: 714, y: 98, radius: 18, restitution: 0.85, kind: "bumper" },
        { x: 246, y: 514, radius: 18, restitution: 0.85, kind: "bumper" },
        { x: 714, y: 514, radius: 18, restitution: 0.85, kind: "bumper" },
      ],
      eddyZones: [
        { x: 392, y: 144, w: 176, h: 92, fx: 320, fy: 0, label: "Upper Conduit" },
        { x: 392, y: 368, w: 176, h: 98, fx: -330, fy: 0, label: "Lower Undertow" },
        { x: 204, y: 256, w: 112, h: 94, fx: 0, fy: 280, label: "West Drop" },
        { x: 644, y: 256, w: 112, h: 94, fx: 0, fy: -280, label: "East Lift" },
      ],
      sandbars: [
        { x: 460, y: 144, w: 40, h: 98, tideThreshold: 0.56, label: "North Sandbar" },
        { x: 246, y: 288, w: 92, h: 32, tideThreshold: 0.68, label: "West Shoal" },
      ],
      whirlpools: [
        { x: 480, y: 418, radius: 34, auraRadius: 64, spin: 0, dir: 1, tideThreshold: 0.64 },
        { x: 688, y: 304, radius: 30, auraRadius: 58, spin: 0, dir: -1, tideThreshold: 0.74 },
      ],
      rigs: () => [
        createRig(
          "ab-nw",
          246,
          178,
          "Siren Dial",
          [
            { dx: 29, dy: 0, r: 4.5 },
            { dx: -15, dy: 25, r: 4.3 },
            { dx: -15, dy: -25, r: 4.3 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          1.2,
          -0.3,
          "ab-ne",
          { x: 618, y: 178, label: "Horizon Pool" }
        ),
        createRig(
          "ab-ne",
          714,
          178,
          "Horizon Dial",
          [
            { dx: 0, dy: -29, r: 4.5 },
            { dx: 26, dy: 15, r: 4.3 },
            { dx: -26, dy: 15, r: 4.3 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          -1.5,
          0.55,
          "ab-nw",
          { x: 714, y: 360, label: "Zenith Pool" }
        ),
        createRig(
          "ab-se",
          714,
          432,
          "Zenith Dial",
          [
            { dx: 27, dy: -15, r: 4.5 },
            { dx: -2, dy: 30, r: 4.5 },
            { dx: -27, dy: -14, r: 4.3 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          0.85,
          -1.05,
          "ab-sw",
          { x: 338, y: 432, label: "Trench Pool" }
        ),
        createRig(
          "ab-sw",
          246,
          432,
          "Trench Dial",
          [
            { dx: 25, dy: 18, r: 4.5 },
            { dx: -25, dy: 18, r: 4.3 },
            { dx: 0, dy: -30, r: 4.5 },
          ],
          [
            [0, 1],
            [1, 2],
            [2, 0],
          ],
          -2.1,
          0.2,
          "ab-se"
        ),
      ],
    },
  ];
  const LEVELS = levels;

  function loadLevel(index) {
    const safeIdx = ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const def = LEVELS[safeIdx];
    gameState.levelIndex = safeIdx;
    gameState.mode = "playing";
    gameState.tideTimer = 0;
    gameState.tideLevel = 0;
    gameState.tideReceding = true;
    gameState.tidePeriod = def.tidePeriod;
    gameState.portalsOpened = 0;
    gameState.roomTimer = 0;
    gameState.softLocked = false;
    gameState.softLockTimer = 0;

    coveWalls.splice(0, coveWalls.length, ...def.walls.map((w) => ({ ...w })));
    seaStacks.splice(0, seaStacks.length, ...def.seaStacks.map((s) => ({ ...s })));
    rockBumpers.splice(0, rockBumpers.length, ...def.rockBumpers.map((b) => ({ ...b })));
    eddyZones.splice(0, eddyZones.length, ...def.eddyZones.map((z) => ({ ...z })));
    sandbars.splice(0, sandbars.length, ...def.sandbars.map((sb) => ({ ...sb })));
    whirlpools.splice(0, whirlpools.length, ...def.whirlpools.map((wp) => ({ ...wp })));
    rigs.splice(0, rigs.length, ...def.rigs());
    gameState.totalPortals = rigs.length;

    player.x = def.playerStart.x;
    player.y = def.playerStart.y;
    player.vx = 0;
    player.vy = 0;
    player.ax = 0;
    player.ay = 0;
    player.facing = 0;
    player.braced = false;
    player.impactSquash = 0;
    player.stretchX = 1;
    player.stretchY = 1;

    siltRipples.length = 0;
    dustPuffs.length = 0;
    brineTrail.length = 0;
    splashParticles.length = 0;
    skyPortals.length = 0;
    starlightParticles.length = 0;
    initAmbientDetails();
  }

  function initAmbientDetails() {
    kelpFronds.length = 0;
    planktonMotes.length = 0;

    for (const stack of seaStacks) {
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        kelpFronds.push({
          x: stack.x + Math.cos(ang) * (stack.radius - 2),
          y: stack.y + Math.sin(ang) * (stack.radius - 2),
          baseAngle: ang,
          length: 16 + (i % 2) * 8,
          phase: i * 1.3 + stack.x * 0.02,
        });
      }
    }

    for (const wall of coveWalls) {
      if (wall.kind === "perimeter") continue;
      for (let i = 0; i < 3; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        kelpFronds.push({
          x: side < 0 ? wall.x : wall.x + wall.w,
          y: wall.y + ((i + 0.5) / 3) * wall.h,
          baseAngle: side < 0 ? Math.PI : 0,
          length: 15 + (i % 2) * 6,
          phase: wall.x * 0.03 + i * 1.7,
        });
      }
    }

    for (let i = 0; i < 38; i++) {
      planktonMotes.push({
        x: 34 + Math.random() * (CANVAS_WIDTH - 68),
        y: 58 + Math.random() * (CANVAS_HEIGHT - 92),
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 14,
        r: 1.1 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        hue: i % 3 === 0 ? "mint" : "cyan",
      });
    }
  }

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
    AudioEngine.playFrictionWhoosh(gameState.frictionMode);
  }

  window.addEventListener("keydown", (e) => {
    AudioEngine.unlock();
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
    if (!e.repeat && code === "KeyM") {
      gameState.muted = !gameState.muted;
    }
    if (!e.repeat && code === "KeyR") {
      loadLevel(gameState.levelIndex);
    }
    if (!e.repeat && code === "KeyF" && gameState.mode === "playing") {
      const warpPortal = getActiveWarpPortal();
      if (warpPortal) {
        triggerPortalWarp(warpPortal);
      }
    }
    if (
      !e.repeat &&
      (code === "KeyN" || code === "Enter") &&
      (gameState.mode === "levelClear" || gameState.mode === "victory")
    ) {
      if (gameState.mode === "levelClear") {
        loadLevel(gameState.levelIndex + 1);
      } else {
        loadLevel(0);
      }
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

  function getEddyForceAt(x, y) {
    let fx = 0;
    let fy = 0;
    const tideFactor = 0.55 + gameState.tideLevel * 0.75;
    for (const zone of eddyZones) {
      if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) {
        fx += zone.fx * tideFactor;
        fy += zone.fy * tideFactor;
      }
    }
    return { fx, fy };
  }

  function updatePlayer(dt) {
    const { ix, iy, moving } = getMovementInput();
    const profile = FRICTION_PROFILES[gameState.frictionMode];

    player.ax = ix * profile.accel;
    player.ay = iy * profile.accel;

    const eddyForce = getEddyForceAt(player.x, player.y);
    const eddyScale = gameState.frictionMode === "zero" ? 1.35 : 0.75;
    player.ax += eddyForce.fx * eddyScale;
    player.ay += eddyForce.fy * eddyScale;

    for (const wp of whirlpools) {
      if (isHazardActive(wp)) {
        const dx = player.x - wp.x;
        const dy = player.y - wp.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < wp.auraRadius + player.radius) {
          const nx = dx / dist;
          const ny = dy / dist;
          const tx = -ny * wp.dir;
          const ty = nx * wp.dir;
          const proximity = 1 - dist / (wp.auraRadius + player.radius);
          player.ax += nx * 720 * proximity + tx * 340 * proximity;
          player.ay += ny * 720 * proximity + ty * 340 * proximity;
        }
      }
    }

    player.vx += player.ax * dt;
    player.vy += player.ay * dt;

    // Exponential velocity damping: strong grip in "high", near-zero brine glide in "zero"
    const damping = Math.exp(-profile.damping * dt);
    player.vx *= damping;
    player.vy *= damping;

    if (
      !moving &&
      eddyForce.fx === 0 &&
      eddyForce.fy === 0 &&
      gameState.frictionMode === "high" &&
      Math.hypot(player.vx, player.vy) < 4
    ) {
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

    resolveCollisions();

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

  function spawnSplash(x, y, nx, ny, impactSpeed) {
    const count = Math.min(14, Math.max(4, Math.floor(impactSpeed / 26)));
    const baseAngle = Math.atan2(ny, nx);
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * 1.9;
      const spd = 45 + Math.random() * Math.min(165, impactSpeed * 0.65);
      splashParticles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 1.8 + Math.random() * 2.4,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.22,
        isCyan: gameState.frictionMode === "zero",
      });
    }
  }

  function applyCollisionImpulse(nx, ny, restitution, contactX, contactY) {
    const vn = player.vx * nx + player.vy * ny;
    if (vn < 0) {
      const impactSpeed = -vn;
      const effectiveRestitution =
        gameState.frictionMode === "zero"
          ? Math.max(restitution, 0.58)
          : restitution * 0.35;
      player.vx -= (1 + effectiveRestitution) * vn * nx;
      player.vy -= (1 + effectiveRestitution) * vn * ny;

      if (impactSpeed > 65) {
        spawnSplash(contactX, contactY, nx, ny, impactSpeed);
        player.impactSquash = Math.min(0.28, impactSpeed / 560);
        if (gameState.frictionMode === "zero" && impactSpeed > 125) {
          cameraShake.intensity = Math.min(
            9,
            Math.max(cameraShake.intensity, (impactSpeed - 100) * 0.032)
          );
        }
      }
      return impactSpeed;
    }
    return 0;
  }

  function resolveCircleVsAABB(box, restitution = 0.35) {
    const closestX = Math.max(box.x, Math.min(player.x, box.x + box.w));
    const closestY = Math.max(box.y, Math.min(player.y, box.y + box.h));
    const dx = player.x - closestX;
    const dy = player.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= player.radius * player.radius) return 0;

    let nx = 0;
    let ny = 0;
    let penetration = 0;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      nx = dx / dist;
      ny = dy / dist;
      penetration = player.radius - dist;
    } else {
      // Center is inside AABB: push out along nearest edge
      const left = player.x - box.x;
      const right = box.x + box.w - player.x;
      const top = player.y - box.y;
      const bottom = box.y + box.h - player.y;
      const minEdge = Math.min(left, right, top, bottom);
      if (minEdge === left) {
        nx = -1;
        penetration = left + player.radius;
      } else if (minEdge === right) {
        nx = 1;
        penetration = right + player.radius;
      } else if (minEdge === top) {
        ny = -1;
        penetration = top + player.radius;
      } else {
        ny = 1;
        penetration = bottom + player.radius;
      }
    }

    player.x += nx * penetration;
    player.y += ny * penetration;
    player.braced = true;
    const contactX = player.x - nx * player.radius;
    const contactY = player.y - ny * player.radius;
    return applyCollisionImpulse(nx, ny, restitution, contactX, contactY);
  }

  function resolveCircleVsCircle(obstacle) {
    const dx = player.x - obstacle.x;
    const dy = player.y - obstacle.y;
    const minDist = player.radius + obstacle.radius;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist) return 0;

    const dist = Math.sqrt(distSq) || 0.001;
    const nx = dx / dist;
    const ny = dy / dist;
    const penetration = minDist - dist;

    player.x += nx * penetration;
    player.y += ny * penetration;
    player.braced = true;
    const contactX = obstacle.x + nx * obstacle.radius;
    const contactY = obstacle.y + ny * obstacle.radius;
    return applyCollisionImpulse(nx, ny, obstacle.restitution ?? 0.5, contactX, contactY);
  }

  function isNearAABB(box, margin) {
    const closestX = Math.max(box.x, Math.min(player.x, box.x + box.w));
    const closestY = Math.max(box.y, Math.min(player.y, box.y + box.h));
    const dx = player.x - closestX;
    const dy = player.y - closestY;
    const r = player.radius + margin;
    return dx * dx + dy * dy <= r * r;
  }

  function isNearCircle(obstacle, margin) {
    const dx = player.x - obstacle.x;
    const dy = player.y - obstacle.y;
    const r = player.radius + obstacle.radius + margin;
    return dx * dx + dy * dy <= r * r;
  }

  function isHazardActive(hazard) {
    const thresh = hazard.tideThreshold ?? TIDE_HAZARD_THRESHOLD;
    return gameState.tideLevel >= thresh;
  }

  function areTideHazardsActive() {
    for (const bar of sandbars) {
      if (isHazardActive(bar)) return true;
    }
    for (const wp of whirlpools) {
      if (isHazardActive(wp)) return true;
    }
    return false;
  }

  function resolveCollisions() {
    player.braced = false;

    for (let iter = 0; iter < 3; iter++) {
      for (const wall of coveWalls) {
        resolveCircleVsAABB(wall, 0.38);
      }
      for (const stack of seaStacks) {
        resolveCircleVsCircle(stack);
      }
      for (const bumper of rockBumpers) {
        resolveCircleVsCircle(bumper);
      }
      for (const bar of sandbars) {
        if (isHazardActive(bar)) {
          resolveCircleVsAABB(bar, 0.25);
        }
      }
      for (const wp of whirlpools) {
        if (isHazardActive(wp)) {
          resolveCircleVsCircle({
            x: wp.x,
            y: wp.y,
            radius: wp.radius,
            restitution: 0.92,
          });
        }
      }
    }

    if (!player.braced) {
      const braceMargin = 3.5;
      for (const wall of coveWalls) {
        if (isNearAABB(wall, braceMargin)) {
          player.braced = true;
          break;
        }
      }
      if (!player.braced) {
        for (const stack of seaStacks) {
          if (isNearCircle(stack, braceMargin)) {
            player.braced = true;
            break;
          }
        }
      }
      if (!player.braced) {
        for (const bumper of rockBumpers) {
          if (isNearCircle(bumper, braceMargin)) {
            player.braced = true;
            break;
          }
        }
      }
    }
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

    for (let i = splashParticles.length - 1; i >= 0; i--) {
      const sp = splashParticles[i];
      sp.life += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= Math.exp(-3.5 * dt);
      sp.vy *= Math.exp(-3.5 * dt);
      if (sp.life >= sp.maxLife) splashParticles.splice(i, 1);
    }

    // Velocity-based squash-and-stretch + impact squash recovery
    const speedRatio = Math.min(1, speed / 390);
    const velStretch = speedRatio * 0.22;
    player.impactSquash = Math.max(0, player.impactSquash - dt * 1.8);
    const targetStretchX = 1 + velStretch - player.impactSquash * 0.65;
    const targetStretchY = 1 - velStretch * 0.5 + player.impactSquash * 0.55;
    const smooth = Math.min(1, dt * 14);
    player.stretchX += (targetStretchX - player.stretchX) * smooth;
    player.stretchY += (targetStretchY - player.stretchY) * smooth;

    // Decay screen shake smoothly
    if (cameraShake.intensity > 0.05) {
      cameraShake.x = (Math.random() * 2 - 1) * cameraShake.intensity;
      cameraShake.y = (Math.random() * 2 - 1) * cameraShake.intensity;
      cameraShake.intensity *= Math.exp(-12 * dt);
    } else {
      cameraShake.intensity = 0;
      cameraShake.x = 0;
      cameraShake.y = 0;
    }
  }

  const ALIGN_TOLERANCE = 0.22;
  const LOCK_DURATION = 0.4;

  function normalizeAngleDiff(a, b) {
    let diff = a - b;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function isRigWithinTolerance(rig) {
    return Math.abs(normalizeAngleDiff(rig.maskAngle, rig.targetAngle)) <= ALIGN_TOLERANCE;
  }

  function getActiveRig() {
    let closest = null;
    let bestDist = Infinity;
    for (const rig of rigs) {
      const dist = Math.hypot(player.x - rig.x, player.y - rig.y);
      if (dist <= rig.interactRadius + player.radius * 0.4 && dist < bestDist) {
        bestDist = dist;
        closest = rig;
      }
    }
    return closest;
  }

  function updateRigs(dt) {
    const activeRig = getActiveRig();
    if (activeRig && !activeRig.aligned) {
      let spinInput = 0;
      if (keys.has("KeyE")) spinInput += 1;
      if (keys.has("KeyQ")) spinInput -= 1;

      const wheelSpeed = 2.05; // rad/s
      let spinDelta = spinInput * wheelSpeed * dt;

      if (pointer.down) {
        if (pointer.dragged && Math.abs(pointer.angularDelta) > 1e-4) {
          spinDelta += pointer.angularDelta;
          pointer.angularDelta = 0;
        } else if (!pointer.dragged) {
          const dir = pointer.button === 2 ? 1 : -1;
          spinDelta += dir * wheelSpeed * dt;
        }
      }

      if (spinDelta !== 0) {
        AudioEngine.playRatchetClick();
        let appliedSpin = 0;
        if (gameState.frictionMode === "high") {
          appliedSpin = spinDelta;
          activeRig.maskAngle += appliedSpin;
          player.vx *= Math.exp(-14 * dt);
          player.vy *= Math.exp(-14 * dt);
        } else if (player.braced) {
          appliedSpin = spinDelta * 0.92;
          activeRig.maskAngle += appliedSpin;
        } else {
          appliedSpin = spinDelta * 0.42;
          activeRig.maskAngle += appliedSpin;

          const dx = player.x - activeRig.x;
          const dy = player.y - activeRig.y;
          const dist = Math.hypot(dx, dy) || 1;
          const rx = dx / dist;
          const ry = dy / dist;
          const tx = -ry;
          const ty = rx;

          const recoilStrength = Math.abs(spinDelta) * 145;
          const spinSign = Math.sign(spinDelta);
          player.vx += (-tx * spinSign * recoilStrength) + rx * recoilStrength * 0.28;
          player.vy += (-ty * spinSign * recoilStrength) + ry * recoilStrength * 0.28;
        }

        // Tethered counter-rotation: paired rig rotates in reverse at half speed
        if (activeRig.linkedRigId && appliedSpin !== 0) {
          const linkedRig = rigs.find((r) => r.id === activeRig.linkedRigId);
          if (linkedRig && !linkedRig.aligned) {
            linkedRig.maskAngle -= appliedSpin * 0.5;
          }
        }
      }
    } else {
      pointer.angularDelta = 0;
    }

    for (const rig of rigs) {
      if (rig.aligned) {
        rig.lockProgress = LOCK_DURATION;
        continue;
      }
      if (isRigWithinTolerance(rig)) {
        if (rig.lockProgress === 0) {
          AudioEngine.playAlignEnterChime();
        }
        rig.lockProgress = Math.min(LOCK_DURATION, rig.lockProgress + dt);
        if (rig.lockProgress >= LOCK_DURATION) {
          rig.maskAngle = rig.targetAngle;
          rig.aligned = true;
          igniteSkyPortal(rig);
          AudioEngine.playPortalIgnite();
          cameraShake.intensity = Math.max(cameraShake.intensity, 4.8);
          spawnSplash(rig.x, rig.y, 0, -1, 180);
        }
      } else {
        rig.lockProgress = Math.max(0, rig.lockProgress - dt * 1.4);
      }
    }
  }

  function igniteSkyPortal(rig) {
    gameState.portalsOpened += 1;
    skyPortals.push({
      x: rig.x,
      y: rig.y,
      radius: rig.radius * 0.85,
      age: 0,
      spin: 0,
      name: rig.name,
      warpTo: rig.warpTo ? { ...rig.warpTo } : null,
    });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const spd = 45 + Math.random() * 90;
      starlightParticles.push({
        x: rig.x + Math.cos(a) * 14,
        y: rig.y + Math.sin(a) * 14,
        vx: Math.cos(a) * spd * 0.55,
        vy: -30 - Math.random() * 85,
        size: 1.8 + Math.random() * 2.4,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.7,
        hue: i % 2 === 0 ? "gold" : "cyan",
      });
    }

    if (gameState.portalsOpened >= rigs.length) {
      gameState.mode =
        gameState.levelIndex < LEVELS.length - 1 ? "levelClear" : "victory";
    }
  }

  let warpCooldown = 0;

  function getActiveWarpPortal() {
    if (warpCooldown > 0) return null;
    for (const portal of skyPortals) {
      if (!portal.warpTo) continue;
      const dist = Math.hypot(player.x - portal.x, player.y - portal.y);
      if (dist <= portal.radius + player.radius * 0.85) {
        return portal;
      }
    }
    return null;
  }

  function triggerPortalWarp(portal) {
    if (!portal || !portal.warpTo) return;
    AudioEngine.playWarpChime();
    spawnSplash(player.x, player.y, 0, -1, 160);
    player.x = portal.warpTo.x;
    player.y = portal.warpTo.y;
    player.vx *= 0.25;
    player.vy *= 0.25;
    warpCooldown = 0.45;
    cameraShake.intensity = Math.max(cameraShake.intensity, 3.2);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      starlightParticles.push({
        x: player.x + Math.cos(a) * 8,
        y: player.y + Math.sin(a) * 8,
        vx: Math.cos(a) * (40 + Math.random() * 65),
        vy: Math.sin(a) * (40 + Math.random() * 65),
        size: 2.2,
        life: 0,
        maxLife: 0.55,
        hue: i % 2 === 0 ? "cyan" : "gold",
      });
    }
  }

  function updateSkyPortals(dt) {
    if (warpCooldown > 0) warpCooldown = Math.max(0, warpCooldown - dt);
    for (const portal of skyPortals) {
      portal.age += dt;
      portal.spin += dt * 1.8;
      if (Math.random() < dt * 26) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 6 + Math.random() * portal.radius * 0.85;
        starlightParticles.push({
          x: portal.x + Math.cos(angle) * dist,
          y: portal.y + Math.sin(angle) * dist * 0.55,
          vx: Math.cos(angle + 1.2) * 24,
          vy: -36 - Math.random() * 54,
          size: 1.4 + Math.random() * 2,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.65,
          hue: Math.random() < 0.55 ? "gold" : "violet",
        });
      }
    }

    for (let i = starlightParticles.length - 1; i >= 0; i--) {
      const p = starlightParticles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-1.5 * dt);
      if (p.life >= p.maxLife) starlightParticles.splice(i, 1);
    }
  }

  function getTimeUntilSeal(threshold = TIDE_HAZARD_THRESHOLD) {
    const phase = (gameState.tideTimer / gameState.tidePeriod) * Math.PI * 2;
    const sealPhase = Math.acos(1 - 2 * threshold);
    if (phase >= sealPhase || gameState.tideLevel >= threshold) {
      return 0;
    }
    const secondsPerRad = gameState.tidePeriod / (Math.PI * 2);
    return (sealPhase - phase) * secondsPerRad;
  }

  function updateTideCycle(dt) {
    gameState.tideTimer = (gameState.tideTimer + dt) % gameState.tidePeriod;
    const phase = (gameState.tideTimer / gameState.tidePeriod) * Math.PI * 2;
    // 0.0 = high tide, 1.0 = full receding low tide
    gameState.tideLevel = 0.5 - 0.5 * Math.cos(phase);
    gameState.tideReceding = Math.sin(phase) >= 0;

    const untilSeal = getTimeUntilSeal(TIDE_HAZARD_THRESHOLD);
    const prevWarn = gameState.sealWarningActive;
    gameState.sealWarningActive = untilSeal > 0 && untilSeal <= 3.0;
    gameState.sealCountdown = untilSeal;
    if (!prevWarn && gameState.sealWarningActive && gameState.mode === "playing") {
      AudioEngine.playTideWarning();
    }

    const wpSpinSpeed = areTideHazardsActive()
      ? 5.2
      : gameState.sealWarningActive
      ? 3.2
      : 1.4;
    for (const wp of whirlpools) {
      wp.spin += dt * wpSpinSpeed * wp.dir;
    }
  }

  let softLockCheckTimer = 0;

  function isCellWalkable(px, py) {
    const pad = player.radius * 0.72;
    for (const wall of coveWalls) {
      if (
        px + pad > wall.x &&
        px - pad < wall.x + wall.w &&
        py + pad > wall.y &&
        py - pad < wall.y + wall.h
      ) {
        return false;
      }
    }
    for (const stack of seaStacks) {
      if (Math.hypot(px - stack.x, py - stack.y) < stack.radius + pad) {
        return false;
      }
    }
    for (const bumper of rockBumpers) {
      if (Math.hypot(px - bumper.x, py - bumper.y) < bumper.radius + pad) {
        return false;
      }
    }
    for (const bar of sandbars) {
      if (
        isHazardActive(bar) &&
        px + pad > bar.x &&
        px - pad < bar.x + bar.w &&
        py + pad > bar.y &&
        py - pad < bar.y + bar.h
      ) {
        return false;
      }
    }
    for (const wp of whirlpools) {
      if (
        isHazardActive(wp) &&
        Math.hypot(px - wp.x, py - wp.y) < wp.radius + pad
      ) {
        return false;
      }
    }
    return true;
  }

  function evaluateSoftLock(dt) {
    if (gameState.mode !== "playing") {
      gameState.softLocked = false;
      gameState.softLockTimer = 0;
      return;
    }

    const unaligned = rigs.filter((r) => !r.aligned);
    if (unaligned.length === 0) {
      gameState.softLocked = false;
      gameState.softLockTimer = 0;
      return;
    }

    softLockCheckTimer -= dt;
    if (softLockCheckTimer > 0) {
      if (gameState.softLocked) gameState.softLockTimer += dt;
      return;
    }
    softLockCheckTimer = 0.25;

    const CELL = 24;
    const COLS = Math.floor(CANVAS_WIDTH / CELL);
    const ROWS = Math.floor(CANVAS_HEIGHT / CELL);
    const visited = new Uint8Array(COLS * ROWS);

    const startCol = Math.max(0, Math.min(COLS - 1, Math.floor(player.x / CELL)));
    const startRow = Math.max(0, Math.min(ROWS - 1, Math.floor(player.y / CELL)));
    const queue = [startRow * COLS + startCol];
    visited[queue[0]] = 1;

    let head = 0;
    let canReachAnyUnaligned = false;

    while (head < queue.length) {
      const idx = queue[head++];
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const wx = col * CELL + CELL * 0.5;
      const wy = row * CELL + CELL * 0.5;

      for (const rig of unaligned) {
        if (Math.hypot(wx - rig.x, wy - rig.y) <= rig.interactRadius) {
          canReachAnyUnaligned = true;
          break;
        }
      }
      if (canReachAnyUnaligned) break;

      // Follow open Sky Portal warp conduits
      for (const portal of skyPortals) {
        if (!portal.warpTo) continue;
        if (Math.hypot(wx - portal.x, wy - portal.y) <= portal.radius + CELL) {
          const dCol = Math.max(0, Math.min(COLS - 1, Math.floor(portal.warpTo.x / CELL)));
          const dRow = Math.max(0, Math.min(ROWS - 1, Math.floor(portal.warpTo.y / CELL)));
          const dIdx = dRow * COLS + dCol;
          if (!visited[dIdx]) {
            visited[dIdx] = 1;
            queue.push(dIdx);
          }
        }
      }

      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dc, dr] of dirs) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
        const nIdx = nr * COLS + nc;
        if (visited[nIdx]) continue;
        const nwx = nc * CELL + CELL * 0.5;
        const nwy = nr * CELL + CELL * 0.5;
        if (isCellWalkable(nwx, nwy)) {
          visited[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }

    if (!canReachAnyUnaligned) {
      gameState.softLocked = true;
      gameState.softLockTimer += 0.25;
    } else {
      gameState.softLocked = false;
      gameState.softLockTimer = 0;
    }
  }

  function updateAmbientDetails(dt) {
    for (const m of planktonMotes) {
      const eddy = getEddyForceAt(m.x, m.y);
      m.x += (m.vx + eddy.fx * 0.09) * dt;
      m.y += (m.vy + eddy.fy * 0.09) * dt;
      if (m.x < 28) m.x = CANVAS_WIDTH - 28;
      if (m.x > CANVAS_WIDTH - 28) m.x = 28;
      if (m.y < 52) m.y = CANVAS_HEIGHT - 28;
      if (m.y > CANVAS_HEIGHT - 28) m.y = 52;
    }
  }

  function update(dt) {
    gameState.elapsedTime += dt;
    if (gameState.mode === "playing") {
      gameState.roomTimer += dt;
    }
    updateTideCycle(dt);
    updatePlayer(dt);
    updateRigs(dt);
    updateSkyPortals(dt);
    updateAmbientDetails(dt);
    evaluateSoftLock(dt);

    if (hudModeEl) {
      hudModeEl.textContent =
        gameState.frictionMode === "high" ? "HIGH FRICTION" : "ZERO FRICTION";
      hudModeEl.classList.toggle(
        "zero-friction",
        gameState.frictionMode === "zero"
      );
    }
    if (hudTideEl) {
      const pct = Math.round(gameState.tideLevel * 100);
      let phaseLabel = "HIGH";
      if (gameState.tideLevel >= 0.65) phaseLabel = "LOW";
      else if (gameState.tideLevel > 0.15) {
        phaseLabel = gameState.tideReceding ? "EBBING" : "RISING";
      }
      hudTideEl.textContent = `${pct}% ${phaseLabel}`;
    }
    if (hudPortalsEl) {
      hudPortalsEl.textContent = `${gameState.portalsOpened} / ${rigs.length}`;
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

    // Layered ambient coastal water caustics
    ctx.save();
    ctx.strokeStyle = "rgba(116, 198, 224, 0.055)";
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

    // Secondary drifting caustic lattice waves
    ctx.strokeStyle = "rgba(148, 232, 248, 0.035)";
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 5; row++) {
      const baseY = 90 + row * 105;
      ctx.beginPath();
      for (let x = 24; x <= CANVAS_WIDTH - 24; x += 36) {
        const y =
          baseY +
          Math.sin(x * 0.016 + gameState.elapsedTime * 0.9 + row) * 12 +
          Math.cos(x * 0.008 - gameState.elapsedTime * 0.5) * 6;
        if (x === 24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderAmbientFloraAndPlankton(ctx) {
    // Swaying kelp fronds along reefs & sea-stacks
    ctx.save();
    for (const k of kelpFronds) {
      const sway = Math.sin(gameState.elapsedTime * 1.85 + k.phase) * 0.36;
      const tipAngle = k.baseAngle + sway;
      const midX = k.x + Math.cos(k.baseAngle + sway * 0.4) * (k.length * 0.55);
      const midY = k.y + Math.sin(k.baseAngle + sway * 0.4) * (k.length * 0.55);
      const tipX = k.x + Math.cos(tipAngle) * k.length;
      const tipY = k.y + Math.sin(tipAngle) * k.length;

      ctx.strokeStyle = "rgba(62, 148, 122, 0.62)";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(k.x, k.y);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();

      ctx.fillStyle = "rgba(104, 210, 168, 0.48)";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Drifting bioluminescent plankton motes
    for (const m of planktonMotes) {
      const glow = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(gameState.elapsedTime * 2.6 + m.phase));
      ctx.fillStyle =
        m.hue === "mint"
          ? `rgba(128, 255, 206, ${glow.toFixed(3)})`
          : `rgba(116, 238, 255, ${glow.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderTideShoreline(ctx) {
    const tide = gameState.tideLevel;
    const shelf = 6 + tide * 34;

    ctx.save();
    // Exposed damp coastal shelf pulling inward from perimeter as tide recedes
    ctx.strokeStyle = `rgba(176, 152, 114, ${(0.12 + tide * 0.28).toFixed(3)})`;
    ctx.lineWidth = shelf;
    ctx.strokeRect(
      24 + shelf * 0.5,
      24 + shelf * 0.5,
      CANVAS_WIDTH - 48 - shelf,
      CANVAS_HEIGHT - 48 - shelf
    );

    // Animated receding shoreline foam line
    const foamInset = 24 + shelf + Math.sin(gameState.elapsedTime * 2.2) * 2.2;
    ctx.strokeStyle = `rgba(170, 232, 246, ${(0.18 + tide * 0.16).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(
      foamInset,
      foamInset,
      CANVAS_WIDTH - foamInset * 2,
      CANVAS_HEIGHT - foamInset * 2,
      14
    );
    ctx.stroke();

    // Receding tide shelves around interior cliffs & sea-stacks
    for (const wall of coveWalls) {
      if (wall.kind === "perimeter") continue;
      const expand = 4 + tide * 18;
      ctx.fillStyle = `rgba(130, 114, 88, ${(0.12 + tide * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(
        wall.x - expand,
        wall.y - expand,
        wall.w + expand * 2,
        wall.h + expand * 2,
        14 + expand * 0.4
      );
      ctx.fill();
    }

    for (const stack of seaStacks) {
      const shelfR = stack.radius + 5 + tide * 15;
      ctx.fillStyle = `rgba(126, 112, 88, ${(0.14 + tide * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(stack.x, stack.y, shelfR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3-second telegraph pulsing red-amber shoreline rings before channel seals
    if (gameState.sealWarningActive) {
      const urgency = 1 - gameState.sealCountdown / 3.0;
      const pulse = 0.5 + 0.5 * Math.sin(gameState.elapsedTime * (7 + urgency * 6));
      for (const wall of coveWalls) {
        if (wall.kind === "perimeter") continue;
        const ringExpand = 6 + tide * 18 + pulse * 6;
        ctx.strokeStyle = `rgba(255, ${Math.round(145 - urgency * 60)}, 72, ${(0.35 + pulse * 0.45).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(
          wall.x - ringExpand,
          wall.y - ringExpand,
          wall.w + ringExpand * 2,
          wall.h + ringExpand * 2,
          16
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function renderMoonTideDial(ctx) {
    const cx = CANVAS_WIDTH - 54;
    const cy = 54;
    const r = 20;
    const tide = gameState.tideLevel;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "rgba(8, 19, 28, 0.78)";
    ctx.strokeStyle =
      tide >= 0.65 ? "rgba(255, 138, 98, 0.8)" : "rgba(235, 194, 111, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#162938";
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
    ctx.clip();
    const fillHeight = (1 - tide) * (r - 4) * 2;
    ctx.fillStyle = tide >= 0.65 ? "#f5be7a" : "#bfefff";
    ctx.fillRect(-(r - 4), r - 4 - fillHeight, (r - 4) * 2, fillHeight);
    ctx.restore();

    ctx.fillStyle = "rgba(230, 238, 244, 0.75)";
    ctx.font = "600 9px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`TIDE ${Math.round(tide * 100)}%`, 0, r + 16);
    ctx.restore();
  }

  function renderEddyZones(ctx) {
    const tideBoost = 0.6 + gameState.tideLevel * 0.65;
    const warning = gameState.sealWarningActive;
    const warnPulse = warning ? 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 10) : 0;

    for (const zone of eddyZones) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 16);
      ctx.fillStyle = warning
        ? `rgba(255, 138, 72, ${(0.09 + warnPulse * 0.08).toFixed(3)})`
        : "rgba(44, 178, 212, 0.08)";
      ctx.fill();
      ctx.strokeStyle = warning
        ? `rgba(255, 152, 86, ${(0.42 + warnPulse * 0.35).toFixed(3)})`
        : "rgba(74, 216, 242, 0.22)";
      ctx.lineWidth = warning ? 1.8 : 1.2;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.clip();
      const angle = Math.atan2(zone.fy, zone.fx);
      const cx = zone.x + zone.w * 0.5;
      const cy = zone.y + zone.h * 0.5;
      const span = Math.hypot(zone.w, zone.h);

      ctx.translate(cx, cy);
      ctx.rotate(angle);

      const flowSpeed = (warning ? 96 : 58) * tideBoost;
      const phase = (gameState.elapsedTime * flowSpeed) % 36;
      ctx.strokeStyle = warning
        ? `rgba(255, 198, 122, ${(0.48 + warnPulse * 0.35).toFixed(3)})`
        : "rgba(116, 240, 255, 0.34)";
      ctx.lineWidth = warning ? 2.2 : 1.8;

      for (let row = -3; row <= 3; row++) {
        const yOff = row * 22;
        for (let xOff = -span * 0.6 + phase; xOff < span * 0.6; xOff += 36) {
          ctx.beginPath();
          ctx.moveTo(xOff - 10, yOff - 5);
          ctx.lineTo(xOff, yOff);
          ctx.lineTo(xOff - 10, yOff + 5);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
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

    // Collision splash particles
    for (const sp of splashParticles) {
      const t = sp.life / sp.maxLife;
      const alpha = (1 - t) * 0.85;
      ctx.fillStyle = sp.isCyan
        ? `rgba(148, 248, 255, ${alpha.toFixed(3)})`
        : `rgba(218, 236, 245, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.radius * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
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
    ctx.scale(player.stretchX, player.stretchY);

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

  function renderCoveObstacles(ctx) {
    // Cove cliffs & interior walls
    for (const wall of coveWalls) {
      ctx.save();
      const grad = ctx.createLinearGradient(wall.x, wall.y, wall.x + wall.w, wall.y + wall.h);
      grad.addColorStop(0, "#243542");
      grad.addColorStop(1, "#16222c");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "#486578";
      ctx.lineWidth = 2;
      if (wall.kind === "perimeter") {
        ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
        ctx.strokeRect(wall.x + 1, wall.y + 1, wall.w - 2, wall.h - 2);
      } else {
        ctx.beginPath();
        ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 12);
        ctx.fill();
        ctx.stroke();
        // Wet shoreline rim
        ctx.strokeStyle = "rgba(118, 206, 232, 0.18)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(wall.x - 3, wall.y - 3, wall.w + 6, wall.h + 6, 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Circular sea-stacks
    for (const stack of seaStacks) {
      ctx.save();
      // Foam collar
      ctx.strokeStyle = "rgba(148, 224, 240, 0.22)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(stack.x, stack.y, stack.radius + 5, 0, Math.PI * 2);
      ctx.stroke();

      const rockGrad = ctx.createRadialGradient(
        stack.x - stack.radius * 0.28,
        stack.y - stack.radius * 0.28,
        4,
        stack.x,
        stack.y,
        stack.radius
      );
      rockGrad.addColorStop(0, "#4e6778");
      rockGrad.addColorStop(0.65, "#283945");
      rockGrad.addColorStop(1, "#152028");
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.arc(stack.x, stack.y, stack.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#627f91";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Inner plateau ring
      ctx.strokeStyle = "rgba(218, 198, 154, 0.22)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(stack.x, stack.y, stack.radius * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Rounded rock bumpers
    for (const bumper of rockBumpers) {
      ctx.save();
      ctx.strokeStyle = "rgba(118, 228, 214, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius + 3.5, 0, Math.PI * 2);
      ctx.stroke();

      const bGrad = ctx.createRadialGradient(
        bumper.x - 5,
        bumper.y - 5,
        2,
        bumper.x,
        bumper.y,
        bumper.radius
      );
      bGrad.addColorStop(0, "#5e807d");
      bGrad.addColorStop(0.65, "#2f4a4d");
      bGrad.addColorStop(1, "#192a2e");
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#7ab5a6";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderRigBase(ctx, rig) {
    ctx.save();
    ctx.translate(rig.x, rig.y);

    // Subtle interaction zone ring
    ctx.strokeStyle = "rgba(212, 162, 76, 0.14)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, rig.interactRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sunken tidepool stone basin
    const basinGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, rig.radius);
    basinGrad.addColorStop(0, "#091824");
    basinGrad.addColorStop(0.78, "#0d2232");
    basinGrad.addColorStop(1, "#163042");
    ctx.fillStyle = basinGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rig.radius, 0, Math.PI * 2);
    ctx.fill();

    const nearTarget = isRigWithinTolerance(rig);
    const lit = rig.aligned || nearTarget;

    // Etched star lines on tidepool floor
    ctx.strokeStyle = lit
      ? "rgba(255, 224, 130, 0.72)"
      : "rgba(145, 205, 232, 0.28)";
    ctx.lineWidth = lit ? 2.1 : 1.4;
    for (const [a, b] of rig.edges) {
      const sa = rig.stars[a];
      const sb = rig.stars[b];
      ctx.beginPath();
      ctx.moveTo(sa.dx, sa.dy);
      ctx.lineTo(sb.dx, sb.dy);
      ctx.stroke();
    }

    // Sunken stars on tidepool floor
    for (let i = 0; i < rig.stars.length; i++) {
      const star = rig.stars[i];
      const twinkle = 0.78 + Math.sin(gameState.elapsedTime * 3.2 + i * 1.9) * 0.22;
      const glowRadius = lit ? star.r * 4.4 : star.r * 3.1;
      const glow = ctx.createRadialGradient(star.dx, star.dy, 1, star.dx, star.dy, glowRadius);
      glow.addColorStop(
        0,
        lit
          ? `rgba(255, 248, 204, ${(1.0 * twinkle).toFixed(3)})`
          : `rgba(255, 240, 178, ${(0.85 * twinkle).toFixed(3)})`
      );
      glow.addColorStop(
        0.45,
        lit
          ? "rgba(255, 208, 102, 0.55)"
          : `rgba(122, 224, 255, ${(0.32 * twinkle).toFixed(3)})`
      );
      glow.addColorStop(1, "rgba(122, 224, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(star.dx, star.dy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lit ? "#ffffff" : "#fff5cc";
      ctx.beginPath();
      ctx.arc(star.dx, star.dy, star.r * (lit ? 0.85 : 0.65), 0, Math.PI * 2);
      ctx.fill();
    }

    // Target alignment jewel on outer brass ring
    const tx = Math.cos(rig.targetAngle) * (rig.radius + 3);
    const ty = Math.sin(rig.targetAngle) * (rig.radius + 3);
    ctx.fillStyle = lit ? "#ffe89e" : "#78c8df";
    ctx.beginPath();
    ctx.arc(tx, ty, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#112230";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 0.4s lock-in progress arc
    if (rig.lockProgress > 0 && !rig.aligned) {
      const ratio = Math.min(1, rig.lockProgress / LOCK_DURATION);
      ctx.strokeStyle = "#ffe596";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        rig.radius + 8.5,
        -Math.PI / 2,
        -Math.PI / 2 + ratio * Math.PI * 2
      );
      ctx.stroke();
      ctx.lineCap = "butt";
    }

    // Brass astrolabe outer ring
    ctx.strokeStyle = "#b8893b";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, rig.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#f0c875";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, rig.radius + 2.5, 0, Math.PI * 2);
    ctx.stroke();

    // Degree tick marks around brass ring
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const isCardinal = i % 6 === 0;
      const rIn = rig.radius - (isCardinal ? 7 : 4);
      const rOut = rig.radius + 2;
      ctx.strokeStyle = isCardinal ? "#f5d790" : "rgba(240, 200, 117, 0.55)";
      ctx.lineWidth = isCardinal ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
      ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
      ctx.stroke();
    }

    ctx.restore();
  }

  const maskBufferCanvas = document.createElement("canvas");
  maskBufferCanvas.width = 140;
  maskBufferCanvas.height = 140;
  const maskBufferCtx = maskBufferCanvas.getContext("2d");

  function renderRigMask(ctx, rig) {
    const half = maskBufferCanvas.width / 2;
    const mctx = maskBufferCtx;
    mctx.clearRect(0, 0, maskBufferCanvas.width, maskBufferCanvas.height);

    mctx.save();
    mctx.translate(half, half);
    mctx.rotate(rig.maskAngle);

    // Semi-opaque slate-and-brass wheel plate
    const plateGrad = mctx.createRadialGradient(-10, -10, 6, 0, 0, rig.radius - 3);
    plateGrad.addColorStop(0, "rgba(31, 49, 63, 0.92)");
    plateGrad.addColorStop(0.7, "rgba(21, 35, 47, 0.93)");
    plateGrad.addColorStop(1, "rgba(15, 25, 34, 0.95)");
    mctx.fillStyle = plateGrad;
    mctx.beginPath();
    mctx.arc(0, 0, rig.radius - 3, 0, Math.PI * 2);
    mctx.fill();

    // Subtle astrolabe spokes & inner brass ring on plate
    mctx.strokeStyle = "rgba(212, 162, 76, 0.32)";
    mctx.lineWidth = 1.2;
    mctx.beginPath();
    mctx.arc(0, 0, rig.radius * 0.62, 0, Math.PI * 2);
    mctx.stroke();

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      mctx.beginPath();
      mctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      mctx.lineTo(Math.cos(a) * (rig.radius - 6), Math.sin(a) * (rig.radius - 6));
      mctx.stroke();
    }

    // Punch circular cutout windows using destination-out
    mctx.globalCompositeOperation = "destination-out";
    for (const c of rig.cutouts) {
      const cx = Math.cos(c.angle) * c.dist;
      const cy = Math.sin(c.angle) * c.dist;
      mctx.beginPath();
      mctx.arc(cx, cy, c.r, 0, Math.PI * 2);
      mctx.fill();
    }
    mctx.restore();

    // Composite punched star-wheel mask over rig base
    ctx.save();
    ctx.translate(rig.x, rig.y);
    ctx.drawImage(maskBufferCanvas, -half, -half);

    // Brass bezels around cutouts + center spindle + alignment notch
    ctx.rotate(rig.maskAngle);
    for (const c of rig.cutouts) {
      const cx = Math.cos(c.angle) * c.dist;
      const cy = Math.sin(c.angle) * c.dist;
      ctx.strokeStyle = rig.aligned ? "#ffe292" : "#c79744";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, c.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Wheel rim & pointer notch at maskAngle = 0
    ctx.strokeStyle = "#d9aa52";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, rig.radius - 3.5, 0, Math.PI * 2);
    ctx.stroke();

    // Center brass hub
    ctx.fillStyle = "#c79744";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5c3f14";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Brass indicator pip on outer edge
    ctx.fillStyle = "#f7d586";
    ctx.beginPath();
    ctx.arc(rig.radius - 4, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderRigPrompt(ctx, rig) {
    if (rig.aligned) return;
    ctx.save();
    ctx.translate(rig.x, rig.y);

    const pulse = 0.72 + Math.sin(gameState.elapsedTime * 5) * 0.28;
    ctx.strokeStyle = `rgba(247, 213, 134, ${(0.55 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, rig.interactRadius, gameState.elapsedTime * 0.4, gameState.elapsedTime * 0.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Contextual pill prompt above the rig
    let gripNote = "ANCHORED";
    let pillBorder = "rgba(235, 194, 111, 0.65)";
    if (gameState.frictionMode === "zero") {
      if (player.braced) {
        gripNote = "BRACED";
        pillBorder = "rgba(116, 244, 255, 0.78)";
      } else {
        gripNote = "DRIFT RECOIL";
        pillBorder = "rgba(255, 146, 102, 0.78)";
      }
    }
    const linkNote = activeRigLabelLink(rig);
    const label = `[Q / E] or Drag • ${rig.name} • ${gripNote}${linkNote}`;
    ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 18;
    const pillH = 22;
    const py = -rig.radius - 26;

    ctx.fillStyle = "rgba(8, 20, 30, 0.88)";
    ctx.strokeStyle = pillBorder;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, py - pillH / 2, pillW, pillH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f7e2b0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, py + 0.5);
    ctx.restore();
  }

  function activeRigLabelLink(rig) {
    if (!rig.linkedRigId) return "";
    const partner = rigs.find((r) => r.id === rig.linkedRigId);
    if (!partner || partner.aligned) return "";
    return ` • ⇄ ${partner.name} (-0.5x)`;
  }

  function renderRigTethers(ctx) {
    const drawnPairs = new Set();
    for (const rig of rigs) {
      if (!rig.linkedRigId) continue;
      const partner = rigs.find((r) => r.id === rig.linkedRigId);
      if (!partner) continue;
      const pairKey = [rig.id, partner.id].sort().join("::");
      if (drawnPairs.has(pairKey)) continue;
      drawnPairs.add(pairKey);

      const bothLocked = rig.aligned && partner.aligned;
      const oneLocked = rig.aligned || partner.aligned;
      ctx.save();
      ctx.strokeStyle = bothLocked
        ? "rgba(255, 224, 138, 0.5)"
        : oneLocked
        ? "rgba(130, 220, 240, 0.28)"
        : "rgba(224, 174, 88, 0.52)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -gameState.elapsedTime * 22;
      ctx.beginPath();
      const mx = (rig.x + partner.x) * 0.5;
      const my = (rig.y + partner.y) * 0.5 - 38;
      ctx.moveTo(rig.x, rig.y);
      ctx.quadraticCurveTo(mx, my, partner.x, partner.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Midpoint counter-rotation emblem
      const cx = 0.25 * rig.x + 0.5 * mx + 0.25 * partner.x;
      const cy = 0.25 * rig.y + 0.5 * my + 0.25 * partner.y;
      ctx.fillStyle = "rgba(10, 22, 33, 0.88)";
      ctx.strokeStyle = "rgba(224, 174, 88, 0.72)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f2cf84";
      ctx.font = "700 11px ui-monospace, SFMono-Regular, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⇄", cx, cy + 0.5);
      ctx.restore();
    }
  }

  function renderRigs(ctx) {
    renderRigTethers(ctx);
    const activeRig = getActiveRig();
    for (const rig of rigs) {
      renderRigBase(ctx, rig);
      renderRigMask(ctx, rig);
      if (activeRig === rig) {
        renderRigPrompt(ctx, rig);
      }
    }
  }

  function renderSkyPortals(ctx) {
    // Constellation lines connecting opened Sky Portals across the cove
    if (skyPortals.length >= 2) {
      ctx.save();
      for (let i = 0; i < skyPortals.length - 1; i++) {
        const a = skyPortals[i];
        const b = skyPortals[i + 1];
        const lineGrad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        lineGrad.addColorStop(0, "rgba(255, 226, 138, 0.45)");
        lineGrad.addColorStop(0.5, "rgba(138, 242, 255, 0.58)");
        lineGrad.addColorStop(1, "rgba(255, 226, 138, 0.45)");
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw one-way starlight warp conduits from opened portals
    const activeWarp = getActiveWarpPortal();
    for (const portal of skyPortals) {
      if (!portal.warpTo) continue;
      const dest = portal.warpTo;
      ctx.save();
      const conduitGrad = ctx.createLinearGradient(portal.x, portal.y, dest.x, dest.y);
      conduitGrad.addColorStop(0, "rgba(130, 246, 255, 0.52)");
      conduitGrad.addColorStop(0.5, "rgba(198, 166, 255, 0.44)");
      conduitGrad.addColorStop(1, "rgba(255, 232, 158, 0.55)");
      ctx.strokeStyle = conduitGrad;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -gameState.elapsedTime * 52;
      ctx.beginPath();
      const ctrlX = (portal.x + dest.x) * 0.5;
      const ctrlY = (portal.y + dest.y) * 0.5 - 58;
      ctx.moveTo(portal.x, portal.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, dest.x, dest.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Destination starlight landing sigil
      const pulse = 0.85 + Math.sin(gameState.elapsedTime * 4) * 0.15;
      ctx.strokeStyle = "rgba(136, 246, 255, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(dest.x, dest.y, 18 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(136, 246, 255, 0.16)";
      ctx.fill();
      ctx.restore();
    }

    for (const portal of skyPortals) {
      const intro = Math.min(1, portal.age / 0.45);
      const pulse = 0.92 + Math.sin(portal.age * 4.2) * 0.08;
      ctx.save();
      ctx.translate(portal.x, portal.y);

      // Vertical skyward beacon beam
      const beamGrad = ctx.createLinearGradient(0, 12, 0, -240);
      beamGrad.addColorStop(0, `rgba(140, 244, 255, ${(0.34 * intro).toFixed(3)})`);
      beamGrad.addColorStop(0.5, `rgba(178, 141, 255, ${(0.18 * intro).toFixed(3)})`);
      beamGrad.addColorStop(1, "rgba(178, 141, 255, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-26 * intro, 0);
      ctx.lineTo(-48 * intro, -240);
      ctx.lineTo(48 * intro, -240);
      ctx.lineTo(26 * intro, 0);
      ctx.closePath();
      ctx.fill();

      // Radial vortex aura
      const auraGrad = ctx.createRadialGradient(
        0,
        0,
        4,
        0,
        0,
        portal.radius * 1.4 * pulse
      );
      auraGrad.addColorStop(0, "rgba(255, 250, 214, 0.72)");
      auraGrad.addColorStop(0.35, "rgba(116, 244, 255, 0.42)");
      auraGrad.addColorStop(0.7, "rgba(164, 128, 255, 0.2)");
      auraGrad.addColorStop(1, "rgba(164, 128, 255, 0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, portal.radius * 1.4 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Swirling spiral arms
      ctx.rotate(portal.spin);
      for (let arm = 0; arm < 3; arm++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.strokeStyle =
          arm % 2 === 0
            ? "rgba(255, 232, 158, 0.62)"
            : "rgba(116, 244, 255, 0.58)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let step = 0; step <= 18; step++) {
          const t = step / 18;
          const ang = t * 2.5;
          const r = t * portal.radius * 0.95 * intro;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (step === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shimmering starlight particles
    for (const p of starlightParticles) {
      const t = p.life / p.maxLife;
      const alpha = (1 - t) * 0.9;
      if (p.hue === "gold") {
        ctx.fillStyle = `rgba(255, 236, 168, ${alpha.toFixed(3)})`;
      } else if (p.hue === "cyan") {
        ctx.fillStyle = `rgba(130, 246, 255, ${alpha.toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(198, 166, 255, ${alpha.toFixed(3)})`;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }

    // Contextual [F] Warp prompt when standing on a portal with a warp conduit
    if (activeWarp && activeWarp.warpTo) {
      ctx.save();
      const label = `[F] Starlight Warp → ${activeWarp.warpTo.label}`;
      ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
      const pillW = ctx.measureText(label).width + 20;
      const px = activeWarp.x;
      const py = activeWarp.y + activeWarp.radius + 22;
      ctx.fillStyle = "rgba(8, 22, 34, 0.92)";
      ctx.strokeStyle = "#76ecff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(px - pillW / 2, py - 11, pillW, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#b8f7ff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, px, py + 0.5);
      ctx.restore();
    }
  }

  function renderTideBlockers(ctx) {
    const tide = gameState.tideLevel;

    // Dynamic sandbars
    for (const bar of sandbars) {
      const thresh = bar.tideThreshold ?? TIDE_HAZARD_THRESHOLD;
      const active = isHazardActive(bar);
      const riseRatio = Math.max(0, Math.min(1, (tide - (thresh - 0.3)) / 0.3));
      const untilSeal = getTimeUntilSeal(thresh);
      const warn = untilSeal > 0 && untilSeal <= 3.0;
      ctx.save();
      if (active) {
        const sandGrad = ctx.createLinearGradient(bar.x, bar.y, bar.x + bar.w, bar.y + bar.h);
        sandGrad.addColorStop(0, "#d5b682");
        sandGrad.addColorStop(0.55, "#b5915b");
        sandGrad.addColorStop(1, "#82643b");
        ctx.fillStyle = sandGrad;
        ctx.beginPath();
        ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 12);
        ctx.fill();

        ctx.strokeStyle = "#f2dbb0";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Sand ripple texture
        ctx.strokeStyle = "rgba(84, 62, 32, 0.35)";
        ctx.lineWidth = 1.2;
        for (let y = bar.y + 16; y < bar.y + bar.h - 10; y += 16) {
          ctx.beginPath();
          ctx.moveTo(bar.x + 8, y);
          ctx.quadraticCurveTo(bar.x + bar.w * 0.5, y - 4, bar.x + bar.w - 8, y);
          ctx.stroke();
        }
      } else if (riseRatio > 0 || warn) {
        const warnPulse = warn ? 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 9) : 0;
        ctx.fillStyle = warn
          ? `rgba(235, 162, 92, ${(0.22 + warnPulse * 0.22).toFixed(3)})`
          : `rgba(196, 166, 114, ${(riseRatio * 0.25).toFixed(3)})`;
        ctx.strokeStyle = warn
          ? `rgba(255, 128, 84, ${(0.55 + warnPulse * 0.4).toFixed(3)})`
          : `rgba(222, 194, 138, ${(riseRatio * 0.48).toFixed(3)})`;
        ctx.lineWidth = warn ? 2.2 : 1.4;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 12);
        ctx.fill();
        ctx.stroke();

        // Surging foam lines & countdown before sealing
        if (warn) {
          const foamShift = Math.sin(gameState.elapsedTime * 8) * 3;
          ctx.setLineDash([]);
          ctx.strokeStyle = `rgba(255, 240, 215, ${(0.55 + warnPulse * 0.35).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(bar.x - 4 - foamShift, bar.y - 4, bar.w + 8 + foamShift * 2, bar.h + 8, 14);
          ctx.stroke();

          ctx.fillStyle = "#ffd7a6";
          ctx.font = "700 10px ui-monospace, SFMono-Regular, Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText(
            `SEALING ${untilSeal.toFixed(1)}s`,
            bar.x + bar.w / 2,
            bar.y + bar.h / 2 + 3
          );
        }
      } else {
        ctx.strokeStyle = "rgba(182, 160, 120, 0.14)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 12);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Whirlpool route gates
    for (const wp of whirlpools) {
      const thresh = wp.tideThreshold ?? TIDE_HAZARD_THRESHOLD;
      const active = isHazardActive(wp);
      const riseRatio = Math.max(0, Math.min(1, (tide - (thresh - 0.3)) / 0.3));
      const untilSeal = getTimeUntilSeal(thresh);
      const warn = untilSeal > 0 && untilSeal <= 3.0;
      ctx.save();
      ctx.translate(wp.x, wp.y);

      if (active) {
        const auraGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, wp.auraRadius);
        auraGrad.addColorStop(0, "rgba(6, 22, 32, 0.92)");
        auraGrad.addColorStop(0.45, "rgba(42, 212, 201, 0.45)");
        auraGrad.addColorStop(0.75, "rgba(255, 122, 89, 0.25)");
        auraGrad.addColorStop(1, "rgba(42, 212, 201, 0)");
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, wp.auraRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(wp.spin);
        for (let arm = 0; arm < 4; arm++) {
          ctx.rotate(Math.PI / 2);
          ctx.strokeStyle =
            arm % 2 === 0
              ? "rgba(116, 244, 255, 0.78)"
              : "rgba(255, 138, 98, 0.72)";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let step = 0; step <= 14; step++) {
            const t = step / 14;
            const ang = t * 2.2;
            const r = 6 + t * (wp.radius + 14);
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (step === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // Abyssal vortex core
        ctx.fillStyle = "#040f17";
        ctx.beginPath();
        ctx.arc(0, 0, wp.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ff8a62";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, wp.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Dormant high-tide swirl preview + 3s pulsing red-amber warning ring
        const warnPulse = warn ? 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 10) : 0;
        ctx.save();
        ctx.rotate(wp.spin);
        ctx.strokeStyle = warn
          ? `rgba(255, 132, 82, ${(0.55 + warnPulse * 0.4).toFixed(3)})`
          : `rgba(98, 214, 224, ${(0.16 + riseRatio * 0.24).toFixed(3)})`;
        ctx.lineWidth = warn ? 2.4 : 1.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, wp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (warn) {
          ctx.strokeStyle = `rgba(255, 110, 74, ${(0.3 + warnPulse * 0.55).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, wp.radius + 8 + warnPulse * 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function renderLevelBanner(ctx) {
    if (gameState.mode !== "levelClear" && gameState.mode !== "victory") return;

    ctx.save();
    ctx.fillStyle = "rgba(5, 12, 19, 0.62)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const cardW = 430;
    const cardH = 148;
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;

    ctx.fillStyle = "rgba(11, 24, 35, 0.95)";
    ctx.strokeStyle = "#e6be6c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#fae0a2";
    ctx.font = "700 22px 'Segoe UI', system-ui, sans-serif";
    const title =
      gameState.mode === "victory"
        ? "All Sky Portals Ignited!"
        : `${LEVELS[gameState.levelIndex].name} Aligned!`;
    ctx.fillText(title, cx, cy - 26);

    ctx.fillStyle = "#b8cedb";
    ctx.font = "14px 'Segoe UI', system-ui, sans-serif";
    const subtitle =
      gameState.mode === "victory"
        ? "Every planisphere in the cove resonates with the night sky."
        : "The tidepool constellation awakens a beacon above the cove.";
    ctx.fillText(subtitle, cx, cy + 4);

    ctx.fillStyle = "#76ecff";
    ctx.font = "600 13px ui-monospace, SFMono-Regular, Consolas, monospace";
    const prompt =
      gameState.mode === "victory"
        ? "Press [N] or [Enter] to Replay from Cove 1  •  [R] Restart Cove"
        : "Press [N] or [Enter] for Next Cove  •  [R] Replay Cove";
    ctx.fillText(prompt, cx, cy + 40);
    ctx.restore();
  }

  function drawFivePointStar(ctx, cx, cy, outerR, innerR) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function formatRoomTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const tenths = Math.floor((seconds * 10) % 10);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
  }

  function renderDiegeticHud(ctx) {
    const barX = 18;
    const barY = 12;
    const barW = CANVAS_WIDTH - 36;
    const barH = 38;

    ctx.save();
    // Translucent top HUD bar shell
    ctx.fillStyle = "rgba(6, 15, 23, 0.78)";
    ctx.strokeStyle = "rgba(158, 120, 56, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 10);
    ctx.fill();
    ctx.stroke();

    // Left: Cove title + high-contrast FRICTION MODE pill badge
    const coveLabel = `COVE ${gameState.levelIndex + 1} • ${LEVELS[gameState.levelIndex].name}`;
    ctx.fillStyle = "#dce8f0";
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(coveLabel, barX + 14, barY + barH / 2 + 0.5);

    const isZero = gameState.frictionMode === "zero";
    const badgeText = isZero ? "ZERO FRICTION" : "HIGH FRICTION";
    const badgeX = barX + 204;
    const badgeW = 114;
    const badgeH = 24;
    ctx.fillStyle = isZero ? "rgba(22, 76, 92, 0.92)" : "rgba(62, 44, 18, 0.92)";
    ctx.strokeStyle = isZero ? "#46e8ff" : "#ebc26f";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(badgeX, barY + (barH - badgeH) / 2, badgeW, badgeH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isZero ? "#9cf8ff" : "#ffe19e";
    ctx.font = "700 10.5px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(badgeText, badgeX + badgeW / 2, barY + barH / 2 + 0.5);

    // Center: Crescent-to-full Moon Tide Gauge
    const gaugeX = CANVAS_WIDTH * 0.5 - 92;
    const gaugeY = barY + barH / 2;
    const tide = gameState.tideLevel;

    // Crescent-to-full moon icon
    const moonX = gaugeX - 18;
    ctx.save();
    ctx.translate(moonX, gaugeY);
    ctx.fillStyle = "#142636";
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = tide >= 0.65 ? "#ff8e66" : "#ebd08e";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Lit crescent -> full disc driven by tide level
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = tide >= 0.65 ? "#ffba82" : "#e2f5ff";
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    const shadowOffset = tide * 17;
    ctx.fillStyle = "#10202e";
    ctx.beginPath();
    ctx.arc(-shadowOffset, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tide progress bar + 65% seal threshold tick
    const trackW = 140;
    const trackH = 8;
    const trackY = gaugeY - trackH / 2;
    ctx.fillStyle = "rgba(18, 36, 50, 0.95)";
    ctx.beginPath();
    ctx.roundRect(gaugeX, trackY, trackW, trackH, 999);
    ctx.fill();

    const fillW = Math.max(4, tide * trackW);
    const barGrad = ctx.createLinearGradient(gaugeX, 0, gaugeX + trackW, 0);
    barGrad.addColorStop(0, "#4ecce8");
    barGrad.addColorStop(0.65, "#f0c875");
    barGrad.addColorStop(1, "#ff7a59");
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(gaugeX, trackY, fillW, trackH, 999);
    ctx.fill();

    // 65% threshold marker
    const threshX = gaugeX + trackW * TIDE_HAZARD_THRESHOLD;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(threshX, trackY - 3);
    ctx.lineTo(threshX, trackY + trackH + 3);
    ctx.stroke();

    // Tide status readout beside bar
    ctx.textAlign = "left";
    ctx.font = "700 10px ui-monospace, SFMono-Regular, Consolas, monospace";
    let tideText = `${Math.round(tide * 100)}%`;
    ctx.fillStyle = "#c5dce8";
    if (areTideHazardsActive()) {
      tideText = "SEALED";
      ctx.fillStyle = "#ff9675";
    } else if (gameState.sealWarningActive) {
      tideText = `${gameState.sealCountdown.toFixed(1)}s!`;
      ctx.fillStyle = "#ffd18c";
    }
    ctx.fillText(tideText, gaugeX + trackW + 8, gaugeY + 0.5);

    // Right: Active portal star icons + Room timer
    const timerStr = formatRoomTime(gameState.roomTimer);
    ctx.textAlign = "right";
    ctx.fillStyle = "#e6eef4";
    ctx.font = "700 13px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.fillText(timerStr, barX + barW - 14, gaugeY + 0.5);

    const starsRightX = barX + barW - 88;
    for (let i = 0; i < rigs.length; i++) {
      const sx = starsRightX - (rigs.length - 1 - i) * 20;
      const aligned = rigs[i].aligned;
      drawFivePointStar(ctx, sx, gaugeY, 7.5, 3.4);
      if (aligned) {
        ctx.fillStyle = "#ffe28a";
        ctx.fill();
        ctx.strokeStyle = "#fff8db";
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(18, 36, 50, 0.8)";
        ctx.fill();
        ctx.strokeStyle = "rgba(148, 184, 204, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function renderSoftLockBanner(ctx) {
    if (!gameState.softLocked || gameState.mode !== "playing") return;
    const pulse = 0.72 + Math.sin(gameState.elapsedTime * 6) * 0.28;
    const label = "ROUTE SEALED — Press [R] for Quick Reset (or wait for High Tide)";
    ctx.save();
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    const pillW = ctx.measureText(label).width + 32;
    const px = CANVAS_WIDTH / 2;
    const py = CANVAS_HEIGHT - 44;

    ctx.fillStyle = "rgba(22, 12, 10, 0.9)";
    ctx.strokeStyle = `rgba(255, 134, 88, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(px - pillW / 2, py - 15, pillW, 30, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd3b8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 0.5);
    ctx.restore();
  }

  function render(ctx) {
    ctx.save();
    ctx.translate(cameraShake.x, cameraShake.y);
    renderBackground(ctx);
    renderTideShoreline(ctx);
    renderEddyZones(ctx);
    renderTideBlockers(ctx);
    renderAmbientFloraAndPlankton(ctx);
    renderCoveObstacles(ctx);
    renderRigs(ctx);
    renderFrictionEffects(ctx);
    renderPlayer(ctx);
    renderSkyPortals(ctx);
    ctx.restore();

    renderDiegeticHud(ctx);
    renderSoftLockBanner(ctx);
    renderLevelBanner(ctx);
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

  loadLevel(0);
  window.TidepoolGame = {
    gameState,
    player,
    rigs,
    sandbars,
    whirlpools,
    loadLevel,
  };
  requestAnimationFrame(gameLoop);
})();
