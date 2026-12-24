
(() => {
  "use strict";
  const esc = value => String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
  const plain = value => String(value ?? "").replace(/<[^>]*>/g,"").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{
    const map={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};
    if(k[0]==="#"){const cp=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return cp>=0&&cp<=0x10ffff?String.fromCodePoint(cp):m}
    return map[k.toLowerCase()]??m;
  }).trim();
  function postsOf(html) {
    const matches=[...html.matchAll(/<article\b([^>]*)>[\s\S]*?<\/article>/gi)];
    return matches.filter(m=>/\bclass=["'][^"']*\bforum-post\b[^"']*["']/i.test(m[1])).map(m=>{
      const raw=m[0],id=/\bid=["']post-(\d+)["']/i.exec(m[1])?.[1];
      if(!id)throw Error("У сообщения нет номера post-N.");
      const date=/<time\b[^>]*datetime=["']([^"']+)["'][^>]*>([\s\S]*?)<\/time>/i.exec(raw);
      const author=/<span\b[^>]*class=["'][^"']*\bpost-author-name\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i.exec(raw);
      if(!date||!author)throw Error("В сообщении #"+id+" не найдены дата или автор.");
      const body=bodyRange(raw);
      return {id:Number(id),raw,start:m.index,end:m.index+raw.length,date:date[1],dateText:plain(date[2]),author:plain(author[1]),body:raw.slice(body.start,body.end),bodyStart:body.start,bodyEnd:body.end};
    });
  }
  function bodyRange(article) {
    const start=/<div\b[^>]*class=["'][^"']*\bpost-body-content\b[^"']*["'][^>]*>/i.exec(article);
    if(!start)throw Error("Не найден блок post-body-content.");
    const inner=start.index+start[0].length,re=/<\/?div\b[^>]*>/gi;
    re.lastIndex=inner;let depth=1,m;
    while((m=re.exec(article))){if(m[0].startsWith("</"))depth--;else depth++;if(depth===0)return{start:inner,end:m.index};}
    throw Error("Нарушена структура контейнеров сообщения.");
  }
  function nextId(posts) {
    const ids=posts.map(x=>x.id);
    if(new Set(ids).size!==ids.length)throw Error("Есть повторяющиеся номера постов. Сначала исправь их.");
    return Math.max(0,...ids)+1;
  }
  function moscowNow(){
    const parts=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Moscow",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
    const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute+":"+p.second;
  }
  const messageLabel=n=>n%100>=11&&n%100<=14?"сообщений":n%10===1?"сообщение":n%10>=2&&n%10<=4?"сообщения":"сообщений";
  function buildFile(original,selection,body,date,author) {
    const posts=postsOf(original);let block,html,number;
    if(selection==="new"){
      number=nextId(posts);
      if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(date))throw Error("Укажи дату и время по Москве.");
      if(date.length===16)date+=":00";
      if(!["Ollie","Baymini"].includes(author))throw Error("Выбери автора.");
      const avatar=author==="Ollie"?"avatar-ollie.webp":"avatar-baymini.webp";
      block='<article id="post-'+number+'" class="forum-post hg-post-layout"><div class="post-meta"><a href="#post-'+number+'"><time datetime="'+esc(date)+'">'+esc(date.replace("T"," "))+'</time>, #'+number+'</a></div><div class="post-layout-grid"><aside class="post-author-card" aria-label="Автор: '+esc(author)+'"><div class="post-author-inner"><span class="post-author-name">'+esc(author)+'</span><img class="post-avatar" src="../assets/'+avatar+'" alt="Аватар '+esc(author)+'" width="150" height="150" loading="lazy"></div></aside><div class="post-body-content">'+body+'</div></div></article>';
      const end=original.lastIndexOf("</main>");
      if(end<0)throw Error("Не найден конец темы.");
      html=original.slice(0,end)+"\n"+block+"\n"+original.slice(end);
      const count=posts.length+1;
      html=html.replace(/(<h1(?:\s[^>]*)?>[\s\S]*?<\/h1><p class="small">)\d+\s+(?:сообщений|сообщения|сообщение)(<\/p>)/,(_,a,b)=>a+count+" "+messageLabel(count)+b);
    }else{
      const old=posts.find(p=>p.id===Number(selection));
      if(!old)throw Error("Сообщение уже недоступно.");
      number=old.id;block=old.raw.slice(0,old.bodyStart)+body+old.raw.slice(old.bodyEnd);
      html=original.slice(0,old.start)+block+original.slice(old.end);
    }
    const after=postsOf(html);
    if(after.length!==posts.length+(selection==="new"?1:0)||new Set(after.map(p=>p.id)).size!==after.length)throw Error("Структура файла не прошла проверку.");
    for(const p of posts){if(selection!=="new"&&p.id===number)continue;if(after.find(x=>x.id===p.id)?.raw!==p.raw)throw Error("Проверка обнаружила изменение другого сообщения.");}
    return {html,block,number};
  }
  function forumList(html){
    return [...html.matchAll(/<section\b[^>]*data-forum="[^"]+"[^>]*>[\s\S]*?<h3><a href="(forums\/[^"]+\.html)">([\s\S]*?)<\/a>/g)].map(m=>({path:m[1],title:plain(m[2])}));
  }
  function topicList(html){
    return [...html.matchAll(/<div class="topic-name-text"><a href="\.\.\/(topics\/\d+\.html)">([\s\S]*?)<\/a>/g)].map(m=>({path:m[1],title:plain(m[2])}));
  }
  if(typeof module==="object"&&module.exports){module.exports={postsOf,bodyRange,nextId,buildFile,forumList,topicList};return;}
  const $=id=>document.getElementById(id);
  const topicSelect=$("topic-select"),postSelect=$("post-select"),source=$("html-input"),preview=$("editor-content"),author=$("post-author"),date=$("post-date");
  const siteRoot=new URL("../",location.href),gitRoot="https://github.com/ollie-oakwood/holy-grail";
  let path="",original="",posts=[],selection="new",originalBody="",dirty=false,mode="visual",savedRange=null,insertKind="",output=null,busy=false,sourceKind="pages";
  const report=(id,value,error=false)=>{const el=$(id);el.textContent=value;el.classList.toggle("editor-error",error);};
  function validTopic(p){return /^topics\/\d+\.html$/.test(p)}
  function fetchText(p){return fetch(new URL(p,siteRoot),{cache:"no-cache",credentials:"same-origin"}).then(r=>{if(!r.ok)throw Error("Файл недоступен ("+r.status+").");return r.text();})}
  async function fetchTopicFile(p,requireRaw=false){
    try{
      const response=await fetch("https://raw.githubusercontent.com/ollie-oakwood/holy-grail/main/"+p+"?v="+Date.now(),{cache:"no-cache",credentials:"omit",referrerPolicy:"no-referrer"});
      if(!response.ok)throw Error("HTTP "+response.status);
      const html=await response.text();
      if(!html.includes("forum-post"))throw Error("Получен не HTML темы.");
      return {html,kind:"raw"};
    }catch(error){
      if(requireRaw)throw Error("Не удалось перепроверить актуальный GitHub-файл. Попробуй ещё раз.");
      return {html:await fetchText(p),kind:"pages"};
    }
  }
  function allowedURL(value,kind){
    try{const u=new URL(String(value).trim(),location.href);return kind==="href"?["http:","https:","mailto:"].includes(u.protocol):u.protocol==="https:"&&!!u.hostname;}catch{return false;}
  }
  const forbidden=new Set(["script","iframe","frame","audio","video","source","object","embed","form","input","button","textarea","select","link","meta","base","style","foreignobject","use","image","animate","set"]);
  function unsafeElement(el){
    const tag=el.tagName.toLowerCase();
    if(forbidden.has(tag))return true;
    return [...el.attributes].some(a=>{
      const key=a.name.toLowerCase(),value=a.value.trim();
      return key.startsWith("on")||key==="srcdoc"||key==="srcset"||key==="xlink:href"||(key==="href"&&!allowedURL(value,"href"))||(key==="src"&&!allowedURL(value,"src"))||(key==="style"&&/url\s*\(|expression\s*\(|@import|position\s*:\s*fixed/i.test(value));
    });
  }
  const template=html=>{const t=document.createElement("template");t.innerHTML=html;return t;};
  function hazards(html){
    const t=template(html),found=[];
    for(const el of t.content.querySelectorAll("*"))if(unsafeElement(el))found.push(el.outerHTML);
    return found;
  }
  function previewFragment(html){
    const t=template(html);let blocked=0;
    for(const el of [...t.content.querySelectorAll("*")]){
      if(!unsafeElement(el)||!el.parentNode)continue;
      blocked++;
      if(["iframe","audio","video","object","embed"].includes(el.tagName.toLowerCase())){
        const placeholder=document.createElement("div");placeholder.className="editor-media-placeholder";placeholder.textContent="Медиа-вставка сохранена в HTML; в редакторе не загружается.";el.replaceWith(placeholder);
      }else if(forbidden.has(el.tagName.toLowerCase()))el.remove();
      else for(const a of [...el.attributes]){
        const k=a.name.toLowerCase();if(k.startsWith("on")||["srcdoc","srcset","xlink:href"].includes(k)||(k==="href"&&!allowedURL(a.value,"href"))||(k==="src"&&!allowedURL(a.value,"src"))||(k==="style"&&/url\s*\(|expression\s*\(|@import|position\s*:\s*fixed/i.test(a.value)))el.removeAttribute(a.name);
      }
    }
    return {fragment:t.content,blocked};
  }
  function hasNewHazards(html){
    const allowed=hazards(originalBody), current=hazards(html);
    for(const item of current){const i=allowed.indexOf(item);if(i<0)return true;allowed.splice(i,1);}
    return false;
  }
  function setDirty(value=true){
    dirty=value;output=null;$("output-panel").hidden=true;report("export-status","");
  }
  function updateCount(){
    $("char-count").textContent=String(preview.textContent.trim().length)+" символов";
  }
  const normalizeBody=html=>/class=["\x27][^"\x27]*\bpost-paper\b/i.test(html)?html:'<div class="post-paper post-prose">'+html+'</div>';
  function renderBody(){
    const result=previewFragment(normalizeBody(source.value));
    preview.replaceChildren(result.fragment);
    const unsafe=result.blocked>0;
    $("mode-visual").disabled=unsafe;
    if(unsafe&&mode==="visual")setMode("html",false);
    preview.contentEditable=String(mode==="visual"&&!unsafe);
    if(unsafe)report("mode-hint","Медиа или сложные элементы показаны условно. Исходный HTML сохранён; редактируй его в режиме HTML.");
    else report("mode-hint",mode==="visual"?"Нажми на текст в посте и редактируй его прямо в рамочке.":"Предпросмотр обновляется при вводе HTML.");
    updateCount();
  }
  function syncVisual(){
    if(mode!=="visual")return;
    source.value=preview.innerHTML;
    updateCount();
    setDirty();
  }
  function setMode(next,render=true){
    if(next==="visual"&&$("mode-visual").disabled)return;
    mode=next;
    $("mode-visual").setAttribute("aria-pressed",String(next==="visual"));
    $("mode-html").setAttribute("aria-pressed",String(next==="html"));
    $("source-panel").hidden=next!=="html";
    $("editor-toolbar").hidden=next!=="visual";
    $("insert-panel").hidden=true;
    preview.contentEditable=String(next==="visual"&&!$("mode-visual").disabled);
    if(render)renderBody();
  }
  function meta(){
    const p=posts.find(x=>String(x.id)===selection);
    const who=p?p.author:author.value;
    const value=p?p.dateText:(date.value||moscowNow()).replace("T"," ");
    const n=p?p.id:nextId(posts);
    $("preview-author").textContent=who;
    $("preview-avatar").src="../assets/"+(who==="Baymini"?"avatar-baymini.webp":"avatar-ollie.webp");
    $("preview-avatar").alt="Аватар "+who;
    $("preview-date").textContent=value+", #"+n;
    $("post-label").textContent=(p?"Сообщение ":"Новое сообщение ")+"#"+n;
    $("copy-block").hidden=!!p;
  }
  function mayDiscard(){return !dirty||confirm("Несохранённый черновик будет заменён. Продолжить?");}
  function choosePost(value,force=false){
    if(!force&&!mayDiscard()){postSelect.value=selection;return;}
    selection=value;postSelect.value=value;savedRange=null;
    const p=posts.find(x=>String(x.id)===selection);
    if(p){originalBody=p.body;author.value=p.author;date.value=/^\d{4}-\d{2}-\d{2}T/.test(p.date)?p.date:p.date.length===10?p.date+"T00:00:00":"";author.disabled=date.disabled=true;}
    else{originalBody="";author.value="Ollie";date.value=moscowNow();author.disabled=date.disabled=false;}
    source.value=p?p.body:'<div class="post-paper post-prose"><p><br></p></div>';
    $("mode-visual").disabled=false;setMode("visual",false);renderBody();meta();setDirty(false);
    report("edit-status",p?"Правишь только существующее сообщение. Номер, автор и исходная дата сохраняются.":"Новый пост. Номер рассчитан автоматически.");
  }
  async function loadTopic(){
    const selected=topicSelect.value;
    if(!validTopic(selected)){report("load-status","Сначала выбери тему.",true);return;}
    if(!mayDiscard())return;
    $("load-topic").disabled=true;
    try{
      report("load-status","Загружаю тему…");
      const result=await fetchTopicFile(selected),html=result.html,parsed=postsOf(html);
      if(!parsed.length)throw Error("Нет сообщений для редактора.");
      nextId(parsed);
      path=selected;original=html;posts=parsed;sourceKind=result.kind;postSelect.replaceChildren();
      const add=(value,label)=>{const o=document.createElement("option");o.value=value;o.textContent=label;postSelect.append(o);};
      add("new","Новое сообщение #"+nextId(posts));
      posts.slice().reverse().forEach(p=>add(String(p.id),"#"+p.id+" · "+p.dateText+" · "+p.author+" · "+plain(p.body).slice(0,55)));
      postSelect.disabled=false;
      $("open-topic").href=new URL(path,siteRoot).href;$("open-topic").hidden=false;
      $("github-edit").href=gitRoot+"/edit/main/"+path;
      $("editor-work").hidden=$("editor-export").hidden=false;
      choosePost("new",true);
      report("load-status","Открыт "+path+" · "+posts.length+" "+messageLabel(posts.length)+(sourceKind==="raw"?". Актуальная версия GitHub.":". Опубликованная версия сайта (GitHub raw недоступен)."));
    }catch(e){report("load-status",e.message,true);}
    finally{$("load-topic").disabled=false;}
  }
  async function refreshCatalog(){
    $("refresh-catalog").disabled=true;
    try{
      const forums=forumList(await fetchText("index.html"));
      const groups=await Promise.all(forums.map(async f=>({...f,topics:topicList(await fetchText(f.path))})));
      if(!groups.length||!groups.some(g=>g.topics.length))throw Error("В новом списке нет тем.");
      const placeholder=document.createElement("option");placeholder.value="";placeholder.textContent="Выбери тему…";
      const nodes=groups.map(g=>{const group=document.createElement("optgroup");group.label=g.title;g.topics.forEach(t=>{const o=document.createElement("option");o.value=t.path;o.textContent=t.title+" · "+t.path.split("/")[1];group.append(o);});return group;});
      const selected=topicSelect.value;
      topicSelect.replaceChildren(placeholder,...nodes);
      if([...topicSelect.options].some(o=>o.value===selected))topicSelect.value=selected;
    }catch(e){if(!path)report("load-status","Использую сохранённое оглавление. "+e.message);}
    finally{$("refresh-catalog").disabled=false;}
  }
  function rememberSelection(){
    const sel=getSelection();if(sel?.rangeCount&&preview.contains(sel.getRangeAt(0).commonAncestorContainer))savedRange=sel.getRangeAt(0).cloneRange();
  }
  function restoreSelection(){
    preview.focus({preventScroll:true});const sel=getSelection();if(!sel)return;
    let range=savedRange;
    if(!range||!preview.contains(range.commonAncestorContainer)){range=document.createRange();range.selectNodeContents(preview.querySelector(".post-paper")||preview);range.collapse(false);}
    sel.removeAllRanges();sel.addRange(range);
  }
  function command(name,value=null){
    if(mode!=="visual")return;
    restoreSelection();document.execCommand(name,false,value);rememberSelection();syncVisual();
  }
  function insertHTML(html){command("insertHTML",html);}
  function showInsert(kind){
    rememberSelection();insertKind=kind;$("insert-panel").hidden=false;
    $("insert-url-label").childNodes[0].nodeValue=kind==="image"?"URL фотографии":"Адрес ссылки";
    $("insert-url").value="";$("insert-text").value="";$("insert-url").focus();
  }
  function doInsert(){
    const url=$("insert-url").value.trim(),label=$("insert-text").value.trim();
    if(!url||!allowedURL(url,insertKind==="image"?"src":"href")){report("edit-status","Укажи корректный HTTPS-адрес или относительный путь к файлу.",true);return;}
    if(insertKind==="image")insertHTML('<a class="image-link" href="'+esc(url)+'"><img src="'+esc(url)+'" alt="'+esc(label||"Иллюстрация к публикации")+'" loading="lazy" decoding="async"></a>');
    else{
      restoreSelection();
      const sel=getSelection();
      if(sel&&!sel.isCollapsed&&!label)command("createLink",url);
      else insertHTML('<a href="'+esc(url)+'">'+esc(label||url)+'</a>');
    }
    $("insert-panel").hidden=true;report("edit-status","Вставлено. Проверь в предпросмотре.");
  }
  async function prepare(){
    if(busy||!path)return;
    const body=normalizeBody(source.value.trim());
    if(!plain(body)&&!/<img\b/i.test(body)){report("export-status","Пост пока пуст.",true);return;}
    if(/<\/?(?:article|main|html|head|body)\b/i.test(body)||hasNewHazards(body)){report("export-status","В новом содержимом есть запрещённый тег, скрипт, обработчик или небезопасная ссылка. Удали его перед экспортом.",true);return;}
    busy=true;$("prepare-file").disabled=true;report("export-status","Сверяю текущую версию темы…");
    try{
      const checked=await fetchTopicFile(path,sourceKind==="raw");
      if(checked.html!==original)throw Error("Тема изменилась на GitHub после открытия. Скопируй черновик из режима HTML, заново открой тему и вставь его в нужное сообщение.");
      output=buildFile(original,selection,body,date.value,author.value);
      $("output-text").value=output.html;
      $("output-panel").hidden=false;
      $("output-caption").textContent="Готов файл "+path+" · сообщение #"+output.number+".";
      report("export-status","Проверено: все остальные сообщения сохранены. Ничего ещё не опубликовано."+(checked.kind==="pages"?" Сверка выполнена с опубликованной версией; перед заменой убедись, что в GitHub нет более свежего коммита.":""));
    }catch(e){report("export-status",e.message,true);}
    finally{busy=false;$("prepare-file").disabled=false;}
  }
  async function copy(value,area){
    if(!value)return;
    try{await navigator.clipboard.writeText(value);report("export-status","Скопировано. Теперь можно вставить в GitHub.");return;}
    catch{}
    if(area){area.focus();area.select();if(document.execCommand("copy"))report("export-status","Скопировано.");else report("export-status","Текст выделен. Используй системную кнопку «Копировать».");}
    else{const tmp=document.createElement("textarea");tmp.value=value;document.body.append(tmp);tmp.select();const ok=document.execCommand("copy");tmp.remove();report("export-status",ok?"Скопировано.":"Не удалось скопировать блок. Копируй полный файл из поля.",!ok);}
  }
  $("load-topic").addEventListener("click",loadTopic);
  $("refresh-catalog").addEventListener("click",refreshCatalog);
  postSelect.addEventListener("change",()=>choosePost(postSelect.value));
  author.addEventListener("change",()=>{meta();setDirty();});
  date.addEventListener("input",()=>{meta();setDirty();});
  $("mode-visual").addEventListener("click",()=>setMode("visual"));
  $("mode-html").addEventListener("click",()=>setMode("html"));
  source.addEventListener("input",()=>{renderBody();setDirty();});
  preview.addEventListener("input",syncVisual);
  preview.addEventListener("click",e=>{if(e.target.closest("a"))e.preventDefault();});
  preview.addEventListener("paste",e=>{if(mode==="visual"){e.preventDefault();command("insertText",e.clipboardData?.getData("text/plain")||"");}});
  document.addEventListener("selectionchange",rememberSelection);
  $("editor-toolbar").addEventListener("mousedown",e=>{if(e.target.closest("button"))e.preventDefault();});
  $("editor-toolbar").addEventListener("click",e=>{const b=e.target.closest("[data-command]");if(b)command(b.dataset.command,b.dataset.value||null);});
  $("add-link").addEventListener("click",()=>showInsert("link"));
  $("add-image").addEventListener("click",()=>showInsert("image"));
  $("add-spoiler").addEventListener("click",()=>insertHTML('<details class="hg-spoiler"><summary>Подробнее</summary><div class="hg-spoiler-body"><p>Текст спойлера.</p></div></details><p><br></p>'));
  $("do-insert").addEventListener("click",doInsert);
  $("cancel-insert").addEventListener("click",()=>{$("insert-panel").hidden=true;restoreSelection();});
  $("prepare-file").addEventListener("click",prepare);
  $("copy-file").addEventListener("click",()=>copy(output?.html,$("output-text")));
  $("copy-block").addEventListener("click",()=>copy(output?.block));
  $("download-file").addEventListener("click",()=>{if(!output)return;const u=URL.createObjectURL(new Blob([output.html],{type:"text/html;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download=path.split("/").pop();a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});
  window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
  refreshCatalog();
})();
