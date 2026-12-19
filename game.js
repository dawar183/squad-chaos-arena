// --- DOM ELEMENTS ---
const lobby = document.getElementById("lobby");
const gameScreen = document.getElementById("gameScreen");
const nicknameInput = document.getElementById("nicknameInput");
const faceUpload = document.getElementById("faceUpload");
const avatarPreview = document.getElementById("avatarPreview");
const previewCtx = avatarPreview.getContext("2d");

const recordBtn = document.getElementById("recordBtn");
const playVoiceBtn = document.getElementById("playVoiceBtn");
const voiceEffect = document.getElementById("voiceEffect");
const recordStatus = document.getElementById("recordStatus");
const startBtn = document.getElementById("startBtn");
const backBtn = document.getElementById("backBtn");

const canvas = document.getElementById("arenaCanvas");
const ctx = canvas.getContext("2d");

// --- PLAYER CUSTOMIZATION DATA ---
let playerAvatarImg = null;
let recordedAudioUrl = null;
let mediaRecorder = null;
let audioChunks = [];

function drawDefaultAvatar() {
  previewCtx.fillStyle = "#141933";
  previewCtx.fillRect(0, 0, 110, 110);
  previewCtx.font = "48px sans-serif";
  previewCtx.textAlign = "center";
  previewCtx.textBaseline = "middle";
  previewCtx.fillText("😎", 55, 58);
}
drawDefaultAvatar();

// --- 1. FACE UPLOAD & AUTO-CROP ---
faceUpload.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;

      previewCtx.clearRect(0, 0, 110, 110);
      previewCtx.drawImage(img, sx, sy, size, size, 0, 0, 110, 110);

      playerAvatarImg = new Image();
      playerAvatarImg.src = avatarPreview.toDataURL("image/jpeg", 0.8);
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

// --- 2. 2-SECOND VOICE RECORDER ---
recordBtn.addEventListener("click", async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];

    mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: "audio/webm" });
      recordedAudioUrl = URL.createObjectURL(blob);
      playVoiceBtn.disabled = false;
      recordBtn.disabled = false;
      recordBtn.textContent = "🎙️ Re-record (2s)";
      recordStatus.textContent = "✅ Out sound ready!";
      stream.getTracks().forEach((t) => t.stop());
    };

    mediaRecorder.start();
    recordBtn.disabled = true;
    recordBtn.textContent = "🔴 Recording...";
    recordStatus.textContent = "Make your funniest elimination sound!";

    setTimeout(() => {
      if (mediaRecorder.state === "recording") mediaRecorder.stop();
    }, 2000);
  } catch (err) {
    recordStatus.textContent = "❌ Mic blocked or unavailable.";
  }
});

function playOutSound() {
  if (!recordedAudioUrl) return;
  const audio = new Audio(recordedAudioUrl);
  audio.playbackRate = parseFloat(voiceEffect.value);
  audio.preservesPitch = false;
  audio.play();
}

playVoiceBtn.addEventListener("click", playOutSound);

// --- 3. NEON ARENA, OBSTACLES & SHOVING ENGINE ---
let keys = {};
let animationId = null;
let maxRingRadius = 260;
let ringRadius = 260;

let players = [];
let sawblades = [];
let laserAngle = 0;
let frameCount = 0;
let roundBanner = "";

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  maxRingRadius = Math.min(canvas.width, canvas.height) * 0.4;
}
window.addEventListener("resize", resizeCanvas);

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;

  // Dash / Shove burst on SPACE
  const me = players[0];
  if (e.code === "Space" && me && me.alive && me.dashCooldown <= 0) {
    const moveMag = Math.hypot(me.vx, me.vy);
    const angle = moveMag > 0.2 ? Math.atan2(me.vy, me.vx) : 0;
    me.vx += Math.cos(angle) * 14;
    me.vy += Math.sin(angle) * 14;
    me.dashCooldown = 45;
    me.dashTimer = 14; // Extra shove power while dashing
  }

  // Quick restart on R
  if (e.code === "KeyR" && !gameScreen.classList.contains("hidden")) {
    resetRound();
  }
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

function createEntity(name, x, y, color, isBot = false, emoji = "🤖") {
  return {
    name,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 26,
    speed: isBot ? 0.45 : 0.72,
    friction: 0.89,
    dashCooldown: 0,
    dashTimer: 0,
    alive: true,
    isBot,
    color,
    emoji,
  };
}

