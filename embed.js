/* Both embedded apps share this site's GitHub Pages origin. Observe content directly. */
(() => {
 const frame=document.querySelector("iframe[data-embed]");
 if(!frame)return;
 const url=new URL(frame.getAttribute("src"),location.href);
 if(url.origin!==location.origin)return;
 let observer,mutation,frameObserver,unbind=()=>{},lastHeight=0,raf=0;
 function setup(){
   try{
     const doc=frame.contentDocument, win=frame.contentWindow;
     if(!doc||!win||win.location.origin!==location.origin)return;
     const isTrainer=frame.dataset.embed==="trainer";
     const root=doc.querySelector(isTrainer?"#holy-grail-root":"main");
     if(!root)return;
     observer?.disconnect();mutation?.disconnect();frameObserver?.disconnect();unbind();
     if(isTrainer)doc.documentElement.classList.add("grail-content-embed");
     else doc.body.style.overscrollBehavior="auto";
     lastHeight=0;
     let lastHash=win.location.hash;
     const resize=()=>{
       raf=0;
       if(!root.isConnected||!root.firstElementChild)return;
       const scroll=win.scrollY||0;
       let bottom=root.getBoundingClientRect().bottom+scroll;
       if(!isTrainer)for(const child of root.children){
         const rect=child.getBoundingClientRect();
         if(rect.height&&win.getComputedStyle(child).visibility!=="hidden")bottom=Math.max(bottom,rect.bottom+scroll);
       }
       const height=Math.ceil(bottom)+2;
       if(Number.isFinite(height)&&height>=120&&height<=(isTrainer?200000:20000)&&Math.abs(height-lastHeight)>1){
         frame.style.height=height+"px"; frame.setAttribute("scrolling","no");lastHeight=height;
       }
     };
     const schedule=()=>{if(!raf)raf=requestAnimationFrame(resize)};
     const navigate=()=>{
       const hash=win.location.hash;
       if(isTrainer&&hash!==lastHash){
          lastHash=hash;
          window.scrollTo({top:Math.max(0,frame.getBoundingClientRect().top+window.scrollY-12),behavior:"auto"});
       }
       schedule();
     };
     const click=()=>setTimeout(navigate,80);
     const load=()=>schedule();
     if(typeof ResizeObserver!=="undefined"){
       observer=new ResizeObserver(schedule);observer.observe(root);
       if(!isTrainer)for(const id of ["papyrusPanel","bayminiFooterArt"]){
         const node=doc.getElementById(id);if(node)observer.observe(node);
       }
       frameObserver=new ResizeObserver(schedule);frameObserver.observe(frame,{box:"content-box"});
     }
     if(typeof MutationObserver!=="undefined"){
       mutation=new MutationObserver(schedule); mutation.observe(root,{childList:true,subtree:true});
     }
     root.addEventListener("load",load,true);
     if(isTrainer)root.addEventListener("click",click,true);
     win.addEventListener("hashchange",navigate);
     window.addEventListener("resize",schedule);
     unbind=()=>{root.removeEventListener("load",load,true);root.removeEventListener("click",click,true);win.removeEventListener("hashchange",navigate);window.removeEventListener("resize",schedule)};
     doc.fonts?.ready.then(schedule);
     schedule();
   }catch(e){/* retain the scrollable fallback frame */ }
 }
 frame.addEventListener("load",setup);
 try{if(frame.contentDocument?.readyState==="complete")setup()}catch(e){}
 window.addEventListener("pageshow",e=>{if(e.persisted)setup()});
})();
