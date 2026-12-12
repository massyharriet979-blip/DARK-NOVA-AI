let currentChat = null;
let currentModel = localStorage.getItem("dark_nova_model") || "gemini";
let isGenerating = false;
let abortCtrl = null;
let longPressTimer = null;
let editingIndex = -1;
let liveRec = null;
let micRec = null;
let micWaveTimer = null;
let micListening = false;

const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const historyList = document.getElementById("historyList");
const searchHistory = document.getElementById("searchHistory");
const welcomeScreen = document.getElementById("welcomeScreen");
const messagesEl = document.getElementById("messages");
const chatArea = document.getElementById("chatArea");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const voiceBtn = document.getElementById("voiceBtn");
const micBtn = document.getElementById("micBtn");
const modelBtn = document.getElementById("modelBtn");
const modelMenu = document.getElementById("modelMenu");
const currentModelEl = document.getElementById("currentModel");
const searchingBar = document.getElementById("searchingBar");
const liveScreen = document.getElementById("liveScreen");
const liveText = document.getElementById("liveText");
const editMenu = document.getElementById("editMenu");
const micBar = document.getElementById("micBar");
const micWave = document.getElementById("micWave");
const micText = document.getElementById("micText");
const editOverlay = document.getElementById("editOverlay");
const editInput = document.getElementById("editInput");

function smoothScroll() {
  chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: "smooth" });
}

function isNewsQuestion(text) {
  const t = text.toLowerCase();
  return ["today", "now", "latest", "news", "current", "2026", "who won", "price", "weather", "what happened", "recent", "live"].some(w => t.includes(w));
}

function speakBixby(text) {
  const voiceId = localStorage.getItem("dark_nova_voice") || "Bixby";
  if (window.speakWithVoice) {
    window.speakWithVoice(text, voiceId);
    return;
  }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = parseFloat(localStorage.getItem("dark_nova_rate") || "1");
    speechSynthesis.speak(u);
  } catch {}
}

function closeSidebar() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.add("hidden");
}

function openSidebar() {
  sidebar.classList.add("open");
  sidebarOverlay.classList.remove("hidden");
}

function renderHistory(filter) {
  const list = filter !== undefined ? searchChats(filter) : getAllChats();
  historyList.innerHTML = "";
  list.forEach(c => {
    const b = document.createElement("button");
    b.className = "history-item" + (currentChat && currentChat.id === c.id ? " active" : "");
    const s = document.createElement("span");
    s.textContent = c.title;
    const d = document.createElement("span");
    d.className = "del";
    d.textContent = "×";
    d.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteChat(c.id);
      if (currentChat && currentChat.id === c.id) startNewChat();
      renderHistory(searchHistory.value);
    });
    b.appendChild(s);
    b.appendChild(d);
    b.addEventListener("click", () => loadChat(c.id));
    historyList.appendChild(b);
  });
}

function loadChat(id) {
  const c = getChat(id);
  if (!c) return;
  currentChat = c;
  messagesEl.innerHTML = "";
  welcomeScreen.classList.add("hidden");
  c.messages.forEach((m, idx) => {
    const bubble = addMessageToUI(m.role, m.text, idx);
    if (m.role === "ai" && bubble.parentElement) {
      bubble.parentElement.classList.add("finished");
      bubble.parentElement.classList.add("stable");
    }
  });
  renderHistory(searchHistory.value);
  closeSidebar();
  smoothScroll();
}

function startNewChat() {
  currentChat = null;
  editingIndex = -1;
  messagesEl.innerHTML = "";
  welcomeScreen.classList.remove("hidden");
  renderHistory(searchHistory.value);
  closeSidebar();
  if (document.activeElement) document.activeElement.blur();
}

function openEditOverlay(idx, text) {
  editingIndex = idx;
  if (editOverlay) editOverlay.classList.remove("hidden");
  if (editMenu) editMenu.classList.add("hidden");
  if (editInput) {
    editInput.value = text;
    editInput.focus();
  }
}

function closeEditOverlay() {
  if (editOverlay) editOverlay.classList.add("hidden");
  editingIndex = -1;
}

function showEditMenu(x, y, idx, text) {
  editingIndex = idx;
  if (editMenu) editMenu.classList.remove("hidden");
  const editBtn = document.getElementById("editBtn");
  if (editBtn) editBtn.onclick = () => { openEditOverlay(idx, text); };
  const copyBtn = document.getElementById("copyMsgBtn");
  if (copyBtn) copyBtn.onclick = () => {
    navigator.clipboard.writeText(text);
    if (editMenu) editMenu.classList.add("hidden");
  };
  const delBtn = document.getElementById("deleteMsgBtn");
  if (delBtn) delBtn.onclick = () => {
    if (!currentChat) return;
    currentChat.messages.splice(idx, 1);
    updateChat(currentChat);
    loadChat(currentChat.id);
    if (editMenu) editMenu.classList.add("hidden");
  };
}

