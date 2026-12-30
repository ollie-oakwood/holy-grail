(() => {const video=document.querySelector('video[data-video]');if(!video)return;const media=matchMedia('(min-width:769px) and (prefers-reduced-motion:no-preference)');function update(){if(media.matches){if(!video.src){video.src=video.dataset.video;video.play().catch(()=>{});}}else if(video.src){video.pause();video.removeAttribute('src');video.load();}}update();if(media.addEventListener)media.addEventListener('change',update);})()
;(() => {
 const key=id=>"hg.topic.read."+id;
 const get=id=>{try{return Number(localStorage.getItem(key(id))||0)}catch{return 0}};
 const set=(id,count)=>{try{localStorage.setItem(key(id),String(Math.max(count,get(id))))}catch{}};
 const topic=location.pathname.match(/\/topics\/(\d+)\.html$/);
 if(topic){const count=document.querySelectorAll("article.forum-post").length;if(count)set(topic[1],count)}
 function check(){document.querySelectorAll(".forum-topic-row[data-topic]").forEach(row=>{
   if(!["old","new"].includes(row.dataset.status))return;
   const seen=get(row.dataset.topic),count=Number(row.dataset.count);
   const raw=row.dataset.last||"";
   const date=Date.parse(raw.length===10?raw+"T00:00:00+03:00":raw+"+03:00");
   const age=Date.now()-date;
   const fresh=row.dataset.hgUnread!==undefined ? row.dataset.hgUnread==='1' : seen?count>seen:Number.isFinite(age)&&age>=0&&age<7*86400000;
   row.classList.toggle("is-new",fresh);
   const icon=row.querySelector(".topic-status-icon");
   const label=fresh?"Новые сообщения":"Обычная / прочитанная тема";
   if(icon){icon.setAttribute("aria-label",label);icon.title=label}
 })}
 check();window.addEventListener("pageshow",check);window.addEventListener("hg:archive-metadata",check);
})();

;(() => {
  const english = document.documentElement.lang === "en";
  const tr = (ru,en) => english ? en : ru;
  document.querySelectorAll(".hg-radio").forEach(radio => {
    const panel = radio.querySelector(".hg-player");
    const audio = panel?.querySelector("audio");
    if (!audio || panel.classList.contains("hg-player-enhanced")) return;
    const controls = document.createElement("div");
    controls.className = "hg-radio-controls";
    controls.innerHTML = english ? '<div class="hg-radio-buttons"><button type="button" class="hg-radio-back" aria-label="Back 10 seconds" title="Back 10 seconds">‹</button><button type="button" class="hg-radio-play" aria-label="Play" title="Play"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 3v18l15-9z"/></svg></button><button type="button" class="hg-radio-forward" aria-label="Forward 10 seconds" title="Forward 10 seconds">›</button></div><input class="hg-radio-progress" type="range" min="0" max="1000" value="0" step="1" aria-label="Playback position"><div class="hg-radio-volume-row"><span aria-hidden="true">♪</span><input class="hg-radio-volume" type="range" min="0" max="1" value="0.35" step="0.01" aria-label="Volume"></div>' : '<div class="hg-radio-buttons"><button type="button" class="hg-radio-back" aria-label="Назад на 10 секунд" title="Назад на 10 секунд">‹</button><button type="button" class="hg-radio-play" aria-label="Воспроизвести" title="Воспроизвести"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 3v18l15-9z"/></svg></button><button type="button" class="hg-radio-forward" aria-label="Вперёд на 10 секунд" title="Вперёд на 10 секунд">›</button></div><input class="hg-radio-progress" type="range" min="0" max="1000" value="0" step="1" aria-label="Позиция воспроизведения"><div class="hg-radio-volume-row"><span aria-hidden="true">♪</span><input class="hg-radio-volume" type="range" min="0" max="1" value="0.35" step="0.01" aria-label="Громкость"></div>';
    const play = controls.querySelector(".hg-radio-play");
    const back = controls.querySelector(".hg-radio-back");
    const forward = controls.querySelector(".hg-radio-forward");
    const progress = controls.querySelector(".hg-radio-progress");
    const volume = controls.querySelector(".hg-radio-volume");
    const available = () => Number.isFinite(audio.duration) && audio.duration > 0;
    const fill = (el, fraction) => el.style.setProperty("--fill", Math.min(100, Math.max(0, fraction * 100)) + "%");
    const updateTime = () => {
      progress.disabled = back.disabled = forward.disabled = !available();
      progress.value = available() ? String(Math.round(audio.currentTime / audio.duration * 1000)) : "0";
      fill(progress, Number(progress.value) / 1000);
    };
    const updatePlay = () => {
      const paused = audio.paused || audio.ended;
      play.setAttribute("aria-label", paused ? tr("Воспроизвести","Play") : tr("Пауза","Pause"));
      play.title = paused ? tr("Воспроизвести","Play") : tr("Пауза","Pause");
      play.querySelector("path").setAttribute("d", paused ? "M7 3v18l15-9z" : "M6 4h5v16H6z M15 4h5v16h-5z");
    };
    const updateVolume = () => {
      volume.value = String(audio.muted ? 0 : audio.volume);
      fill(volume, Number(volume.value));
    };
    const seek = seconds => { if (available()) audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + seconds)); };
    play.addEventListener("click", () => { if (audio.paused || audio.ended) audio.play().catch(updatePlay); else audio.pause(); });
    back.addEventListener("click", () => seek(-10));
    forward.addEventListener("click", () => seek(10));
    progress.addEventListener("input", () => { if (available()) audio.currentTime = audio.duration * Number(progress.value) / 1000; fill(progress, Number(progress.value) / 1000); });
    volume.addEventListener("input", () => { audio.muted = false; audio.volume = Number(volume.value); updateVolume(); });
    ["loadedmetadata","durationchange","timeupdate","seeked","emptied"].forEach(event => audio.addEventListener(event, updateTime));
    ["play","pause","ended","error"].forEach(event => audio.addEventListener(event, updatePlay));
    audio.addEventListener("volumechange", updateVolume);
    // Keep the existing media source and preload setting; nothing is loaded by these controls until needed.
    // On iOS the device handles volume; leave the slider disabled if the browser doesn't permit volume changes.
    try { audio.volume = 0.35; if (Math.abs(audio.volume - 0.35) > 0.01) { volume.disabled = true; volume.title = tr("Громкость регулируется на устройстве","Volume is controlled on your device"); } } catch { volume.disabled = true; volume.title = tr("Громкость регулируется на устройстве","Volume is controlled on your device"); }
    updateTime(); updatePlay(); updateVolume();
    panel.append(controls); audio.removeAttribute("controls"); panel.classList.add("hg-player-enhanced");
  });
})();

