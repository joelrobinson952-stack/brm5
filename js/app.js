(()=> {
  const missions=window.NYC_MISSIONS||[], raids=window.NYC_RAIDS||[];
  const byId=new Map(missions.map(m=>[m.id,m]));
  const raidById=new Map(raids.map(r=>[r.id,r]));
  const $=id=>document.getElementById(id);
  if(!missions.length){$("tree").innerHTML='<p class="load-error">Mission data did not load. Refresh the page.</p>';return}
  let selected=missions[0].id;
  let progress={};try{progress=JSON.parse(localStorage.getItem("brm5-nyc-progress")||"{}")}catch{}
  let filters={q:"",group:"",difficulty:"",status:""};
  const groups=[...new Set(missions.map(m=>m.group))];
  groups.forEach(g=>{const o=document.createElement("option");o.value=g;o.textContent=g;$("groupFilter").append(o)});
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const isDone=id=>!!progress[id];
  const isUnlocked=m=>(m.pre||[]).every(id=>byId.has(id)?isDone(id):raidById.has(id)?isDone(id):!!progress[id]);
  const state=m=>isDone(m.id)?"done":isUnlocked(m)?"available":"locked";
  const save=()=>localStorage.setItem("brm5-nyc-progress",JSON.stringify(progress));
  const allItems=()=>[...missions,...raids.map(r=>({...r,raid:true,group:"Raid gates",difficulty:"Raid",pre:[]}))];
  function updateStats(){const n=missions.filter(m=>isDone(m.id)).length;$("total").textContent=missions.length;$("completed").textContent=n;$("percent").textContent=Math.round(n/missions.length*100)+"%"}
  function matches(m){
    const q=filters.q.toLowerCase();
    return (!q||[m.name,m.giver,m.group,m.desc,...(m.items||[])].join(" ").toLowerCase().includes(q)) &&
      (!filters.group||m.group===filters.group) &&
      (!filters.difficulty||m.difficulty===filters.difficulty) &&
      (!filters.status||(filters.status==="seasonal"?!!m.seasonal:filters.status==="locked"?state(m)==="locked":filters.status==="available"?state(m)==="available":filters.status==="done"?isDone(m.id):true));
  }
  function renderTree(){
    const visible=missions.filter(matches);
    const usedRaids=raids.filter(r=>visible.some(m=>(m.pre||[]).includes(r.id)));
    $("shown").textContent=visible.length+" of "+missions.length+" missions";
    const tree=$("tree");tree.innerHTML="";tree.className="tree flowchart";
    const lanes=[...groups.filter(g=>visible.some(m=>m.group===g))];
    if(usedRaids.length)lanes.unshift("Raid gates");
    lanes.forEach((group,gi)=>{
      const lane=document.createElement("section");lane.className="lane";lane.dataset.group=group;
      const heading=document.createElement("h3");heading.innerHTML='<span class="lane-index">'+String(gi+1).padStart(2,"0")+'</span>'+esc(group);lane.append(heading);
      const list=group==="Raid gates"?usedRaids:visible.filter(m=>m.group===group);
      list.forEach(m=>{
        const raid=group==="Raid gates",b=document.createElement("button");
        const st=raid?(isDone(m.id)?"done":"available"):state(m);
        b.type="button";b.className="node "+(raid?"raid":m.difficulty.toLowerCase())+(m.seasonal?" season":"")+(st==="done"?" done":"")+(st==="locked"?" locked":"")+(selected===m.id?" selected":"");
        b.dataset.node=m.id;b.setAttribute("aria-pressed",selected===m.id?"true":"false");
        const prerequisites=raid?[]:(m.pre||[]).map(id=>byId.get(id)?.name||raidById.get(id)?.name||id);
        b.innerHTML='<span class="node-top"><span class="nname">'+(raid?"⚑ ":"")+esc(m.name)+'</span><span class="node-check">'+(st==="done"?"✓":st==="locked"?"🔒":"")+'</span></span>'+
          '<span class="meta"><i class="dot"></i>'+esc(raid?"RAID REQUIREMENT":m.difficulty.toUpperCase())+(m.seasonal?' <span class="season-mark">❄ SEASONAL</span>':'')+'</span>'+
          (!raid&&prerequisites.length?'<span class="requires"><b>ALSO NEEDS</b> '+prerequisites.map(esc).join(" + ")+'</span>':'');
        b.addEventListener("click",()=>{selected=m.id;renderTree();renderDetail();bumpSelection()});
        lane.append(b);
      });
      tree.append(lane);
    });
    requestAnimationFrame(drawEdges);
  }
  function drawEdges(){
    const tree=$("tree");tree.querySelector(".edges")?.remove();
    const w=tree.scrollWidth,h=tree.scrollHeight,ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");svg.classList.add("edges");svg.setAttribute("width",w);svg.setAttribute("height",h);svg.setAttribute("viewBox",`0 0 ${w} ${h}`);
    const defs=document.createElementNS(ns,"defs");defs.innerHTML='<marker id="flow-arrow" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#aab98a"/></marker>';svg.append(defs);
    const root=tree.getBoundingClientRect();
    missions.forEach(m=>{
      const target=tree.querySelector('[data-node="'+m.id+'"]');if(!target)return;
      (m.pre||[]).forEach(pid=>{
        const source=tree.querySelector('[data-node="'+pid+'"]');if(!source)return;
        const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
        const x1=a.right-root.left,y1=a.top-root.top+a.height/2,x2=b.left-root.left,y2=b.top-root.top+b.height/2;
        const bend=Math.max(38,(x2-x1)*.48);
        const p=document.createElementNS(ns,"path");
        p.setAttribute("d",`M ${x1} ${y1} C ${x1+bend} ${y1}, ${x2-bend} ${y2}, ${x2-7} ${y2}`);
        p.setAttribute("class","edge"+(isDone(pid)?" edge-done":""));p.setAttribute("marker-end","url(#flow-arrow)");svg.append(p);
      });
    });
    tree.prepend(svg);
  }
  function renderDetail(){
    const m=byId.get(selected),raid=raidById.get(selected);
    if(raid){const done=isDone(raid.id);$("detail").innerHTML='<div class="dhead"><div class="tag">RAID REQUIREMENT</div><h2>'+esc(raid.name)+'</h2><div class="pills"><span class="pill raid-pill">RAID GATE</span><span class="pill">'+(done?"COMPLETED":"REQUIRED")+'</span></div></div><div class="dcontent"><section><h4>Why it matters</h4><p>'+esc(raid.desc)+'</p></section><section><h4>What this unlocks</h4><div class="chips">'+missions.filter(x=>(x.pre||[]).includes(raid.id)).map(x=>'<button class="chip link" data-go="'+esc(x.id)+'">'+esc(x.name)+'</button>').join("")+'</div></section><button class="complete '+(done?"isdone":"")+'" id="toggleDone">'+(done?"✓ RAID MARKED COMPLETE · UNDO":"Mark raid requirement complete")+'</button></div>';bindDetail();return}
    if(!m)return;
    const req=(m.pre||[]).map(id=>byId.get(id)||raidById.get(id)||{id,name:id});
    const next=missions.filter(x=>(x.pre||[]).includes(m.id)),st=state(m);
    $("detail").innerHTML='<div class="dhead"><div class="tag">'+esc(m.group)+(m.seasonal?' · ❄ SEASONAL':'')+'</div><h2>'+esc(m.name)+'</h2><div class="pills"><span class="pill '+m.difficulty.toLowerCase()+'">'+esc(m.difficulty.toUpperCase())+'</span><span class="pill">'+st.toUpperCase()+'</span></div></div><div class="dcontent"><section><h4>Mission briefing</h4><p>'+esc(m.desc)+'</p></section><section><h4>Quest giver</h4><p>'+esc(m.giver||"Not listed")+'</p></section><section><h4>Rewards</h4><div class="rewardgrid"><div class="reward"><b>'+Number(m.credits||0).toLocaleString()+'</b><span>Credits</span></div><div class="reward"><b>'+Number(m.xp||0).toLocaleString()+'</b><span>EXP</span></div><div class="reward"><b>'+Number(m.tokens||0)+'</b><span>Tokens</span></div></div>'+(m.items?.length?'<p class="items"><b>Items:</b> '+m.items.map(esc).join(", ")+'</p>':'')+'</section><section><h4>What you need before</h4><div class="chips">'+(req.length?req.map(r=>'<button class="chip link" data-go="'+esc(r.id)+'">'+(isDone(r.id)?"✓ ":"")+esc(r.name)+(raidById.has(r.id)?" · RAID":"")+'</button>').join(""):'<span class="chip">No prerequisites · Start here</span>')+'</div></section><section><h4>Objectives</h4><ol class="objectives">'+(m.objectives||[]).map(x=>'<li>'+esc(x)+'</li>').join("")+'</ol></section><section><h4>What you unlock after</h4><div class="chips">'+(next.length?next.map(n=>'<button class="chip link" data-go="'+esc(n.id)+'">'+esc(n.name)+'</button>').join(""):'<span class="chip">No listed follow-up missions</span>')+'</div></section>'+(m.notes?'<section><h4>Field notes</h4><p>'+esc(m.notes)+'</p></section>':'')+'<button class="complete '+(isDone(m.id)?"isdone":"")+'" id="toggleDone">'+(isDone(m.id)?"✓ MISSION COMPLETED · UNDO":"Mark mission completed")+'</button></div>';
    bindDetail();
  }
  function bindDetail(){
    $("detail").querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{selected=b.dataset.go;renderTree();renderDetail();bumpSelection()});
    $("toggleDone").onclick=()=>{progress[selected]=!isDone(selected);if(!progress[selected])delete progress[selected];save();updateStats();renderTree();renderDetail();toast(progress[selected]?"Progress saved":"Completion undone")};
  }
  function bumpSelection(){const panel=$("detail");panel.classList.remove("detail-pop");void panel.offsetWidth;panel.classList.add("detail-pop")}
  function toast(s){const t=$("toast");t.textContent=s;t.classList.add("show");clearTimeout(window._brmToast);window._brmToast=setTimeout(()=>t.classList.remove("show"),1700)}
  ["search","groupFilter","difficultyFilter","statusFilter"].forEach(id=>$(id).addEventListener(id==="search"?"input":"change",e=>{filters[id==="search"?"q":id==="groupFilter"?"group":id==="difficultyFilter"?"difficulty":"status"]=e.target.value;renderTree()}));
  $("reset").onclick=()=>{if(confirm("Clear all locally saved NYC mission progress?")){progress={};localStorage.removeItem("brm5-nyc-progress");updateStats();renderTree();renderDetail();toast("Progress reset")}};
  $("expand").onclick=()=>{filters={q:"",group:"",difficulty:"",status:""};$("search").value=$("groupFilter").value=$("difficultyFilter").value=$("statusFilter").value="";renderTree();toast("All storylines shown")};
  $("fit").onclick=()=>{$("mapbody").scrollTo({left:0,top:0,behavior:"smooth"});toast("Map reset")};
  window.addEventListener("resize",()=>requestAnimationFrame(drawEdges));
  updateStats();renderTree();renderDetail();
})();