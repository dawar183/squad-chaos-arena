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

// Draw default placeholder avatar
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
      // Crop center square of the uploaded photo
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;

      previewCtx.clearRect(0, 0, 110, 110);
      previewCtx.drawImage(img, sx, sy, size, size, 0, 0, 110, 110);

      // Save cropped image for the game arena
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

    // Auto-stop after 2 seconds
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
  audio.preservesPitch = false; // Makes Chipmunk / Deep voice work!
  audio.play();
}

playVoiceBtn.addEventListener("click", playOutSound);

// --- 3. NEON ARENA ENGINE ---
let keys = {};
let animationId = null;
let ringRadius = 240;

const player = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  radius: 28,
  speed: 0.75,
  friction: 0.88,
  dashCooldown: 0,
  name: "Player",
  alive: true,
};

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  ringRadius = Math.min(canvas.width, canvas.height) * 0.38;
}
window.addEventListener("resize", resizeCanvas);

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space" && player.dashCooldown <= 0 && player.alive) {
    // Dash / Shove burst
    const angle = Math.atan2(player.vy, player.vx);
    if (Math.hypot(player.vx, player.vy) > 0.2) {
      player.vx += Math.cos(angle) * 14;
      player.vy += Math.sin(angle) * 14;
      player.dashCooldown = 45; // frames
    }
  }
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

function resetPlayer() {
  player.x = canvas.width / 2;
  player.y = canvas.height / 2;
  player.vx = 0;
  player.vy = 0;
  player.alive = true;
  player.name = nicknameInput.value.trim() || "Player";
}

function updateGame() {
  if (!player.alive) return;

  if (keys["ArrowUp"] || keys["KeyW"]) player.vy -= player.speed;
  if (keys["ArrowDown"] || keys["KeyS"]) player.vy += player.speed;
  if (keys["ArrowLeft"] || keys["KeyA"]) player.vx -= player.speed;
  if (keys["ArrowRight"] || keys["KeyD"]) player.vx += player.speed;

  player.vx *= player.friction;
  player.vy *= player.friction;
  player.x += player.vx;
  player.y += player.vy;

  if (player.dashCooldown > 0) player.dashCooldown--;

  // Check if player fell off the Neon Ring
  const distFromCenter = Math.hypot(
    player.x - canvas.width / 2,
    player.y - canvas.height / 2
  );

  if (distFromCenter > ringRadius) {
    player.alive = false;
    playOutSound();
    // Auto-respawn after 1.5 seconds in solo test mode
    setTimeout(resetPlayer, 1500);
  }
}

function drawGame() {
  // Clear background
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

  // Draw Player Face
  if (player.alive) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (playerAvatarImg) {
      ctx.drawImage(
        playerAvatarImg,
        player.x - player.radius,
        player.y - player.radius,
        player.radius * 2,
        player.radius * 2
      );
    } else {
      ctx.fillStyle = "#ff2a85";
      ctx.fillRect(player.x - player.radius, player.y - player.radius, player.radius * 2, player.radius * 2);
    }
    ctx.restore();

    // Glowing border around player
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = player.dashCooldown > 30 ? "#ff2a85" : "#00f3ff";
    ctx.stroke();

    // Nickname tag
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(player.name, player.x, player.y + player.radius + 18);
  } else {
    ctx.fillStyle = "#ff2a85";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KNOCKED OUT! Respawning...", cx, cy);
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
  resetPlayer();
  gameLoop();
});

backBtn.addEventListener("click", () => {
  cancelAnimationFrame(animationId);
  gameScreen.classList.add("hidden");
  lobby.classList.remove("hidden");
});
