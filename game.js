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

const createRoomBtn = document.getElementById("createRoomBtn");
const joinRoomBtn = document.getElementById("joinRoomBtn");
const roomCodeInput = document.getElementById("roomCodeInput");
const mpStatus = document.getElementById("mpStatus");
const soloBtn = document.getElementById("soloBtn");

const roomBadge = document.getElementById("roomBadge");
const muteBtn = document.getElementById("muteBtn");
const restartBtn = document.getElementById("restartBtn");
const backBtn = document.getElementById("backBtn");
const shoveBtn = document.getElementById("shoveBtn");
const audioContainer = document.getElementById("audioContainer");

const canvas = document.getElementById("arenaCanvas");
const ctx = canvas.getContext("2d");

// --- ARCADE SOUND EFFECTS (WEB AUDIO API) ---
let audioCtx = null;
let lastSfxTime = {};

function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSFX(name) {
  const nowMs = Date.now();
  if (lastSfxTime[name] && nowMs - lastSfxTime[name] < 120) return;
  lastSfxTime[name] = nowMs;

  const ac = getAudioCtx();
  if (!ac) return;
  const now = ac.currentTime;

  if (name === "dash") {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  } else if (name === "bump") {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  } else if (name === "zap") {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  } else if (name === "powerup") {
    [440, 554, 659, 880].forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.15, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.14);
    });
  } else if (name === "win") {
    [523, 659, 784, 1046].forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.1);
      gain.gain.setValueAtTime(0.2, now + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.26);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.26);
    });
  }
}

function triggerSFX(name) {
  playSFX(name);
  if (mode === "host") broadcast({ type: "sfx", name });
}

// --- PLAYER CUSTOMIZATION ---
let myAvatarData = null;
let myAudioData = null;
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

// 1. FACE UPLOAD & AUTO-CROP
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
      myAvatarData = avatarPreview.toDataURL("image/jpeg", 0.65);
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

// 2. 2-SECOND VOICE RECORDER (ELIMINATION SOUND)
recordBtn.addEventListener("click", async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];

    mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: "audio/webm" });
      const reader = new FileReader();
      reader.onloadend = () => {
        myAudioData = reader.result;
        playVoiceBtn.disabled = false;
        recordBtn.disabled = false;
        recordBtn.textContent = "🎙️ Re-record (2s)";
        recordStatus.textContent = "✅ Out sound ready!";
      };
      reader.readAsDataURL(blob);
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

function playSoundData(audioData, rate = 1) {
  if (!audioData) return;
  const audio = new Audio(audioData);
  audio.playbackRate = parseFloat(rate) || 1;
  audio.preservesPitch = false;
  audio.play().catch(() => {});
}

playVoiceBtn.addEventListener("click", () => {
  playSoundData(myAudioData, voiceEffect.value);
});

// --- LIVE VOICE CHAT (PEERJS MEDIA) ---
let localVoiceStream = null;
let voiceCalls = {};
let isMuted = false;

async function initVoiceChat() {
  isMuted = false;
  try {
    localVoiceStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    muteBtn.textContent = "🎤 Mic On";
    muteBtn.style.background = "#00a8b5";
    muteBtn.classList.remove("hidden");
  } catch (err) {
    localVoiceStream = null;
    muteBtn.textContent = "🔇 No Mic";
    muteBtn.style.background = "#444";
    muteBtn.classList.remove("hidden");
  }
}

function attachRemoteAudio(peerId, stream) {
  let audioEl = document.getElementById("voice-" + peerId);
  if (!audioEl) {
    audioEl = document.createElement("audio");
    audioEl.id = "voice-" + peerId;
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioContainer.appendChild(audioEl);
  }
  audioEl.srcObject = stream;
  audioEl.play().catch(() => {});
}

function connectVoiceToPeers() {
  if (!peer || !localVoiceStream) return;
  Object.keys(profiles).forEach((pid) => {
    if (pid !== myId && !voiceCalls[pid] && myId < pid) {
      const call = peer.call(pid, localVoiceStream);
      if (call) {
        voiceCalls[pid] = call;
        call.on("stream", (remoteStream) => attachRemoteAudio(pid, remoteStream));
        call.on("close", () => removeVoicePeer(pid));
      }
    }
  });
}

