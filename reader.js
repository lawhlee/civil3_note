"use strict";
const q = (selector, scope = document) => scope.querySelector(selector);
const qa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const persist = {
  get(key, fallback) { try { return localStorage.getItem("civil3reader-" + key) || fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem("civil3reader-" + key, value); } catch {} }
};
function setSize(value) {
  const sizes = {small:"16px", normal:"18px", large:"21px"};
  if (!sizes[value]) value = "normal";
  document.documentElement.style.setProperty("--body", sizes[value]);
  qa("[data-size]").forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.size === value)));
  persist.set("size", value);
}
function setFont(value) {
  if (!["serif", "sans"].includes(value)) value = "serif";
  const name = value === "sans" ? 'ReaderSans,"Malgun Gothic",sans-serif' : 'ReaderSerif,"Noto Serif CJK KR",serif';
  document.documentElement.style.setProperty("--reading-font", name);
  qa("[data-font]").forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.font === value)));
  persist.set("font", value);
}
setSize(persist.get("size", "normal"));
setFont(persist.get("font", "serif"));
qa("[data-size]").forEach(b => b.onclick = () => setSize(b.dataset.size));
qa("[data-font]").forEach(b => b.onclick = () => setFont(b.dataset.font));
const menuButton = q(".mobilemenu");
const shade = q(".backdrop");
function setMenu(open) {
  document.body.classList.toggle("navopen", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "강의 목차 닫기" : "강의 목차 열기");
  shade.hidden = !open;
  if (open) q(".sidebar [aria-current]").focus({preventScroll:true});
}
menuButton.setAttribute("aria-expanded","false");
menuButton.onclick = () => setMenu(!document.body.classList.contains("navopen"));
shade.onclick = () => {setMenu(false);menuButton.focus();};
window.matchMedia("(min-width:761px)").addEventListener("change", e => {if (e.matches) setMenu(false);});
function show(id) {
  setMenu(false);
  const d = document.getElementById(id);
  if (!d.open) d.showModal();
}
q(".settingsopen").onclick = () => show("settings");
qa("dialog [data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());
qa("dialog").forEach(d => d.addEventListener("click", e => {
  if(e.target !== d) return;
  const r = d.getBoundingClientRect();
  if(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
}));
qa(".graphic").forEach(link => link.addEventListener("click", e => {
  if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const d = q("#picture");
  const from = q("img", link);
  q("img",d).src = link.href;
  q("img",d).alt = from.alt;
  q("h2",d).textContent = q("figcaption", link.parentElement).textContent;
  q("a",d).href = link.href;
  show("picture");
}));
qa(".mobileoutline a").forEach(a=>a.onclick=()=>q(".mobileoutline").open=false);
const links = qa(".outline nav a");
const targets = links.map(a => document.getElementById(a.getAttribute("href").slice(1)));
let pending = false;
function track() {
  pending = false;
  let current = -1;
  targets.forEach((el,i)=>{if (el && el.getBoundingClientRect().top < 140) current=i;});
  links.forEach((a,i)=>a.classList.toggle("active",i===current));
}
window.addEventListener("scroll",()=>{if(!pending){pending=true;requestAnimationFrame(track);}}, {passive:true});
track();
const input=q("#query"), count=q(".searchcount"), hits=q("#hits");
let indexPromise, resultLimit=45, timer;
function loadIndex() {
  if(window.readerEntries) return Promise.resolve(window.readerEntries);
  if(!indexPromise) indexPromise = new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="search-data.js";
    script.onload=()=>resolve(window.readerEntries);
    script.onerror=()=>{indexPromise=undefined;reject(new Error("검색 자료를 불러오지 못했습니다."));};
    document.head.append(script);
  });
  return indexPromise;
}
function context(text,term) {
  const pos=text.toLowerCase().indexOf(term.toLowerCase());
  const frag=document.createDocumentFragment();
  if(pos<0) {frag.append(text.slice(0,95));return frag;}
  const a=Math.max(0,pos-25),end=Math.min(text.length,pos+term.length+56);
  const mark=document.createElement("mark");
  mark.textContent=text.slice(pos,pos+term.length);
  frag.append((a?"…":"")+text.slice(a,pos),mark,text.slice(pos+term.length,end)+(end<text.length?"…":""));
  return frag;
}
async function search() {
  const term=input.value.trim(),lower=term.toLowerCase();
  hits.replaceChildren();count.textContent="";
  if(!term){count.textContent="제6–10강의 본문과 판례를 검색합니다.";return;}
  let data;
  try {data=await loadIndex();} catch(e){count.textContent=e.message;return;}
  if(term!==input.value.trim()) return;
  const results=data.filter(item=>item[4].toLowerCase().includes(lower));
  count.textContent=results.length ? "검색 결과 "+results.length.toLocaleString()+"곳" : "일치하는 내용이 없습니다.";
  const fragment=document.createDocumentFragment();
  results.slice(0,resultLimit).forEach(([url,l,sec,kind,raw])=>{
    const a=document.createElement("a");a.className="hit";
    const [path,anchor]=url.split("#");a.href=path+"?find="+encodeURIComponent(term)+"#"+anchor;
    const small=document.createElement("small");small.textContent="제"+l+"강 · "+sec+(kind==="case"?" · 판례":kind==="classnote"?" · 수업 필기":kind==="flow"?" · 수업 흐름":"");
    const p=document.createElement("p");p.append(context(raw,term));a.append(small,p);fragment.append(a);
  });
  if(results.length>resultLimit) {
    const more=document.createElement("button");more.className="more";more.textContent="검색 결과 더 보기";
    more.onclick=()=>{resultLimit+=45;search();};fragment.append(more);
  }
  hits.replaceChildren(fragment);
}
function openSearch(){show("searchbox");input.focus();search();}
q(".searchopen").onclick=openSearch;
input.oninput=()=>{resultLimit=45;clearTimeout(timer);timer=setTimeout(search,90);};
q("#clear").onclick=()=>{input.value="";input.focus();search();};
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();if(!q("dialog[open]"))openSearch();return;}
  if(e.key==="Escape" && document.body.classList.contains("navopen")){setMenu(false);menuButton.focus();}
});
function locateHit(){
  const term=new URLSearchParams(location.search).get("find");
  const el=document.getElementById(location.hash.slice(1));
  if(!el||!term) return;
  const det=q("details.original",el);
  if(det && q(".quote",det).textContent.toLowerCase().includes(term.toLowerCase())
      && ![q(".holding",el),q("h3",el)].some(n=>n?.textContent.toLowerCase().includes(term.toLowerCase()))) det.open=true;
  if(!el.hasAttribute("data-hit")){
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node;
    while(node=walk.nextNode()){
      const i=node.textContent.toLowerCase().indexOf(term.toLowerCase());
      if(i<0 || node.parentElement.closest("details:not([open]) .quote"))continue;
      const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+term.length);
      const mark=document.createElement("mark");mark.className="found";range.surroundContents(mark);break;
    }
    el.dataset.hit="true";
  }
  requestAnimationFrame(()=>el.scrollIntoView({block:"start"}));
}
window.addEventListener("hashchange",locateHit);
window.addEventListener("pageshow",locateHit);
const classToggle = q("#class-toggle");
function setClassNotes(visible) {
  document.documentElement.classList.toggle("notes-off", !visible);
  if (classToggle) classToggle.checked = visible;
  persist.set("notes", visible ? "on" : "off");
}
if (classToggle) {
  setClassNotes(location.hash.startsWith("#lecture-note-") || persist.get("notes", "on") === "on");
  classToggle.addEventListener("change", () => setClassNotes(classToggle.checked));
  const jump = q("#class-jump");
  jump.addEventListener("change", () => {
    if (!jump.value) return;
    setClassNotes(true);
    location.hash = jump.value;
    document.getElementById(jump.value)?.scrollIntoView({block:"start"});
    jump.selectedIndex = 0;
  });
  window.addEventListener("hashchange", () => {
    if (location.hash.startsWith("#lecture-note-")) setClassNotes(true);
  });
}