function addMessageToUI(role, text, idx) {
  const wrap = document.createElement("div");
  wrap.className = "msg " + (role === "user" ? "user" : "ai");
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  if (role === "ai") {
    bubble.addEventListener("click", (e) => { e.stopPropagation(); });
  }
  if (role === "user") {
    bubble.addEventListener("mousedown", () => {
      longPressTimer = setTimeout(() => showEditMenu(0, 0, idx, text), 500);
    });
    bubble.addEventListener("mouseup", () => clearTimeout(longPressTimer));
    bubble.addEventListener("mouseleave", () => clearTimeout(longPressTimer));
    bubble.addEventListener("touchstart", () => {
      longPressTimer = setTimeout(() => showEditMenu(0, 0, idx, text), 500);
    }, { passive: true });
    bubble.addEventListener("touchend", () => clearTimeout(longPressTimer));
  }
  wrap.appendChild(bubble);
  if (role === "ai") {
    const tpl = document.getElementById("actionBarTemplate");
    const clone = tpl.content.cloneNode(true);
    clone.querySelectorAll(".action-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        handleAction(btn.dataset.action, bubble, btn, wrap);
      });
    });
    clone.querySelectorAll("[data-more]").forEach(btn => {
      btn.addEventListener("click", () => handleMore(btn.dataset.more, bubble));
    });
    wrap.appendChild(clone);
  }
  messagesEl.appendChild(wrap);
  smoothScroll();
  return bubble;
}

function handleMore(type, bubble) {
  const text = bubble.textContent;
  if (type === "branch") { startNewChat(); userInput.value = text; updateInputButtons(); }
  if (type === "copyall") { navigator.clipboard.writeText(text); }
  if (type === "save") { localStorage.setItem("dark_nova_saved_" + Date.now(), text); alert("Saved to notes"); }
  if (type === "report") { alert("Thanks. Problem reported to DarkNova Labs."); }
  document.querySelectorAll(".more-menu").forEach(m => m.classList.add("hidden"));
}

function handleAction(action, bubble, btn, wrap) {
  const text = bubble.textContent;
  if (action === "copy") {
    navigator.clipboard.writeText(text);
    btn.classList.add("active");
    setTimeout(() => btn.classList.remove("active"), 800);
  }
  if (action === "like" || action === "dislike") {
    btn.parentElement.querySelectorAll(".action-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
  }
  if (action === "speak") { speakBixby(text); }
  if (action === "share") {
    if (navigator.share) navigator.share({ text });
    else navigator.clipboard.writeText(text);
  }
  if (action === "retry") {
    const lastUser = currentChat.messages.filter(m => m.role === "user").pop();
    if (lastUser) sendMessage(lastUser.text, true);
  }
  if (action === "more") {
    const menu = wrap.querySelector(".more-menu");
    if (menu) {
      const wasHidden = menu.classList.contains("hidden");
      document.querySelectorAll(".more-menu").forEach(m => m.classList.add("hidden"));
      if (wasHidden) menu.classList.remove("hidden");
    }
  }
}

function updateInputButtons() {
  const hasText = userInput.value.trim().length > 0;
  if (hasText) {
    if (voiceBtn) voiceBtn.classList.add("hidden");
    sendBtn.classList.remove("hidden");
  } else {
    if (voiceBtn) voiceBtn.classList.remove("hidden");
    sendBtn.classList.add("hidden");
  }
}

function setMicWave(loud) {
  if (!micWave) return;
  if (loud) micWave.classList.add("loud");
  else micWave.classList.remove("loud");
  micWave.querySelectorAll("span").forEach((s, i) => {
    if (!loud) s.style.height = "6px";
    else s.style.height = (8 + Math.random() * 24) + "px";
  });
}

function startMicBar() {
  if (!micBar) return;
  micBar.classList.remove("hidden");
  if (micText) micText.textContent = "Listening...";
  setMicWave(false);
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) { if (micText) micText.textContent = "Voice not supported"; return; }
  micRec = new Rec();
  micRec.lang = "en-US";
  micRec.continuous = false;
  micRec.interimResults = true;
  micListening = true;
  micRec.onresult = (e) => {
    const t = e.results[0][0].transcript;
    if (micText) micText.textContent = t;
    userInput.value = t;
    updateInputButtons();
    setMicWave(true);
  };
  micRec.onend = () => {
    setMicWave(false);
    if (userInput.value.trim()) {
      setTimeout(() => { closeMicBar(); sendMessage(); }, 400);
    }
  };
  micRec.onerror = () => { setMicWave(false); if (micText) micText.textContent = "Could not hear. Try again."; };
  try { micRec.start(); } catch {}
  if (micWaveTimer) clearInterval(micWaveTimer);
  micWaveTimer = setInterval(() => { if (micListening) setMicWave(Math.random() > 0.4); }, 200);
}