function setupIncomingVoiceHandler() {
  peer.on("call", (call) => {
    call.answer(localVoiceStream || undefined);
    voiceCalls[call.peer] = call;
    call.on("stream", (remoteStream) => attachRemoteAudio(call.peer, remoteStream));
    call.on("close", () => removeVoicePeer(call.peer));
  });
}

function removeVoicePeer(peerId) {
  if (voiceCalls[peerId]) {
    voiceCalls[peerId].close();
    delete voiceCalls[peerId];
  }
  const el = document.getElementById("voice-" + peerId);
  if (el) el.remove();
}

function stopVoiceChat() {
  Object.keys(voiceCalls).forEach(removeVoicePeer);
  voiceCalls = {};
  audioContainer.innerHTML = "";
  if (localVoiceStream) {
    localVoiceStream.getTracks().forEach((t) => t.stop());
    localVoiceStream = null;
  }
  muteBtn.classList.add("hidden");
}

muteBtn.addEventListener("click", () => {
  if (!localVoiceStream) return;
  isMuted = !isMuted;
  localVoiceStream.getAudioTracks().forEach((t) => (t.enabled = !isMuted));
  muteBtn.textContent = isMuted ? "🔇 Muted" : "🎤 Mic On";
  muteBtn.style.background = isMuted ? "#d91b6b" : "#00a8b5";
});

// --- MULTIPLAYER & WORLD STATE ---
const WORLD_SIZE = 800;
const CENTER = WORLD_SIZE / 2;
const MAX_RING = 330;
const COLORS = ["#00f3ff", "#ff9900", "#a855f7", "#22c55e", "#facc15", "#ff2a85"];

const POWERUP_TYPES = [
  { type: "giant", icon: "💪", color: "#a855f7", label: "GIANT" },
  { type: "speed", icon: "⚡", color: "#facc15", label: "SPEED" },
  { type: "shield", icon: "🛡️", color: "#00f3ff", label: "SHIELD" },
];

let mode = "solo";
let peer = null;
let connections = {};
let hostConn = null;
let myId = "local";

let profiles = {};
let avatarImages = {};

let state = {
  players: {},
  scores: {},
  sawblades: [],
  powerups: [],
  ringRadius: MAX_RING,
  laserAngle: 0,
  frameCount: 0,
  banner: "",
  roundOver: false,
};

let remoteInputs = {};
let keys = {};
let pendingDash = false;
let touchTarget = null;
let animationId = null;

let viewScale = 1;
let viewOffsetX = 0;
let viewOffsetY = 0;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  viewScale = Math.min(canvas.width, canvas.height) / WORLD_SIZE;
  viewOffsetX = (canvas.width - WORLD_SIZE * viewScale) / 2;
  viewOffsetY = (canvas.height - WORLD_SIZE * viewScale) / 2;
}
window.addEventListener("resize", resizeCanvas);

// --- INPUT HANDLING ---
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space") pendingDash = true;
  if (e.code === "KeyR" && !gameScreen.classList.contains("hidden") && mode !== "client") {
    resetRound();
  }
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

shoveBtn.addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  pendingDash = true;
});

canvas.addEventListener("pointerdown", (e) => updateTouch(e));
canvas.addEventListener("pointermove", (e) => {
  if (touchTarget) updateTouch(e);
});
window.addEventListener("pointerup", () => (touchTarget = null));

function updateTouch(e) {
  touchTarget = {
    x: (e.clientX - viewOffsetX) / viewScale,
    y: (e.clientY - viewOffsetY) / viewScale,
  };
}

function getMyInput() {
  let ix = 0;
  let iy = 0;

  if (keys["ArrowUp"] || keys["KeyW"]) iy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) iy += 1;
  if (keys["ArrowLeft"] || keys["KeyA"]) ix -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) ix += 1;

  const me = state.players[myId];
  if (touchTarget && me && me.alive) {
    const dx = touchTarget.x - me.x;
    const dy = touchTarget.y - me.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 12) {
      ix = dx / dist;
      iy = dy / dist;
    }
  }

  const dash = pendingDash;
  pendingDash = false;
  return { ix, iy, dash };
}