;(() => {
  // A gallery belongs to exactly one article, regardless of the topic page.
  if (typeof HTMLDialogElement === "undefined" || typeof HTMLDialogElement.prototype.showModal !== "function") return;
  const posts = [...document.querySelectorAll("article.forum-post")];
  const groups = posts.map(post => [...post.querySelectorAll(".post-body-content img:not([data-no-lightbox])")]);
  if (!groups.some(group => group.length)) return;
  const dialog = document.createElement("dialog");
  dialog.className = "hg-lightbox";
  dialog.setAttribute("aria-label", "Просмотр изображений");
  dialog.innerHTML = '<button type="button" class="hg-lightbox-close" aria-label="Закрыть" title="Закрыть (Esc)">×</button><div class="hg-lightbox-stage"><img class="hg-lightbox-image" alt="" draggable="false"></div><button type="button" class="hg-lightbox-prev" aria-label="Предыдущее изображение" title="Предыдущее изображение">‹</button><button type="button" class="hg-lightbox-next" aria-label="Следующее изображение" title="Следующее изображение">›</button><div class="hg-lightbox-footer"><div class="hg-lightbox-thumbs" aria-label="Миниатюры изображений"><div class="hg-lightbox-thumb-track"></div></div><div class="hg-lightbox-count" aria-live="polite"></div></div>';
  document.body.append(dialog);
  const close = dialog.querySelector(".hg-lightbox-close");
  const stage = dialog.querySelector(".hg-lightbox-stage");
  const image = dialog.querySelector(".hg-lightbox-image");
  const previous = dialog.querySelector(".hg-lightbox-prev");
  const next = dialog.querySelector(".hg-lightbox-next");
  const count = dialog.querySelector(".hg-lightbox-count");
  const strip = dialog.querySelector(".hg-lightbox-thumbs");
  const track = dialog.querySelector(".hg-lightbox-thumb-track");
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let active = [], index = 0, trigger = null, touch = null, thumbButtons = [], sequence = 0, closing = false;
  const buildThumbs = () => {
    strip.hidden = active.length < 2;
    dialog.classList.toggle("hg-lightbox-single", active.length < 2);
    thumbButtons = active.length < 2 ? [] : active.map((source, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "hg-lightbox-thumb";
      button.setAttribute("aria-label", "Фото " + (i + 1) + ": " + (source.alt || "изображение"));
      const thumb = document.createElement("img");
      thumb.src = source.currentSrc || source.src;
      thumb.alt = "";
      thumb.draggable = false;
      thumb.loading = "lazy";
      button.append(thumb);
      button.addEventListener("click", () => select(i));
      return button;
    });
    track.replaceChildren(...thumbButtons);
    strip.scrollLeft = 0;
  };
  const updateThumbs = () => {
    thumbButtons.forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
    const button = thumbButtons[index];
    if (button && dialog.open) {
      const b = button.getBoundingClientRect(), s = strip.getBoundingClientRect();
      if (b.left < s.left || b.right > s.right) strip.scrollTo({left:strip.scrollLeft + b.left - s.left - (s.width - b.width) / 2,behavior:reducedMotion() ? "auto" : "smooth"});
    }
  };
  const render = (direction = 0) => {
    const source = active[index];
    if (!source) return;
    image.alt = source.alt || "Изображение";
    image.src = source.dataset.fullSrc || source.currentSrc || source.src;
    count.textContent = (index + 1) + " / " + active.length;
    previous.hidden = next.hidden = active.length < 2;
    previous.disabled = index === 0;
    next.disabled = index === active.length - 1;
    updateThumbs();
    const updateId = ++sequence;
    if (direction && dialog.open && !reducedMotion() && typeof image.animate === "function") {
      const animate = () => {
        if (sequence !== updateId || !dialog.open || closing) return;
        image.getAnimations().forEach(animation => animation.cancel());
        image.animate([{opacity:0.28, transform:"translateX(" + (direction > 0 ? 22 : -22) + "px) scale(.99)"},{opacity:1,transform:"translateX(0) scale(1)"}],{duration:270,easing:"cubic-bezier(.2,.65,.3,1)"});
      };
      if (image.complete) animate(); else image.addEventListener("load", animate, {once:true});
    }
  };
  const select = target => {
    if (closing || target < 0 || target >= active.length || target === index) return;
    const direction = target - index;
    index = target;
    render(direction);
  };
  const move = delta => select(index + delta);
  const dismiss = () => {
    if (!dialog.open || closing) return;
    if (reducedMotion()) { dialog.close(); return; }
    closing = true;
    dialog.classList.add("hg-lightbox-closing");
    setTimeout(() => { if (dialog.open) dialog.close(); }, 150);
  };
  const open = (source, group, element) => {
    if (dialog.open) return;
    // Keep collapsed spoiler content out of the viewer until the reader opens it.
    active = group.filter(item => item === source || item.getClientRects().length > 0);
    index = active.indexOf(source);
    if (index < 0) return;
    trigger = element;
    buildThumbs();
    render();
    dialog.showModal();
    updateThumbs();
    document.body.classList.add("hg-lightbox-open");
    close.focus({preventScroll:true});
  };
  for (const group of groups) {
    for (const source of group) {
      const link = source.closest("a.image-link");
      const element = link || source;
      // Preserve source URLs in the document (and the no-script fallback),
      // but normal interaction opens the viewer instead of a separate tab.
      if (link) {
        link.removeAttribute("href");
        link.removeAttribute("target");
        link.removeAttribute("download");
      }
      element.classList.add("hg-lightbox-trigger");
      element.setAttribute("role", "button");
      element.setAttribute("tabindex", "0");
      element.setAttribute("aria-label", "Увеличить: " + (source.alt || "изображение"));
      source.draggable = false;
      element.addEventListener("click", event => { event.preventDefault(); open(source, group, element); });
      element.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(source, group, element); }
      });
    }
  }
  close.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target === stage) dismiss();
  });
  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
    else if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
  });
  stage.addEventListener("touchstart", event => {
    touch = event.touches.length === 1 ? {x:event.touches[0].clientX,y:event.touches[0].clientY} : null;
  }, {passive:true});
  stage.addEventListener("touchmove", event => { if (event.touches.length !== 1) touch = null; }, {passive:true});
  stage.addEventListener("touchend", event => {
    if (!touch || event.changedTouches.length !== 1) { touch = null; return; }
    const dx = event.changedTouches[0].clientX - touch.x;
    const dy = event.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) move(dx < 0 ? 1 : -1);
  }, {passive:true});
  stage.addEventListener("touchcancel", () => { touch = null; }, {passive:true});
  dialog.addEventListener("close", () => {
    document.body.classList.remove("hg-lightbox-open");
    dialog.classList.remove("hg-lightbox-closing");
    closing = false;
    sequence++;
    image.removeAttribute("src");
    track.replaceChildren();
    thumbButtons = [];
    active = [];
    touch = null;
    if (trigger && trigger.isConnected) trigger.focus({preventScroll:true});
    trigger = null;
  });
})();

