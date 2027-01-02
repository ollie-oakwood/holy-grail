
/* Holy Grail: live, read-only archive metadata. Existing HTML is the source of truth. */
(() => {
  const english = typeof document !== "undefined" && document.documentElement.lang === "en";
  const tr = (ru,en) => english ? en : ru;
  const plur = (n, forms) => n % 100 >= 11 && n % 100 <= 14 ? forms[2] : n % 10 === 1 ? forms[0] : n % 10 >= 2 && n % 10 <= 4 ? forms[1] : forms[2];
  const messageLabel = n => english ? (n === 1 ? "post" : "posts") : plur(n, ["сообщение","сообщения","сообщений"]);
  const topicLabel = n => english ? (n === 1 ? "topic" : "topics") : plur(n, ["тема","темы","тем"]);
  const textOnly = value => String(value || "").replace(/<[^>]*>/g,"").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k) => {
    const named = {amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};
    if (k[0] === "#") { const cp = k[1].toLowerCase() === "x" ? parseInt(k.slice(2),16) : parseInt(k.slice(1),10); return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m; }
    return named[k.toLowerCase()] ?? m;
  }).trim();
  const epoch = date => Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(date) ? date + "T00:00:00+03:00" : /[zZ]|[+-]\d\d:\d\d$/.test(date) ? date : date + "+03:00");
  const displayDate = date => {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(date);
    if (m) return m[3] + "." + m[2] + "." + m[1] + " · " + m[4] + ":" + m[5];
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    return day ? day[3]+"."+day[2]+"."+day[1] : date;
  };
  function summarize(html) {
    // Read text only: never instantiate a second page or trigger asset/iframe/audio requests.
    const raw = html.match(/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>/i);
    const title = textOnly(raw?.[1]);
    const articles = [...html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi)].filter(m => /\bclass=["'][^"']*\bforum-post\b[^"']*["']/i.test(m[1]));
    if (!title || !articles.length) throw Error("Нет данных темы");
    let latest = null;
    const ids = new Set();
    for (const article of articles) {
      const id = /\bid=["'](post-\d+)["']/i.exec(article[1])?.[1];
      const header = article[2].split('<div class="post-body-content"')[0];
      const date = /<time\b[^>]*\bdatetime=["']([^"']+)["']/i.exec(header)?.[1];
      const author = textOnly(/<span\b[^>]*class=["'][^"']*\bpost-author-name\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i.exec(header)?.[1]);
      if (!id || ids.has(id) || !date || !author) throw Error("Проверьте id, автора и дату сообщения");
      ids.add(id);
      // Imported legacy entries can carry a relative date (e.g. «Вчера»).
      // Count them, but never invent a calendar date for sorting.
      const item = {id,date,author,epoch:epoch(date)};
      if (Number.isFinite(item.epoch) && (!latest || item.epoch >= latest.epoch)) latest = item;
    }
    if (!latest) throw Error('Нет абсолютной даты публикации');
    const postIds=[...ids].map(id=>Number(id.slice(5))).sort((a,b)=>a-b);
    return {title,count:articles.length,latest,maxPostId:postIds[postIds.length-1],postIds};
  }
  // A small precomputed snapshot accelerates the archive without changing the local editor.
  // Verify each snapshot entry against the public Git tree; changed or unavailable entries
  // always use the existing same-origin HTML parser. No stale snapshot is authoritative.
  const INDEX_TTL=20000;
  let indexPromise=null,indexTime=0;
  async function loadCompactIndex(root) {
    if (location.origin!=="https://ollie-oakwood.github.io" || root.pathname!=="/holy-grail/") return null;
    if(indexPromise && Date.now()-indexTime<INDEX_TTL)return indexPromise;
    indexTime=Date.now();
    indexPromise=(async()=>{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
      try {
        const [snapshotResponse,treeResponse]=await Promise.all([
          fetch(new URL("archive-index.json",root),{cache:"no-cache",signal:controller.signal}),
          fetch("https://api.github.com/repos/ollie-oakwood/holy-grail/git/trees/main?recursive=1",{cache:"no-cache",credentials:"omit",signal:controller.signal})
        ]);
        if(!snapshotResponse.ok||!treeResponse.ok)return null;
        const [snapshot,tree]=await Promise.all([snapshotResponse.json(),treeResponse.json()]);
        if(snapshot.version!==1||!snapshot.entries||tree.truncated||!Array.isArray(tree.tree))return null;
        const hashes=new Map(tree.tree.filter(x=>x.type==="blob").map(x=>[x.path,x.sha]));
        return {root,entries:snapshot.entries,hashes};
      }catch{return null;}finally{clearTimeout(timer);}
    })();
    return indexPromise;
  }
  function compactEntry(index,url) {
    if(!index)return null;
    const target=new URL(url,index.root);
    if(target.origin!==index.root.origin||!target.pathname.startsWith(index.root.pathname))return null;
    const path=target.pathname.slice(index.root.pathname.length),entry=index.entries[path];
    if(!entry||!entry.sha||index.hashes.get(path)!==entry.sha)return null;
    return entry.value;
  }
  const READ_PREFIX="hg.topic.read-id.";
  const LEGACY_READ_PREFIX="hg.topic.read.";
  const FRESH_WINDOW=7*86400000;
  const topicId=url=>String(url||"").match(/\/topics\/(\d+)\.html(?:[?#].*)?$/)?.[1];
  function localTopicTitle(title,url) { return english ? (window.HG_EN_TOPICS?.[topicId(url)] || title) : title; }
  function languageLink(link) { if(english){link.hreflang="ru"; link.classList.add("hg-russian-link");} }
  function readNumber(key) {
    try {const raw=localStorage.getItem(key);if(raw===null)return null;const n=Number(raw);return Number.isSafeInteger(n)&&n>=0?n:null;} catch {return null;}
  }
  function writeReadId(id,n) {
    if (!id || !Number.isSafeInteger(n)||n<0) return;
    try{localStorage.setItem(READ_PREFIX+id,String(Math.max(n,readNumber(READ_PREFIX+id)??0)));}catch{}
  }
  function initialUnread(meta,seenCount,now=Date.now()) {
    if (seenCount!==null && seenCount>0) return meta.count>seenCount;
    const age=now-meta.latest.epoch;
    return Number.isFinite(age)&&age>=0&&age<FRESH_WINDOW;
  }
  function firstUnreadId(meta,readId) {
    return meta.postIds.find(n=>n>readId)??null;
  }
  function firstUnreadPost(meta) {
    const id=topicId(meta.url);
    if(!id)return null;
    let readId=readNumber(READ_PREFIX+id);
    if(readId===null){
      const seenCount=readNumber(LEGACY_READ_PREFIX+id);
      const fresh=initialUnread(meta,seenCount);
      // Preserve the original initial baseline and migrate known legacy counts.
      readId=fresh?(seenCount>0?meta.postIds[Math.min(seenCount,meta.postIds.length)-1]:Math.max(0,meta.maxPostId-1)):meta.maxPostId;
      writeReadId(id,readId);
    }
    return firstUnreadId(meta,readId);
  }
  const unread=meta=>firstUnreadPost(meta)!==null;

  // Read every currently published topic from the same sitemap as search.
  // Never mark an entire future date range: each topic uses its own highest post ID.
  async function collectReadSnapshot(urls, readText, compact=null) {
    if (!urls.length) throw Error("Нет тем в списке");
    const result = new Map();
    let next=0;
    await Promise.all(Array.from({length:Math.min(6,urls.length)},async()=>{
      while(next<urls.length){
        const url=urls[next++],id=topicId(url);
        if(!id)throw Error("Некорректный адрес темы");
        const meta=compactEntry(compact,url)??summarize(await readText(url));
        result.set(id,meta.maxPostId);
      }
    }));
    return result;
  }
  function markReadSnapshot(snapshot,storage) {
    for(const [id,n] of snapshot) {
      const current=Number(storage.getItem(READ_PREFIX+id));
      storage.setItem(READ_PREFIX+id,String(Math.max(n,Number.isSafeInteger(current)&&current>=0?current:0)));
    }
  }
  function setupMarkAll() {
    const button=document.querySelector(".hg-mark-read");
    if(!button)return;
    const root=new URL(".",document.currentScript.src);
    let timer;
    const label=tr("Всё прочитано","Mark all as read");
    async function readText(url) {
      const response=await fetch(url,{cache:"no-cache",credentials:"same-origin"});
      if(!response.ok)throw Error("HTTP "+response.status);
      return response.text();
    }
    button.addEventListener("click",async()=>{
      clearTimeout(timer);
      button.disabled=true;button.textContent=tr("Отмечаю…","Marking…");button.setAttribute("aria-busy","true");
      try {
        const xml=new DOMParser().parseFromString(await readText(new URL("sitemap.xml",root)),"application/xml");
        if(xml.querySelector("parsererror"))throw Error("Некорректная карта сайта");
        const urls=[...new Set([...xml.getElementsByTagNameNS("*","loc")].map(el=>{
          const u=new URL(el.textContent.trim(),root);
          return u.origin===root.origin&&u.pathname.startsWith(root.pathname)&&/^topics\/\d+\.html$/.test(u.pathname.slice(root.pathname.length))?u.href:null;
        }).filter(Boolean))];
        const snapshot=await collectReadSnapshot(urls,readText,await loadCompactIndex(root));
        markReadSnapshot(snapshot,localStorage);
        window.dispatchEvent(new Event("hg:read-all"));
        button.textContent=tr("Всё прочитано ✓","All read ✓");
      } catch(error) {
        window.dispatchEvent(new Event("hg:read-all"));
        console.warn("Holy Grail: не удалось отметить все темы",error);
        button.textContent=tr("Повторить","Try again");
        button.title=tr("Не удалось отметить все темы. Попробуйте ещё раз.","Could not mark every topic. Please try again.");
      } finally {
        button.disabled=false;button.removeAttribute("aria-busy");
        timer=setTimeout(()=>{button.textContent=label;button.removeAttribute("title");},2500);
      }
    });
  }
  // The key list comes from each forum's own list, so adding a topic there also updates the homepage.
  function forumTopicEntries(html) {
    const main = html.match(/<ul\b[^>]*class=["'][^"']*\bforum-topics\b[^"']*["'][^>]*>([\s\S]*?)<\/ul>/i)?.[1];
    if (main === undefined) throw Error("Нет списка тем");
    return [...main.matchAll(/<div\b[^>]*class=["'][^"']*\btopic-name-text\b[^"']*["'][^>]*>\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(m=>({href:m[1],title:textOnly(m[2])}));
  }
  const forumTopicLinks = html => forumTopicEntries(html).map(t=>t.href);

  function postPermalink(pageUrl,id) {
    const url=new URL(pageUrl);
    url.search="";url.hash=id;
    return url.href;
  }
  function setupShareButtons(posts) {
    const title=document.querySelector(".wrap.article > h1")?.textContent.trim()||"Holy Grail in silico";
    for(const post of posts){
      if(!/^post-\d+$/.test(post.id)||post.querySelector(".hg-post-share"))continue;
      const meta=post.querySelector(".post-meta"),body=post.querySelector(".post-layout-grid");
      if(!meta||!body)continue;
      const number=post.id.slice(5),url=postPermalink(location.href,post.id);
      function button(position){
        const el=document.createElement("button");
        el.type="button";el.className="hg-post-share hg-post-share-"+position;
        el.setAttribute("aria-label","Поделиться сообщением #"+number);
        el.title="Поделиться ссылкой на сообщение #"+number;
        el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m-4 4 4-4 4 4M5 11v9h14v-9"/></svg><span aria-live="polite">Поделиться</span>';
        const label=el.querySelector("span");
        let timer;
        const feedback=text=>{clearTimeout(timer);label.textContent=text;timer=setTimeout(()=>{label.textContent="Поделиться";},2200);};
        el.addEventListener("click",async()=>{
          if(typeof navigator.share==="function"){
            try{await navigator.share({title:title+" · сообщение #"+number,url});feedback("Готово");return;}
            catch(error){if(error?.name==="AbortError")return;}
          }
          try{
            if(!navigator.clipboard?.writeText)throw Error("Буфер недоступен");
            await navigator.clipboard.writeText(url);
            feedback("Скопировано");
          }catch{
            window.prompt("Скопируйте ссылку на сообщение:",url);
          }
        });
        return el;
      }
      const footer=document.createElement("div");footer.className="hg-post-share-footer";
      footer.append(button("bottom"));post.append(footer);
    }
  }
  if (typeof module === "object" && module.exports) { module.exports={summarize,forumTopicLinks,forumTopicEntries,initialUnread,messageLabel,topicLabel,displayDate,collectReadSnapshot,markReadSnapshot,firstUnreadId,firstUnreadPost,postPermalink,compactEntry}; return; }
  if (typeof document === "undefined") return;
  setupMarkAll();
  const topicHeader = document.querySelector(".wrap.article > h1 + p.small");
  if (topicHeader) {
    const posts=[...document.querySelectorAll("article.forum-post")];
    const total=posts.length;
    const lastId=Math.max(0,...posts.map(p=>Number(/^post-(\d+)$/.exec(p.id)?.[1]||0)));
    if(lastId>0)writeReadId(topicId(location.href),lastId);
    topicHeader.textContent = total + " " + messageLabel(total);
    setupShareButtons(posts);
    return; // A topic needs no extra network requests.
  }
  const rowList = document.querySelector(".forum-list-card .forum-topics");
  const sections = [...document.querySelectorAll(".forum-overview[data-forum]")];
  if (!rowList && !sections.length) return;
  const queue = [];
  let running = 0;
  function pump() {
    while (running < 6 && queue.length) {
      const job = queue.shift(); running++;
      job.fn().then(job.resolve,job.reject).finally(() => {running--;pump();});
    }
  }
  const limited = fn => new Promise((resolve,reject) => { queue.push({fn,resolve,reject});pump(); });
  const absolute = (href,base=location.href) => {
    const url = new URL(href,base);
    if (url.origin !== location.origin) throw Error("Внешняя ссылка");
    url.hash = "";url.search = "";
    return url.href;
  };
  const fetchText = url => limited(async () => {
    const response = await fetch(url,{cache:"no-cache",credentials:"same-origin"});
    if (!response.ok) throw Error("HTTP " + response.status);
    return response.text();
  });
  const TTL = 20000; // Short session cache avoids refetches while moving among sections.
  function stored(key) { try { const x=JSON.parse(sessionStorage.getItem("hg.meta.v3."+key)||"null"); return x && Date.now()-x.at<TTL ? x.value:null; } catch { return null; } }
  function save(key,value) { try {sessionStorage.setItem("hg.meta.v3."+key,JSON.stringify({at:Date.now(),value}));} catch {} }
  const archiveRoot=new URL(".",document.currentScript.src);
  let requests = new Map(), refreshing = false, lastRefresh=0, compact=null;
  const sectionMetadata=new Map(), rowMetadata=new Map();
  function topic(href,base) {
    const url=absolute(href,base);
    if (!/\/topics\/\d+\.html$/.test(new URL(url).pathname)) return Promise.reject(Error("Не адрес темы"));
    if (!requests.has(url)) {
      const cached=compactEntry(compact,url);
      const fallback=stored(url);
      requests.set(url,cached ? Promise.resolve({...cached,url}) : fallback ? Promise.resolve(fallback) : fetchText(url).then(html => {const result={...summarize(html),url};save(url,result);return result;}));
    }
    return requests.get(url);
  }
  async function forumEntries(url) {
    const key="forum-entries:"+url, saved=stored(key);
    if (saved) return saved;
    const entries = (compactEntry(compact,url)??forumTopicEntries(await fetchText(url))).map(t=>({url:absolute(t.href,url),title:t.title})).filter(t=>/\/topics\/\d+\.html$/.test(new URL(t.url).pathname)&&t.title);
    const unique=[...new Map(entries.map(t=>[t.url,t])).values()];
    save(key,unique);return unique;
  }
  const isNavigation = title => /^(?:навигация|navigation)$/iu.test(String(title||"").trim());
  const navPinIcon = "<svg class=\"hg-nav-pin\" aria-hidden=\"true\" focusable=\"false\" width=\"11\" height=\"11\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.25\" stroke-linecap=\"round\" stroke-linejoin=\"round\" style=\"flex:none;vertical-align:-1px;margin-inline-start:5px;opacity:.72\"><path d=\"m9.5 2 4.5 4.5-2.2.7-2 2 .3 2.4-5.7-5.7 2.4.3 2-2L9.5 2ZM7 9l-4 4\"/></svg>";
  function decorateNavigation(link) {
    if (!link || !isNavigation(link.textContent)) return false;
    if (!link.querySelector(".hg-nav-pin")) link.insertAdjacentHTML("beforeend",navPinIcon);
    link.title=tr("Закреплённая тема","Pinned topic");
    return true;
  }
  function renderSectionTopics(section,entries) {
    entries=[...entries].sort((a,b)=>Number(isNavigation(b.title))-Number(isNavigation(a.title)));
    const info=section.querySelector(".forum-info");
    if (!info) return;
    let details=info.querySelector(".hg-section-topics");
    if (!details) {
      details=document.createElement("details");details.className="hg-section-topics";
      const summary=document.createElement("summary");summary.textContent=tr("Темы","Topics");details.append(summary);info.append(details);
    }
    const list=document.createElement("ul");
    if (!entries.length) {
      const row=document.createElement("li");row.className="hg-section-empty";row.textContent=tr("Пока нет тем.","No topics yet.");list.append(row);
    }
    entries.forEach(entry=>{
      const row=document.createElement("li"), link=document.createElement("a");
      link.href=entry.url;link.textContent=localTopicTitle(entry.title,entry.url);languageLink(link);decorateNavigation(link);row.append(link);list.append(row);
    });
    const current=details.querySelector("ul");
    if (current) {
      // Preserve keyboard focus when a cached or refreshed list is unchanged.
      const currentLinks=[...current.querySelectorAll("li > a:not(.hg-unread-jump)")];
      if (entries.length && currentLinks.length===entries.length && currentLinks.every((a,i)=>a.href===entries[i].url&&a.textContent===localTopicTitle(entries[i].title,entries[i].url))) { currentLinks.forEach(decorateNavigation); return; }
      current.replaceWith(list);
    } else details.append(list);
  }
  function markGroupBadges() {
    document.querySelectorAll(".archive-grid>.archive-group").forEach(group=>{
      const title=group.querySelector("h2");
      if(!title)return;
      let badge=title.querySelector(".hg-unread-badge");
      if(!badge){badge=document.createElement("span");badge.className="hg-unread-badge";badge.textContent=tr("Новые сообщения","New posts");badge.hidden=true;title.append(badge);}
      badge.hidden=!group.querySelector(".forum-overview.hg-section-unread");
    });
  }
  function renderSectionUnread(section,values) {
    const byURL=new Map(values.map(m=>[m.url,m]));
    const links=[...section.querySelectorAll(".hg-section-topics li > a:not(.hg-unread-jump)")];
    for(const a of links){
      const m=byURL.get(absolute(a.href));
      if(!m)continue;
      const first=firstUnreadPost(m),isNew=first!==null;
      a.classList.toggle("hg-topic-unread",isNew);
      const row=a.parentElement;
      row.classList.toggle("hg-topic-unread-row",isNew);
      let jump=row.querySelector(".hg-unread-jump");
      if(isNew){
        a.setAttribute("aria-label",a.textContent.trim()+tr(" — новые сообщения"," — new posts"));
        if(!jump){
          jump=document.createElement("a");jump.className="hg-unread-jump";
          row.append(jump);
        }
        jump.href=m.url+"#post-"+first;
        jump.setAttribute("aria-label",english ? "First unread post #"+first+" in "+a.textContent.trim() : "Первое непрочитанное сообщение #"+first+" в теме «"+a.textContent.trim()+"»");
        jump.title=tr("К первому непрочитанному сообщению #","First unread post #")+first;
      }else{
        a.removeAttribute("aria-label");jump?.remove();
      }
    }
    const hasUnread=links.some(a=>a.classList.contains("hg-topic-unread"));
    section.classList.toggle("hg-section-unread",hasUnread);
    const summary=section.querySelector(".hg-section-topics summary");
    if(summary){
      let dot=summary.querySelector(".hg-section-new-dot");
      if(!dot){dot=document.createElement("span");dot.className="hg-section-new-dot";dot.setAttribute("role","img");dot.setAttribute("aria-label",tr("Есть новые сообщения","New posts available"));summary.append(dot);}
      dot.hidden=!hasUnread;
    }
  }
  function syncUnread() {
    for(const [section,values] of sectionMetadata)renderSectionUnread(section,values);
    if(sections.length)markGroupBadges();
    for(const [row,m] of rowMetadata){
      row.dataset.hgUnread=unread(m)?"1":"0";
    }
    if(rowMetadata.size)window.dispatchEvent(new Event("hg:archive-metadata"));
  }
  const postURL = meta => meta.url+"#"+meta.latest.id;
  const newest = values => values.reduce((best,value)=>!best || value.latest.epoch>best.latest.epoch ? value:best,null);
  function setText(el, value) {if(el) el.textContent=value;}
  function updateRow(row,meta) {
    row.dataset.count=String(meta.count);row.dataset.last=meta.latest.date;
    rowMetadata.set(row,meta);row.dataset.hgUnread=unread(meta)?"1":"0";
    setText(row.querySelector(".forum-topic-count strong"),String(meta.count));
    setText(row.querySelector(".forum-topic-count span"),messageLabel(meta.count));
    const a=row.querySelector(".forum-topic-last a");
    if (a) a.href=postURL(meta);
    const time=row.querySelector(".forum-topic-last time");
    if (time) {time.dateTime=meta.latest.date;time.textContent=displayDate(meta.latest.date);}
    setText(row.querySelector(".forum-topic-last .small"),meta.latest.author);
  }
  async function updateForum() {
    const rows=[...rowList.querySelectorAll(".forum-topic-row")];
    const navRows=rows.filter(row=>isNavigation(row.querySelector(".topic-name-text a")?.textContent));
    navRows.forEach(row=>{row.dataset.hgNavPin="1";row.dataset.status=String(row.dataset.status).includes("closed")?"important-closed":"important";const icon=row.querySelector(".topic-status-icon");if(icon){icon.title="Важная тема";icon.setAttribute("aria-label","Важная тема");}});
    if(navRows.some((row,i)=>rows[i]!==row)) navRows.slice().reverse().forEach(row=>rowList.prepend(row));
    const results=await Promise.allSettled(rows.map(row=>topic(row.querySelector(".topic-name-text a").href)));
    const reordered=rows.some((row,i)=>results[i].status==="fulfilled" && row.dataset.last!==results[i].value.latest.date);
    results.forEach((result,i)=>{if(result.status==="fulfilled")updateRow(rows[i],result.value);});
    if (reordered && results.every(r=>r.status==="fulfilled")) {
      const ranked=rows.map((row,i)=>({row,meta:results[i].value,i}));
      const pinned=row=>row.dataset.hgNavPin==="1"?2:String(row.dataset.status).includes("important")?1:0;
      ranked.sort((a,b)=>pinned(b.row)-pinned(a.row)||b.meta.latest.epoch-a.meta.latest.epoch||a.i-b.i);
      ranked.forEach(({row})=>rowList.append(row));
    }
    window.dispatchEvent(new Event("hg:archive-metadata"));
  }
  async function updateSection(section) {
    const forumURL=absolute(section.querySelector(".forum-info h3 a").href);
    const entries=await forumEntries(forumURL);
    renderSectionTopics(section,entries);
    const results=await Promise.allSettled(entries.map(entry=>topic(entry.url)));
    const values=results.filter(r=>r.status==="fulfilled").map(r=>r.value);
    sectionMetadata.set(section,values);renderSectionUnread(section,values);markGroupBadges();
    if(values.length!==entries.length)throw Error("Не все темы загрузились");
    const count=values.reduce((sum,value)=>sum+value.count,0);
    setText(section.querySelector(".forum-count"),values.length+" "+topicLabel(values.length)+" · "+count+" "+messageLabel(count));
    const latest=newest(values);
    const link=section.querySelector(".forum-latest > a");
    if (link && latest){link.href=postURL(latest);link.textContent=localTopicTitle(latest.title,latest.url);languageLink(link);}
    return {topics:values.length,messages:count};
  }
  async function updateIndex() {
    const results=await Promise.allSettled(sections.map(updateSection));
    if (results.every(r=>r.status==="fulfilled")) {
      const total=results.reduce((a,r)=>({topics:a.topics+r.value.topics,messages:a.messages+r.value.messages}),{topics:0,messages:0});
      const line=document.querySelector(".archive-intro .small");
      if (line) line.textContent=tr("Архив публичных публикаций с оригинального форума · ","Archive of public posts from the original forum · ")+total.topics+" "+topicLabel(total.topics)+" · "+total.messages+" "+messageLabel(total.messages)+".";
    }
  }
  async function refresh() {
    if (refreshing) return;
    refreshing=true;requests=new Map();
    try { compact=await loadCompactIndex(archiveRoot); if(rowList) await updateForum(); else await updateIndex(); }
    catch (error) { console.warn("Holy Grail: счётчики не обновились",error); }
    finally { refreshing=false;lastRefresh=Date.now(); }
  }
  // Static values stay on screen until the lightweight text checks are complete.
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(refresh,{timeout:800});
  else setTimeout(refresh,0);
  window.addEventListener("pageshow",event=>{if(event.persisted){syncUnread();refresh();}});
  window.addEventListener("hg:read-all",syncUnread);
  window.addEventListener("storage",event=>{if(event.key===null||event.key.startsWith(READ_PREFIX)||event.key.startsWith(LEGACY_READ_PREFIX))syncUnread();});
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){syncUnread();if(Date.now()-lastRefresh>TTL)refresh();}});
})();

/* Personal bookmarks: stable per-post links; never changes the archive or read status. */
;(() => {
  if(typeof document==="undefined" || !document.currentScript) return;
  const root=new URL(".",document.currentScript.src), en=document.documentElement.lang==="en" || (document.getElementById("hg-saved-results") && new URLSearchParams(location.search).get("lang")==="en");
  const tr=(ru,eng)=>en?eng:ru, key="hg.saved-posts.v1";
  const topnav=document.querySelector(".hg-topnav"), panel=document.getElementById("hg-saved-results");
  if(!topnav && !panel) return;
  if(!document.querySelector("link[data-hg-bookmarks]")){
    const css=document.createElement("link");css.rel="stylesheet";css.href=new URL("bookmarks.css?v=2",root);css.dataset.hgBookmarks="";document.head.append(css);
  }
  const clean=(s,n)=>String(s||"").replace(/\s+/g," ").trim().slice(0,n);
  const postKey=(topic,post)=>topic+":"+post;
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(key)||"[]");
      if(!Array.isArray(data))return [];
      return [...new Map(data.filter(x=>x&&/^\d+$/.test(x.topic)&&/^post-\d+$/.test(x.post)).map(x=>[postKey(x.topic,x.post),x])).values()];
    }catch{return [];}
  }
  function write(data){try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}}
  const icon='<svg aria-hidden="true" viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"><path d="M5 3.5h10a1 1 0 0 1 1 1V21l-6-4.8L4 21V4.5a1 1 0 0 1 1-1z"/></svg>';
  const books=new Map();
  function button(label){
    const b=document.createElement("button");b.type="button";b.className="hg-save-ribbon";b.innerHTML=icon;
    b.setAttribute("aria-label",label);b.title=label;return b;
  }
  function mark(b,saved,number){
    const label=saved?tr("Убрать из отложенного","Remove from saved"):tr("Отложить","Save for later");
    b.setAttribute("aria-pressed",String(saved));b.setAttribute("aria-label",label+" #"+number);b.title=label;
  }
  function refresh(){
    const data=read(),known=new Set(data.map(x=>postKey(x.topic,x.post)));
    for(const [id,p] of books)for(const b of p.buttons)mark(b,known.has(id),p.record.post.slice(5));
    if(panel)renderSaved(data);
  }
  function change(record){
    const data=read(),id=postKey(record.topic,record.post),index=data.findIndex(x=>postKey(x.topic,x.post)===id);
    if(index>=0)data.splice(index,1);
    else data.unshift({...record,savedAt:Date.now()});
    if(!write(data)){window.alert(tr("Не удалось сохранить закладку в этом браузере.","Could not save your bookmark in this browser."));return false;}
    refresh();return true;
  }
  if(topnav && !topnav.querySelector(".hg-saved-link")){
    const link=document.createElement("a");link.className="hg-saved-link";
    link.href=new URL("saved.html"+(en?"?lang=en":""),root);link.textContent=tr("Отложено","Saved");
    if(panel)link.setAttribute("aria-current","page");
    const reference=topnav.querySelector(".hg-mark-read") || topnav.querySelector(".hg-mobile-project");
    if(reference)reference.before(link);else topnav.append(link);
  }
  const topic=location.pathname.match(/\/topics\/(\d+)\.html$/)?.[1];
  if(topic){
    const title=clean(document.querySelector(".wrap.article > h1")?.textContent,180)||"Holy Grail in silico";
    for(const post of document.querySelectorAll("article.forum-post")){
      if(!/^post-\d+$/.test(post.id)||post.querySelector(".hg-save-ribbon"))continue;
      const meta=post.querySelector(".post-meta"),body=post.querySelector(".post-body-content");
      if(!meta||!body)continue;
      const hd=body.querySelector(".lesson-title,.hg-book-flow .hg-wrap-first,.hg-sf-series-author,h2,h3"), first=body.querySelector("p");
      const heading=clean(hd?.innerText||hd?.textContent,180);
      const paragraph=clean(first?.innerText||first?.textContent,200);
      const record={topic,post:post.id,title,heading,excerpt:paragraph===heading?"":paragraph,author:clean(post.querySelector(".post-author-name")?.textContent,80),date:clean(meta.querySelector("time")?.textContent,40)};
      const b=button(tr("Отложить","Save for later"));
      b.addEventListener("click",()=>change(record));
      meta.append(b);
      const buttons=[b],footer=post.querySelector(".hg-post-share-footer");
      if(footer){
        const bottom=button(tr("Отложить","Save for later"));
        bottom.classList.add("hg-save-ribbon-bottom");
        bottom.addEventListener("click",()=>change(record));
        footer.prepend(bottom);buttons.push(bottom);
      }
      books.set(postKey(topic,post.id),{record,buttons});
    }
  }
  function renderSaved(data){
    const status=document.getElementById("hg-saved-status");panel.replaceChildren();
    if(status)status.textContent=data.length?tr("Сохранено сообщений: ","Saved posts: ")+data.length:tr("Здесь будут ваши отложенные публикации.","Your saved posts will appear here.");
    if(!data.length){
      const empty=document.createElement("p");empty.className="hg-saved-empty";empty.textContent=tr("Нажмите на ленточку рядом с датой любого сообщения, чтобы вернуться к нему позже.","Tap the ribbon next to any post’s date to save it for later.");panel.append(empty);return;
    }
    for(const rec of data){
      const card=document.createElement("article");card.className="hg-search-result hg-saved-card";
      const m=document.createElement("p");m.className="hg-search-result-meta";
      m.textContent=[clean(rec.title,180),"#"+rec.post.slice(5),clean(rec.date,40),clean(rec.author,80)].filter(Boolean).join(" · ");
      const h=document.createElement("h3"),a=document.createElement("a");a.className="hg-search-title-link";
      a.href=new URL("topics/"+rec.topic+".html#"+rec.post,root);a.textContent=clean(rec.heading,180)||clean(rec.title,180)+" · #"+rec.post.slice(5);h.append(a);
      const remove=button(tr("Убрать из отложенного","Remove from saved"));
      mark(remove,true,rec.post.slice(5));remove.addEventListener("click",()=>{if(change(rec)){const next=panel.querySelector(".hg-save-ribbon");if(next)next.focus();else document.getElementById("hg-saved-heading")?.focus();}});
      card.append(m,h,remove);
      if(rec.excerpt){const p=document.createElement("p");p.className="hg-search-excerpt";p.textContent=clean(rec.excerpt,200);card.append(p);}
      panel.append(card);
    }
  }
  if(panel && en){
    document.documentElement.lang="en";document.title="Saved posts | Holy Grail in silico";
    document.getElementById("hg-saved-heading").textContent="Saved posts";
    document.getElementById("hg-saved-intro").textContent="Your bookmarks are stored in this browser.";
    const labels={"Домой":"Home","Поиск":"Search (RU)","Недавние публикации":"Recent posts (RU)","Бэймини":"Baymini (RU)"}; for(const link of topnav.querySelectorAll("a"))if(labels[link.textContent])link.textContent=labels[link.textContent]; const home=topnav.querySelector("a"); if(home)home.href=new URL("en/",root); document.querySelector(".breadcrumbs span:last-child").textContent="Saved";
  }
  refresh();
  window.addEventListener("storage",e=>{if(e.key===key||e.key===null)refresh();});
  window.addEventListener("pageshow",refresh);
})();
