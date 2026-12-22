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

const bombTimeSelect = document.getElementById("bombTimeSelect");
const botCountSelect = document.getElementById("botCountSelect");

const createRoomBtn = document.getElementById("createRoomBtn");
const joinRoomBtn = document.getElementById("joinRoomBtn");
const roomCodeInput = document.getElementById("roomCodeInput");
const mpStatus = document.getElementById("mpStatus");
const soloBtn = document.getElementById("soloBtn");

const roomBadge = document.getElementById("roomBadge");
const droneBtn = document.getElementById("droneBtn");
const muteBtn = document.getElementById("muteBtn");
const restartBtn = document.getElementById("restartBtn");
const backBtn = document.getElementById("backBtn");
const jumpBtn = document.getElementById("jumpBtn");
const shoveBtn = document.getElementById("shoveBtn");
const bombHud = document.getElementById("bombHud");
const scoreboardEl = document.getElementById("scoreboard");
const killFeedEl = document.getElementById("killFeed");
const minimapCanvas = document.getElementById("minimap");
const mmCtx = minimapCanvas.getContext("2d");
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
  else if (name === "powerup") {
    [440, 554, 659, 880].forEach((f, i) => tone("sine", f, f, 0.13, 0.15, i * 0.05));
  } else if (name === "pass") {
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
  previewCtx.fillRect(0, 0, 100, 100);
  previewCtx.font = "44px sans-serif";
  previewCtx.textAlign = "center";
  previewCtx.textBaseline = "middle";
  previewCtx.fillText("😎", 50, 54);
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
      previewCtx.clearRect(0, 0, 100, 100);
      previewCtx.drawImage(img, sx, sy, size, size, 0, 0, 100, 100);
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

// --- HUGE 180x180 FLOATING SKY-ARENA DEFINITION ---
const ARENA_HALF = 90;
const COLORS = [0x00f3ff, 0xff9900, 0xa855f7, 0x22c55e, 0xfacc15, 0xff2a85];

const PLATFORMS = [
  { x: 0, y: 0, z: 0, w: 24, h: 4, d: 24, color: 0x182252 },
  { x: 0, y: 4, z: 0, w: 14, h: 4, d: 14, color: 0x243275 },
  { x: 0, y: 8, z: 0, w: 7, h: 3, d: 7, color: 0x3b2d7a },
  { x: -38, y: 0, z: -38, w: 22, h: 6, d: 22, color: 0x1b2554 },
  { x: 38, y: 0, z: -38, w: 22, h: 6, d: 22, color: 0x1b2554 },
  { x: -38, y: 0, z: 38, w: 22, h: 6, d: 22, color: 0x1b2554 },
  { x: 38, y: 0, z: 38, w: 22, h: 6, d: 22, color: 0x1b2554 },
  { x: -72, y: 0, z: -72, w: 18, h: 9, d: 18, color: 0x2a1b54 },
  { x: 72, y: 0, z: -72, w: 18, h: 9, d: 18, color: 0x2a1b54 },
  { x: -72, y: 0, z: 72, w: 18, h: 9, d: 18, color: 0x2a1b54 },
  { x: 72, y: 0, z: 72, w: 18, h: 9, d: 18, color: 0x2a1b54 },
  { x: 0, y: 5.4, z: -38, w: 54, h: 0.6, d: 5, color: 0x00a8b5 },
  { x: 0, y: 5.4, z: 38, w: 54, h: 0.6, d: 5, color: 0x00a8b5 },
  { x: -38, y: 5.4, z: 0, w: 5, h: 0.6, d: 54, color: 0x00a8b5 },
  { x: 38, y: 5.4, z: 0, w: 5, h: 0.6, d: 54, color: 0x00a8b5 },
  { x: 0, y: 0, z: -72, w: 26, h: 4, d: 12, color: 0x1e2c63 },
  { x: 0, y: 0, z: 72, w: 26, h: 4, d: 12, color: 0x1e2c63 },
  { x: -72, y: 0, z: 0, w: 12, h: 4, d: 26, color: 0x1e2c63 },
  { x: 72, y: 0, z: 0, w: 12, h: 4, d: 26, color: 0x1e2c63 },
  { x: -18, y: 0, z: 0, w: 6, h: 2.2, d: 6, color: 0x3b2d7a },
  { x: 18, y: 0, z: 0, w: 6, h: 2.2, d: 6, color: 0x3b2d7a },
  { x: 0, y: 0, z: -18, w: 6, h: 2.2, d: 6, color: 0x3b2d7a },
  { x: 0, y: 0, z: 18, w: 6, h: 2.2, d: 6, color: 0x3b2d7a },
];

const FALLING_TILES = [
  { x: -19, y: 5.4, z: -19, w: 7, h: 0.6, d: 7 },
  { x: 19, y: 5.4, z: -19, w: 7, h: 0.6, d: 7 },
  { x: -19, y: 5.4, z: 19, w: 7, h: 0.6, d: 7 },
  { x: 19, y: 5.4, z: 19, w: 7, h: 0.6, d: 7 },
  { x: -55, y: 7.4, z: -55, w: 8, h: 0.6, d: 8 },
  { x: 55, y: 7.4, z: 55, w: 8, h: 0.6, d: 8 },
];

const JUMP_PADS = [
  { x: -22, y: 0, z: -38, r: 3.2, power: 0.9 },
  { x: 22, y: 0, z: 38, r: 3.2, power: 0.9 },
  { x: -38, y: 0, z: 22, r: 3.2, power: 0.9 },
  { x: 38, y: 0, z: -22, r: 3.2, power: 0.9 },
  { x: -56, y: 0, z: -72, r: 3.2, power: 1.05 },
  { x: 56, y: 0, z: 72, r: 3.2, power: 1.05 },
  { x: -72, y: 0, z: 56, r: 3.2, power: 1.05 },
  { x: 72, y: 0, z: -56, r: 3.2, power: 1.05 },
  { x: 0, y: 4, z: -9, r: 2.4, power: 0.78 },
  { x: 0, y: 4, z: 9, r: 2.4, power: 0.78 },
];

const SPEED_STRIPS = [
  { x: 0, z: -24, w: 16, d: 4 },
  { x: 0, z: 24, w: 16, d: 4 },
  { x: -24, z: 0, w: 4, d: 16 },
  { x: 24, z: 0, w: 4, d: 16 },
  { x: 0, z: -56, w: 20, d: 4 },
  { x: 0, z: 56, w: 20, d: 4 },
];

const TELEPORTERS = [
  { x: -38, y: 6, z: -38, targetX: 38, targetY: 7, targetZ: 38, r: 2.8 },
  { x: 38, y: 6, z: 38, targetX: -38, targetY: 7, targetZ: -38, r: 2.8 },
  { x: -72, y: 9, z: 72, targetX: 72, targetY: 10, targetZ: -72, r: 2.8 },
  { x: 72, y: 9, z: -72, targetX: -72, targetY: 10, targetZ: 72, r: 2.8 },
];

const POWERUP_SPAWNS = [
  { x: 0, y: 12.2, z: 0 },
  { x: -38, y: 7.2, z: 38 },
  { x: 38, y: 7.2, z: -38 },
  { x: -72, y: 10.2, z: -72 },
  { x: 72, y: 10.2, z: 72 },
  { x: 0, y: 5.2, z: -72 },
  { x: 0, y: 5.2, z: 72 },
];

const POWERUP_TYPES = [
  { type: "ghost", color: 0xa855f7, label: "👻 Ghost Mode" },
  { type: "freeze", color: 0x00f3ff, label: "❄️ Freeze Blast" },
  { type: "jump", color: 0x22c55e, label: "🚀 Super Jump" },
];

// --- THREE.JS 3D ENGINE + SKY DOME + CITY BELOW ---
let scene, camera, renderer;
let playerMeshes = {};
let laserMeshes = [];
let tileMeshes = [];
let powerupMeshes = {};
let skyRings = [];
let starField = null;
let cityTraffic = [];
let bombLight = null;
let trailParticles = [];
let explosionParticles = [];
let screenShake = 0;

function createSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const cx = c.getContext("2d");

  // Rich twilight-cyberpunk vertical gradient
  const grad = cx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#030512"); // Deep space zenith
  grad.addColorStop(0.28, "#0e133b"); // Midnight indigo
  grad.addColorStop(0.46, "#3b175c"); // Vibrant violet
  grad.addColorStop(0.55, "#c92a76"); // Glowing magenta horizon
  grad.addColorStop(0.62, "#ff7b3a"); // Sunset orange glow
  grad.addColorStop(0.75, "#151233"); // Below horizon city haze
  grad.addColorStop(1.0, "#050714");
  cx.fillStyle = grad;
  cx.fillRect(0, 0, 512, 512);

  // Soft glowing aurora/nebula clouds in the upper sky
  for (let i = 0; i < 35; i++) {
    const x = Math.random() * 512;
    const y = 70 + Math.random() * 190;
    const r = 30 + Math.random() * 65;
    const cg = cx.createRadialGradient(x, y, 2, x, y, r);
    cg.addColorStop(0, i % 2 === 0 ? "rgba(0, 243, 255, 0.14)" : "rgba(255, 42, 133, 0.14)");
    cg.addColorStop(1, "rgba(0, 0, 0, 0)");
    cx.fillStyle = cg;
    cx.beginPath();
    cx.arc(x, y, r, 0, Math.PI * 2);
    cx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function createWindowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const cx = c.getContext("2d");
  cx.fillStyle = "#0b1026";
  cx.fillRect(0, 0, 128, 256);

  const winColors = ["#00f3ff", "#ff2a85", "#facc15", "#a855f7", "#ffffff"];
  for (let y = 8; y < 248; y += 14) {
    for (let x = 8; x < 120; x += 14) {
      if (Math.random() < 0.48) {
        cx.fillStyle = winColors[Math.floor(Math.random() * winColors.length)];
        cx.fillRect(x, y, 8, 8);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildCityBelow() {
  const CITY_Y = -95;

  // Vast city ground plane
  const cityGround = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.MeshBasicMaterial({ color: 0x050714 })
  );
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = CITY_Y;
  scene.add(cityGround);

  // Glowing neon street grid far below
  const cityGrid = new THREE.GridHelper(700, 40, 0xff2a85, 0x161b40);
  cityGrid.position.y = CITY_Y + 0.3;
  scene.add(cityGrid);

  // Procedural Skyscrapers with lit windows
  const winTex = createWindowTexture();
  const bldgMat = new THREE.MeshBasicMaterial({ map: winTex });
  const roofColors = [0x00f3ff, 0xff2a85, 0xa855f7];

  for (let i = 0; i < 130; i++) {
    const bx = (Math.random() - 0.5) * 620;
    const bz = (Math.random() - 0.5) * 620;
    const bw = 10 + Math.random() * 18;
    const bd = 10 + Math.random() * 18;
    const bh = 16 + Math.random() * 48; // Tops reach at most y = -31 (well below arena!)

    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
    bldg.position.set(bx, CITY_Y + bh / 2, bz);
    scene.add(bldg);

    // Glowing neon roof trim on taller towers
    if (bh > 36) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.5, 0.8, bd + 0.5),
        new THREE.MeshBasicMaterial({ color: roofColors[i % roofColors.length] })
      );
      cap.position.set(bx, CITY_Y + bh + 0.4, bz);
      scene.add(cap);
    }
  }

  // Moving neon traffic streaks across the city highways
  cityTraffic = [];
  for (let i = 0; i < 28; i++) {
    const alongX = i % 2 === 0;
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? 7 : 1.4, 0.8, alongX ? 1.4 : 7),
      new THREE.MeshBasicMaterial({ color: alongX ? 0x00f3ff : 0xff2a85 })
    );
    car.position.set(
      (Math.random() - 0.5) * 520,
      CITY_Y + 1.5,
      (Math.random() - 0.5) * 520
    );
    scene.add(car);
    cityTraffic.push({
      mesh: car,
      alongX,
      speed: (Math.random() * 0.9 + 0.5) * (Math.random() < 0.5 ? 1 : -1),
    });
  }
}