/* Locale links: no automatic redirect, no external translation service. */
;(() => {
  const script = document.currentScript;
  if (!script) return;
  const root = new URL(".", script.src);
  const en = document.documentElement.lang === "en";
  for (const tools of document.querySelectorAll(".hg-tools")) {
    if (tools.querySelector(".hg-lang-switch")) continue;
    const group = document.createElement("span");
    group.className = "hg-lang-switch";
    group.dataset.lang = en ? "en" : "ru";
    group.setAttribute("role","group");
    group.setAttribute("aria-label", en ? "Language" : "Язык сайта");
    const ruLink = new URL(".",root);
    const enLink = new URL("en/",root);
    const here = new URL(location.href);
    const currentLocale = en ? "en" : "ru";
    for (const [locale, url, label] of [["ru",ruLink,"Русский"],["en",enLink,"English"]]) {
      const a = document.createElement("a");
      a.href = locale === currentLocale ? here.href : url.href;
      a.lang = locale;
      a.hreflang = locale;
      a.textContent = locale.toUpperCase();
      a.setAttribute("aria-label", label);
      if (locale === currentLocale) a.setAttribute("aria-current","page");
      else if(locale==="en") a.title = "Английская версия главной";
      group.append(a);
    }
    tools.prepend(group);
  }
  document.querySelectorAll(".hg-lang-switch [aria-current=page]").forEach(a=>a.addEventListener("click",event=>event.preventDefault()));
})();

