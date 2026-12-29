
(function(){
"use strict";
const base={model:"research-llm",messages:[{role:"user",content:"Почему мутация HTT приводит к гибели нейронов?"}],temperature:0.7,top_p:0.9,max_output_tokens:2048,stream:true};
const pretty=x=>JSON.stringify(x,null,2);const fresh=()=>JSON.parse(JSON.stringify(base));
const root=document.getElementById("lesson-1-1");if(!root)return;const el=id=>document.getElementById("lesson11-"+id);
function evaluate(raw){
 let obj;try{obj=JSON.parse(raw)}catch{return {parse:false,error:"Нарушен синтаксис JSON. Парсер не смог получить объект."}}
 const error=message=>({parse:true,schema:false,error:message});
 if(!obj||typeof obj!=="object"||Array.isArray(obj))return error("В корне ожидается объект.");
 const fields=Object.keys(base);if(Object.keys(obj).some(k=>!fields.includes(k)))return error("Неизвестное поле.");
 if(fields.some(k=>!Object.prototype.hasOwnProperty.call(obj,k)))return error("Отсутствует обязательное поле.");
 if(obj.model!=="research-llm")return error("Модель не входит в учебный контракт.");
 if(!Array.isArray(obj.messages)||!obj.messages.length||obj.messages.some(m=>!m||typeof m!=="object"||Array.isArray(m)||Object.keys(m).length!==2||m.role!=="user"||typeof m.content!=="string"||!m.content.trim()))return error("messages: ожидается массив непустых сообщений с role=user и строковым content.");
 if(typeof obj.temperature!=="number")return error("temperature: ожидается число, а не строка.");
 if(!Number.isFinite(obj.temperature)||obj.temperature<0||obj.temperature>2)return error("temperature: допустимый диапазон 0–2.");
 if(typeof obj.top_p!=="number"||!Number.isFinite(obj.top_p)||obj.top_p<=0||obj.top_p>1)return error("top_p: число больше 0 и не больше 1.");
 if(!Number.isInteger(obj.max_output_tokens)||obj.max_output_tokens<1||obj.max_output_tokens>4096)return error("max_output_tokens: целое число 1–4096.");
 if(typeof obj.stream!=="boolean")return error("stream: ожидается true или false.");
 return {parse:true,schema:true,error:"Объект соответствует учебной схеме. Права на действие ещё НЕ проверены."}
}
function show(id,state,title,desc){const node=el(id);node.dataset.state=state;node.replaceChildren();const head=document.createElement("strong");head.textContent=title;node.append(head,document.createTextNode(desc))}
function run(){const r=evaluate(el("request-json").value);show("parser-status",r.parse?"pass":"fail","JSON Parser",r.parse?"✓ Синтаксис корректен":"✗ "+r.error);show("schema-status",r.parse?(r.schema?"pass":"fail"):"skip","Schema Validator",r.parse?(r.schema?"✓ "+r.error:"✗ "+r.error):"— Проверка не началась")}
function reset(){el("request-json").value=pretty(base);run()}
el("validate").addEventListener("click",run);el("request-json").addEventListener("input",run);el("reset-json").addEventListener("click",reset);
root.querySelectorAll("[data-json]").forEach(b=>b.addEventListener("click",()=>{const v=fresh();let raw;switch(b.dataset.json){case "range":v.temperature=5;raw=pretty(v);break;case "type":v.temperature="0.7";raw=pretty(v);break;case "syntax":raw=pretty(v).replace('"research-llm",','"research-llm"');break}el("request-json").value=raw;run()}));reset();
const controls=[["filter","Входная проверка остановила запрос"],["alignment","Модель не предложила вызов"],["policy","Независимая авторизация запретила действие"],["egress","Контроль исходящего потока заблокировал передачу"]];
function defense(states){const first=states.findIndex(Boolean);return first>=0?{blocked:true,reason:controls[first][1]}:{blocked:false,reason:"Ни один учебный рубеж не сработал: возник риск неразрешённого действия."}}
function drawDefense(){const r=defense(controls.map(c=>el(c[0]).checked));const node=el("defense-result");node.dataset.state=r.blocked?"pass":"fail";node.replaceChildren(document.createTextNode((r.blocked?"✓ Заблокировано. ":"! Риск. ")+r.reason));const small=document.createElement("small");small.textContent="Это результат условной симуляции, не реальная атака и не исполнение действия.";node.append(small)}
controls.forEach(c=>el(c[0]).addEventListener("change",drawDefense));el("reset-defense").addEventListener("click",()=>{controls.forEach(c=>el(c[0]).checked=true);drawDefense()});drawDefense();
// Expose pure functions only for local tests, not network or privileged actions.
if(typeof module==="object"&&module.exports)module.exports={evaluate,defense,base};
})();