function init3DScene() {
  if (renderer) return;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x140d2b, 0.0018);

  camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1100);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  arenaContainer.innerHTML = "";
  arenaContainer.appendChild(renderer.domElement);

  // Lighting
  scene.add(new THREE.AmbientLight(0xffffff, 0.78));
  const dirLight = new THREE.DirectionalLight(0x00f3ff, 0.85);
  dirLight.position.set(50, 100, 40);
  scene.add(dirLight);

  const pinkLight = new THREE.PointLight(0xff2a85, 1.0, 220);
  pinkLight.position.set(0, 45, 0);
  scene.add(pinkLight);

  bombLight = new THREE.PointLight(0xff1e42, 0, 32);
  scene.add(bombLight);

  // 1. BEAUTIFUL GRADIENT SKY DOME
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(520, 32, 24),
    new THREE.MeshBasicMaterial({ map: createSkyTexture(), side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // 2. 3D STARFIELD
  const starCount = 1400;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 700;
    starPos[i * 3 + 1] = Math.random() * 240 + 25;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 700;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starField = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, transparent: true, opacity: 0.9, fog: false })
  );
  scene.add(starField);

  // 3. SYNTHWAVE SUN ON HORIZON
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(52, 36),
    new THREE.MeshBasicMaterial({ color: 0xff4d88, fog: false })
  );
  sun.position.set(0, 58, -360);
  scene.add(sun);

  const sunHalo = new THREE.Mesh(
    new THREE.RingGeometry(52, 66, 36),
    new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.35, fog: false })
  );
  sunHalo.position.set(0, 58, -361);
  scene.add(sunHalo);

  // 4. GIANT ROTATING HOLOGRAPHIC SKY RINGS
  skyRings = [];
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(68, 0.5, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.35 })
  );
  ring1.position.y = 54;
  ring1.rotation.x = Math.PI / 2.2;
  scene.add(ring1);
  skyRings.push(ring1);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(48, 0.4, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xff2a85, transparent: true, opacity: 0.42 })
  );
  ring2.position.y = 54;
  ring2.rotation.x = Math.PI / 1.8;
  scene.add(ring2);
  skyRings.push(ring2);

  // 5. BUILD THE CYBERPUNK CITY BELOW!
  buildCityBelow();

  // 6. FLOATING SKY-ARENA DECK (Thick hovering platform + underside thrusters!)
  const deckGeo = new THREE.BoxGeometry(ARENA_HALF * 2, 4.5, ARENA_HALF * 2);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x0a0f26, roughness: 0.6, metalness: 0.35 });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -2.25;
  scene.add(deck);

  const deckEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(deckGeo),
    new THREE.LineBasicMaterial({ color: 0x00f3ff })
  );
  deck.add(deckEdges);

  // Glowing Cyan Underside Thrusters (Visible in Drone Mode!)
  [
    [-65, -65],
    [65, -65],
    [-65, 65],
    [65, 65],
    [0, 0],
  ].forEach(([tx, tz]) => {
    const thruster = new THREE.Mesh(
      new THREE.CylinderGeometry(8, 3, 12, 16),
      new THREE.MeshBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.55 })
    );
    thruster.position.set(tx, -10, tz);
    scene.add(thruster);
  });

  // Outer Tower Light Beacons
  [
    [-72, -72],
    [72, -72],
    [-72, 72],
    [72, 72],
  ].forEach(([bx, bz]) => {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 2.2, 110, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    beam.position.set(bx, 64, bz);
    scene.add(beam);
  });

  const grid = new THREE.GridHelper(ARENA_HALF * 2, 48, 0xff2a85, 0x16204a);
  grid.position.y = 0.05;
  scene.add(grid);

  const wallMat = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
  });
  const wallH = 10;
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

  PLATFORMS.forEach((p) => {
    const geo = new THREE.BoxGeometry(p.w, p.h, p.d);
    const mat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.4, metalness: 0.3 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.x, p.y + p.h / 2, p.z);
    scene.add(mesh);

    mesh.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0x00f3ff })
      )
    );
  });

  tileMeshes = [];
  FALLING_TILES.forEach((t) => {
    const geo = new THREE.BoxGeometry(t.w, t.h, t.d);
    const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(t.x, t.y + t.h / 2, t.z);
    scene.add(mesh);
    tileMeshes.push(mesh);
  });

  JUMP_PADS.forEach((pad) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.r, pad.r * 1.1, 0.35, 20),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    mesh.position.set(pad.x, pad.y + 0.18, pad.z);
    scene.add(mesh);
  });

  SPEED_STRIPS.forEach((s) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(s.w, 0.15, s.d),
      new THREE.MeshBasicMaterial({ color: 0x00f3ff })
    );
    mesh.position.set(s.x, 0.08, s.z);
    scene.add(mesh);
  });

  TELEPORTERS.forEach((tp) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(tp.r, 0.28, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(tp.x, tp.y + 0.3, tp.z);
    scene.add(ring);
  });

  laserMeshes = [];
  for (let i = 0; i < 2; i++) {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.7, 0.7),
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
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(4, 1, 1);
  return sprite;
}

