/* Original interface symbols for Void Striker. */
const VS_ICONS = {
  settings:'<path d="M12 2l2 3 3-.5 1 3 3 1.5-1 3 1 3-3 1.5-1 3-3-.5-2 3-2-3-3 .5-1-3L3 15l1-3-1-3 3-1.5 1-3 3 .5z"/><circle cx="12" cy="12" r="3.5"/>',
  play:'<path d="M7 4l14 8-14 8z"/><path d="M10 8l7 4-7 4z" class="icon-core"/>',
  levels:'<path d="M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/><path d="M9 8l3-2 3 2-3 2z" class="icon-core"/>',
  hangar:'<path d="M12 2l4 8 6 7-7-2-3 5-3-5-7 2 6-7z"/><path d="M12 6l2 7-2 2-2-2z" class="icon-core"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-3c0-5 16-5 16 0v3z"/><path d="M9 8h6" class="icon-core"/>',
  logout:'<path d="M10 4H4v16h6M8 12h13m-5-5 5 5-5 5"/>',
  back:'<path d="M15 4l-8 8 8 8M8 12h12"/>',
  cash:'<ellipse cx="12" cy="7" rx="8" ry="4"/><path d="M4 7v5c0 5 16 5 16 0V7M4 12v5c0 5 16 5 16 0v-5"/><path d="M10 7h4" class="icon-core"/>',
  upgrade:'<path d="M4 13l8-9 8 9h-5v7H9v-7z"/><path d="M8 12l4-5 4 5" class="icon-core"/>',
  pause:'<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  success:'<path d="M12 2l9 5v9l-9 6-9-6V7z"/><path d="M7 12l3 3 7-7" class="icon-core"/>',
  failure:'<path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z"/><path d="M8 8l8 8m0-8-8 8" class="icon-core"/>',
  burst:'<path d="M13 2L4 14h7l-1 8 10-13h-7z"/>',
  attack:'<circle cx="12" cy="12" r="7"/><path d="M12 1v7m0 8v7M1 12h7m8 0h7"/><circle cx="12" cy="12" r="2" class="icon-core"/>',
  shield:'<path d="M12 2l9 4v7c0 5-5 8-9 10-4-2-9-5-9-10V6z"/><path d="M7 12l4 4 6-8" class="icon-core"/>',
  damage:'<path d="M12 2l2 6 6-3-3 6 5 2-6 2 2 6-6-4-6 4 2-6-6-2 5-2-3-6 6 3z"/>',
  rate:'<circle cx="12" cy="12" r="8"/><path d="M12 6v6l5 3M8 2h8"/>',
  armor:'<path d="M12 2l9 4-2 10-7 6-7-6L3 6z"/><path d="M12 6v12M7 10h10" class="icon-core"/>',
  speed:'<path d="M3 17l4-10h4l-4 10zM10 17l4-10h4l-4 10zM17 17l4-10"/>',
  sound:'<path d="M3 9h5l5-5v16l-5-5H3zM16 8q5 4 0 8m3-11q8 7 0 14"/>',
  vibration:'<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M5 6l-2 3 2 3-2 3 2 3m14-12 2 3-2 3 2 3-2 3"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3M12 14v3"/>',
  reset:'<path d="M4 10a8 8 0 111 7M4 4v6h6"/>'
};
Object.assign(VS_ICONS,{
  login:'<path d="M13 3h8v18h-8M2 12h14m-5-5 5 5-5 5"/>',
  register:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3q1-6 9-6m7 1v8m-4-4h8"/>',
  launch:'<path d="M12 2l6 12-6-3-6 3zM8 16l4 6 4-6"/>',
  next:'<path d="M3 5l9 7-9 7m9-14 9 7-9 7"/>',
  retry:'<path d="M20 9a8 8 0 10-1 9M20 3v6h-6"/>',
  mission:'<path d="M6 3h12v18H6zM9 7h6m-6 4h6m-6 4h4"/>',
  resetData:'<path d="M4 7h16m-13 0 1 14h8l1-14M9 7V3h6v4m-4 4v6m3-6v6"/>'
});
const VS_ICON_CLASSES={'fa-cog':'settings','fa-play':'play','fa-trophy':'success','fa-layer-group':'levels','fa-rocket':'hangar','fa-user':'profile','fa-sign-out-alt':'logout','fa-chevron-left':'back','fa-coins':'cash','fa-pause':'pause','fa-check-circle':'success','fa-times-circle':'failure'};
function vsIcon(name){
  return `<svg class="vs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VS_ICONS[name]||''}</svg>`;
}
function decorateIcons(root=document){
  root.querySelectorAll('[data-vs-icon]').forEach(el=>{
    el.innerHTML=vsIcon(el.dataset.vsIcon);
    el.classList.add('vs-icon-wrap');
  });
  root.querySelectorAll('i').forEach(el=>{
    const key=Object.keys(VS_ICON_CLASSES).find(c=>el.classList.contains(c));
    if(!key)return;
    el.classList.remove('fas',key);
    el.classList.add('vs-icon-wrap');
    el.innerHTML=vsIcon(VS_ICON_CLASSES[key]);
    el.setAttribute('aria-hidden','true');
  });
  const buttons={
    'btn-login-email':'login','btn-register':'register','btn-start-stage':'launch',
    'btn-open-upgrades':'upgrade','btn-next-stage':'next','btn-retry':'retry',
    'btn-resume':'play','btn-quit-stage':'logout','btn-complete-levels':'levels',
    'btn-fail-levels':'levels','btn-reset-data':'resetData'
  };
  for(const [id,name] of Object.entries(buttons)){
    const el=root.querySelector('#'+id);
    if(el&&!el.querySelector('.vs-icon'))el.insertAdjacentHTML('afterbegin',vsIcon(name)+' ');
  }
}
document.addEventListener('DOMContentLoaded',()=>decorateIcons());
