// --- DOM ELEMENTS ---
const lobby = document.getElementById("lobby");
const gameScreen = document.getElementById("gameScreen");
const arenaContainer = document.getElementById("arenaContainer");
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
const jumpBtn = document.getElementById("jumpBtn");
const shoveBtn = document.getElementById("shoveBtn");
const bombHud = document.getElementById("bombHud");
const scoreboardEl = document.getElementById("scoreboard");
const audioContainer = document.getElementById("audioContainer");

// --- ARCADE SOUND EFFECTS (WEB AUDIO API) ---
let audioCtx = null;
let lastSfxTime = {};

function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playSFX(name) {
  const nowMs = Date.now();
  if (lastSfxTime[name] && nowMs - lastSfxTime[name] < 110) return;
  lastSfxTime[name] = nowMs;

  const ac = getAudioCtx();
  if (!ac) return;
  const now = ac.currentTime;

  const tone = (type, f1, f2, dur, vol = 0.16, delay = 0) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now + delay);
    if (f2) osc.frequency.exponentialRampToValueAtTime(f2, now + delay + dur);
    gain.gain.setValueAtTime(vol, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur);
  };

  if (name === "jump") tone("sine", 240, 560, 0.14, 0.15);
  else if (name === "pad") tone("triangle", 200, 920, 0.25, 0.2);
  else if (name === "dash") tone("triangle", 340, 120, 0.13, 0.18);
  else if (name === "pass") {
    tone("square", 520, 780, 0.1, 0.16, 0);
    tone("square", 780, 1040, 0.12, 0.16, 0.08);
  } else if (name === "teleport") {
    tone("sine", 700, 220, 0.2, 0.16, 0);
    tone("sine", 300, 900, 0.2, 0.16, 0.1);
  } else if (name === "zap") tone("sawtooth", 500, 130, 0.18, 0.15);
  else if (name === "boom") {
    tone("sawtooth", 140, 32, 0.45, 0.32, 0);
    tone("sine", 90, 25, 0.5, 0.35, 0.05);
  } else if (name === "win") {
    [523, 659, 784, 1046].forEach((f, i) => tone("triangle", f, f, 0.22, 0.18, i * 0.1));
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

faceUpload.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;
      previewCtx.clearRect(0, 0, 110, 110);
      previewCtx.drawImage(img, sx, sy, size, size, 0, 0, 110, 110);
      myAvatarData = avatarPreview.toDataURL("image/jpeg", 0.65);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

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
  let el = document.getElementById("voice-" + peerId);
  if (!el) {
    el = document.createElement("audio");
    el.id = "voice-" + peerId;
    el.autoplay = true;
    el.playsInline = true;
    audioContainer.appendChild(el);
  }
  el.srcObject = stream;
  el.play().catch(() => {});
}

function connectVoiceToPeers() {
  if (!peer || !localVoiceStream) return;
  Object.keys(profiles).forEach((pid) => {
    if (pid !== myId && !voiceCalls[pid] && myId < pid) {
      const call = peer.call(pid, localVoiceStream);
      if (call) {
        voiceCalls[pid] = call;
        call.on("stream", (s) => attachRemoteAudio(pid, s));
        call.on("close", () => removeVoicePeer(pid));
      }
    }
  });
}

