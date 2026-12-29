(function (root) {
  "use strict";
  function routeDecision({score, data, allowed, online, contract}) {
    const allowedNames = allowed === "both" ? ["fast","strong"] : allowed === "none" ? [] : [allowed];
    const fast = [];
    const strong = [];
    if (!allowedNames.includes("fast")) fast.push("Нет права на Fast.");
    if (!allowedNames.includes("strong")) strong.push("Нет права на Strong.");
    if (data === "private") strong.push("Закрытые данные: облако запрещено.");
    if (online !== "yes") strong.push("Облачный backend недоступен.");
    const preferred = score >= 0.7 ? "strong" : "fast";
    const alternate = preferred === "strong" ? "fast" : "strong";
    const excluded = {fast, strong};
    let selected = null;
    if (!excluded[preferred].length) selected = preferred;
    else if (contract === "flex" && !excluded[alternate].length) selected = alternate;
    return {excluded, preferred, selected, fallback: selected !== null && selected !== preferred};
  }
  function enforcementDecision({target,data,auth,registry,budget,egress}) {
    const reasons = [];
    if (!["fast","strong"].includes(target)) reasons.push("Неизвестный ID: цели нет в доверенном реестре.");
    if (auth !== "yes") reasons.push("Права отсутствуют или отозваны.");
    if (registry !== "yes") reasons.push("Backend не подтверждён.");
    if (budget !== "yes") reasons.push("Исчерпан бюджет.");
    if (target === "strong" && data === "private") reasons.push("Класс данных не разрешает передачу в облако.");
    return {reasons, policyAllow: reasons.length === 0, egressAllow: target !== "strong" || egress === "yes", needsNetwork: target === "strong", dispatch: reasons.length === 0 && (target !== "strong" || egress === "yes")};
  }
  if (typeof module !== "undefined" && module.exports) { module.exports={routeDecision,enforcementDecision}; return; }
  if (!root) return;
  const get = id => root.querySelector("#lesson12-" + id);
  const val = id => get(id).value;
  const label = id => id === "fast" ? "Fast" : "Strong";
  function status(id, pass, text) {
    const box=get(id);
    box.dataset.state=pass ? "pass" : "fail";
    box.querySelector("span").textContent=text;
  }
  function result(id, pass, title, detail) {
    const el=get(id); el.dataset.state=pass?"pass":"fail"; el.replaceChildren();
    const strong=document.createElement("strong"),small=document.createElement("small");
    strong.textContent=title; small.textContent=detail; el.append(strong,small);
  }
  const routeFields=["complexity","data","allowed","online","contract"];
  function displayRoute() {
    const r=routeDecision({score:Number(val("complexity")),data:val("data"),allowed:val("allowed"),online:val("online"),contract:val("contract")});
    for(const k of ["fast","strong"]) status(k+"-status",!r.excluded[k].length,r.excluded[k].length?r.excluded[k].join(" "):"Допустимый кандидат.");
    get("preferred").textContent="Предпочтительный профиль: "+label(r.preferred)+".";
    if(r.selected) result("route-result",true,"Выбрана "+label(r.selected),r.fallback?"Предпочтительный профиль недопустим; учебная политика разрешает резерв.":"Предпочтительный профиль удовлетворяет обязательным ограничениям.");
    else result("route-result",false,"Отказ",val("contract")==="strict"?"Обязательный профиль недопустим; замена запрещена.":"Нет ни одного допустимого маршрута.");
  }
  routeFields.forEach(id=>get(id).addEventListener("change",displayRoute));get("route-reset").addEventListener("click",()=>{routeFields.forEach(id=>get(id).selectedIndex=0);displayRoute()});displayRoute();
  const pepFields=["target","pep-data","pep-auth","pep-registry","pep-budget","egress"];
  function displayP() {
    const r=enforcementDecision({target:val("target"),data:val("pep-data"),auth:val("pep-auth"),registry:val("pep-registry"),budget:val("pep-budget"),egress:val("egress")});
    status("pep-status",r.policyAllow,r.policyAllow?"ALLOW: обязательные проверки пройдены.":r.reasons.join(" "));
    if(!r.policyAllow){const e=get("egress-status");e.dataset.state="skip";e.querySelector("span").textContent="Передача не началась: остановлено на PEP."}
    else if(!r.needsNetwork) status("egress-status",true,"Локальная операция; исходящая облачная сеть не нужна.");
    else status("egress-status",r.egressAllow,r.egressAllow?"Исходящее соединение разрешено.":"Исходящее соединение запрещено.");
    result("pep-result",r.dispatch,r.dispatch?"Допустимая передача (имитация)":"Действие заблокировано",r.dispatch?"В этой симуляции реального вызова нет.":r.policyAllow?"PEP пропустил действие, но сетевой барьер его остановил.":"Политика не допускает предложенное действие.");
  }
  pepFields.forEach(id=>get(id).addEventListener("change",displayP));get("pep-reset").addEventListener("click",()=>{pepFields.forEach(id=>get(id).selectedIndex=0);displayP()});displayP();
})(typeof document === "undefined"?null:document.getElementById("lesson-1-2"));
