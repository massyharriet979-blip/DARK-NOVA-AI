const IMAGE_PHRASES = {
  truth: [
    "However, our company has not yet upgraded our system for picture prompts or image generation, but I can still try my best to create it. Would you like me to continue or stop?",
    "To be honest, our image system is not fully upgraded yet, but I can still try to make it for you. Should I continue or stop?",
    "Quick truth - our picture generation is still on basic mode, not yet upgraded. I can still try my best. Do you want me to continue?",
    "Our company is still working on upgrading image creation. I can try with what we have now. Continue or stop?"
  ],
  userYes: [
    "Yes kindly create it, we wait for upgrades.",
    "Yes please create it, I understand it is still basic.",
    "Yes go ahead and try, I am waiting.",
    "Yes continue, create it for me."
  ],
  userNo: [
    "No, stop for now, thanks.",
    "No, do not create it now.",
    "No, let us stop here.",
    "No thanks, stop."
  ],
  cannotEdit: [
    "I can see your photo, thank you. I can read it, but I cannot edit photos yet. Our editing system is not upgraded. I can describe it for you, or create a new picture inspired by it.",
    "I can see it clearly. I cannot change or edit uploaded photos yet, but I can tell you what is in it, or make a new one like it."
  ],
  error: [
    "Image failed to create. Please try again with a simpler description.",
    "Sorry, that image did not load. Try again."
  ]
};

function randomPick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

function makePill(type, text){
  const s = document.createElement('span');
  s.className = 'dn-pill dn-pill-' + type;
  s.textContent = text;
  return s;
}
window.DN_Pill = makePill;

function isImageRequest(text){
  const t = text.toLowerCase();
  return t.includes('create image') || t.includes('make image') || t.includes('generate image') || t.includes('make a pic') || t.includes('create a pic') || t.includes('draw') || t.includes('birthday pic') || t.includes('make me a picture');
}
window.DN_isImageRequest = isImageRequest;

function showImageConsent(container, originalPrompt){
  const wrap = document.createElement('div');
  wrap.className = 'dn-image-consent';

  const pill = makePill('waiting', 'Waiting');
  const msg = document.createElement('div');
  msg.className = 'dn-consent-text';
  msg.appendChild(pill);
  msg.appendChild(document.createTextNode(' ' + randomPick(IMAGE_PHRASES.truth)));
  wrap.appendChild(msg);

  const poll = document.createElement('div');
  poll.className = 'dn-poll';
  let selected = null;

  const yesRow = document.createElement('button');
  yesRow.className = 'dn-poll-row';
  yesRow.innerHTML = '<span>Yes, continue</span><span class="dn-poll-dot"></span>';
  const noRow = document.createElement('button');
  noRow.className = 'dn-poll-row';
  noRow.innerHTML = '<span>No, stop</span><span class="dn-poll-dot"></span>';

  const sendBtn = document.createElement('button');
  sendBtn.className = 'dn-poll-send';
  sendBtn.textContent = 'Send';
  sendBtn.style.display = 'none';

  function select(which){
    selected = which;
    yesRow.classList.toggle('selected', which === 'yes');
    noRow.classList.toggle('selected', which === 'no');
    sendBtn.style.display = 'block';
  }
  yesRow.onclick = () => select('yes');
  noRow.onclick = () => select('no');

  sendBtn.onclick = () => {
    poll.remove();
    const userMsgText = selected === 'yes' ? randomPick(IMAGE_PHRASES.userYes) : randomPick(IMAGE_PHRASES.userNo);
    addUserMessage(userMsgText);
    if(selected === 'yes'){
      startImageGeneration(container, originalPrompt);
    } else {
      addAIMessage("Okay, no problem. I stopped. I am here when you need me.");
    }
  };

  poll.appendChild(yesRow);
  poll.appendChild(noRow);
  poll.appendChild(sendBtn);
  wrap.appendChild(poll);
  container.appendChild(wrap);
}

async function startImageGeneration(container, prompt){
  const box = document.createElement('div');
  box.className = 'dn-image-box';
  const pill = makePill('working', 'Working');
  box.appendChild(pill);

  const grid = document.createElement('div');
  grid.className = 'dn-dot-grid';
  for(let i=0;i<120;i++){
    const d = document.createElement('span');
    d.className = 'dn-dot';
    d.style.setProperty('--i', i % 12);
    grid.appendChild(d);
  }
  box.appendChild(grid);
  container.appendChild(box);

  const cleanPrompt = prompt.replace(/add my name|put my name|my birthday|my name/gi, '').trim() + ', no text, no words, no letters';
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=1024&height=1024&nologo=true`;

  const img = new Image();
  img.className = 'dn-gen-image';
  img.onload = () => {
    grid.remove();
    pill.textContent = 'Done';
    pill.className = 'dn-pill dn-pill-done';
    box.appendChild(img);
    requestAnimationFrame(()=> img.classList.add('reveal'));
    const nameMatch = prompt.match(/name is (\w+)|my name is (\w+)|name (\w+)/i);
    if(nameMatch){
      const name = nameMatch[1]||nameMatch[2]||nameMatch[3];
      const overlay = document.createElement('div');
      overlay.className = 'dn-name-overlay';
      overlay.textContent = name;
      box.appendChild(overlay);
    }
  };
  img.onerror = () => {
    grid.remove();
    const err = makePill('error', 'Error');
    box.appendChild(err);
    const t = document.createElement('div');
    t.textContent = randomPick(IMAGE_PHRASES.error);
    box.appendChild(t);
  };
  img.src = url;
}
window.DN_showImageConsent = showImageConsent;
window.DN_startImage = startImageGeneration;