// --- 3D HUMANOID CHARACTER ---
function createPlayerMesh(p) {
  const group = new THREE.Group();

  const shirtMat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.4, transparent: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e2547, roughness: 0.7, transparent: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd1b3, roughness: 0.6, transparent: true });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, transparent: true });
  const mats = [shirtMat, pantsMat, skinMat, shoeMat];

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.08;
  group.add(shadow);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.4, 1.15, 14), shirtMat);
  torso.position.y = 1.55;
  group.add(torso);

  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.25, 14), pantsMat);
  hips.position.y = 0.92;
  group.add(hips);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.24, 10), skinMat);
  neck.position.y = 2.2;
  group.add(neck);

  function makeLeg(xOffset) {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.9, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.78, 10), pantsMat);
    leg.position.y = -0.39;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.44), shoeMat);
    shoe.position.set(0, -0.81, 0.08);
    pivot.add(shoe);
    group.add(pivot);
    return pivot;
  }
  const leftLeg = makeLeg(-0.22);
  const rightLeg = makeLeg(0.22);

  function makeArm(xOffset) {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 2.02, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.75, 10), shirtMat);
    sleeve.position.y = -0.37;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
    hand.position.y = -0.78;
    pivot.add(hand);
    group.add(pivot);
    return pivot;
  }
  const leftArm = makeArm(-0.62);
  const rightArm = makeArm(0.62);

  const headGroup = new THREE.Group();
  headGroup.position.y = 2.85;
  headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 20), skinMat));

  const prof = profiles[p.id];
  if (prof && prof.avatarData) {
    const tex = new THREE.TextureLoader().load(prof.avatarData);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    mats.push(faceMat);
    const faceDisc = new THREE.Mesh(new THREE.CircleGeometry(0.56, 24), faceMat);
    faceDisc.position.set(0, 0, 0.61);
    headGroup.add(faceDisc);

    const rimMat = new THREE.MeshBasicMaterial({ color: p.color, side: THREE.DoubleSide, transparent: true });
    mats.push(rimMat);
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.61, 24), rimMat);
    rim.position.set(0, 0, 0.615);
    headGroup.add(rim);
  } else {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.22, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x0a0e22 })
    );
    visor.position.set(0, 0.08, 0.56);
    headGroup.add(visor);
  }
  group.add(headGroup);

  const nameSprite = createNameSprite(p.name);
  nameSprite.position.y = 4.1;
  group.add(nameSprite);

  const bombGroup = new THREE.Group();
  bombGroup.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xff1e42 })
    )
  );
  const spark = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  spark.position.y = 1.05;
  bombGroup.add(spark);
  bombGroup.position.y = 5.2;
  bombGroup.visible = false;
  group.add(bombGroup);

  scene.add(group);
  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    bombGroup,
    mats,
    name: p.name,
    avatarData: prof ? prof.avatarData : null,
  };
}