// --- PROFILE & MEDIA SYNC ---
function getMyProfile() {
  return {
    name: nicknameInput.value.trim() || "Player",
    avatarData: myAvatarData,
    audioData: myAudioData,
    voiceRate: parseFloat(voiceEffect.value) || 1,
  };
}

function saveProfile(id, prof) {
  profiles[id] = prof;
  if (prof.avatarData) {
    const img = new Image();
    img.src = prof.avatarData;
    avatarImages[id] = img;
  } else {
    delete avatarImages[id];
  }
}

function broadcast(msg) {
  Object.values(connections).forEach((conn) => {
    if (conn.open) conn.send(msg);
  });
}

// --- PEERJS ROOM CREATION & JOINING ---
function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

createRoomBtn.addEventListener("click", async () => {
  getAudioCtx();
  const code = generateCode();
  mpStatus.textContent = "Starting mic & creating room...";
  mode = "host";

  await initVoiceChat();

  peer = new Peer("squad-chaos-" + code);
  setupIncomingVoiceHandler();

  peer.on("open", (id) => {
    myId = id;
    profiles = {};
    avatarImages = {};
    connections = {};
    state.scores = {};
    saveProfile(myId, getMyProfile());

    roomBadge.textContent = "CODE: " + code;
    roomBadge.classList.remove("hidden");
    restartBtn.classList.remove("hidden");
    enterArena();
    resetRound();
  });

  peer.on("connection", (conn) => {
    conn.on("data", (data) => {
      if (data.type === "join") {
        connections[conn.peer] = conn;
        saveProfile(conn.peer, data.profile);
        addPlayerToArena(conn.peer, data.profile.name, false);

        broadcast({ type: "profiles", profiles });
        connectVoiceToPeers();
      } else if (data.type === "input") {
        remoteInputs[conn.peer] = data.input;
      }
    });

    conn.on("close", () => {
      delete connections[conn.peer];
      delete state.players[conn.peer];
      delete state.scores[conn.peer];
      delete remoteInputs[conn.peer];
      removeVoicePeer(conn.peer);
    });
  });

  peer.on("error", () => {
    mpStatus.textContent = "❌ Connection error. Try again!";
  });
});

joinRoomBtn.addEventListener("click", async () => {
  getAudioCtx();
  const code = roomCodeInput.value.trim().toUpperCase();
  if (code.length !== 4) {
    mpStatus.textContent = "Enter a 4-letter Room Code!";
    return;
  }

  mpStatus.textContent = "Starting mic & joining " + code + "...";
  mode = "client";

  await initVoiceChat();

  peer = new Peer();
  setupIncomingVoiceHandler();

  peer.on("open", (id) => {
    myId = id;
    hostConn = peer.connect("squad-chaos-" + code);

    hostConn.on("open", () => {
      hostConn.send({ type: "join", profile: getMyProfile() });
      roomBadge.textContent = "ROOM: " + code;
      roomBadge.classList.remove("hidden");
      restartBtn.classList.add("hidden");
      enterArena();
    });

    hostConn.on("data", (data) => {
      if (data.type === "profiles") {
        Object.entries(data.profiles).forEach(([pid, prof]) => {
          if (!profiles[pid]) saveProfile(pid, prof);
        });
        connectVoiceToPeers();
      } else if (data.type === "state") {
        state = data.state;
      } else if (data.type === "sfx") {
        playSFX(data.name);
      } else if (data.type === "eliminated") {
        const prof = profiles[data.id];
        if (prof && prof.audioData) {
          playSoundData(prof.audioData, prof.voiceRate);
        }
      }
    });

    hostConn.on("close", () => {
      alert("Host closed the room!");
      leaveArena();
    });
  });

  peer.on("error", () => {
    mpStatus.textContent = "❌ Room not found. Check the code!";
  });
});

