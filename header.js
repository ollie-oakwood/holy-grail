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