function resetRound() {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  ringRadius = maxRingRadius;
  sawblades = [];
  laserAngle = 0;
  frameCount = 0;
  roundBanner = "";

  const myName = nicknameInput.value.trim() || "You";
  players = [
    createEntity(myName, cx, cy - 80, "#00f3ff", false),
    createEntity("Bot Rex", cx - 90, cy + 60, "#ff9900", true, "🦖"),
    createEntity("Bot Nova", cx + 90, cy + 60, "#a855f7", true, "👾"),
    createEntity("Bot Glitch", cx, cy + 110, "#22c55e", true, "🤡"),
  ];
}

function spawnSawblade() {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const angle = Math.random() * Math.PI * 2;
  const spawnDist = maxRingRadius + 40;
  const speed = 3.2 + Math.random() * 2;

  // Aim roughly toward the center
  const targetAngle = angle + Math.PI + (Math.random() - 0.5) * 0.7;
  sawblades.push({
    x: cx + Math.cos(angle) * spawnDist,
    y: cy + Math.sin(angle) * spawnDist,
    vx: Math.cos(targetAngle) * speed,
    vy: Math.sin(targetAngle) * speed,
    radius: 16,
    spin: 0,
  });
}

function handlePlayerCollisions() {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      if (!a.alive || !b.alive) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius;

      if (dist < minDist && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;

        // Push apart so they don't overlap
        const overlap = (minDist - dist) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        // Calculate shove power (dashing gives a massive knockback!)
        const aForce = a.dashTimer > 0 ? 15 : 5;
        const bForce = b.dashTimer > 0 ? 15 : 5;

        b.vx += nx * aForce;
        b.vy += ny * aForce;
        a.vx -= nx * bForce;
        a.vy -= ny * bForce;
      }
    }
  }
}

function updateGame() {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  frameCount++;

  // Slowly shrink the Neon Ring
  if (ringRadius > 110) {
    ringRadius -= 0.08;
  }

  // Rotate the Neon Laser (activates after 2 seconds)
  const laserActive = frameCount > 120;
  laserAngle += 0.015 + Math.min(frameCount * 0.00001, 0.02);

  // Spawn flying sawblades every 2.5 seconds
  if (frameCount % 150 === 0) {
    spawnSawblade();
  }

  // Update human player controls
  const me = players[0];
  if (me && me.alive) {
    if (keys["ArrowUp"] || keys["KeyW"]) me.vy -= me.speed;
    if (keys["ArrowDown"] || keys["KeyS"]) me.vy += me.speed;
    if (keys["ArrowLeft"] || keys["KeyA"]) me.vx -= me.speed;
    if (keys["ArrowRight"] || keys["KeyD"]) me.vx += me.speed;
  }

  // Update AI Bots
  for (let i = 1; i < players.length; i++) {
    const bot = players[i];
    if (!bot.alive) continue;

    const distToCenter = Math.hypot(bot.x - cx, bot.y - cy);
    if (distToCenter > ringRadius - 55) {
      // Run back toward the center if close to the edge
      const angle = Math.atan2(cy - bot.y, cx - bot.x);
      bot.vx += Math.cos(angle) * bot.speed;
      bot.vy += Math.sin(angle) * bot.speed;
    } else if (me && me.alive) {
      // Chase the player to try to shove them
      const angle = Math.atan2(me.y - bot.y, me.x - bot.x);
      bot.vx += Math.cos(angle) * (bot.speed * 0.65);
      bot.vy += Math.sin(angle) * (bot.speed * 0.65);
    }
  }

  // Move all players & check ring boundary + laser
  players.forEach((p, idx) => {
    if (!p.alive) return;

    p.vx *= p.friction;
    p.vy *= p.friction;
    p.x += p.vx;
    p.y += p.vy;

    if (p.dashCooldown > 0) p.dashCooldown--;
    if (p.dashTimer > 0) p.dashTimer--;

    // Check Spinning Laser Hit
    if (laserActive) {
      const lx = Math.cos(laserAngle);
      const ly = Math.sin(laserAngle);
      const px = p.x - cx;
      const py = p.y - cy;
      const proj = Math.max(0, Math.min(ringRadius, px * lx + py * ly));
      const closestX = cx + lx * proj;
      const closestY = cy + ly * proj;
      const distToLaser = Math.hypot(p.x - closestX, p.y - closestY);

      if (distToLaser < p.radius + 6) {
        // Knock player sideways in the direction the laser spins
        p.vx += -ly * 11;
        p.vy += lx * 11;
      }
    }

    // Check if knocked off the Neon Ring
    if (Math.hypot(p.x - cx, p.y - cy) > ringRadius) {
      p.alive = false;
      if (idx === 0) {
        playOutSound();
        roundBanner = "KNOCKED OUT! Press R to Restart";
      }
    }
  });

  // Shoving collisions between players
  handlePlayerCollisions();

  // Update Sawblades
  for (let i = sawblades.length - 1; i >= 0; i--) {
    const s = sawblades[i];
    s.x += s.vx;
    s.y += s.vy;
    s.spin += 0.25;

    players.forEach((p) => {
      if (!p.alive) return;
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist < p.radius + s.radius && dist > 0) {
        p.vx += (dx / dist) * 14;
        p.vy += (dy / dist) * 14;
      }
    });

    // Remove sawblades far off screen
    if (Math.hypot(s.x - cx, s.y - cy) > maxRingRadius + 120) {
      sawblades.splice(i, 1);
    }
  }

  // Check if you are the last one standing!
  const alivePlayers = players.filter((p) => p.alive);
  if (alivePlayers.length === 1 && alivePlayers[0] === players[0] && !roundBanner) {
    roundBanner = "🏆 YOU WIN! Press R for Next Round";
  }
}