function setupIncomingVoiceHandler() {
  peer.on("call", (call) => {
    call.answer(localVoiceStream || undefined);
    voiceCalls[call.peer] = call;
    call.on("stream", (s) => attachRemoteAudio(call.peer, s));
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

// --- 3D PARKOUR MAP DEFINITION (LARGE 110x110 OPEN ARENA) ---
const ARENA_HALF = 54;
const COLORS = [0x00f3ff, 0xff9900, 0xa855f7, 0x22c55e, 0xfacc15, 0xff2a85];

// Platforms: { x, y (bottom), z, w, h, d, color }
const PLATFORMS = [
  // Central Neon Tower (2 tiers)
  { x: 0, y: 0, z: 0, w: 18, h: 4, d: 18, color: 0x182252 },
  { x: 0, y: 4, z: 0, w: 10, h: 4, d: 10, color: 0x243275 },

  // 4 Corner Rooftops
  { x: -32, y: 0, z: -32, w: 20, h: 6, d: 20, color: 0x1b2554 },
  { x: 32, y: 0, z: -32, w: 20, h: 6, d: 20, color: 0x1b2554 },
  { x: -32, y: 0, z: 32, w: 20, h: 6, d: 20, color: 0x1b2554 },
  { x: 32, y: 0, z: 32, w: 20, h: 6, d: 20, color: 0x1b2554 },

  // Elevated Sky-Bridges connecting the rooftops
  { x: 0, y: 5.4, z: -32, w: 44, h: 0.6, d: 5, color: 0x00a8b5 },
  { x: 0, y: 5.4, z: 32, w: 44, h: 0.6, d: 5, color: 0x00a8b5 },
  { x: -32, y: 5.4, z: 0, w: 5, h: 0.6, d: 44, color: 0x00a8b5 },
  { x: 32, y: 5.4, z: 0, w: 5, h: 0.6, d: 44, color: 0x00a8b5 },

  // Parkour Stepping Blocks around the Center Tower
  { x: -14, y: 0, z: 0, w: 5, h: 2.2, d: 5, color: 0x3b2d7a },
  { x: 14, y: 0, z: 0, w: 5, h: 2.2, d: 5, color: 0x3b2d7a },
  { x: 0, y: 0, z: -14, w: 5, h: 2.2, d: 5, color: 0x3b2d7a },
  { x: 0, y: 0, z: 14, w: 5, h: 2.2, d: 5, color: 0x3b2d7a },
];

// Green Jump Pads (launch players high onto rooftops!)
const JUMP_PADS = [
  { x: -18, y: 0, z: -32, r: 2.8, power: 0.85 },
  { x: 18, y: 0, z: 32, r: 2.8, power: 0.85 },
  { x: -32, y: 0, z: 18, r: 2.8, power: 0.85 },
  { x: 32, y: 0, z: -18, r: 2.8, power: 0.85 },
  { x: 0, y: 4, z: -7, r: 2.2, power: 0.72 },
  { x: 0, y: 4, z: 7, r: 2.2, power: 0.72 },
];

// Cyan Speed Boost Strips
const SPEED_STRIPS = [
  { x: 0, z: -20, w: 12, d: 3.5 },
  { x: 0, z: 20, w: 12, d: 3.5 },
  { x: -20, z: 0, w: 3.5, d: 12 },
  { x: 20, z: 0, w: 3.5, d: 12 },
];

// Purple Teleporter Pairs (A <-> B)
const TELEPORTERS = [
  { x: -32, y: 6, z: -32, targetX: 32, targetY: 7, targetZ: 32, r: 2.6 },
  { x: 32, y: 6, z: 32, targetX: -32, targetY: 7, targetZ: -32, r: 2.6 },
  { x: -46, y: 0, z: 46, targetX: 46, targetY: 1, targetZ: -46, r: 2.6 },
  { x: 46, y: 0, z: -46, targetX: -46, targetY: 1, targetZ: 46, r: 2.6 },
];

// --- THREE.JS 3D ENGINE ---
let scene, camera, renderer;
let playerMeshes = {}; // id -> { group, headMat, bombMesh, nameSprite }
let laserMeshes = [];
let explosionParticles = [];

function init3DScene() {
  if (renderer) return;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060814);
  scene.fog = new THREE.FogExp2(0x060814, 0.009);

  camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 300);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  arenaContainer.innerHTML = "";
  arenaContainer.appendChild(renderer.domElement);

  // Lighting
  scene.add(new THREE.AmbientLight(0xffffff, 0.65));
  const dirLight = new THREE.DirectionalLight(0x00f3ff, 0.75);
  dirLight.position.set(30, 60, 25);
  scene.add(dirLight);

  const pinkLight = new THREE.PointLight(0xff2a85, 0.8, 120);
  pinkLight.position.set(0, 25, 0);
  scene.add(pinkLight);

  // Arena Floor + Neon Grid
  const floorGeo = new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0b0f26, roughness: 0.8 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const grid = new THREE.GridHelper(ARENA_HALF * 2, 36, 0x00f3ff, 0x1a224a);
  grid.position.y = 0.05;
  scene.add(grid);

  // Outer Glowing Arena Walls
  const wallMat = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
  });
  const wallH = 12;
  const wallLen = ARENA_HALF * 2;
  [
    [0, wallH / 2, -ARENA_HALF, 0],
    [0, wallH / 2, ARENA_HALF, 0],
    [-ARENA_HALF, wallH / 2, 0, Math.PI / 2],
    [ARENA_HALF, wallH / 2, 0, Math.PI / 2],
  ].forEach(([wx, wy, wz, rot]) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(wallLen, wallH), wallMat);
    w.position.set(wx, wy, wz);
    w.rotation.y = rot;
    scene.add(w);
  });

  // Build Platforms & Rooftops
  PLATFORMS.forEach((p) => {
    const geo = new THREE.BoxGeometry(p.w, p.h, p.d);
    const mat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.5 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.x, p.y + p.h / 2, p.z);
    scene.add(mesh);

    // Neon edge outline
    const edges = new THREE.EdgesGeometry(geo);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x00f3ff }));
    mesh.add(line);
  });

  // Build Green Jump Pads
  JUMP_PADS.forEach((pad) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.r, pad.r * 1.1, 0.35, 20),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    mesh.position.set(pad.x, pad.y + 0.18, pad.z);
    scene.add(mesh);
  });

  // Build Cyan Speed Strips
  SPEED_STRIPS.forEach((s) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(s.w, 0.15, s.d),
      new THREE.MeshBasicMaterial({ color: 0x00f3ff })
    );
    mesh.position.set(s.x, 0.08, s.z);
    scene.add(mesh);
  });

  // Build Purple Teleporters
  TELEPORTERS.forEach((tp) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(tp.r, 0.25, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(tp.x, tp.y + 0.3, tp.z);
    scene.add(ring);
  });

  // Build 2 Moving Pink Laser Gates
  laserMeshes = [];
  for (let i = 0; i < 2; i++) {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.7, 0.7),
      new THREE.MeshBasicMaterial({ color: 0xff2a85 })
    );
    scene.add(beam);
    laserMeshes.push(beam);
  }
}

