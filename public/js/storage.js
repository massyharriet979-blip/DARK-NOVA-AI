function DN_makeTitle(text) {
  let t = (text || "").trim();
  t = t.replace(/^(please|can you|hey|hi|hello|generate|create|make|draw|give me|show me)\s+/i, "");
  t = t.replace(/\[Attached:.*?\]|\[Photo:.*?\]/g, "").trim();
  if (/image|photo|picture|draw|poster|logo|wallpaper/i.test(text)) {
    if (/dragon/i.test(text)) return "Red Dragon Image";
    if (/birthday/i.test(text)) return "Birthday Poster";
    if (/logo/i.test(text)) return "Logo Design";
    if (/poster/i.test(text)) return "Poster Design";
    return "Image Creation";
  }
  if (/code|website|app|html|fix|bug/i.test(text)) return "Code Help: " + t.slice(0, 25);
  let words = t.split(/\s+/).filter(Boolean).slice(0, 5).join(" ");
  if (!words) words = "New Chat";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function getAllChats() {
  try {
    const list = JSON.parse(localStorage.getItem("dark_nova_chats") || "[]");
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

function saveAllChats(list) {
  localStorage.setItem("dark_nova_chats", JSON.stringify(list));
}

function getChat(id) {
  return getAllChats().find(c => String(c.id) === String(id)) || null;
}

function createChat(firstText) {
  const list = getAllChats();
  const chat = {
    id: Date.now().toString(),
    title: DN_makeTitle(firstText || "New Chat"),
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  list.unshift(chat);
  saveAllChats(list);
  return chat;
}

function updateChat(chat) {
  if (!chat) return;
  const list = getAllChats();
  const idx = list.findIndex(c => String(c.id) === String(chat.id));
  chat.updatedAt = Date.now();
  if (idx >= 0) list[idx] = chat;
  else list.unshift(chat);
  saveAllChats(list);
}

function deleteChat(id) {
  const list = getAllChats().filter(c => String(c.id) !== String(id));
  saveAllChats(list);
}

function searchChats(q) {
  const query = (q || "").toLowerCase().trim();
  if (!query) return getAllChats();
  return getAllChats().filter(c =>
    (c.title || "").toLowerCase().includes(query) ||
    (c.messages || []).some(m => (m.text || "").toLowerCase().includes(query))
  );
}

let _seeAll = false;
function isSeeAll() { return _seeAll; }
function setSeeAll(v) { _seeAll = !!v; }
function getVisibleChats() {
  const all = getAllChats();
  if (_seeAll) return all;
  return all.slice(0, 5);
    }
