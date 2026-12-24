(() => {const video=document.querySelector('video[data-video]');if(!video)return;const media=matchMedia('(min-width:769px) and (prefers-reduced-motion:no-preference)');function update(){if(media.matches){if(!video.src){video.src=video.dataset.video;video.play().catch(()=>{});}}else if(video.src){video.pause();video.removeAttribute('src');video.load();}}update();if(media.addEventListener)media.addEventListener('change',update);})()
;(() => {
 const key=id=>"hg.topic.read."+id;
 const get=id=>{try{return Number(localStorage.getItem(key(id))||0)}catch{return 0}};
 const set=(id,count)=>{try{localStorage.setItem(key(id),String(Math.max(count,get(id))))}catch{}};
 const topic=location.pathname.match(/\/topics\/(\d+)\.html$/);
 if(topic){const count=document.querySelectorAll("article.forum-post").length;if(count)set(topic[1],count)}
 function check(){document.querySelectorAll(".forum-topic-row[data-topic]").forEach(row=>{
   if(row.dataset.status!=="old")return;
   const seen=get(row.dataset.topic),count=Number(row.dataset.count);
   const raw=row.dataset.last||"";
   const date=Date.parse(raw.length===10?raw+"T00:00:00+03:00":raw+"+03:00");
   const age=Date.now()-date;
   const fresh=seen?count>seen:Number.isFinite(age)&&age>=0&&age<7*86400000;
   row.classList.toggle("is-new",fresh);
   const icon=row.querySelector(".topic-status-icon");
   const label=fresh?"Новые сообщения":"Обычная / прочитанная тема";
   if(icon){icon.setAttribute("aria-label",label);icon.title=label}
 })}
 check();window.addEventListener("pageshow",check);
})();

;(() => {
  document.querySelectorAll(".hg-radio").forEach(radio => {
    const panel = radio.querySelector(".hg-player");
    const audio = panel?.querySelector("audio");
    if (!audio || panel.classList.contains("hg-player-enhanced")) return;
    const controls = document.createElement("div");
    controls.className = "hg-radio-controls";
    controls.innerHTML = '<div class="hg-radio-buttons"><button type="button" class="hg-radio-back" aria-label="Назад на 10 секунд" title="Назад на 10 секунд">‹</button><button type="button" class="hg-radio-play" aria-label="Воспроизвести" title="Воспроизвести"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 3v18l15-9z"/></svg></button><button type="button" class="hg-radio-forward" aria-label="Вперёд на 10 секунд" title="Вперёд на 10 секунд">›</button></div><input class="hg-radio-progress" type="range" min="0" max="1000" value="0" step="1" aria-label="Позиция воспроизведения"><div class="hg-radio-volume-row"><span aria-hidden="true">♪</span><input class="hg-radio-volume" type="range" min="0" max="1" value="0.35" step="0.01" aria-label="Громкость"></div>';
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
      play.setAttribute("aria-label", paused ? "Воспроизвести" : "Пауза");
      play.title = paused ? "Воспроизвести" : "Пауза";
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
    try { audio.volume = 0.35; if (Math.abs(audio.volume - 0.35) > 0.01) { volume.disabled = true; volume.title = "Громкость регулируется на устройстве"; } } catch { volume.disabled = true; volume.title = "Громкость регулируется на устройстве"; }
    updateTime(); updatePlay(); updateVolume();
    panel.append(controls); audio.removeAttribute("controls"); panel.classList.add("hg-player-enhanced");
  });
})();

;(() => {
  // A gallery belongs to exactly one article, regardless of the topic page.
  if (typeof HTMLDialogElement === "undefined" || typeof HTMLDialogElement.prototype.showModal !== "function") return;
  const posts = [...document.querySelectorAll("article.forum-post")];
  const groups = posts.map(post => [...post.querySelectorAll(".post-body-content img")]);
  if (!groups.some(group => group.length)) return;
  const dialog = document.createElement("dialog");
  dialog.className = "hg-lightbox";
  dialog.setAttribute("aria-label", "Просмотр изображений");
  dialog.innerHTML = '<button type="button" class="hg-lightbox-close" aria-label="Закрыть" title="Закрыть (Esc)">×</button><div class="hg-lightbox-stage"><img class="hg-lightbox-image" alt="" draggable="false"></div><button type="button" class="hg-lightbox-prev" aria-label="Предыдущее изображение" title="Предыдущее изображение">‹</button><button type="button" class="hg-lightbox-next" aria-label="Следующее изображение" title="Следующее изображение">›</button><div class="hg-lightbox-count" aria-live="polite"></div>';
  document.body.append(dialog);
  const close = dialog.querySelector(".hg-lightbox-close");
  const stage = dialog.querySelector(".hg-lightbox-stage");
  const image = dialog.querySelector(".hg-lightbox-image");
  const previous = dialog.querySelector(".hg-lightbox-prev");
  const next = dialog.querySelector(".hg-lightbox-next");
  const count = dialog.querySelector(".hg-lightbox-count");
  let active = [], index = 0, trigger = null, touch = null;
  const render = () => {
    const source = active[index];
    if (!source) return;
    image.alt = source.alt || "Изображение";
    image.src = source.currentSrc || source.src;
    count.textContent = (index + 1) + " / " + active.length;
    previous.hidden = next.hidden = active.length < 2;
    previous.disabled = index === 0;
    next.disabled = index === active.length - 1;
  };
  const move = delta => {
    const target = index + delta;
    if (target < 0 || target >= active.length) return;
    index = target;
    render();
  };
  const open = (source, group, element) => {
    if (dialog.open) return;
    // Keep collapsed spoiler content out of the viewer until the reader opens it.
    active = group.filter(item => item === source || item.getClientRects().length > 0);
    index = active.indexOf(source);
    if (index < 0) return;
    trigger = element;
    render();
    dialog.showModal();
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
  close.addEventListener("click", () => dialog.close());
  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target === stage) dialog.close();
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
    image.removeAttribute("src");
    active = [];
    touch = null;
    if (trigger && trigger.isConnected) trigger.focus({preventScroll:true});
    trigger = null;
  });
})();
