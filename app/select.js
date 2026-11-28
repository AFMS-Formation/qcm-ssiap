/* ============================================================
   Menu déroulant « maison » : remplace l'affichage du <select class="sel">.
   - liste lisible sur téléphone (lignes de 48 px, texte 16 px, retour à la ligne), au lieu de la liste native minuscule
   - le <select> d'origine reste dans la page (caché) : on y lit/écrit la valeur et on déclenche son évènement « change »
   - QDD.sync(select) : à appeler après avoir modifié .value ou les <option> par programme
   ============================================================ */
(() => {
"use strict";
function enhance(sel){
  if(sel._dd) return;
  const wrap = document.createElement("div"); wrap.className = "dd";
  const btn  = document.createElement("button"); btn.type = "button"; btn.className = "dd-btn";
  btn.setAttribute("aria-haspopup","listbox"); btn.setAttribute("aria-expanded","false");
  const list = document.createElement("ul"); list.className = "dd-list"; list.setAttribute("role","listbox"); list.hidden = true;
  sel.parentNode.insertBefore(wrap, sel);
  wrap.append(btn, list, sel);
  sel.classList.add("dd-native"); sel.tabIndex = -1; sel.setAttribute("aria-hidden","true");
  let active = -1;

  function label(){
    const o = sel.options[sel.selectedIndex];
    btn.textContent = o ? o.textContent : "";
    btn.title = btn.textContent;
  }
  function build(){
    list.innerHTML = "";
    Array.from(sel.options).forEach((o,i)=>{
      const li = document.createElement("li");
      li.setAttribute("role","option"); li.dataset.i = i; li.textContent = o.textContent;
      if(i === sel.selectedIndex){ li.classList.add("on"); li.setAttribute("aria-selected","true"); }
      li.addEventListener("click", () => choose(i));
      list.appendChild(li);
    });
    label();
  }
  function setActive(i){
    const items = list.children;
    if(!items.length) return;
    active = Math.max(0, Math.min(items.length-1, i));
    Array.from(items).forEach((li,k)=>li.classList.toggle("hl", k===active));
    items[active].scrollIntoView({block:"nearest"});
  }
  function open(){
    build();
    list.hidden = false; btn.setAttribute("aria-expanded","true"); wrap.classList.add("open");
    setActive(sel.selectedIndex);
    // ouvre vers le haut s'il n'y a pas la place en dessous
    wrap.classList.remove("up");
    const r = btn.getBoundingClientRect();
    if(window.innerHeight - r.bottom < Math.min(280, list.scrollHeight) && r.top > window.innerHeight - r.bottom) wrap.classList.add("up");
  }
  function close(){ list.hidden = true; btn.setAttribute("aria-expanded","false"); wrap.classList.remove("open"); }
  function choose(i){
    if(sel.selectedIndex !== i){
      sel.selectedIndex = i;
      sel.dispatchEvent(new Event("change", {bubbles:true}));
    }
    label(); close(); btn.focus();
  }
  btn.addEventListener("click", () => list.hidden ? open() : close());
  btn.addEventListener("keydown", e => {
    if(list.hidden){
      if(["ArrowDown","ArrowUp","Enter"," "].includes(e.key)){ e.preventDefault(); open(); }
      return;
    }
    if(e.key === "ArrowDown"){ e.preventDefault(); setActive(active+1); }
    else if(e.key === "ArrowUp"){ e.preventDefault(); setActive(active-1); }
    else if(e.key === "Home"){ e.preventDefault(); setActive(0); }
    else if(e.key === "End"){ e.preventDefault(); setActive(list.children.length-1); }
    else if(e.key === "Enter" || e.key === " "){ e.preventDefault(); choose(active); }
    else if(e.key === "Escape" || e.key === "Tab"){ close(); }
  });
  document.addEventListener("click", e => { if(!wrap.contains(e.target)) close(); });
  new MutationObserver(build).observe(sel, {childList:true});
  sel._dd = {build, label};
  build();
}
function init(){ document.querySelectorAll("select.sel").forEach(enhance); }
window.QDD = {
  enhance,
  sync(sel){ if(sel && sel._dd){ sel._dd.build(); } else if(sel){ enhance(sel); } }
};
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
