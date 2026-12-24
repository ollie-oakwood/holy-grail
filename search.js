/* Holy Grail — on-demand search of the public, static post archive. */
(() => {
  const norm = s => String(s||"").normalize("NFC").toLocaleLowerCase("ru").replace(/ё/g,"е");
  const decode = s => String(s||"").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|laquo|raquo|mdash|ndash|hellip|times|middot);/gi,(m,k)=>{
    const named={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",laquo:"«",raquo:"»",mdash:"—",ndash:"–",hellip:"…",times:"×",middot:"·"};
    if(k[0]==="#"){const cp=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return cp>=0&&cp<=0x10ffff?String.fromCodePoint(cp):m;}
    return named[k.toLowerCase()]??m;
  });
  const clean = html => decode(String(html||"")
    .replace(/<!--[\s\S]*?-->/g," ")
    .replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi," ")
    .replace(/<\/?(?:br|p|div|li|ul|ol|td|th|tr|table|h[1-6]|blockquote|hr|pre|details|summary)\b[^>]*>/gi," ")
    .replace(/<[^>]*>/g,""))
    .replace(/\s+/g," ").trim().normalize("NFC");
  function parseTopic(html,url) {
    const title=clean(/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>/i.exec(html)?.[1]);
    const crumbs=html.match(/<nav\b[^>]*class=["'][^"']*\bbreadcrumbs\b[^"']*["'][^>]*>([\s\S]*?)<\/nav>/i)?.[1]||"";
    const section=clean(/<a\b[^>]*href=["'][^"']*\/forums\/[^"']+["'][^>]*>([\s\S]*?)<\/a>/i.exec(crumbs)?.[1])||
      clean(/<a\b[^>]*href=["'](?:\.\.\/)?forums\/[^"']+["'][^>]*>([\s\S]*?)<\/a>/i.exec(crumbs)?.[1]);
    if(!title)throw Error("Нет названия темы");
    const posts=[];
    for(const a of html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi)){
      if(!/\bclass=["'][^"']*\bforum-post\b[^"']*["']/i.test(a[1]))continue;
      const id=/\bid=["'](post-\d+)["']/i.exec(a[1])?.[1];
      if(!id)continue;
      const header=a[2].split('<div class="post-body-content"')[0];
      const body=a[2].slice(header.length);
      const author=clean(/<span\b[^>]*class=["'][^"']*\bpost-author-name\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i.exec(header)?.[1]);
      const date=/<time\b[^>]*\bdatetime=["']([^"']+)["']/i.exec(header)?.[1]||"";
      const text=clean(body);
      posts.push({id,title,section,author,date,text,url:url+"#"+id});
    }
    if(!posts.length)throw Error("Нет публикаций");
    return {title,section,url,posts};
  }
  function parseSitemap(xml,base) {
    const root=new URL(base);
    const out=[];
    for (const m of xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)){
      try {
        const url=new URL(decode(m[1]),root);
        if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname)||!/^topics\/\d+\.html$/.test(url.pathname.slice(root.pathname.length)))continue;
        url.search="";url.hash="";out.push(url.href);
      }catch{}
    }
    return [...new Set(out)];
  }
  const parseTerms = q => [...new Set([...String(q||"").trim().matchAll(/"([^"]+)"|«([^»]+)»|(\S+)/g)]
    .map(m=>norm(m[1]||m[2]||m[3]).trim()).filter(Boolean))].slice(0,12);
  const contains = (str,terms)=>terms.every(t=>str.includes(t));
  function search(topics,q){
    const terms=parseTerms(q),phrase=norm(String(q||"").trim());
    if(!terms.length)return {topics:[],posts:[],terms};
    const titles=[],posts=[];
    for(const theme of topics){
      const heading=norm(theme.title);
      const topicMatch=contains(heading,terms);
      if(topicMatch)titles.push({...theme,score:heading===phrase?100:heading.includes(phrase)?80:60});
      for(const post of theme.posts){
        const body=norm(post.text),combined=heading+" "+body;
        if(!contains(combined,terms)||!terms.some(t=>body.includes(t)))continue;
        let score=0;
        if(contains(body,terms))score+=30;
        if(phrase&&body.includes(phrase))score+=20;
        if(topicMatch)score+=8;
        for(const t of terms){let i=body.indexOf(t),hits=0;while(i>=0&&hits<8){hits++;i=body.indexOf(t,i+t.length);}score+=hits;}
        posts.push({...post,score});
      }
    }
    titles.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,"ru"));
    posts.sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date)||a.title.localeCompare(b.title,"ru"));
    return {topics:titles,posts,terms};
  }
  function excerpt(text,terms){
    const body=norm(text);let start=body.length;
    for(const t of terms){const i=body.indexOf(t);if(i>=0&&i<start)start=i;}
    if(start===body.length)start=0;
    let a=Math.max(0,start-85),b=Math.min(text.length,start+240);
    if(a>0){const space=text.indexOf(" ",a);if(space>=0&&space<start)a=space+1;}
    if(b<text.length){const space=text.lastIndexOf(" ",b);if(space>start)b=space;}
    return (a>0?"… ":"")+text.slice(a,b)+(b<text.length?" …":"");
  }
  if(typeof module==="object"&&module.exports){module.exports={clean,parseTopic,parseSitemap,parseTerms,search,excerpt};return;}
  if(typeof document==="undefined")return;
  const form=document.querySelector("#hg-search-form"),input=document.querySelector("#hg-search-query");
  const status=document.querySelector("#hg-search-status"),results=document.querySelector("#hg-search-results");
  const retry=document.querySelector("#hg-search-retry"),more=document.querySelector("#hg-search-more");
  if(!form||!input||!status||!results)return;
  const base=new URL("./",location.href);let topics=[],failed=0,expected=0,loaded=false,busy=false,timer,limit=30,currentQuery="";
  function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
  function highlight(node,text,terms){
    const lower=norm(text),ranges=[];
    for(const t of terms){let i=lower.indexOf(t);while(i>=0){ranges.push([i,i+t.length]);i=lower.indexOf(t,i+t.length);}}
    ranges.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
    let cursor=0;
    for(let i=0;i<ranges.length;){let [a,b]=ranges[i++];while(i<ranges.length&&ranges[i][0]<=b){b=Math.max(b,ranges[i++][1]);}
      if(a>cursor)node.append(document.createTextNode(text.slice(cursor,a)));
      node.append(el("mark","",text.slice(a,b)));cursor=b;
    }
    if(cursor<text.length)node.append(document.createTextNode(text.slice(cursor)));
  }
  function titleLink(text,url,terms){
    const link=el("a","hg-search-title-link");link.href=url;highlight(link,text,terms);return link;
  }
  function resultCard(item,terms,topicOnly){
    const article=el("article","hg-search-result");
    const info=el("div","hg-search-result-meta");
    const details=[item.section,topicOnly?"Тема":item.date.replace("T"," ").slice(0,16),topicOnly?item.posts.length+" сообщ.":(item.author||"")].filter(Boolean);
    info.textContent=details.join(" · ");
    const heading=el("h3");heading.append(titleLink(topicOnly?item.title:item.title+" · #"+item.id.slice(5),item.url,terms));
    article.append(info,heading);
    if(!topicOnly){const p=el("p","hg-search-excerpt");highlight(p,excerpt(item.text,terms),terms);article.append(p);}
    return article;
  }
  function render(reset=true){
    const q=input.value.trim();
    if(reset&&q!==currentQuery){limit=30;currentQuery=q;}
    if(!loaded)return;
    const url=new URL(location.href);
    if(q)url.searchParams.set("q",q);else url.searchParams.delete("q");
    if(url.href!==location.href)history.replaceState(null,"",url.href);
    results.replaceChildren();more.hidden=true;
    const warning=failed?" Часть тем не загрузилась; можно повторить.":"";
    if(q.length<2){status.textContent="Доступно "+topics.length+" тем · "+topics.reduce((n,t)=>n+t.posts.length,0)+" сообщений."+warning+(q?" Введите хотя бы два символа.":"");return;}
    const found=search(topics,q);
    const total=found.posts.length+found.topics.length;
    status.textContent=total?("Темы: "+found.topics.length+" · Сообщения: "+found.posts.length+"."+warning):("Ничего не найдено. Попробуй другое слово."+warning);
    if(found.topics.length){results.append(el("h2","hg-search-result-group","Темы"));for(const m of found.topics)results.append(resultCard(m,found.terms,true));}
    if(found.posts.length){results.append(el("h2","hg-search-result-group","Сообщения"));for(const m of found.posts.slice(0,limit))results.append(resultCard(m,found.terms,false));}
    more.hidden=found.posts.length<=limit;
    if(!more.hidden)more.textContent="Показать ещё ("+Math.min(30,found.posts.length-limit)+")";
  }
  async function fetchText(url){
    const response=await fetch(url,{cache:"no-cache",credentials:"same-origin"});
    if(!response.ok)throw Error("HTTP "+response.status);
    return response.text();
  }
  async function build(){
    if(busy)return;busy=true;loaded=false;topics=[];failed=0;expected=0;retry.hidden=true;more.hidden=true;results.replaceChildren();
    status.textContent="Открываю карту архива…";form.setAttribute("aria-busy","true");
    try{
      const urls=parseSitemap(await fetchText(new URL("sitemap.xml",base)),base.href);
      if(!urls.length)throw Error("Карта сайта пуста");
      expected=urls.length;let next=0,done=0;
      const workers=Array.from({length:Math.min(6,urls.length)},async()=>{
        while(next<urls.length){
          const index=next++,url=urls[index];
          try{topics.push(parseTopic(await fetchText(url),url));}catch{failed++;}
          done++;status.textContent="Читаю темы: "+done+" из "+expected+"…";
        }
      });
      await Promise.all(workers);
      if(!topics.length)throw Error("Не удалось прочитать темы");
      loaded=true;retry.hidden=failed===0;render();
    }catch{status.textContent="Архив не загрузился. Повтори попытку.";retry.hidden=false;}
    finally{busy=false;form.setAttribute("aria-busy","false");}
  }
  input.value=new URL(location.href).searchParams.get("q")||"";
  form.addEventListener("submit",event=>{event.preventDefault();clearTimeout(timer);render();});
  input.addEventListener("input",()=>{clearTimeout(timer);timer=setTimeout(()=>render(),150);});
  retry.addEventListener("click",build);
  more.addEventListener("click",()=>{limit+=30;render(false);});
  build();
})();