function spawnTrailParticle(x, y, z, color) {
  if (trailParticles.length > 140) return;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.35, 0.35),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 })
  );
  mesh.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.35, z + (Math.random() - 0.5) * 0.5);
  scene.add(mesh);
  trailParticles.push({ mesh, life: 22 });
}

function spawnExplosion3D(x, y, z) {
  screenShake = 1.2;
  for (let i = 0; i < 32; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, 0.8),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff2a85 : 0xfacc15 })
    );
    mesh.position.set(x, y + 1.5, z);
    scene.add(mesh);
    explosionParticles.push({
      mesh,
      vx: (Math.random() - 0.5) * 1.3,
      vy: Math.random() * 1.1 + 0.25,
      vz: (Math.random() - 0.5) * 1.3,
      life: 48,
    });
  }
}

// --- MULTIPLAYER, CAMERA & DRONE MODE STATE ---
let mode = "solo";
let peer = null;
let connections = {};
let hostConn = null;
let myId = "local";
let profiles = {};

let state = {
  players: {},
  scores: {},
  powerups: [],
  tiles: FALLING_TILES.map(() => ({ status: "solid", timer: 0 })),
  feed: [],
  bombHolder: null,
  bombTimer: 900,
  nextBombDelay: 0,
  frameCount: 0,
  banner: "",
  roundOver: false,
  lasers: [
    { x: 0, y: 1.2, z: -26 },
    { x: 0, y: 1.2, z: 26 },
  ],
};

let remoteInputs = {};
let keys = {};
let padDirs = { up: false, down: false, left: false, right: false };

// Camera Yaw, Pitch (look up at sky / down at city!) & Drone Mode
let cameraYaw = 0;
let cameraPitch = 0.32;
let droneMode = false;
let droneDist = 175;

let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let pendingJump = false;
let pendingDash = false;
let pendingEmote = 0;
let animationId = null;

function toggleDroneMode() {
  droneMode = !droneMode;
  droneBtn.textContent = droneMode ? "🏃 Player View" : "🛸 Drone";
  droneBtn.style.background = droneMode ? "#ff2a85" : "#232b52";
}
droneBtn.addEventListener("click", toggleDroneMode);

function pushFeed(text) {
  state.feed.unshift(text);
  if (state.feed.length > 5) state.feed.pop();
}

// --- INPUTS (KEYBOARD + VERTICAL/HORIZONTAL DRAG + SCROLL ZOOM) ---
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space") pendingJump = true;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyF") pendingDash = true;
  if (e.code === "Digit1") pendingEmote = 1;
  if (e.code === "Digit2") pendingEmote = 2;
  if (e.code === "Digit3") pendingEmote = 3;
  if (e.code === "KeyC" && !gameScreen.classList.contains("hidden")) toggleDroneMode();
  if (e.code === "KeyR" && !gameScreen.classList.contains("hidden") && mode !== "client") {
    resetRound();
  }
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