soloBtn.addEventListener("click", () => {
  getAudioCtx();
  mode = "solo";
  myId = "local";
  profiles = {};
  avatarImages = {};
  state.scores = {};
  saveProfile(myId, getMyProfile());

  roomBadge.classList.add("hidden");
  muteBtn.classList.add("hidden");
  restartBtn.classList.remove("hidden");
  enterArena();
  resetRound();
});

restartBtn.addEventListener("click", () => {
  if (mode !== "client") resetRound();
});

// --- ARENA & PHYSICS ENGINE ---
function addPlayerToArena(id, name, isBot = false, emoji = "🤖") {
  const count = Object.keys(state.players).length;
  const angle = (count * Math.PI * 2) / 6;

  if (state.scores[id] === undefined) {
    state.scores[id] = 0;
  }

  state.players[id] = {
    id,
    name,
    x: CENTER + Math.cos(angle) * 140,
    y: CENTER + Math.sin(angle) * 140,
    vx: 0,
    vy: 0,
    radius: 30,
    speed: isBot ? 0.5 : 0.85,
    friction: 0.89,
    dashCooldown: 0,
    dashTimer: 0,
    giantTimer: 0,
    speedTimer: 0,
    shieldTimer: 0,
    alive: true,
    isBot,
    color: COLORS[count % COLORS.length],
    emoji,
  };
}

function resetRound() {
  state.ringRadius = MAX_RING;
  state.sawblades = [];
  state.powerups = [];
  state.laserAngle = 0;
  state.frameCount = 0;
  state.banner = "";
  state.roundOver = false;
  state.players = {};

  if (mode === "solo") {
    addPlayerToArena(myId, profiles[myId].name, false);
    addPlayerToArena("bot1", "Bot Rex", true, "🦖");
    addPlayerToArena("bot2", "Bot Nova", true, "👾");
    addPlayerToArena("bot3", "Bot Glitch", true, "🤡");
  } else if (mode === "host") {
    addPlayerToArena(myId, profiles[myId].name, false);
    Object.keys(connections).forEach((pid) => {
      const name = profiles[pid] ? profiles[pid].name : "Friend";
      addPlayerToArena(pid, name, false);
    });
  }
}

function spawnSawblade() {
  const angle = Math.random() * Math.PI * 2;
  const dist = MAX_RING + 45;
  const speed = 3.6 + Math.random() * 2.2;
  const targetAngle = angle + Math.PI + (Math.random() - 0.5) * 0.7;

  state.sawblades.push({
    x: CENTER + Math.cos(angle) * dist,
    y: CENTER + Math.sin(angle) * dist,
    vx: Math.cos(targetAngle) * speed,
    vy: Math.sin(targetAngle) * speed,
    radius: 18,
    spin: 0,
  });
}

function spawnPowerup() {
  if (state.powerups.length >= 2) return;
  const template = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
  const angle = Math.random() * Math.PI * 2;
  const dist = 40 + Math.random() * Math.max(20, state.ringRadius - 95);

  state.powerups.push({
    x: CENTER + Math.cos(angle) * dist,
    y: CENTER + Math.sin(angle) * dist,
    radius: 22,
    type: template.type,
    icon: template.icon,
    color: template.color,
    label: template.label,
  });
}

function applyInput(p, input) {
  if (!p || !p.alive || !input) return;
  const speedBoost = p.speedTimer > 0 ? 1.55 : 1;
  p.vx += input.ix * p.speed * speedBoost;
  p.vy += input.iy * p.speed * speedBoost;

  if (input.dash && p.dashCooldown <= 0) {
    const mag = Math.hypot(p.vx, p.vy);
    const angle = mag > 0.2 ? Math.atan2(p.vy, p.vx) : 0;
    const dashPower = p.speedTimer > 0 ? 20 : 16;
    p.vx += Math.cos(angle) * dashPower;
    p.vy += Math.sin(angle) * dashPower;
    p.dashCooldown = 45;
    p.dashTimer = 14;
    triggerSFX("dash");
  }
}