window.addEventListener("resize", () => {
  if (!camera || !renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function createNameSprite(name) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const cx = c.getContext("2d");
  cx.fillStyle = "rgba(10,14,34,0.75)";
  cx.fillRect(10, 10, 236, 44);
  cx.fillStyle = "#ffffff";
  cx.font = "bold 28px sans-serif";
  cx.textAlign = "center";
  cx.textBaseline = "middle";
  cx.fillText(name.slice(0, 12), 128, 32);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4, 1, 1);
  return sprite;
}

function createPlayerMesh(p) {
  const group = new THREE.Group();

  // 3D Neon Body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.8, 1.1),
    new THREE.MeshStandardMaterial({ color: p.color })
  );
  body.position.y = 0.9;
  group.add(body);

  // 3D Head with Friend's Uploaded Face!
  const prof = profiles[p.id];
  let headMat;
  if (prof && prof.avatarData) {
    const tex = new THREE.TextureLoader().load(prof.avatarData);
    headMat = new THREE.MeshBasicMaterial({ map: tex });
  } else {
    headMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), headMat);
  head.position.y = 2.65;
  group.add(head);

  // Floating Nickname
  const nameSprite = createNameSprite(p.name);
  nameSprite.position.y = 4.3;
  group.add(nameSprite);

  // Ticking Neon Bomb above head (hidden unless they hold the bomb)
  const bombGroup = new THREE.Group();
  const bombBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xff1e42 })
  );
  const spark = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  spark.position.y = 1.15;
  bombGroup.add(bombBall, spark);
  bombGroup.position.y = 5.4;
  bombGroup.visible = false;
  group.add(bombGroup);

  scene.add(group);
  return { group, head, body, bombGroup, name: p.name, avatarData: prof ? prof.avatarData : null };
}

function spawnExplosion3D(x, y, z) {
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.7, 0.7),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff2a85 : 0xfacc15 })
    );
    mesh.position.set(x, y + 1.5, z);
    scene.add(mesh);
    explosionParticles.push({
      mesh,
      vx: (Math.random() - 0.5) * 1.1,
      vy: Math.random() * 0.9 + 0.2,
      vz: (Math.random() - 0.5) * 1.1,
      life: 45,
    });
  }
}