arenaContainer.addEventListener("pointerdown", (e) => {
  isDragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener("pointermove", (e) => {
  if (!isDragging) return;
  const dx = e.clientX - lastMouseX;
  const dy = e.clientY - lastMouseY;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;

  cameraYaw -= dx * 0.007;
  cameraPitch += dy * 0.006;
  // Clamp pitch so you can look straight up at the sky (-0.75) or down at the city (+1.15)
  cameraPitch = Math.max(-0.75, Math.min(1.15, cameraPitch));
});
window.addEventListener("pointerup", () => (isDragging = false));

// Mouse wheel zoom in Drone Mode
arenaContainer.addEventListener("wheel", (e) => {
  if (!droneMode) return;
  droneDist = Math.max(75, Math.min(340, droneDist + e.deltaY * 0.18));
});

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
  if (keys["ArrowLeft"] || keys["KeyQ"]) cameraYaw += 0.045;
  if (keys["ArrowRight"] || keys["KeyE"]) cameraYaw -= 0.045;

  if (droneMode) {
    pendingJump = false;
    pendingDash = false;
    pendingEmote = 0;
    return { mx: 0, mz: 0, yaw: cameraYaw, jump: false, dash: false, emote: 0 };
  }

  let forward = 0;
  let strafe = 0;
  if (keys["KeyW"] || keys["ArrowUp"] || padDirs.up) forward += 1;
  if (keys["KeyS"] || keys["ArrowDown"] || padDirs.down) forward -= 1;
  if (keys["KeyD"] || padDirs.right) strafe += 1;
  if (keys["KeyA"] || padDirs.left) strafe -= 1;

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
  const emote = pendingEmote;
  pendingJump = false;
  pendingDash = false;
  pendingEmote = 0;
  return { mx, mz, yaw: cameraYaw, jump, dash, emote };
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
        pushFeed(`✨ ${data.profile.name} joined!`);
        if (!state.bombHolder && Object.keys(state.players).length >= 2) assignRandomBomb();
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

// --- 3D PARKOUR PHYSICS & BOMB TAG LOGIC ---
const BOT_NAMES = ["Bot Rex", "Bot Nova", "Bot Glitch", "Bot Volt", "Bot Flux"];

function addPlayerToArena(id, name, isBot = false) {
  const count = Object.keys(state.players).length;
  const angle = (count * Math.PI * 2) / 8;
  if (state.scores[id] === undefined) state.scores[id] = 0;

  state.players[id] = {
    id,
    name,
    x: Math.cos(angle) * 28,
    y: 1,
    z: Math.sin(angle) * 28,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    grounded: false,
    dashCooldown: 0,
    passCooldown: 0,
    speedTimer: 0,
    tpCooldown: 0,
    ghostTimer: 0,
    freezeTimer: 0,
    superJumpTimer: 0,
    emoteType: 0,
    emoteTimer: 0,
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
  const secs = parseInt(bombTimeSelect.value, 10) || 15;
  state.bombTimer = secs * 60;
  pushFeed(`💣 ${pick.name} got the bomb!`);
}

function spawnPowerup3D() {
  if (state.powerups.length >= 3) return;
  const spot = POWERUP_SPAWNS[Math.floor(Math.random() * POWERUP_SPAWNS.length)];
  const tpl = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
  state.powerups.push({
    id: "pu_" + state.frameCount + "_" + Math.floor(Math.random() * 999),
    x: spot.x,
    y: spot.y,
    z: spot.z,
    type: tpl.type,
    color: tpl.color,
    label: tpl.label,
  });
}

function resetRound() {
  state.frameCount = 0;
  state.banner = "";
  state.roundOver = false;
  state.bombHolder = null;
  state.nextBombDelay = 0;
  state.powerups = [];
  state.feed = [];
  state.tiles = FALLING_TILES.map(() => ({ status: "solid", timer: 0 }));
  state.players = {};

  const botCount = parseInt(botCountSelect.value, 10) || 0;

  if (mode === "solo") {
    addPlayerToArena(myId, profiles[myId].name, false);
    const totalBots = Math.max(1, botCount);
    for (let i = 0; i < totalBots; i++) {
      addPlayerToArena("bot" + i, BOT_NAMES[i % BOT_NAMES.length], true);
    }
    assignRandomBomb();
  } else if (mode === "host") {
    addPlayerToArena(myId, profiles[myId].name, false);
    Object.keys(connections).forEach((pid) => {
      addPlayerToArena(pid, profiles[pid] ? profiles[pid].name : "Friend", false);
    });
    for (let i = 0; i < botCount; i++) {
      addPlayerToArena("bot" + i, BOT_NAMES[i % BOT_NAMES.length], true);
    }
    if (Object.keys(state.players).length >= 2) assignRandomBomb();
  }
}

function applyPlayerInput(p, inp) {
  if (!p || !p.alive || !inp) return;
  const isHolder = state.bombHolder === p.id;
  let mult = p.speedTimer > 0 ? 1.55 : 1;
  if (p.freezeTimer > 0) mult *= 0.45;

  const baseSpeed = (isHolder ? 0.15 : 0.125) * mult;
  p.vx += inp.mx * baseSpeed;
  p.vz += inp.mz * baseSpeed;

  if (Math.hypot(inp.mx, inp.mz) > 0.1) {
    p.yaw = Math.atan2(inp.mx, inp.mz);
  }

  if (inp.jump && p.grounded) {
    p.vy = p.superJumpTimer > 0 ? 0.92 : 0.58;
    p.grounded = false;
    triggerSFX("jump");
  }

  if (inp.dash && p.dashCooldown <= 0) {
    const dx = Math.sin(p.yaw);
    const dz = Math.cos(p.yaw);
    p.vx += dx * 1.0;
    p.vz += dz * 1.0;
    p.dashCooldown = 55;
    triggerSFX("dash");
  }

  if (inp.emote && p.emoteTimer <= 0) {
    p.emoteType = inp.emote;
    p.emoteTimer = 42;
  }
}

function updateHostPhysics() {
  state.frameCount++;
  const playerList = Object.values(state.players);

  state.lasers[0].x = Math.sin(state.frameCount * 0.03) * 38;
  state.lasers[1].x = -Math.sin(state.frameCount * 0.03) * 38;

  if (state.frameCount % 300 === 120) spawnPowerup3D();

  state.tiles.forEach((t) => {
    if (t.status === "shaking") {
      t.timer--;
      if (t.timer <= 0) {
        t.status = "gone";
        t.timer = 240;
      }
    } else if (t.status === "gone") {
      t.timer--;
      if (t.timer <= 0) t.status = "solid";
    }
  });

  applyPlayerInput(state.players[myId], getMyInput());

  Object.entries(remoteInputs).forEach(([pid, inp]) => {
    applyPlayerInput(state.players[pid], inp);
    inp.jump = false;
    inp.dash = false;
    inp.emote = 0;
  });

  const holder = state.players[state.bombHolder];
  playerList.forEach((bot) => {
    if (!bot.isBot || !bot.alive) return;
    let tx = 0, tz = 0;

    if (state.bombHolder === bot.id) {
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
      tx = bot.x - holder.x;
      tz = bot.z - holder.z;
      if (Math.hypot(bot.x, bot.z) > 72) {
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
      emote: 0,
    });
  });

  playerList.forEach((p) => {
    if (!p.alive) return;

    p.vx *= 0.84;
    p.vz *= 0.84;
    p.vy -= 0.026;

    const prevY = p.y;
    p.x += p.vx;
    p.y += p.vy;
    p.z += p.vz;

    if (p.dashCooldown > 0) p.dashCooldown--;
    if (p.passCooldown > 0) p.passCooldown--;
    if (p.speedTimer > 0) p.speedTimer--;
    if (p.tpCooldown > 0) p.tpCooldown--;
    if (p.ghostTimer > 0) p.ghostTimer--;
    if (p.freezeTimer > 0) p.freezeTimer--;
    if (p.superJumpTimer > 0) p.superJumpTimer--;
    if (p.emoteTimer > 0) p.emoteTimer--;

    p.x = Math.max(-ARENA_HALF + 1.5, Math.min(ARENA_HALF - 1.5, p.x));
    p.z = Math.max(-ARENA_HALF + 1.5, Math.min(ARENA_HALF - 1.5, p.z));
    p.grounded = false;

    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
    }

    for (const plat of PLATFORMS) {
      const halfW = plat.w / 2 + 0.7;
      const halfD = plat.d / 2 + 0.7;
      const topY = plat.y + plat.h;

      if (Math.abs(p.x - plat.x) < halfW && Math.abs(p.z - plat.z) < halfD) {
        if (prevY >= topY - 0.6 && p.y <= topY && p.vy <= 0) {
          p.y = topY;
          p.vy = 0;
          p.grounded = true;
        } else if (p.y < topY - 0.4 && p.y + 3.2 > plat.y) {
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

    FALLING_TILES.forEach((tile, idx) => {
      const tState = state.tiles[idx];
      if (tState.status === "gone") return;
      const halfW = tile.w / 2 + 0.6;
      const halfD = tile.d / 2 + 0.6;
      const topY = tile.y + tile.h;

      if (Math.abs(p.x - tile.x) < halfW && Math.abs(p.z - tile.z) < halfD) {
        if (prevY >= topY - 0.6 && p.y <= topY && p.vy <= 0) {
          p.y = topY;
          p.vy = 0;
          p.grounded = true;
          if (tState.status === "solid") {
            tState.status = "shaking";
            tState.timer = 60;
          }
        }
      }
    });

    for (const pad of JUMP_PADS) {
      if (Math.hypot(p.x - pad.x, p.z - pad.z) < pad.r && Math.abs(p.y - pad.y) < 1.2) {
        p.vy = pad.power;
        p.grounded = false;
        triggerSFX("pad");
      }
    }

    for (const s of SPEED_STRIPS) {
      if (p.y < 1 && Math.abs(p.x - s.x) < s.w / 2 && Math.abs(p.z - s.z) < s.d / 2) {
        p.speedTimer = 90;
      }
    }

    if (p.tpCooldown <= 0) {
      for (const tp of TELEPORTERS) {
        if (Math.hypot(p.x - tp.x, p.z - tp.z) < tp.r && Math.abs(p.y - tp.y) < 1.5) {
          p.x = tp.targetX;
          p.y = tp.targetY;
          p.z = tp.targetZ;
          p.tpCooldown = 120;
          triggerSFX("teleport");
          break;
        }
      }
    }

    state.lasers.forEach((l) => {
      if (Math.abs(p.x - l.x) < 13.5 && Math.abs(p.z - l.z) < 1.3 && Math.abs(p.y - l.y) < 1.8) {
        p.vz += p.z > l.z ? 0.9 : -0.9;
        p.vy = 0.25;
        triggerSFX("zap");
      }
    });
  });

  for (let i = state.powerups.length - 1; i >= 0; i--) {
    const pu = state.powerups[i];
    for (const p of playerList) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - pu.x, p.z - pu.z) < 2.6 && Math.abs(p.y + 1.5 - pu.y) < 2.6) {
        if (pu.type === "ghost") p.ghostTimer = 240;
        if (pu.type === "jump") p.superJumpTimer = 360;
        if (pu.type === "freeze") {
          playerList.forEach((other) => {
            if (other.id !== p.id && other.alive && Math.hypot(other.x - p.x, other.z - p.z) < 35) {
              other.freezeTimer = 210;
            }
          });
        }
        pushFeed(`${p.name} got ${pu.label}!`);
        triggerSFX("powerup");
        state.powerups.splice(i, 1);
        break;
      }
    }
  }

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
        const push = (a.dashCooldown > 40 || b.dashCooldown > 40) ? 0.9 : 0.35;

        b.vx += nx * push;
        b.vz += nz * push;
        a.vx -= nx * push;
        a.vz -= nz * push;

        if (state.bombHolder === a.id && a.passCooldown <= 0) {
          state.bombHolder = b.id;
          b.passCooldown = 50;
          pushFeed(`💣 ${a.name} passed to ${b.name}!`);
          triggerSFX("pass");
        } else if (state.bombHolder === b.id && b.passCooldown <= 0) {
          state.bombHolder = a.id;
          a.passCooldown = 50;
          pushFeed(`💣 ${b.name} passed to ${a.name}!`);
          triggerSFX("pass");
        }
      }
    }
  }

  if (state.bombHolder && !state.roundOver) {
    state.bombTimer--;
    if (state.bombTimer <= 0) {
      const victim = state.players[state.bombHolder];
      if (victim) {
        victim.alive = false;
        pushFeed(`💥 ${victim.name} exploded!`);
        spawnExplosion3D(victim.x, victim.y, victim.z);
        triggerSFX("boom");
        const prof = profiles[victim.id];
        if (prof && prof.audioData) playSoundData(prof.audioData, prof.voiceRate);
        if (mode === "host") {
          broadcast({ type: "eliminated", id: victim.id, x: victim.x, y: victim.y, z: victim.z });
        }
      }
      state.bombHolder = null;
      state.nextBombDelay = 100;
    }
  } else if (state.nextBombDelay > 0 && !state.roundOver) {
    state.nextBombDelay--;
    if (state.nextBombDelay === 0) assignRandomBomb();
  }

  const alive = playerList.filter((p) => p.alive);
  if (!state.roundOver && playerList.length >= 2 && alive.length === 1) {
    const winner = alive[0];
    state.scores[winner.id] = (state.scores[winner.id] || 0) + 1;
    state.banner = `🏆 ${winner.name} WINS!`;
    state.roundOver = true;
    state.bombHolder = null;
    pushFeed(`🏆 ${winner.name} won the round!`);
    triggerSFX("win");
  }

  if (mode === "host" && state.frameCount % 2 === 0) {
    broadcast({ type: "state", state });
  }
}