function drawGame() {
  ctx.fillStyle = "#060814";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  // Draw Neon Cyber Ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
  ctx.fillStyle = "#0f1535";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#00f3ff";
  ctx.shadowColor = "#00f3ff";
  ctx.shadowBlur = 25;
  ctx.stroke();
  ctx.restore();

  // Draw Spinning Laser Beam
  if (frameCount > 120) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(laserAngle) * ringRadius,
      cy + Math.sin(laserAngle) * ringRadius
    );
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#ff2a85";
    ctx.shadowColor = "#ff2a85";
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.restore();
  }

  // Center emitter hub
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#ff2a85";
  ctx.fill();

  // Draw Sawblades
  sawblades.forEach((s) => {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.spin);
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ff9900";
    ctx.shadowColor = "#ff9900";
    ctx.shadowBlur = 15;
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.strokeRect(-s.radius * 0.7, -s.radius * 0.7, s.radius * 1.4, s.radius * 1.4);
    ctx.restore();
  });

  // Draw All Players
  players.forEach((p, idx) => {
    if (!p.alive) return;

    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (idx === 0 && playerAvatarImg) {
      ctx.drawImage(
        playerAvatarImg,
        p.x - p.radius,
        p.y - p.radius,
        p.radius * 2,
        p.radius * 2
      );
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
      ctx.font = "24px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.emoji, p.x, p.y + 2);
    }
    ctx.restore();

    // Glowing border (flashes pink when shoving!)
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.lineWidth = p.dashTimer > 0 ? 5 : 3;
    ctx.strokeStyle = p.dashTimer > 0 ? "#ff2a85" : p.color;
    ctx.stroke();

    // Nickname
    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.name, p.x, p.y + p.radius + 16);
  });

  // Survival Timer & Alive Count (Top-Left)
  const seconds = Math.floor(frameCount / 60);
  const aliveCount = players.filter((p) => p.alive).length;
  ctx.fillStyle = "#00f3ff";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`⏱️ ${seconds}s   |   Alive: ${aliveCount}/${players.length}`, 20, 36);

  // Round Over / Win Banner
  if (roundBanner) {
    ctx.fillStyle = "#ff2a85";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(roundBanner, cx, cy - 30);
  }
}

function gameLoop() {
  updateGame();
  drawGame();
  animationId = requestAnimationFrame(gameLoop);
}

// --- SCREEN SWITCHING ---
startBtn.addEventListener("click", () => {
  lobby.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  resizeCanvas();
  resetRound();
  gameLoop();
});

backBtn.addEventListener("click", () => {
  cancelAnimationFrame(animationId);
  gameScreen.classList.add("hidden");
  lobby.classList.remove("hidden");
});
