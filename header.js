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