function updateHostPhysics() {
  state.frameCount++;
  const playerList = Object.values(state.players);

  if (state.ringRadius > 120) state.ringRadius -= 0.08;

  const laserActive = state.frameCount > 120;
  state.laserAngle += 0.015 + Math.min(state.frameCount * 0.00001, 0.02);

  if (state.frameCount % 150 === 0) spawnSawblade();
  if (state.frameCount % 360 === 180) spawnPowerup();

  applyInput(state.players[myId], getMyInput());

  Object.entries(remoteInputs).forEach(([pid, inp]) => {
    applyInput(state.players[pid], inp);
    inp.dash = false;
  });

  // Bot AI
  const me = state.players[myId];
  playerList.forEach((p) => {
    if (!p.isBot || !p.alive) return;
    const boost = p.speedTimer > 0 ? 1.45 : 1;
    const distToCenter = Math.hypot(p.x - CENTER, p.y - CENTER);

    if (distToCenter > state.ringRadius - 60) {
      const a = Math.atan2(CENTER - p.y, CENTER - p.x);
      p.vx += Math.cos(a) * p.speed * boost;
      p.vy += Math.sin(a) * p.speed * boost;
    } else if (state.powerups.length > 0) {
      const pu = state.powerups[0];
      const a = Math.atan2(pu.y - p.y, pu.x - p.x);
      p.vx += Math.cos(a) * p.speed * 0.75 * boost;
      p.vy += Math.sin(a) * p.speed * 0.75 * boost;
    } else if (me && me.alive) {
      const a = Math.atan2(me.y - p.y, me.x - p.x);
      p.vx += Math.cos(a) * p.speed * 0.65 * boost;
      p.vy += Math.sin(a) * p.speed * 0.65 * boost;
    }
  });

  // Move players & update timers
  playerList.forEach((p) => {
    if (!p.alive) return;
    p.vx *= p.friction;
    p.vy *= p.friction;
    p.x += p.vx;
    p.y += p.vy;

    if (p.dashCooldown > 0) p.dashCooldown--;
    if (p.dashTimer > 0) p.dashTimer--;
    if (p.giantTimer > 0) p.giantTimer--;
    if (p.speedTimer > 0) p.speedTimer--;
    if (p.shieldTimer > 0) p.shieldTimer--;

    p.radius = p.giantTimer > 0 ? 46 : 30;

    // Laser hit
    if (laserActive && p.shieldTimer <= 0) {
      const lx = Math.cos(state.laserAngle);
      const ly = Math.sin(state.laserAngle);
      const proj = Math.max(0, Math.min(state.ringRadius, (p.x - CENTER) * lx + (p.y - CENTER) * ly));
      const dist = Math.hypot(p.x - (CENTER + lx * proj), p.y - (CENTER + ly * proj));
      if (dist < p.radius + 7) {
        const resistance = p.giantTimer > 0 ? 0.55 : 1;
        p.vx += -ly * 12 * resistance;
        p.vy += lx * 12 * resistance;
        triggerSFX("zap");
      }
    }

    // Ring boundary elimination
    if (Math.hypot(p.x - CENTER, p.y - CENTER) > state.ringRadius) {
      p.alive = false;
      const prof = profiles[p.id];
      if (prof && prof.audioData) playSoundData(prof.audioData, prof.voiceRate);
      if (mode === "host") broadcast({ type: "eliminated", id: p.id });
    }
  });

  // Power-Up Pickups
  for (let i = state.powerups.length - 1; i >= 0; i--) {
    const pu = state.powerups[i];

    if (Math.hypot(pu.x - CENTER, pu.y - CENTER) > state.ringRadius - 15) {
      state.powerups.splice(i, 1);
      continue;
    }

    for (const p of playerList) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - pu.x, p.y - pu.y) < p.radius + pu.radius) {
        if (pu.type === "giant") p.giantTimer = 360;
        if (pu.type === "speed") p.speedTimer = 360;
        if (pu.type === "shield") p.shieldTimer = 360;
        triggerSFX("powerup");
        state.powerups.splice(i, 1);
        break;
      }
    }
  }

  // Player-to-Player Shoving Collisions
  for (let i = 0; i < playerList.length; i++) {
    for (let j = i + 1; j < playerList.length; j++) {
      const a = playerList[i];
      const b = playerList[j];
      if (!a.alive || !b.alive) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius;

      if (dist < minDist && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        let aForce = (a.dashTimer > 0 ? 17 : 5.5) + (a.giantTimer > 0 ? 9 : 0);
        let bForce = (b.dashTimer > 0 ? 17 : 5.5) + (b.giantTimer > 0 ? 9 : 0);

        if (b.shieldTimer > 0) aForce *= 0.25;
        else if (b.giantTimer > 0) aForce *= 0.55;

        if (a.shieldTimer > 0) bForce *= 0.25;
        else if (a.giantTimer > 0) bForce *= 0.55;

        b.vx += nx * aForce;
        b.vy += ny * aForce;
        a.vx -= nx * bForce;
        a.vy -= ny * bForce;
        triggerSFX("bump");
      }
    }
  }

  // Sawblades
  for (let i = state.sawblades.length - 1; i >= 0; i--) {
    const s = state.sawblades[i];
    s.x += s.vx;
    s.y += s.vy;
    s.spin += 0.25;

    playerList.forEach((p) => {
      if (!p.alive || p.shieldTimer > 0) return;
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist < p.radius + s.radius && dist > 0) {
        const resistance = p.giantTimer > 0 ? 0.55 : 1;
        p.vx += (dx / dist) * 15 * resistance;
        p.vy += (dy / dist) * 15 * resistance;
        triggerSFX("zap");
      }
    });

    if (Math.hypot(s.x - CENTER, s.y - CENTER) > MAX_RING + 140) {
      state.sawblades.splice(i, 1);
    }
  }

  // Check Winner & Update Scoreboard
  const alive = playerList.filter((p) => p.alive);
  if (!state.roundOver) {
    if (playerList.length > 1 && alive.length === 1) {
      const winner = alive[0];
      state.scores[winner.id] = (state.scores[winner.id] || 0) + 1;
      state.banner = `🏆 ${winner.name} WINS!`;
      state.roundOver = true;
      triggerSFX("win");
    } else if (alive.length === 0 && playerList.length > 0) {
      state.banner = "💀 EVERYONE OUT!";
      state.roundOver = true;
    }
  }

  if (mode === "host" && state.frameCount % 2 === 0) {
    broadcast({ type: "state", state });
  }
}

