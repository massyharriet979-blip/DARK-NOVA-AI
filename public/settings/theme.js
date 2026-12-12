function applyAppearance(mode) {
  const m = mode || localStorage.getItem("dark_nova_appearance") || localStorage.getItem("dark_nova_theme") || "dark";
  let real = m;
  if (m === "auto" || m === "system") {
    real = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.body.dataset.theme = real;
  document.documentElement.dataset.theme = real;
  document.body.dataset.appearance = m;
  document.documentElement.dataset.appearance = m;
  const root = document.documentElement;
  if (real === "light") {
    root.style.setProperty("--bg", "#ffffff");
    root.style.setProperty("--text", "#1f1f1f");
    document.body.style.background = "#ffffff";
    document.body.style.color = "#1f1f1f";
  } else {
    root.style.setProperty("--bg", "#131314");
    root.style.setProperty("--text", "#ffffff");
    document.body.style.background = "#131314";
    document.body.style.color = "#ffffff";
  }
  localStorage.setItem("dark_nova_appearance", m);
  localStorage.setItem("dark_nova_theme", m);
  return real;
}

function applyUserColor(color) {
  const c = color || localStorage.getItem("dark_nova_user_color") || localStorage.getItem("dark_nova_appearance_color") || localStorage.getItem("dark_nova_text_color") || "#ffffff";
  document.documentElement.style.setProperty("--user-text-color", c);
  localStorage.setItem("dark_nova_user_color", c);
  localStorage.setItem("dark_nova_appearance_color", c);
  localStorage.setItem("dark_nova_text_color", c);
  return c;
}

function applyTheme(theme) {
  return applyAppearance(theme);
}

window.applyTheme = applyTheme;
window.applyAppearance = applyAppearance;
window.applyUserColor = applyUserColor;

document.addEventListener("DOMContentLoaded", () => {
  applyAppearance();
  applyUserColor();
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      const saved = localStorage.getItem("dark_nova_appearance") || "dark";
      if (saved === "auto" || saved === "system") applyAppearance(saved);
    });
  }
  let pickedColor = localStorage.getItem("dark_nova_user_color") || "#ffffff";
  document.querySelectorAll(".appearance-color").forEach(btn => {
    if (btn.dataset.color === pickedColor) btn.classList.add("selected");
    btn.addEventListener("click", () => {
      pickedColor = btn.dataset.color;
      document.querySelectorAll(".appearance-color").forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
      applyUserColor(pickedColor);
    });
  });
  const saveBtn = document.getElementById("appearanceSaveBtn");
  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      applyUserColor(pickedColor);
      const old = saveBtn.textContent;
      saveBtn.textContent = "Saved";
      setTimeout(() => { saveBtn.textContent = old; }, 1500);
    });
  }
  document.querySelectorAll("[data-theme]").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.theme;
      const final = v === "auto" ? "system" : v;
      applyAppearance(final);
      document.querySelectorAll("[data-theme]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });
});