const flowSettings = document.createElement("fieldset");
flowSettings.innerHTML = '<legend>수업 흐름</legend><label class="flow-choice"><input type="checkbox"> 수업 흐름 상자와 날짜별 목차 표시</label>';
q("#settings").append(flowSettings);
const flowCheckbox = q("input", flowSettings);
const flowPrompt = document.createElement("label");
flowPrompt.className = "flow-choice flow-prompt";
flowPrompt.innerHTML = '<input type="checkbox"> 수업 흐름 상자와 날짜별 목차 표시';

function displayFlows(enabled) {
  document.documentElement.classList.toggle("flows-on", enabled);
  flowCheckbox.checked = enabled;
  flowPrompt.firstElementChild.checked = enabled;
}
function chooseFlows(enabled) {
  displayFlows(enabled);
  persist.set("flows", enabled ? "on" : "off");
}
flowCheckbox.addEventListener("change", () => chooseFlows(flowCheckbox.checked));
flowPrompt.addEventListener("change", () => {
  const target = flowPrompt.parentElement;
  chooseFlows(true);
  target.scrollIntoView({block:"start"});
  q(".flow-target", target)?.focus({preventScroll:true});
});

// A dated or bookmarked reference offers an opt-in at its destination.
function locateFlow() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.classList.contains("course-flow")) {
    if (flowPrompt.parentElement !== target) target.append(flowPrompt);
    target.scrollIntoView({block:"start"});
  } else {
    flowPrompt.remove();
  }
}
displayFlows(persist.get("flows", "off") === "on");
locateFlow();
window.addEventListener("hashchange", locateFlow);
window.addEventListener("pageshow", event => {
  if (event.persisted) displayFlows(persist.get("flows", "off") === "on");
  locateFlow();
});
window.addEventListener("storage", event => {
  if (event.key === "civil3reader-flows" || event.key === null) {
    displayFlows(persist.get("flows", "off") === "on");
  }
});