// --- LIVE SCOREBOARD DRAWING ---
function drawScoreboard(playerList) {
  if (playerList.length === 0) return;

  const sorted = [...playerList].sort(
    (a, b) => (state.scores[b.id] || 0) - (state.scores[a.id] || 0)
  );
  const topScore = state.scores[sorted[0].id] || 0;

  const boxW = 195;
  const rowH = 26;
  const boxH = 38 + sorted.length * rowH;
  const boxX = canvas.width - boxW - 14;
  const boxY = 62;

  ctx.save();
  ctx.fillStyle = "rgba(10, 14, 34, 0.82)";
  ctx.strokeStyle = "#00f3ff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#00f3ff";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("🏆 SCOREBOARD", boxX + 12, boxY + 23);

  sorted.forEach((p, idx) => {
    const y = boxY + 48 + idx * rowH;
    const wins = state.scores[p.id] || 0;
    const isLeader = topScore > 0 && wins === topScore;
    const statusIcon = p.alive ? "🟢" : "💀";
    const crown = isLeader ? "👑 " : "";

    ctx.fillStyle = p.alive ? "#ffffff" : "#7b84a8";
    ctx.font = isLeader ? "bold 13px sans-serif" : "13px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${statusIcon} ${crown}${p.name.slice(0, 10)}`, boxX + 10, y);

    ctx.fillStyle = "#ff2a85";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`${wins}W`, boxX + boxW - 12, y);
  });

  ctx.restore();
}