// --- MINIMAP RADAR, SCOREBOARD & FEED ---
function drawMinimap(playerList) {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  mmCtx.clearRect(0, 0, w, h);

  const toMapX = (wx) => ((wx + ARENA_HALF) / (ARENA_HALF * 2)) * w;
  const toMapY = (wz) => ((wz + ARENA_HALF) / (ARENA_HALF * 2)) * h;

  mmCtx.fillStyle = "rgba(0, 243, 255, 0.16)";
  PLATFORMS.forEach((p) => {
    const rx = toMapX(p.x - p.w / 2);
    const ry = toMapY(p.z - p.d / 2);
    const rw = (p.w / (ARENA_HALF * 2)) * w;
    const rh = (p.d / (ARENA_HALF * 2)) * h;
    mmCtx.fillRect(rx, ry, rw, rh);
  });

  (state.powerups || []).forEach((pu) => {
    mmCtx.fillStyle = "#a855f7";
    mmCtx.beginPath();
    mmCtx.arc(toMapX(pu.x), toMapY(pu.z), 3, 0, Math.PI * 2);
    mmCtx.fill();
  });

  playerList.forEach((p) => {
    if (!p.alive) return;
    if (p.ghostTimer > 0 && p.id !== myId) return;

    const isBomb = state.bombHolder === p.id;
    const isMe = p.id === myId;
    mmCtx.fillStyle = isBomb
      ? state.frameCount % 20 < 10 ? "#ff1e42" : "#facc15"
      : isMe ? "#00f3ff" : "#22c55e";

    mmCtx.beginPath();
    mmCtx.arc(toMapX(p.x), toMapY(p.z), isBomb ? 5.5 : isMe ? 4.5 : 3.5, 0, Math.PI * 2);
    mmCtx.fill();
  });
}