// --- MULTIPLAYER & GAME STATE ---
let mode = "solo";
let peer = null;
let connections = {};
let hostConn = null;
let myId = "local";
let profiles = {};

let state = {
  players: {},
  scores: {},
  bombHolder: null,
  bombTimer: 900, // 15 seconds at 60fps
  nextBombDelay: 0,
  frameCount: 0,
  banner: "",
  roundOver: false,
  lasers: [
    { x: 0, y: 1.2, z: -22, axis: "x" },
    { x: 0, y: 1.2, z: 22, axis: "x" },
  ],
};

let remoteInputs = {};
let keys = {};
let padDirs = { up: false, down: false, left: false, right: false };
let cameraYaw = 0;
let isDragging = false;
let lastMouseX = 0;
let pendingJump = false;
let pendingDash = false;
let animationId = null;

// --- INPUTS (KEYBOARD + MOUSE DRAG + MOBILE PAD) ---
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space") pendingJump = true;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyF") pendingDash = true;
  if (e.code === "KeyR" && !gameScreen.classList.contains("hidden") && mode !== "client") {
    resetRound();
  }
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

arenaContainer.addEventListener("pointerdown", (e) => {
  isDragging = true;
  lastMouseX = e.clientX;
});
window.addEventListener("pointermove", (e) => {
  if (!isDragging) return;
  const dx = e.clientX - lastMouseX;
  lastMouseX = e.clientX;
  cameraYaw -= dx * 0.008;
});
window.addEventListener("pointerup", () => (isDragging = false));

jumpBtn.addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  pendingJump = true;
});
shoveBtn.addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  pendingDash = true;
});

document.querySelectorAll(".pad-btn").forEach((btn) => {
  const dir = btn.dataset.dir;
  btn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    padDirs[dir] = true;
  });
  btn.addEventListener("pointerup", () => (padDirs[dir] = false));
  btn.addEventListener("pointerleave", () => (padDirs[dir] = false));
});

function getMyInput() {
  // Camera rotation via Arrow Left/Right or Q/E
  if (keys["ArrowLeft"] || keys["KeyQ"]) cameraYaw += 0.05;
  if (keys["ArrowRight"] || keys["KeyE"]) cameraYaw -= 0.05;

  let forward = 0;
  let strafe = 0;
  if (keys["KeyW"] || keys["ArrowUp"] || padDirs.up) forward += 1;
  if (keys["KeyS"] || keys["ArrowDown"] || padDirs.down) forward -= 1;
  if (keys["KeyD"] || padDirs.right) strafe += 1;
  if (keys["KeyA"] || padDirs.left) strafe -= 1;

  // Convert local movement to 3D world direction based on camera angle
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  let mx = -sin * forward + cos * strafe;
  let mz = -cos * forward - sin * strafe;

  const mag = Math.hypot(mx, mz);
  if (mag > 0) {
    mx /= mag;
    mz /= mag;
  }

  const jump = pendingJump;
  const dash = pendingDash;
  pendingJump = false;
  pendingDash = false;
  return { mx, mz, yaw: cameraYaw, jump, dash };
}

// --- PROFILE & PEERJS SYNC ---
function getMyProfile() {
  return {
    name: nicknameInput.value.trim() || "Player",
    avatarData: myAvatarData,
    audioData: myAudioData,
    voiceRate: parseFloat(voiceEffect.value) || 1,
  };
}

function broadcast(msg) {
  Object.values(connections).forEach((c) => {
    if (c.open) c.send(msg);
  });
}

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