// --- RENDERING ---
function drawGame() {
  ctx.fillStyle = "#060814";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(viewOffsetX, viewOffsetY);
  ctx.scale(viewScale, viewScale);

  // Neon Cyber Ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, state.ringRadius, 0, Math.PI * 2);
  ctx.fillStyle = "#0f1535";
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#00f3ff";
  ctx.shadowColor = "#00f3ff";
  ctx.shadowBlur = 25;
  ctx.stroke();
  ctx.restore();

  // Power-Up Orbs
  const pulse = Math.sin(state.frameCount * 0.12) * 3;
  (state.powerups || []).forEach((pu) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(pu.x, pu.y, pu.radius + pulse, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(10, 14, 34, 0.88)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = pu.color;
    ctx.shadowColor = pu.color;
    ctx.shadowBlur = 18;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pu.icon, pu.x, pu.y + 1);

    ctx.fillStyle = pu.color;
    ctx.font = "bold 11px sans-serif";
    ctx.fillText(pu.label, pu.x, pu.y + pu.radius + 14);
    ctx.restore();
  });

  // Spinning Laser
  if (state.frameCount > 120) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(CENTER, CENTER);
    ctx.lineTo(
      CENTER + Math.cos(state.laserAngle) * state.ringRadius,
      CENTER + Math.sin(state.laserAngle) * state.ringRadius
    );
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#ff2a85";
    ctx.shadowColor = "#ff2a85";
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.restore();
  }

  // Center emitter hub
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#ff2a85";
  ctx.fill();

  // Sawblades
  state.sawblades.forEach((s) => {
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

  // Players
  const playerList = Object.values(state.players);
  playerList.forEach((p) => {
    if (!p.alive) return;

    if (p.speedTimer > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const img = avatarImages[p.id];
    if (img && img.complete) {
      ctx.drawImage(img, p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
      ctx.font = p.giantTimer > 0 ? "40px sans-serif" : "28px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.emoji || "😎", p.x, p.y + 2);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.lineWidth = p.dashTimer > 0 ? 6 : 3;
    ctx.strokeStyle =
      p.dashTimer > 0 ? "#ff2a85" : p.giantTimer > 0 ? "#a855f7" : p.color;
    ctx.stroke();

    if (p.shieldTimer > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0, 243, 255, 0.16)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#00f3ff";
      ctx.shadowColor = "#00f3ff";
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();
    }

    let badges = "";
    if (p.giantTimer > 0) badges += "💪";
    if (p.speedTimer > 0) badges += "⚡";
    if (p.shieldTimer > 0) badges += "🛡️";
    if (badges) {
      ctx.font = "18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(badges, p.x, p.y - p.radius - 10);
    }

    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.name, p.x, p.y + p.radius + 20);
  });

  if (state.banner) {
    ctx.fillStyle = "#ff2a85";
    ctx.font = "bold 42px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.banner, CENTER, CENTER - 40);
  }

  ctx.restore();

  // Top-Left Timer & Alive Count
  const seconds = Math.floor(state.frameCount / 60);
  const aliveCount = playerList.filter((p) => p.alive).length;
  ctx.fillStyle = "#00f3ff";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`⏱️ ${seconds}s  |  Alive: ${aliveCount}/${playerList.length}`, 16, 32);

  // Top-Right Live Scoreboard
  drawScoreboard(playerList);
}

function gameLoop() {
  if (mode === "client") {
    if (hostConn && hostConn.open) {
      hostConn.send({ type: "input", input: getMyInput() });
    }
  } else {
    updateHostPhysics();
  }

  drawGame();
  animationId = requestAnimationFrame(gameLoop);
}

// --- SCREEN MANAGEMENT ---
function enterArena() {
  mpStatus.textContent = "";
  lobby.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  resizeCanvas();
  gameLoop();
}

function leaveArena() {
  cancelAnimationFrame(animationId);
  stopVoiceChat();
  if (peer) {
    peer.destroy();
    peer = null;
  }
  connections = {};
  hostConn = null;
  state.scores = {};
  gameScreen.classList.add("hidden");
  lobby.classList.remove("hidden");
}

backBtn.addEventListener("click", leaveArena);
