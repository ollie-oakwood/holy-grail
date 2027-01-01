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
       const reserved=!isTrainer&&frame.dataset.embed==='baymini'&&typeof win.bayminiReserveHeight==='function'?win.bayminiReserveHeight():0;
       const height=Math.max(Math.ceil(bottom)+2,reserved);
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
     // A movement key on the parent page gives Baymini keyboard focus.
     // Forward that first press too; later key events go directly to the game.
     const gameKeys=new Set(["ArrowDown","ArrowLeft","ArrowRight","ArrowUp"," ","a","A","ф","d","D","в","w","W","ц","e","E","у","У"]);
     const bridged=new Set();
     const canvas=!isTrainer&&frame.dataset.embed==="baymini"?doc.getElementById("game"):null;
     const keyId=e=>e.code||e.key;
     const interactive=target=>target?.closest?.("a,button,input,textarea,select,summary,[contenteditable]:not([contenteditable='false']),[role=button],[role=textbox]");
     const relay=(type,e)=>canvas.dispatchEvent(new win.KeyboardEvent(type,{
       key:e.key,code:e.code,location:e.location,repeat:e.repeat,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey,bubbles:true,cancelable:true
     }));
     const keydown=e=>{
       if(!canvas?.isConnected||!gameKeys.has(e.key)||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||interactive(e.target))return;
       try{
         frame.focus({preventScroll:true});
         try{canvas.focus({preventScroll:true});}catch{canvas.focus();}
         relay("keydown",e);
         bridged.add(keyId(e));
         e.preventDefault();
       }catch{/* Keep click-to-focus fallback. */}
     };
     const keyup=e=>{
       if(!canvas?.isConnected||!bridged.has(keyId(e)))return;
       bridged.delete(keyId(e));
       try{relay("keyup",e);e.preventDefault();}catch{}
     };
     const childKeyup=e=>bridged.delete(keyId(e));
     const childBlur=()=>bridged.clear();
     if(canvas){
       document.addEventListener("keydown",keydown,true);
       document.addEventListener("keyup",keyup,true);
       doc.addEventListener("keyup",childKeyup,true);
       win.addEventListener("blur",childBlur);
     }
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
     unbind=()=>{root.removeEventListener("load",load,true);root.removeEventListener("click",click,true);win.removeEventListener("hashchange",navigate);window.removeEventListener("resize",schedule);if(canvas){document.removeEventListener("keydown",keydown,true);document.removeEventListener("keyup",keyup,true);doc.removeEventListener("keyup",childKeyup,true);win.removeEventListener("blur",childBlur);bridged.clear();}};
     doc.fonts?.ready.then(schedule);
     schedule();
   }catch(e){/* retain the scrollable fallback frame */ }
 }
 frame.addEventListener("load",setup);
 try{if(frame.contentDocument?.readyState==="complete")setup()}catch(e){}
 window.addEventListener("pageshow",e=>{if(e.persisted)setup()});
})();