createRoomBtn.addEventListener("click", async () => {
  getAudioCtx();
  const code = generateCode();
  mpStatus.textContent = "Starting mic & creating 3D room...";
  mode = "host";
  await initVoiceChat();

  peer = new Peer("squad-chaos-" + code);
  setupIncomingVoiceHandler();

  peer.on("open", (id) => {
    myId = id;
    profiles = {};
    connections = {};
    state.scores = {};
    profiles[myId] = getMyProfile();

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
        profiles[conn.peer] = data.profile;
        addPlayerToArena(conn.peer, data.profile.name, false);
        if (!state.bombHolder && Object.keys(state.players).length >= 2) {
          assignRandomBomb();
        }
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
      if (state.bombHolder === conn.peer) assignRandomBomb();
    });
  });

  peer.on("error", () => (mpStatus.textContent = "❌ Connection error. Try again!"));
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
        Object.assign(profiles, data.profiles);
        connectVoiceToPeers();
      } else if (data.type === "state") {
        state = data.state;
      } else if (data.type === "sfx") {
        playSFX(data.name);
      } else if (data.type === "eliminated") {
        spawnExplosion3D(data.x, data.y, data.z);
        const prof = profiles[data.id];
        if (prof && prof.audioData) playSoundData(prof.audioData, prof.voiceRate);
      }
    });

    hostConn.on("close", () => {
      alert("Host closed the room!");
      leaveArena();
    });
  });

  peer.on("error", () => (mpStatus.textContent = "❌ Room not found. Check the code!"));
});

soloBtn.addEventListener("click", () => {
  getAudioCtx();
  mode = "solo";
  myId = "local";
  profiles = {};
  state.scores = {};
  profiles[myId] = getMyProfile();

  roomBadge.classList.add("hidden");
  muteBtn.classList.add("hidden");
  restartBtn.classList.remove("hidden");
  enterArena();
  resetRound();
});

restartBtn.addEventListener("click", () => {
  if (mode !== "client") resetRound();
});

// --- 3D PARKOUR PHYSICS & BOMB TAG LOGIC (HOST / SOLO) ---
function addPlayerToArena(id, name, isBot = false) {
  const count = Object.keys(state.players).length;
  const angle = (count * Math.PI * 2) / 6;
  if (state.scores[id] === undefined) state.scores[id] = 0;

  state.players[id] = {
    id,
    name,
    x: Math.cos(angle) * 24,
    y: 1,
    z: Math.sin(angle) * 24,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    grounded: false,
    dashCooldown: 0,
    passCooldown: 0,
    speedTimer: 0,
    tpCooldown: 0,
    alive: true,
    isBot,
    color: COLORS[count % COLORS.length],
  };
}

function assignRandomBomb() {
  const alive = Object.values(state.players).filter((p) => p.alive);
  if (alive.length < 2) {
    state.bombHolder = null;
    return;
  }
  const pick = alive[Math.floor(Math.random() * alive.length)];
  state.bombHolder = pick.id;
  state.bombTimer = 900; // 15 seconds
}

function resetRound() {
  state.frameCount = 0;
  state.banner = "";
  state.roundOver = false;
  state.bombHolder = null;
  state.nextBombDelay = 0;
  state.players = {};

  if (mode === "solo") {
    addPlayerToArena(myId, profiles[myId].name, false);
    addPlayerToArena("bot1", "Bot Rex", true);
    addPlayerToArena("bot2", "Bot Nova", true);
    addPlayerToArena("bot3", "Bot Glitch", true);
    assignRandomBomb();
  } else if (mode === "host") {
    addPlayerToArena(myId, profiles[myId].name, false);
    Object.keys(connections).forEach((pid) => {
      addPlayerToArena(pid, profiles[pid] ? profiles[pid].name : "Friend", false);
    });
    if (Object.keys(state.players).length >= 2) assignRandomBomb();
  }
}

function applyPlayerInput(p, inp) {
  if (!p || !p.alive || !inp) return;
  const isHolder = state.bombHolder === p.id;
  const baseSpeed = (isHolder ? 0.145 : 0.12) * (p.speedTimer > 0 ? 1.55 : 1);

  p.vx += inp.mx * baseSpeed;
  p.vz += inp.mz * baseSpeed;

  if (Math.hypot(inp.mx, inp.mz) > 0.1) {
    p.yaw = Math.atan2(inp.mx, inp.mz);
  }

  if (inp.jump && p.grounded) {
    p.vy = 0.56;
    p.grounded = false;
    triggerSFX("jump");
  }

  if (inp.dash && p.dashCooldown <= 0) {
    const dx = Math.sin(p.yaw);
    const dz = Math.cos(p.yaw);
    p.vx += dx * 0.95;
    p.vz += dz * 0.95;
    p.dashCooldown = 55;
    triggerSFX("dash");
  }
}