function closeMicBar() {
  if (micBar) micBar.classList.add("hidden");
  micListening = false;
  if (micWaveTimer) { clearInterval(micWaveTimer); micWaveTimer = null; }
  setMicWave(false);
  if (micRec) { try { micRec.stop(); } catch {} micRec = null; }
}

function startLiveVoice() {
  if (liveScreen) liveScreen.classList.remove("hidden");
  if (userInput) userInput.blur();
  if (liveText) liveText.textContent = "Listening...";
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) { if (liveText) liveText.textContent = "Voice not supported"; return; }
  liveRec = new Rec();
  liveRec.lang = "en-US";
  liveRec.continuous = false;
  liveRec.interimResults = true;
  liveRec.onresult = (e) => {
    const t = e.results[0][0].transcript;
    if (liveText) liveText.textContent = t;
    userInput.value = t;
    updateInputButtons();
  };
  liveRec.onend = () => {
    if (userInput.value.trim()) { setTimeout(() => { stopLiveVoice(); sendMessage(); }, 400); }
  };
  try { liveRec.start(); } catch {}
}

function stopLiveVoice() {
  if (liveScreen) liveScreen.classList.add("hidden");
  if (liveRec) { try { liveRec.stop(); } catch {} liveRec = null; }
}

async function sendMessage(overrideText, isRetry) {
  const text = (overrideText || userInput.value).trim();
  if (!text || isGenerating) return;
  if (!currentChat) { currentChat = createChat(text); }
  welcomeScreen.classList.add("hidden");
  if (!isRetry) {
    const idx = currentChat.messages.length;
    addMessageToUI("user", text, idx);
    currentChat.messages.push({ role: "user", text });
    userInput.value = "";
    updateInputButtons();
    userInput.style.height = "auto";
  }
  if (!navigator.onLine) {
    const offlineBubble = addMessageToUI("ai", "No network connection. Please check your internet and try again.", currentChat.messages.length);
    if (offlineBubble.parentElement) {
      offlineBubble.parentElement.classList.add("finished");
      offlineBubble.parentElement.classList.add("stable");
    }
    currentChat.messages.push({ role: "ai", text: "No network connection. Please check your internet and try again." });
    updateChat(currentChat);
    renderHistory(searchHistory.value);
    return;
  }
  smoothScroll();
  if (isNewsQuestion(text)) {
    searchingBar.classList.remove("hidden");
    smoothScroll();
    await new Promise(r => setTimeout(r, 900));
    searchingBar.classList.add("hidden");
  }
  const aiBubble = addMessageToUI("ai", "", currentChat.messages.length);
  aiBubble.innerHTML = '<div class="thinking-dots"><span></span><span></span><span></span></div>';
  isGenerating = true;
  abortCtrl = new AbortController();
  let fullText = "";
  let firstToken = false;
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: currentModel, messages: currentChat.messages }),
      signal: abortCtrl.signal
    });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const data = t.slice(5).trim();
        if (!data) continue;
        try {
          const j = JSON.parse(data);
          if (j.error) { fullText = j.error; break; }
          if (j.text) {
            if (!firstToken) { firstToken = true; aiBubble.innerHTML = ""; }
            fullText += j.text;
            aiBubble.textContent = fullText;
            smoothScroll();
          }
        } catch {}
      }
    }
  } catch {
    if (fullText === "") fullText = "Connection failed. Check your Render ENV keys and try again.";
  }
  aiBubble.textContent = fullText;
  if (aiBubble.parentElement) {
    aiBubble.parentElement.classList.add("finished");
    aiBubble.parentElement.classList.add("stable");
  }
  currentChat.messages.push({ role: "ai", text: fullText });
  updateChat(currentChat);
  renderHistory(searchHistory.value);
  isGenerating = false;
  if (localStorage.getItem("dark_nova_auto_speak") === "on") speakBixby(fullText);
}