function updateHUDHTML(playerList) {
  const sorted = [...playerList].sort(
    (a, b) => (state.scores[b.id] || 0) - (state.scores[a.id] || 0)
  );
  const topScore = sorted.length ? state.scores[sorted[0].id] || 0 : 0;

  let sbHtml = `<div class="sb-title">🏆 SCOREBOARD</div>`;
  sorted.forEach((p) => {
    const wins = state.scores[p.id] || 0;
    const crown = topScore > 0 && wins === topScore ? "👑 " : "";
    const icon = !p.alive ? "💀" : state.bombHolder === p.id ? "💣" : "🟢";
    sbHtml += `<div class="sb-row"><span>${icon} ${crown}${p.name.slice(0, 9)}</span><span class="sb-wins">${wins}W</span></div>`;
  });
  scoreboardEl.innerHTML = sbHtml;

  killFeedEl.innerHTML = (state.feed || [])
    .map((msg) => `<div class="feed-item">${msg}</div>`)
    .join("");
}

// --- 3D RENDERING (SKY, CITY TRAFFIC, FREE PITCH & DRONE MODE) ---
function render3D() {
  const playerList = Object.values(state.players);

  if (skyRings.length === 2) {
    skyRings[0].rotation.z += 0.003;
    skyRings[1].rotation.z -= 0.005;
  }
  if (starField) starField.rotation.y += 0.0003;

  // Animate moving neon traffic in the city far below!
  cityTraffic.forEach((car) => {
    if (car.alongX) {
      car.mesh.position.x += car.speed;
      if (car.mesh.position.x > 260) car.mesh.position.x = -260;
      if (car.mesh.position.x < -260) car.mesh.position.x = 260;
    } else {
      car.mesh.position.z += car.speed;
      if (car.mesh.position.z > 260) car.mesh.position.z = -260;
      if (car.mesh.position.z < -260) car.mesh.position.z = 260;
    }
  });

  const holder = state.players[state.bombHolder];
  if (holder && holder.alive && bombLight) {
    bombLight.position.set(holder.x, holder.y + 4, holder.z);
    bombLight.intensity = 2.2 + Math.sin(state.frameCount * 0.35) * 1.1;
    if (state.bombTimer < 240 && state.bombHolder === myId && !droneMode) {
      screenShake = Math.max(screenShake, 0.22);
    }
  } else if (bombLight) {
    bombLight.intensity = 0;
  }

  if (state.lasers && laserMeshes.length === 2) {
    laserMeshes[0].position.set(state.lasers[0].x, state.lasers[0].y, state.lasers[0].z);
    laserMeshes[1].position.set(state.lasers[1].x, state.lasers[1].y, state.lasers[1].z);
  }

  (state.tiles || []).forEach((t, idx) => {
    const mesh = tileMeshes[idx];
    if (!mesh) return;
    const base = FALLING_TILES[idx];
    mesh.visible = t.status !== "gone";
    if (t.status === "shaking") {
      mesh.position.x = base.x + (Math.random() - 0.5) * 0.45;
      mesh.position.z = base.z + (Math.random() - 0.5) * 0.45;
      mesh.material.color.setHex(0xff2a85);
    } else {
      mesh.position.set(base.x, base.y + base.h / 2, base.z);
      mesh.material.color.setHex(0xfacc15);
    }
  });

  const activePuIds = new Set((state.powerups || []).map((pu) => pu.id));
  Object.keys(powerupMeshes).forEach((id) => {
    if (!activePuIds.has(id)) {
      scene.remove(powerupMeshes[id]);
      delete powerupMeshes[id];
    }
  });
  (state.powerups || []).forEach((pu) => {
    if (!powerupMeshes[pu.id]) {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.1, 0),
        new THREE.MeshBasicMaterial({ color: pu.color })
      );
      scene.add(orb);
      powerupMeshes[pu.id] = orb;
    }
    const orb = powerupMeshes[pu.id];
    orb.position.set(pu.x, pu.y + Math.sin(state.frameCount * 0.08) * 0.45, pu.z);
    orb.rotation.y += 0.05;
  });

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
    pm.group.rotation.set(0, p.yaw, 0);

    const targetOpacity = p.ghostTimer > 0 ? 0.22 : 1.0;
    pm.mats.forEach((m) => (m.opacity = targetOpacity));

    const speed = Math.hypot(p.vx || 0, p.vz || 0);
    const hasBomb = state.bombHolder === p.id;

    if (state.frameCount % 3 === 0 && (speed > 0.14 || hasBomb) && p.ghostTimer <= 0) {
      const trailColor = hasBomb ? 0xff1e42 : p.speedTimer > 0 ? 0x00f3ff : p.color;
      spawnTrailParticle(p.x, p.y, p.z, trailColor);
    }

    if (p.emoteTimer > 0) {
      const progress = (42 - p.emoteTimer) / 42;
      if (p.emoteType === 1) pm.group.rotation.y = p.yaw + progress * Math.PI * 4;
      if (p.emoteType === 2) pm.group.rotation.x = -progress * Math.PI * 2;
      if (p.emoteType === 3) {
        pm.rightArm.rotation.x = -2.8;
        pm.rightArm.rotation.z = Math.sin(state.frameCount * 0.5) * 0.45;
      }
    } else {
      pm.rightArm.rotation.z = 0;
      if (!p.grounded) {
        pm.leftArm.rotation.x = -2.3;
        pm.rightArm.rotation.x = -2.3;
        pm.leftLeg.rotation.x = 0.45;
        pm.rightLeg.rotation.x = -0.35;
      } else if (speed > 0.05) {
        const swing = Math.sin(state.frameCount * 0.38) * Math.min(1, speed * 3.5) * 0.85;
        pm.leftLeg.rotation.x = swing;
        pm.rightLeg.rotation.x = -swing;
        pm.leftArm.rotation.x = -swing * 0.9;
        pm.rightArm.rotation.x = swing * 0.9;
      } else {
        pm.leftLeg.rotation.x = 0;
        pm.rightLeg.rotation.x = 0;
        pm.leftArm.rotation.x = 0;
        pm.rightArm.rotation.x = 0;
      }
    }

    pm.bombGroup.visible = hasBomb;
    if (hasBomb) {
      const pulse = 1 + Math.sin(state.frameCount * 0.3) * 0.22;
      pm.bombGroup.scale.set(pulse, pulse, pulse);
    }
  });

  for (let i = trailParticles.length - 1; i >= 0; i--) {
    const tp = trailParticles[i];
    tp.life--;
    tp.mesh.scale.multiplyScalar(0.93);
    tp.mesh.material.opacity = tp.life / 22;
    if (tp.life <= 0) {
      scene.remove(tp.mesh);
      trailParticles.splice(i, 1);
    }
  }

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

  // CAMERA: DRONE MODE (Far Aerial Orbit) vs. 3RD-PERSON PLAYER VIEW
  if (droneMode) {
    const cosP = Math.cos(cameraPitch);
    const desired = new THREE.Vector3(
      Math.sin(cameraYaw) * cosP * droneDist,
      Math.sin(cameraPitch) * droneDist + 10,
      Math.cos(cameraYaw) * cosP * droneDist
    );
    camera.position.lerp(desired, 0.08);
    camera.lookAt(0, -10, 0); // Frames both the floating platform and the city below!
  } else {
    let camTarget = state.players[myId];
    if (!camTarget || !camTarget.alive) {
      camTarget = playerList.find((p) => p.alive) || { x: 0, y: 8, z: 0 };
    }

    const camDist = 15.5;
    const cosP = Math.cos(cameraPitch);
    const desired = new THREE.Vector3(
      camTarget.x + Math.sin(cameraYaw) * cosP * camDist,
      camTarget.y + 3.2 + Math.sin(cameraPitch) * camDist,
      camTarget.z + Math.cos(cameraYaw) * cosP * camDist
    );
    camera.position.lerp(desired, 0.14);

    if (screenShake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * screenShake;
      camera.position.y += (Math.random() - 0.5) * screenShake;
      screenShake *= 0.88;
    } else {
      screenShake = 0;
    }

    camera.lookAt(camTarget.x, camTarget.y + 2.6, camTarget.z);
  }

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

  drawMinimap(playerList);
  if (state.frameCount % 10 === 0) updateHUDHTML(playerList);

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
  droneMode = false;
  droneBtn.textContent = "🛸 Drone";
  droneBtn.style.background = "#232b52";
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