function updateHostPhysics() {
  state.frameCount++;
  const playerList = Object.values(state.players);

  // Move the 2 Laser Gates back and forth
  state.lasers[0].x = Math.sin(state.frameCount * 0.03) * 26;
  state.lasers[1].x = -Math.sin(state.frameCount * 0.03) * 26;

  // Apply Host input
  applyPlayerInput(state.players[myId], getMyInput());

  // Apply Friends' inputs
  Object.entries(remoteInputs).forEach(([pid, inp]) => {
    applyPlayerInput(state.players[pid], inp);
    inp.jump = false;
    inp.dash = false;
  });

  // Update AI Bots (Solo Mode)
  const holder = state.players[state.bombHolder];
  playerList.forEach((bot) => {
    if (!bot.isBot || !bot.alive) return;
    let tx = 0, tz = 0;

    if (state.bombHolder === bot.id) {
      // Bot has bomb -> chase nearest alive player!
      let bestDist = 9999;
      playerList.forEach((other) => {
        if (other.id === bot.id || !other.alive) return;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < bestDist) {
          bestDist = d;
          tx = other.x - bot.x;
          tz = other.z - bot.z;
        }
      });
    } else if (holder && holder.alive) {
      // Run away from the bomb holder!
      tx = bot.x - holder.x;
      tz = bot.z - holder.z;
      if (Math.hypot(bot.x, bot.z) > 40) {
        tx -= bot.x * 0.08;
        tz -= bot.z * 0.08;
      }
    }

    const mag = Math.hypot(tx, tz) || 1;
    applyPlayerInput(bot, {
      mx: (tx / mag) * 0.85,
      mz: (tz / mag) * 0.85,
      jump: bot.grounded && Math.random() < 0.015,
      dash: false,
    });
  });

  // Integrate Movement, Gravity, Platforms, Jump Pads, Speed Strips, Teleporters & Lasers
  playerList.forEach((p) => {
    if (!p.alive) return;

    p.vx *= 0.84;
    p.vz *= 0.84;
    p.vy -= 0.026; // Gravity

    const prevY = p.y;
    p.x += p.vx;
    p.y += p.vy;
    p.z += p.vz;

    if (p.dashCooldown > 0) p.dashCooldown--;
    if (p.passCooldown > 0) p.passCooldown--;
    if (p.speedTimer > 0) p.speedTimer--;
    if (p.tpCooldown > 0) p.tpCooldown--;

    // Keep inside outer neon walls
    p.x = Math.max(-ARENA_HALF + 1.5, Math.min(ARENA_HALF - 1.5, p.x));
    p.z = Math.max(-ARENA_HALF + 1.5, Math.min(ARENA_HALF - 1.5, p.z));

    p.grounded = false;

    // Ground floor collision
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
    }

    // Platform / Rooftop collisions
    for (const plat of PLATFORMS) {
      const halfW = plat.w / 2 + 0.7;
      const halfD = plat.d / 2 + 0.7;
      const topY = plat.y + plat.h;

      if (Math.abs(p.x - plat.x) < halfW && Math.abs(p.z - plat.z) < halfD) {
        // Landing on top of rooftop/bridge
        if (prevY >= topY - 0.6 && p.y <= topY && p.vy <= 0) {
          p.y = topY;
          p.vy = 0;
          p.grounded = true;
        } else if (p.y < topY - 0.4 && p.y + 3.2 > plat.y) {
          // Push out of side walls
          const dx = p.x - plat.x;
          const dz = p.z - plat.z;
          const penX = halfW - Math.abs(dx);
          const penZ = halfD - Math.abs(dz);
          if (penX < penZ) {
            p.x += dx > 0 ? penX : -penX;
            p.vx = 0;
          } else {
            p.z += dz > 0 ? penZ : -penZ;
            p.vz = 0;
          }
        }
      }
    }

    // Jump Pads
    for (const pad of JUMP_PADS) {
      if (Math.hypot(p.x - pad.x, p.z - pad.z) < pad.r && Math.abs(p.y - pad.y) < 1.2) {
        p.vy = pad.power;
        p.grounded = false;
        triggerSFX("pad");
      }
    }

    // Speed Boost Strips
    for (const s of SPEED_STRIPS) {
      if (p.y < 1 && Math.abs(p.x - s.x) < s.w / 2 && Math.abs(p.z - s.z) < s.d / 2) {
        p.speedTimer = 90;
      }
    }

    // Teleporters
    if (p.tpCooldown <= 0) {
      for (const tp of TELEPORTERS) {
        if (Math.hypot(p.x - tp.x, p.z - tp.z) < tp.r && Math.abs(p.y - tp.y) < 1.5) {
          p.x = tp.targetX;
          p.y = tp.targetY;
          p.z = tp.targetZ;
          p.tpCooldown = 120; // 2s cooldown
          triggerSFX("teleport");
          break;
        }
      }
    }

    // Moving Pink Laser Gates
    state.lasers.forEach((l) => {
      if (Math.abs(p.x - l.x) < 11.5 && Math.abs(p.z - l.z) < 1.3 && Math.abs(p.y - l.y) < 1.8) {
        p.vz += p.z > l.z ? 0.9 : -0.9;
        p.vy = 0.25;
        triggerSFX("zap");
      }
    });
  });

  // Player-to-Player Shoving & Bomb Passing!
  for (let i = 0; i < playerList.length; i++) {
    for (let j = i + 1; j < playerList.length; j++) {
      const a = playerList[i];
      const b = playerList[j];
      if (!a.alive || !b.alive) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dy = Math.abs(b.y - a.y);
      const dist = Math.hypot(dx, dz);

      if (dist < 2.2 && dy < 2.5 && dist > 0.01) {
        const nx = dx / dist;
        const nz = dz / dist;
        const push = (a.dashCooldown > 40 || b.dashCooldown > 40) ? 0.85 : 0.35;

        b.vx += nx * push;
        b.vz += nz * push;
        a.vx -= nx * push;
        a.vz -= nz * push;

        // Pass the Bomb!
        if (state.bombHolder === a.id && a.passCooldown <= 0) {
          state.bombHolder = b.id;
          b.passCooldown = 50;
          triggerSFX("pass");
        } else if (state.bombHolder === b.id && b.passCooldown <= 0) {
          state.bombHolder = a.id;
          a.passCooldown = 50;
          triggerSFX("pass");
        }
      }
    }
  }

  // Bomb Countdown & Explosion
  if (state.bombHolder && !state.roundOver) {
    state.bombTimer--;
    if (state.bombTimer <= 0) {
      const victim = state.players[state.bombHolder];
      if (victim) {
        victim.alive = false;
        spawnExplosion3D(victim.x, victim.y, victim.z);
        triggerSFX("boom");
        const prof = profiles[victim.id];
        if (prof && prof.audioData) playSoundData(prof.audioData, prof.voiceRate);
        if (mode === "host") {
          broadcast({ type: "eliminated", id: victim.id, x: victim.x, y: victim.y, z: victim.z });
        }
      }
      state.bombHolder = null;
      state.nextBombDelay = 100; // 1.6s pause before next bomb
    }
  } else if (state.nextBombDelay > 0 && !state.roundOver) {
    state.nextBombDelay--;
    if (state.nextBombDelay === 0) assignRandomBomb();
  }

  // Check Winner
  const alive = playerList.filter((p) => p.alive);
  if (!state.roundOver && playerList.length >= 2 && alive.length === 1) {
    const winner = alive[0];
    state.scores[winner.id] = (state.scores[winner.id] || 0) + 1;
    state.banner = `🏆 ${winner.name} WINS!`;
    state.roundOver = true;
    state.bombHolder = null;
    triggerSFX("win");
  }

  if (mode === "host" && state.frameCount % 2 === 0) {
    broadcast({ type: "state", state });
  }
}

