const DARK_NOVA_VOICES = [
  { id: "Bix", label: "Bix", desc: "Smooth and calm" },
  { id: "Sira", label: "Sira", desc: "Clear and soft" },
  { id: "Lexa", label: "Lexa", desc: "Friendly and warm" },
  { id: "Gio", label: "Gio", desc: "Smart and natural" },
  { id: "Vex", label: "Vex", desc: "Deep and cool" },
  { id: "Nova", label: "Nova", desc: "Dark Nova original - young and fast" },
  { id: "Luna", label: "Luna", desc: "Soft female - calm and sweet" },
  { id: "Aria", label: "Aria", desc: "Trending TikTok voice - clear" },
  { id: "Echo", label: "Echo", desc: "Deep male - strong and bold" },
  { id: "Zara", label: "Zara", desc: "Trending AI voice - fun and lively" },
  { id: "Male", label: "Male", desc: "Classic male voice" },
  { id: "Female", label: "Female", desc: "Classic female voice" }
];

const FREE_VOICE_MAP = {
  "Bix": "Matthew",
  "Sira": "Ivy",
  "Lexa": "Joanna",
  "Gio": "Matthew",
  "Vex": "Brian",
  "Nova": "Kendra",
  "Luna": "Ivy",
  "Aria": "Joanna",
  "Echo": "Brian",
  "Zara": "Kendra",
  "Male": "Brian",
  "Female": "Ivy"
};

let currentAudio = null;
let audioQueue = [];
let isPlayingQueue = false;

function getLangCodeFor(text) {
  const saved = localStorage.getItem("dark_nova_lang") || "auto";
  if (saved !== "auto") {
    const mapSaved = { en: "en-US", lg: "lg-UG", sw: "sw-KE", fr: "fr-FR", es: "es-ES" };
    return mapSaved[saved] || "en-US";
  }
  const t = (text || "").toLowerCase();
  if (t.includes("bonjour") || t.includes("merci") || t.includes("comment")) return "fr-FR";
  if (t.includes("hola") || t.includes("gracias") || t.includes("como estas")) return "es-ES";
  if (t.includes("jambo") || t.includes("asante") || t.includes("habari") || t.includes("karibu")) return "sw-KE";
  if (t.includes("oli otya") || t.includes("webale") || t.includes("gyebale") || t.includes("bulungi")) return "lg-UG";
  return "en-US";
}

function splitText(text) {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
  const chunks = [];
  let current = "";
  for (const s of sentences) {
    if ((current + s).length > 250) {
      if (current) chunks.push(current.trim());
      current = s;
    } else {
      current += " " + s;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function stopVoice() {
  audioQueue = [];
  isPlayingQueue = false;
  if (currentAudio) {
    try { currentAudio.pause(); } catch {}
    currentAudio = null;
  }
  try { speechSynthesis.cancel(); } catch {}
}

function playNextInQueue() {
  if (!audioQueue.length) {
    isPlayingQueue = false;
    currentAudio = null;
    return;
  }
  isPlayingQueue = true;
  const item = audioQueue.shift();
  currentAudio = new Audio(item.url);
  currentAudio.onended = playNextInQueue;
  currentAudio.onerror = playNextInQueue;
  currentAudio.play().catch(() => playNextInQueue());
}

function speakFree(text, voiceId) {
  stopVoice();
  const freeVoice = FREE_VOICE_MAP[voiceId] || "Matthew";
  const chunks = splitText(text);
  audioQueue = chunks.map(c => {
    const url = "https://api.streamelements.com/kappa/v2/speech?voice=" + encodeURIComponent(freeVoice) + "&text=" + encodeURIComponent(c);
    return { url: url };
  });
  playNextInQueue();
}

function getVoiceById(id, langCode) {
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return null;
  const map = {
    "Bix": ["zira", "jenny", "aria"],
    "Sira": ["samantha", "siri", "ava"],
    "Lexa": ["zira", "aria", "jenny"],
    "Gio": ["google us english", "aria", "jenny"],
    "Vex": ["david", "daniel", "guy"],
    "Nova": ["aria", "jenny", "zira"],
    "Luna": ["samantha", "aria", "zira"],
    "Aria": ["aria", "jenny", "samantha"],
    "Echo": ["david", "guy", "daniel"],
    "Zara": ["zira", "jenny", "aria"],
    "Male": ["david", "daniel", "guy"],
    "Female": ["zira", "samantha", "aria"]
  };
  if (langCode) {
    const langShort = langCode.split("-")[0];
    const langVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(langShort));
    if (langVoice && langShort !== "en") return langVoice;
  }
  const keys = map[id] || ["aria"];
  for (const k of keys) {
    const found = voices.find(v => v.name.toLowerCase().includes(k));
    if (found) return found;
  }
  const en = voices.find(v => v.lang && v.lang.startsWith("en"));
  return en || voices[0];
}

function applySoftVoice(u, voiceId) {
  if (voiceId === "Sira" || voiceId === "Luna") u.pitch = 1.1;
  else if (voiceId === "Vex" || voiceId === "Echo" || voiceId === "Male") u.pitch = 0.8;
  else if (voiceId === "Zara" || voiceId === "Aria") u.pitch = 1.15;
  else u.pitch = 1;
}

function speakWithPhone(text, voiceId) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const langCode = getLangCodeFor(text);
    u.lang = langCode;
    const pick = getVoiceById(voiceId, langCode);
    if (pick) u.voice = pick;
    u.rate = parseFloat(localStorage.getItem("dark_nova_rate") || "1");
    applySoftVoice(u, voiceId);
    u.volume = 1;
    speechSynthesis.speak(u);
  } catch {}
}

function playVoicePreview(voiceId) {
  const text = "Hello, I am Dark Nova. This is " + voiceId + " voice.";
  speakFree(text, voiceId);
}

function speakWithVoice(text, voiceId) {
  const id = voiceId || localStorage.getItem("dark_nova_voice") || "Bix";
  if (!navigator.onLine) {
    speakWithPhone(text, id);
    return;
  }
  speakFree(text, id);
}

window.DARK_NOVA_VOICES = DARK_NOVA_VOICES;
window.playVoicePreview = playVoicePreview;
window.speakWithVoice = speakWithVoice;
window.getVoiceById = getVoiceById;
window.stopVoice = stopVoice;

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    const list = document.getElementById("voiceList");
    if (!list) return;
    const saved = localStorage.getItem("dark_nova_voice") || "Bix";
    list.innerHTML = "";
    DARK_NOVA_VOICES.forEach(v => {
      const btn = document.createElement("button");
      btn.className = "option-btn" + (v.id === saved ? " active" : "");
      btn.dataset.voice = v.id;
      btn.innerHTML = "<span><b>" + v.label + "</b><br><small>" + v.desc + "</small></span><span class='check'>" + (v.id === saved ? "✓" : "") + "</span>";
      btn.addEventListener("click", () => {
        document.querySelectorAll("#voiceList .option-btn").forEach(b => {
          b.classList.remove("active");
          const c = b.querySelector(".check");
          if (c) c.textContent = "";
        });
        btn.classList.add("active");
        const c = btn.querySelector(".check");
        if (c) c.textContent = "✓";
        localStorage.setItem("dark_nova_voice", v.id);
        playVoicePreview(v.id);
      });
      list.appendChild(btn);
    });
  });
   }