/* Keep the same desktop resource links throughout existing archive pages. */
;(() => {
  const script = document.currentScript;
  if (!script) return;
  const root = new URL(".", script.src);
  const en = document.documentElement.lang === "en";
  const groups = [[["transformer","Схема трансформера · 3D","Transformer · 3D",true],["loss","Loss и градиентный спуск · 3D","Loss & gradient descent · 3D",false]],[["cell","Животная клетка · 3D","Animal cell · 3D",true],["plant-cell","Растительная клетка · 3D","Plant cell · 3D",true]],[["baymini","Бэймини: охотник за свитками","Baymini: Scroll Hunter",false],["trainer","Практикум по инференсу","Inference practicum",false]]];
  for (const old of document.querySelectorAll(".hg-header-info:not(.hg-scheme-links)")) {
    const nav = document.createElement("nav");
    nav.className = "hg-header-info hg-scheme-links";
    nav.setAttribute("aria-label", en ? "Interactive learning resources" : "Интерактивные пособия");
    for (const entries of groups) {
      const group = document.createElement("div");
      group.className = "hg-info-group hg-scheme-group";
      for (const [page, ru, english, translated] of entries) {
        const a = document.createElement("a");
        a.href = new URL((en && translated ? "en/" : "") + "pages/" + page + ".html",root).href;
        a.textContent = en ? english : ru;
        if (en && !translated) { a.hreflang = "ru"; a.className = "hg-russian-link"; }
        group.append(a);
      }
      nav.append(group);
    }
    old.replaceWith(nav);
  }
})();

/* Shared archive footer. Preserve the separate credits on learning resources. */
;(() => {
  const footer = document.querySelector("footer#hg-bottom.footer");
  if (!footer || footer.textContent.trim() !== "Holy Grail in silico") return;
  footer.textContent = "Holy Grail in silico · © 2026 Ollie Oakwood";
  footer.setAttribute("translate","no");
})();

/* The novel badge is a fixed English title, independent of browser translation. */
;(() => {
  for (const badge of document.querySelectorAll(".hg-nox-badge")) {
    badge.classList.add("notranslate");
    badge.setAttribute("translate","no");
    for (const [selector,label] of [["span","HARD SCI-FI TECHNOTHRILLER"],["strong","TIER IV: CODE NθX"]]) {
      const node=badge.querySelector(selector);
      if(!node) continue;
      node.lang="en";
      if(node.textContent!==label) node.textContent=label;
    }
  }
})();
