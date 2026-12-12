const HISTORY_KEY = "dark_nova_history_v1";
const HISTORY_SEE_ALL_KEY = "dark_nova_history_see_all_v1";

function getAllChats() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveAllChats(list) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
}

function isSeeAll() {
  try {
    return localStorage.getItem(HISTORY_SEE_ALL_KEY) === "1";
  } catch {
    return false;
  }
}

function setSeeAll(value) {
  try {
    localStorage.setItem(HISTORY_SEE_ALL_KEY, value ? "1" : "0");
  } catch {}
}

function getVisibleChats() {
  const all = getAllChats();
  if (isSeeAll()) return all;
  return all.slice(0, 5);
}

function createChat(firstText) {
  const chats = getAllChats();
  const chat = {
    id: Date.now().toString(),
    title: (firstText || "New chat").slice(0, 45),
    messages: [],
    createdAt: Date.now(),
    archived: false,
    locked: false
  };
  chats.unshift(chat);
  saveAllChats(chats);
  return chat;
}

function getChat(id) {
  return getAllChats().find(c => c.id === id);
}

function updateChat(chat) {
  const chats = getAllChats();
  const i = chats.findIndex(c => c.id === chat.id);
  if (i >= 0) chats[i] = chat;
  else chats.unshift(chat);
  saveAllChats(chats);
}

function deleteChat(id) {
  saveAllChats(getAllChats().filter(c => c.id !== id));
}

function archiveChat(id) {
  const chats = getAllChats();
  const chat = chats.find(c => c.id === id);
  if (chat) {
    chat.archived = !chat.archived;
    saveAllChats(chats);
  }
  return chat;
}

function renameChat(id, newTitle) {
  const chats = getAllChats();
  const chat = chats.find(c => c.id === id);
  if (chat && newTitle) {
    chat.title = newTitle.slice(0, 45);
    saveAllChats(chats);
  }
  return chat;
}

function lockChat(id) {
  const chats = getAllChats();
  const chat = chats.find(c => c.id === id);
  if (chat) {
    chat.locked = !chat.locked;
    saveAllChats(chats);
  }
  return chat;
}

function searchChats(q) {
  if (!q) return getAllChats();
  q = q.toLowerCase();
  return getAllChats().filter(c =>
    (c.title || "").toLowerCase().includes(q) ||
    (c.messages || []).some(m => ((m.text || m.content || "") + "").toLowerCase().includes(q))
  );
}