// --- 3D RENDERING & HUD SYNC ---
function updateScoreboardHTML(playerList) {
  const sorted = [...playerList].sort(
    (a, b) => (state.scores[b.id] || 0) - (state.scores[a.id] || 0)
  );
  const topScore = sorted.length ? state.scores[sorted[0].id] || 0 : 0;

  let html = `<div class="sb-title">🏆 SCOREBOARD</div>`;
  sorted.forEach((p) => {
    const wins = state.scores[p.id] || 0;
    const crown = topScore > 0 && wins === topScore ? "👑 " : "";
    const icon = !p.alive ? "💀" : state.bombHolder === p.id ? "💣" : "🟢";
    html += `<div class="sb-row"><span>${icon} ${crown}${p.name.slice(0, 9)}</span><span class="sb-wins">${wins}W</span></div>`;
  });
  scoreboardEl.innerHTML = html;
}

function render3D() {
  const playerList = Object.values(state.players);

  // Sync moving lasers
  if (state.lasers && laserMeshes.length === 2) {
    laserMeshes[0].position.set(state.lasers[0].x, state.lasers[0].y, state.lasers[0].z);
    laserMeshes[1].position.set(state.lasers[1].x, state.lasers[1].y, state.lasers[1].z);
  }

  // Sync 3D Player Meshes
  const activeIds = new Set(Object.keys(state.players));
  Object.keys(playerMeshes).forEach((pid) => {
    if (!activeIds.has(pid)) {
      scene.remove(playerMeshes[pid].group);
      delete playerMeshes[pid];
    }
  });

  playerList.forEach((p) => {
    const prof = profiles[p.id];
    const currentAvatar = prof ? prof.avatarData : null;

    if (!playerMeshes[p.id] || playerMeshes[p.id].avatarData !== currentAvatar) {
      if (playerMeshes[p.id]) scene.remove(playerMeshes[p.id].group);
      playerMeshes[p.id] = createPlayerMesh(p);
    }

    const pm = playerMeshes[p.id];
    pm.group.visible = p.alive;
    if (!p.alive) return;

    pm.group.position.set(p.x, p.y, p.z);
    pm.group.rotation.y = p.yaw;

    const hasBomb = state.bombHolder === p.id;
    pm.bombGroup.visible = hasBomb;
    if (hasBomb) {
      const pulse = 1 + Math.sin(state.frameCount * 0.3) * 0.22;
      pm.bombGroup.scale.set(pulse, pulse, pulse);
    }
  });

  // Update Explosion Particles
  for (let i = explosionParticles.length - 1; i >= 0; i--) {
    const ep = explosionParticles[i];
    ep.mesh.position.x += ep.vx;
    ep.mesh.position.y += ep.vy;
    ep.mesh.position.z += ep.vz;
    ep.vy -= 0.035;
    ep.life--;
    if (ep.life <= 0) {
      scene.remove(ep.mesh);
      explosionParticles.splice(i, 1);
    }
  }

  // 3rd-Person Camera Follow (tracks you, or spectates an alive friend if you exploded!)
  let camTarget = state.players[myId];
  if (!camTarget || !camTarget.alive) {
    camTarget = playerList.find((p) => p.alive) || { x: 0, y: 6, z: 0 };
  }

  const camDist = 14;
  const camHeight = 7.5;
  const desiredX = camTarget.x + Math.sin(cameraYaw) * camDist;
  const desiredY = camTarget.y + camHeight;
  const desiredZ = camTarget.z + Math.cos(cameraYaw) * camDist;

  camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), 0.14);
  camera.lookAt(camTarget.x, camTarget.y + 2.5, camTarget.z);

  // Update Bomb Banner HUD
  if (state.banner) {
    bombHud.textContent = state.banner;
  } else if (playerList.length < 2) {
    bombHud.textContent = "⏳ Waiting for friends to join...";
  } else if (state.bombHolder && state.players[state.bombHolder]) {
    const secs = Math.max(0, Math.ceil(state.bombTimer / 60));
    const holderName = state.players[state.bombHolder].name;
    bombHud.textContent = `💣 ${holderName} has the bomb! (${secs}s)`;
  } else {
    bombHud.textContent = "💣 Picking next bomb...";
  }

  if (state.frameCount % 10 === 0) updateScoreboardHTML(playerList);

  renderer.render(scene, camera);
}

function gameLoop() {
  if (mode === "client") {
    if (hostConn && hostConn.open) {
      hostConn.send({ type: "input", input: getMyInput() });
    }
  } else {
    updateHostPhysics();
  }

  render3D();
  animationId = requestAnimationFrame(gameLoop);
}

// --- SCREEN MANAGEMENT ---
function enterArena() {
  mpStatus.textContent = "";
  lobby.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  init3DScene();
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
