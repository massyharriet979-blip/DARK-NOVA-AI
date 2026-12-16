import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { getSystemPrompt, AI_NAME } from "./rules/darkNova.js";
import { CODING_RULES } from "./rules/coding.js";
dotenv.config();
const app = express();
const PORT = process.env.PORT || 10000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.static(__dirname));
async function tryGroq(modelName, systemPrompt, messages) {
  return fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.GROQ_API_KEY },
    body: JSON.stringify({
      model: modelName,
      stream: true,
      temperature: 0.7,
      max_tokens: 4096,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map(m => ({ role: m.role === "ai" ? "assistant" : "user", content: m.text }))
      ]
    })
  });
}
async function tryGemini(modelName, systemPrompt, messages) {
  return fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" + modelName + ":streamGenerateContent?alt=sse&key=" + process.env.GEMINI_API_KEY,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
        contents: messages.map(m => ({ role: m.role === "ai" ? "model" : "user", parts: [{ text: m.text }] }))
      })
    }
  );
}
app.post("/api/chat", async (req, res) => {
  const { model, messages } = req.body || {};
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  try {
    const safeMessages = Array.isArray(messages) ? messages : [];
    if (!safeMessages.length) {
      res.write(`data: ${JSON.stringify({ error: "No messages sent." })}\n\n`);
      return res.end();
    }
    const lastText = safeMessages.length ? (safeMessages[safeMessages.length - 1].text || "").toLowerCase() : "";
    const isCode = ["code", "fix", "html", "css", "javascript", "js", "python", "function", "bug", "error", "build", "app", "website"].some(w => lastText.includes(w));
    const hasPhoto = lastText.includes("[photo:") || lastText.includes("[attached:");
    let systemPrompt = getSystemPrompt();
    if (isCode) systemPrompt = systemPrompt + "\n\n" + CODING_RULES;
    if (hasPhoto) systemPrompt = systemPrompt + "\n\nUser attached a photo. Describe and explain what is in the photo in detail. Do not say you cannot see photos.";
    systemPrompt = systemPrompt + "\n\nFormat rule: Put all code inside triple backticks like ```html\ncode here\n```. Never mix code inside normal text. Use **bold** for important words and headings like in Gemini - finished answers should look bold and clear.";
    systemPrompt = systemPrompt + "\n\nPill rule: When you give a status, use a pill like [pill:ok|Success] for OK / Success / Done, [pill:error|Failed] for Error / Failed / Danger, [pill:warn|Warning] for Warning, [pill:info|Info] for Info. Pills are small, coloured, readable. Example: [pill:ok|Success] Your code is fixed. [pill:error|Error] Something went wrong.";
    systemPrompt = systemPrompt + "\n\nArrangement rule: Arrange work like ChatGPT - centered, one idea per paragraph, heading, then bullets, then code block, then next step. Do not jam everything together.";
    if (model === "groq") {
      if (!process.env.GROQ_API_KEY) {
        res.write(`data: ${JSON.stringify({ error: "GROQ_API_KEY missing in ENV on this host. Add it in host dashboard." })}\n\n`);
        return res.end();
      }
      const groqModels = ["openai/gpt-oss-120b", "llama-3.1-8b-instant"];
      let groqRes = null;
      let lastErr = "";
      for (const m of groqModels) {
        groqRes = await tryGroq(m, systemPrompt, safeMessages);
        if (groqRes.ok) break;
        lastErr = await groqRes.text().catch(() => "");
        console.log("GROQ TRY", m, "failed:", groqRes.status, lastErr.slice(0, 200));
        if (groqRes.status !== 404 && groqRes.status !== 400) break;
      }
      if (!groqRes || !groqRes.ok) {
        res.write(`data: ${JSON.stringify({ error: AI_NAME + " Groq error " + (groqRes ? groqRes.status : "no response") + " - " + lastErr.slice(0, 200) })}\n\n`);
        return res.end();
      }
      const reader = groqRes.body.getReader();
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
          if (!data || data === "[DONE]") continue;
          try {
            const j = JSON.parse(data);
            const text = j.choices?.[0]?.delta?.content || "";
            if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`);
          } catch {}
        }
      }
      return res.end();
    }
    if (!process.env.GEMINI_API_KEY) {
      res.write(`data: ${JSON.stringify({ error: "GEMINI_API_KEY missing in ENV on this host. Add it in host dashboard." })}\n\n`);
      return res.end();
    }
    const geminiModels = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
    let geminiRes = null;
    let geminiErr = "";
    for (const m of geminiModels) {
      geminiRes = await tryGemini(m, systemPrompt, safeMessages);
      if (geminiRes.ok) break;
      geminiErr = await geminiRes.text().catch(() => "");
      console.log("GEMINI TRY", m, "failed:", geminiRes.status, geminiErr.slice(0, 200));
      if (geminiRes.status !== 404 && geminiRes.status !== 400) break;
    }
    if (!geminiRes || !geminiRes.ok) {
      res.write(`data: ${JSON.stringify({ error: AI_NAME + " Gemini error " + (geminiRes ? geminiRes.status : "no response") + " - " + geminiErr.slice(0, 200) })}\n\n`);
      return res.end();
    }
    const reader = geminiRes.body.getReader();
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
        if (!data || data === "[DONE]") continue;
        try {
          const j = JSON.parse(data);
          const text = j.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
          if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`);
        } catch {}
      }
    }
    return res.end();
  } catch (err) {
    console.log("SERVER ERROR:", err);
    res.write(`data: ${JSON.stringify({ error: "Server error: " + (err.message || "") })}\n\n`);
    return res.end();
  }
});
app.get("*", (req, res) => {
  const publicIndex = path.join(__dirname, "public", "index.html");
  const publicIndexCap = path.join(__dirname, "public", "Index.html");
  const rootIndex = path.join(__dirname, "index.html");
  if (fs.existsSync(publicIndex)) return res.sendFile(publicIndex);
  if (fs.existsSync(publicIndexCap)) return res.sendFile(publicIndexCap);
  return res.sendFile(rootIndex);
});
app.listen(PORT, () => {
  console.log(AI_NAME + " running on " + PORT);
  console.log("GROQ key set:", !!process.env.GROQ_API_KEY);
  console.log("GEMINI key set:", !!process.env.GEMINI_API_KEY);
});