document.getElementById("newChatBtn").addEventListener("click", startNewChat);
document.getElementById("newChatTopBtn").addEventListener("click", startNewChat);
document.getElementById("collapseBtn").addEventListener("click", () => {
  if (window.innerWidth <= 768) openSidebar();
  else sidebar.classList.toggle("hidden");
});
document.getElementById("menuBtn").addEventListener("click", openSidebar);
sidebarOverlay.addEventListener("click", closeSidebar);
document.getElementById("helpBtn").addEventListener("click", () => { window.location.href = "settings/settings.html"; });
document.getElementById("settingsBtn").addEventListener("click", () => { window.location.href = "settings/settings.html"; });
document.getElementById("moreBtn").addEventListener("click", () => { window.location.href = "settings/settings.html"; });
document.getElementById("plusBtn").addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*,.pdf,.txt";
  input.onchange = () => {
    if (input.files[0]) {
      userInput.value = (userInput.value + " [Attached: " + input.files[0].name + "]").trim();
      updateInputButtons();
    }
  };
  input.click();
});

let touchStartX = 0;
document.addEventListener("touchstart", (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
document.addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - touchStartX;
  if (dx < -80 && sidebar.classList.contains("open")) closeSidebar();
  if (dx > 80 && touchStartX < 30) openSidebar();
}, { passive: true });

micBtn.addEventListener("click", startMicBar);
if (voiceBtn) voiceBtn.addEventListener("click", startLiveVoice);
const liveClose = document.getElementById("liveClose");
if (liveClose) liveClose.addEventListener("click", stopLiveVoice);
const liveStop = document.getElementById("liveStop");
if (liveStop) liveStop.addEventListener("click", stopLiveVoice);

const micPlus = document.getElementById("micPlusBtn");
if (micPlus) micPlus.addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*,.pdf,.txt";
  input.onchange = () => { if (input.files[0]) { userInput.value = (userInput.value + " [Attached: " + input.files[0].name + "]").trim(); updateInputButtons(); } };
  input.click();
});
const micCam = document.getElementById("micCameraBtn");
if (micCam) micCam.addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.capture = "environment";
  input.onchange = () => { if (input.files[0]) { userInput.value = (userInput.value + " [Photo: " + input.files[0].name + "]").trim(); updateInputButtons(); } };
  input.click();
});
const micToggle = document.getElementById("micToggleBtn");
if (micToggle) micToggle.addEventListener("click", () => {
  if (micListening) { micListening = false; if (micRec) { try { micRec.stop(); } catch {} } setMicWave(false); if (micText) micText.textContent = "Paused"; }
  else { startMicBar(); }
});
const micClose = document.getElementById("micCloseBtn");
if (micClose) micClose.addEventListener("click", closeMicBar);

const editCancel = document.getElementById("editCancelBtn");
if (editCancel) editCancel.addEventListener("click", closeEditOverlay);
const editSave = document.getElementById("editSaveBtn");
if (editSave) editSave.addEventListener("click", () => {
  const newText = editInput.value.trim();
  if (!newText || !currentChat || editingIndex < 0) { closeEditOverlay(); return; }
  currentChat.messages[editingIndex] = { role: "user", text: newText };
  currentChat.messages = currentChat.messages.slice(0, editingIndex + 1);
  updateChat(currentChat);
  closeEditOverlay();
  loadChat(currentChat.id);
  sendMessage(newText, true);
});
if (editOverlay) editOverlay.addEventListener("click", (e) => { if (e.target === editOverlay) closeEditOverlay(); });

modelBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  modelMenu.classList.toggle("hidden");
});
document.addEventListener("click", (e) => {
  if (!modelMenu.classList.contains("hidden") && !modelMenu.contains(e.target) && e.target !== modelBtn) modelMenu.classList.add("hidden");
  if (editMenu && !editMenu.classList.contains("hidden") && !editMenu.contains(e.target)) editMenu.classList.add("hidden");
  if (!e.target.closest(".more-menu") && !e.target.closest('[data-action="more"]')) {
    document.querySelectorAll(".more-menu").forEach(m => m.classList.add("hidden"));
  }
});
modelMenu.querySelectorAll(".model-option").forEach(opt => {
  opt.addEventListener("click", (e) => {
    e.stopPropagation();
    currentModel = opt.dataset.model;
    localStorage.setItem("dark_nova_model", currentModel);
    currentModelEl.textContent = opt.dataset.model === "groq" ? "Groq Fast" : "Gemini Smart";
    modelMenu.querySelectorAll(".model-option").forEach(o => o.classList.remove("active"));
    opt.classList.add("active");
    modelMenu.classList.add("hidden");
  });
});

sendBtn.addEventListener("click", () => sendMessage());
userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 140) + "px";
  updateInputButtons();
});
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
searchHistory.addEventListener("input", () => renderHistory(searchHistory.value));

if (currentModelEl) currentModelEl.textContent = currentModel === "groq" ? "Groq Fast" : "Gemini Smart";
if (window.applyTheme) window.applyTheme();
renderHistory();
updateInputButtons();