function openClassRoute() {
  if (location.hash !== "#class-route") return;
  const route = document.getElementById("class-route");
  if (route) route.open = true;
}
window.addEventListener("hashchange", openClassRoute);
window.addEventListener("pageshow", openClassRoute);
q(".course-flow-link")?.addEventListener("click", () => {
  if (document.getElementById("class-route")) {
    setMenu(false);
    document.getElementById("class-route").open = true;
  }
});
openClassRoute();

// Personal highlighter for the reading text.
(function initHighlighter() {
  const article = document.querySelector("article.bodytext");
  if (!article) return;
  const palette = {yellow: "노랑", green: "초록", blue: "파랑", pink: "분홍"};
  const page = location.pathname.split("/").pop() || "index.html";
  const key = "civil3reader-highlights-v1:" + page;
  const blocks = new Map();
  const counts = new Map();
  const selector = "p,h2,h3,h4,h5,blockquote,li,figcaption,.textfix";
  for (const el of article.querySelectorAll(selector)) {
    if (el.closest("nav,.chapterlist") || el.querySelector(selector)) continue;
    const owner = el.closest("[id]");
    const stem = [owner?.id || "article", el.parentElement.className, el.localName].join("/");
    const index = counts.get(stem) || 0;
    counts.set(stem, index + 1);
    const id = el.id || stem + "/" + index;
    blocks.set(id, el);
  }

  const menu = document.createElement("div");
  menu.className = "ink-menu";
  menu.hidden = true;
  menu.setAttribute("role", "group");
  menu.setAttribute("aria-label", "내 형광펜");
  const label = document.createElement("span");
  label.className = "ink-label";
  label.textContent = "형광펜";
  menu.append(label);
  function button(name, action) {
    const el = document.createElement("button");
    el.type = "button";
    el.dataset.action = action;
    el.title = name;
    el.setAttribute("aria-label", name);
    menu.append(el);
    return el;
  }
  for (const [color, name] of Object.entries(palette)) {
    const el = button(name + " 형광펜", color);
    el.className = "ink-swatch ink-" + color;
  }
  const erase = button("형광펜 지우기", "erase");
  erase.className = "ink-erase";
  erase.textContent = "지우기";
  const status = document.createElement("div");
  status.className = "ink-status";
  status.setAttribute("role", "status");
  document.body.append(menu, status);
  const help = document.createElement("fieldset");
  help.innerHTML = "<legend>내 형광펜</legend><p>본문에서 구절을 선택한 뒤 색을 고르세요. 모바일에서는 글자를 길게 누르면 됩니다. 칠한 곳을 누르면 색을 바꾸거나 지울 수 있습니다. 표시는 이 브라우저에 저장됩니다.</p>";
  document.querySelector("#settings")?.append(help);

  // Keep the exact quotation and nearby text as well as its position. When the
  // notes are revised, ambiguous or missing quotations should stay unpainted.
  function anchor(text, start, end) {
    return {start, quote: text.slice(start, end), before: text.slice(Math.max(0, start - 24), start), after: text.slice(end, end + 24)};
  }
  function locate(saved, text) {
    if (typeof saved.quote !== "string" || !saved.quote.length) return null;
    let first = text.indexOf(saved.quote);
    if (first < 0) return null;
    const next = text.indexOf(saved.quote, first + 1);
    if (next >= 0) {
      const matches = [];
      for (let pos = first; pos >= 0; pos = text.indexOf(saved.quote, pos + 1)) {
        if (text.slice(0, pos).endsWith(saved.before) && text.slice(pos + saved.quote.length).startsWith(saved.after)) matches.push(pos);
      }
      if (!matches.includes(saved.start) && matches.length !== 1) return null;
      first = matches.includes(saved.start) ? saved.start : matches[0];
    }
    return {start: first, end: first + saved.quote.length};
  }
  function read() {
    try {
      const items = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(items) ? items.filter(item => item && Object.hasOwn(palette, item.color) && typeof item.id === "string" && Array.isArray(item.parts)) : [];
    } catch { return []; }
  }
  function offsets(part) {
    const block = blocks.get(part?.block);
    return block && locate(part, block.textContent);
  }
  function piece(block, start, end) {
    return {block, ...anchor(blocks.get(block).textContent, start, end)};
  }
  function paint(items) {
    for (const mark of article.querySelectorAll(".personal-ink")) {
      const parent = mark.parentNode;
      mark.replaceWith(...mark.childNodes);
      parent.normalize();
    }
    const byBlock = new Map();
    for (const item of items) {
      for (const part of item.parts) {
        const range = offsets(part);
        if (!range) continue;
        if (!byBlock.has(part.block)) byBlock.set(part.block, []);
        byBlock.get(part.block).push({...range, color: item.color, id: item.id});
      }
    }
    for (const [id, spans] of byBlock) {
      spans.sort((a, b) => a.start - b.start);
      // Edits can bring two formerly separate quotes to the same position.
      let previousEnd = 0;
      for (const span of spans) {
        span.start = Math.max(span.start, previousEnd);
        previousEnd = Math.max(previousEnd, span.end);
      }
      const walker = document.createTreeWalker(blocks.get(id), NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      let pos = 0;
      for (const node of nodes) {
        const end = pos + node.length;
        // Work backwards so splitting the text leaves lower offsets intact.
        for (let i = spans.length - 1; i >= 0; --i) {
          const span = spans[i];
          const a = Math.max(pos, span.start), b = Math.min(end, span.end);
          if (a >= b) continue;
          const selected = node.splitText(a - pos);
          selected.splitText(b - a);
          const mark = document.createElement("mark");
          mark.className = "personal-ink ink-" + span.color;
          mark.dataset.inkId = span.id;
          selected.replaceWith(mark);
          mark.append(selected);
        }
        pos = end;
      }
    }
  }

  let items = read();
  paint(items);
  let active = null;
  let drag = null;
  function dismiss() { active = null; menu.hidden = true; }

  function visibleRect(rect) {
    return rect && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight &&
      rect.right >= 0 && rect.left <= innerWidth;
  }

  function menuAnchor() {
    if (drag) {
      // A clearance around the pointer leaves the current line and touch handle usable.
      const gap = drag.touch ? 36 : 24;
      return {x: drag.x, top: drag.y - gap, bottom: drag.y + gap,
        above: drag.y >= drag.startY - 8, leftward: drag.x < drag.startX};
    }
    // A DOM range is always in document order. Its start is the moving end
    // when the user extends the selection backwards, including with Shift.
    const caret = active.range.cloneRange();
    caret.collapse(Boolean(active.backward));
    let rect = caret.getBoundingClientRect();
    if (!rect.height || active.id) {
      const rects = Array.from(active.range.getClientRects()).filter(visibleRect);
      rect = active.backward ? rects[0] : rects.at(-1);
    }
    if (!visibleRect(rect)) return null;
    const x = active.id ? (rect.left + rect.right) / 2 : active.backward ? rect.left : rect.right;
    return {x, top: rect.top - 6, bottom: rect.bottom + 6,
      above: !active.id && !active.backward, leftward: Boolean(active.backward)};
  }

  function place() {
    if (!active) return;
    const anchor = menuAnchor();
    if (!anchor) { menu.hidden = true; return; }
    menu.hidden = false;
    const width = menu.offsetWidth, height = menu.offsetHeight;
    const above = anchor.top - height;
    const below = anchor.bottom;
    const fitsAbove = above >= 6, fitsBelow = below + height <= innerHeight - 6;
    const useAbove = fitsAbove && (anchor.above || !fitsBelow) ||
      !fitsAbove && !fitsBelow && anchor.top > innerHeight - anchor.bottom;
    const x = anchor.x - width * (active.id ? 0.5 : anchor.leftward ? 0.25 : 0.75);
    const clamp = (value, max) => Math.max(6, Math.min(value, max - 6));
    menu.style.left = clamp(x, innerWidth - width) + "px";
    menu.style.top = clamp(useAbove ? above : below, innerHeight - height) + "px";
  }
  function open(activeTarget, canErase) {
    active = activeTarget;
    erase.hidden = !canErase;
    for (const el of menu.querySelectorAll(".ink-swatch")) {
      el.setAttribute("aria-pressed", String(active.color === el.dataset.action));
    }
    menu.hidden = false;
    place();
  }
  function intersection(a, b) { return a.start < b.end && b.start < a.end; }
  function selectedParts(range) {
    const parts = new Map();
    for (const [id, block] of blocks) {
      if (!range.intersectsNode(block) || block.closest("details:not([open])") || !block.getClientRects().length) continue;
      const offset = (node, pos, fallback) => {
        if (!block.contains(node)) return fallback;
        const prefix = document.createRange();
        prefix.selectNodeContents(block);
        prefix.setEnd(node, pos);
        return prefix.toString().length;
      };
      const text = block.textContent;
      const start = offset(range.startContainer, range.startOffset, 0);
      const end = offset(range.endContainer, range.endOffset, text.length);
      if (text.slice(start, end).trim()) parts.set(id, {start, end});
    }
    return parts;
  }
  function inspectSelection() {
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) {
      if (active && !active.id && !menu.contains(document.activeElement)) dismiss();
      return;
    }
    const range = sel.getRangeAt(0);
    if (!article.contains(range.commonAncestorContainer)) { dismiss(); return; }
    const backward = sel.focusNode === range.startContainer && sel.focusOffset === range.startOffset;
    const target = {range: range.cloneRange(), backward};
    if (drag) {
      // Only position the preview during a drag. Resolve the selected paragraphs
      // and existing highlights once the user can act on the selection.
      open(target, false);
      return;
    }
    const parts = selectedParts(range);
    if (!parts.size) { dismiss(); return; }
    const overlaps = items.some(item => item.parts.some(part => {
      const existing = offsets(part), target = parts.get(part.block);
      return existing && target && intersection(existing, target);
    }));
    open({...target, parts}, overlaps);
  }
  let frame = 0;
  function scheduleInspect() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      inspectSelection();
    });
  }
  document.addEventListener("selectionchange", scheduleInspect);
  function endDrag() {
    if (!drag) return;
    drag = null;
    menu.inert = false;
    menu.classList.remove("ink-dragging");
    // Recompute before enabling actions, even if the pointer was released
    // outside the article and no final selectionchange event is delivered.
    inspectSelection();
    scheduleInspect();
  }
  document.addEventListener("pointerdown", event => {
    if (menu.contains(event.target) || !event.isPrimary) return;
    endDrag();
    dismiss();
    if (event.button !== 0 || !article.contains(event.target) ||
        event.target.closest("a,button,summary,input,select")) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY, touch: event.pointerType === "touch"};
    menu.inert = true;
    menu.classList.add("ink-dragging");
  });
  document.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!event.buttons) { endDrag(); return; }
    drag.x = event.clientX;
    drag.y = event.clientY;
    scheduleInspect();
  }, {passive: true});
  function finishPointer(event) { if (drag?.id === event.pointerId) endDrag(); }
  window.addEventListener("pointerup", finishPointer, true);
  window.addEventListener("pointercancel", finishPointer, true);
  window.addEventListener("blur", endDrag);
  article.addEventListener("click", event => {
    if (!window.getSelection()?.isCollapsed) return;
    const mark = event.target.closest(".personal-ink");
    if (!mark || event.target.closest("a,button,summary")) return;
    const item = items.find(item => item.id === mark.dataset.inkId);
    if (!item) return;
    const range = document.createRange();
    range.selectNodeContents(mark);
    open({id: item.id, color: item.color, range}, true);
  });
  menu.addEventListener("pointerdown", e => { if (e.target.closest("button")) e.preventDefault(); });
  document.addEventListener("keydown", e => {
    if (drag || !active || menu.hidden) return;
    if (e.key === "Escape") { dismiss(); return; }
    if (e.key === "Tab" && !e.shiftKey && !menu.contains(document.activeElement)) {
      e.preventDefault();
      menu.querySelector("button").focus({preventScroll: true});
    }
  });
  menu.addEventListener("focusout", e => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) dismiss();
  });
  window.addEventListener("scroll", place, {passive: true});
  window.addEventListener("resize", place);

  function modify(current, target, color) {
    if (target.id) {
      if (!color) return current.filter(item => item.id !== target.id);
      return current.map(item => item.id === target.id ? {...item, color} : item);
    }
    const result = [];
    for (const item of current) {
      const parts = [];
      for (const part of item.parts) {
        const cut = target.parts.get(part.block);
        const old = cut && offsets(part);
        if (!old || !intersection(old, cut)) { parts.push(part); continue; }
        if (old.start < cut.start) parts.push(piece(part.block, old.start, cut.start));
        if (cut.end < old.end) parts.push(piece(part.block, cut.end, old.end));
      }
      if (parts.length) result.push({...item, parts});
    }
    if (color) {
      const parts = Array.from(target.parts, ([id, span]) => piece(id, span.start, span.end));
      result.push({id: crypto.randomUUID(), color, parts});
    }
    return result;
  }
  menu.addEventListener("click", async event => {
    const btn = event.target.closest("button");
    if (drag || !active || !btn) return;
    const action = btn.dataset.action;
    const target = active;
    const focused = menu.contains(document.activeElement);
    const returnTo = target.range.startContainer.parentElement.closest(selector);
    function save() {
      const updated = modify(read(), target, action === "erase" ? null : action);
      localStorage.setItem(key, JSON.stringify(updated));
      return updated;
    }
    let next;
    try {
      next = navigator.locks ? await navigator.locks.request(key, save) : save();
    } catch {
      status.textContent = "형광펜을 저장할 수 없습니다. 브라우저의 사이트 저장 공간을 확인해 주세요.";
      setTimeout(() => { status.textContent = ""; }, 5000);
      return;
    }
    dismiss();
    window.getSelection()?.removeAllRanges();
    items = next;
    paint(items);
    if (focused && returnTo) {
      returnTo.tabIndex = -1;
      returnTo.focus({preventScroll: true});
    }
  });
  function restore() {
    dismiss();
    items = read();
    paint(items);
  }
  window.addEventListener("storage", e => { if (e.key === key || e.key === null) restore(); });
  window.addEventListener("pageshow", e => { if (e.persisted) restore(); });
})();
