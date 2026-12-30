/* Post-local video gallery with shared mute state. No media is loaded until playback. */
(()=>{
  for(const series of document.querySelectorAll('.hg-video-series')){
    const figures=[...series.querySelectorAll('figure')], videos=figures.map(f=>f.querySelector('video'));
    if(!videos.length||videos.some(v=>!v)||typeof HTMLDialogElement==='undefined')continue;
    const captions=figures.map((f,i)=>f.querySelector('figcaption')?.textContent.trim()||('Видео '+(i+1)));
    const make=(tag,cls,label)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(label)e.textContent=label;return e};
    const button=(cls,label,title)=>{const b=make('button',cls,label);b.type='button';if(title){b.setAttribute('aria-label',title);b.title=title}return b};
    let active=-1, returnFocus=null, sharedMuted=videos[0].muted||videos[0].volume===0;
    const slots=videos.map(v=>{const slot=document.createComment('video slot');v.before(slot);return slot});
    const dialog=make('dialog','hg-video-dialog');dialog.setAttribute('aria-label','Просмотр видеороликов');
    const header=make('div','hg-video-dialog-head'), title=make('div','hg-video-dialog-title'), close=button('hg-video-dialog-close','×','Закрыть видео');
    header.append(title,close);
    const stage=make('div','hg-video-dialog-stage'), prev=button('hg-video-prev','‹','Предыдущее видео'), next=button('hg-video-next','›','Следующее видео');stage.append(prev,next);
    const foot=make('div','hg-video-dialog-foot'), counter=make('span','hg-video-count'), choices=make('div','hg-video-choices'), mute=button('hg-video-mute','');
    counter.setAttribute('aria-live','polite');choices.setAttribute('aria-label','Выбрать ролик');
    const picks=videos.map((v,i)=>{const b=button('',String(i+1),captions[i]);b.addEventListener('click',()=>select(i));choices.append(b);return b});
    foot.append(choices,counter,mute);dialog.append(header,stage,foot);document.body.append(dialog);
    function showMute(){mute.textContent=sharedMuted?'Включить звук':'Выключить звук';mute.setAttribute('aria-pressed',String(sharedMuted))}
    function setMute(value){sharedMuted=Boolean(value);for(const v of videos){if(!sharedMuted&&v.volume===0){try{v.volume=1}catch{}}if(v.muted!==sharedMuted)v.muted=sharedMuted}showMute()}
    for(const v of videos){
      v.addEventListener('volumechange',()=>{const value=v.muted||v.volume===0;if(value!==sharedMuted)setMute(value)});
      v.addEventListener('play',()=>{for(const other of videos)if(other!==v&&!other.paused)other.pause()});
    }
    function select(i){
      if(i<0||i>=videos.length||active===i)return;
      if(active>=0){const old=videos[active];old.pause();slots[active].after(old)}
      active=i;const v=videos[i];for(const other of videos)if(other!==v&&!other.paused)other.pause();
      stage.insertBefore(v,prev);title.textContent=captions[i];counter.textContent=(i+1)+' / '+videos.length;
      prev.disabled=i===0;next.disabled=i===videos.length-1;picks.forEach((p,n)=>p.setAttribute('aria-current',String(n===i)));
      setMute(sharedMuted);
    }
    function open(i,trigger){if(!dialog.open){returnFocus=trigger;dialog.showModal();document.body.classList.add('hg-video-dialog-open')}select(i);close.focus()}
    function cleanup(){if(active>=0){videos[active].pause();slots[active].after(videos[active]);active=-1}document.body.classList.remove('hg-video-dialog-open');returnFocus?.focus();returnFocus=null}
    function hide(){if(dialog.open)dialog.close()}
    dialog.addEventListener('close',cleanup);close.addEventListener('click',hide);dialog.addEventListener('click',e=>{if(e.target===dialog)hide()});
    prev.addEventListener('click',()=>select(active-1));next.addEventListener('click',()=>select(active+1));mute.addEventListener('click',()=>setMute(!sharedMuted));
    dialog.addEventListener('keydown',e=>{if(e.target instanceof HTMLVideoElement)return;if(e.key==='ArrowLeft'){e.preventDefault();select(active-1)}else if(e.key==='ArrowRight'){e.preventDefault();select(active+1)}});
    figures.forEach((f,i)=>{const b=button('hg-video-expand','Развернуть','Развернуть: '+captions[i]);b.addEventListener('click',()=>open(i,b));f.append(b)});
    showMute();
  }
})();
