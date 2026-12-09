// Book of battlefields and match HUD. Game time, aiming and spell ownership live in the controller.
(() => {
  const byId = id => document.getElementById('duo-' + id);
  const menuView = byId('menu');
  const hud = byId('hud');
  const cards = byId('maps');
  const feature = byId('art');
  const preview = byId('preview');
  const previewStatus = byId('preview-status');
  const viewActions = preview.querySelector('.duo-view-actions');
  const landmarkLabel = byId('landmark');
  const previewRetry = byId('preview-retry');
  const motionToggle = byId('motion-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let motionEnabled = !reducedMotion.matches;
  let previewFrame = null;
  let previewMap = null;
  let pendingFrame = 0;
  let captureTimer = 0;
  let draftBackdrop = null;
  const modal = byId('modal');
  const feedback = byId('notice');
  const roster = byId('roster');
  const skillbook = byId('skills');
  const commandDock = byId('dock');
  const help = byId('help');
  const cancel = byId('aim-cancel');
  const heroOrder = ['lux','ashe','lee','yasuo','riven','zed'];
  const slots = ['Q','W','E','R'];
  const recommendedTeam = ['lux','ashe','lee'];
  const teamRoles = {
    lux:'远程禁锢 · 贯穿光束', ashe:'群体减速 · 冰箭冻结', lee:'突进保护 · 飞踢击飞',
    yasuo:'风墙拦截 · 追斩浮空', riven:'三段挥斩 · 震晕击飞', zed:'分身换位 · 标记刺杀'
  };
  const draft = byId('team');
  const draftGrid = byId('picks');
  const deploy = byId('deploy');
  const mapFeature = byId('map-feature');
  const mapShelf = byId('map-shelf');
  let draftTeam = [];
  const heroNodes = new Map();
  const spells = new Map();
  const wave = byId('wave');
  const life = byId('life');
  const gold = byId('gold');
  const kills = byId('kills');
  const tier = byId('tier');
  const pause = byId('pause');
  const resume = byId('continue');
  const restart = byId('restart');
  const back = byId('back');
  const summaries = {
    A:'沿码头雪路的回弯布防。',
    B:'瞄准桥头蓝色标记，拉克丝接艾希冰箭。',
    C:'守住熔炉内圈，迎面截击先头部队。',
    D:'守住日轮下的弯道，拦截近身敌军。',
    E:'在星渠桥头封住通往内圈的退路。'
  };
  let selected = null;
  let handlers = {};
  let timer = 0;
  let inspectedHero = null;
  let lastCommander = null;
  let aimSlot = null;
  let currentState = null;
  let isPaused = false;
  let hasEnded = false;

  function write(node, value) {
    const next = String(value);
    if (node.textContent !== next) node.textContent = next;
  }
  function artFor(id) {
    return window.duoArtwork?.[id] || 'assets/' + id + '.webp';
  }
  function sendPreview(type,options={}) {
    previewFrame?.contentWindow?.postMessage({channel:'duo-preview',type,map:previewMap,...options},'*');
  }
  function sizeMapView() {
    if (menuView.hidden || menuView.dataset.step !== 'map') return;
    const bounds = preview.getBoundingClientRect();
    const shelf = mapShelf.getBoundingClientRect();
    const header = menuView.querySelector('.duo-top').getBoundingClientRect();
    menuView.style.setProperty('--tray-h',Math.ceil(shelf.height) + 'px');
    sendPreview('insets',{top: header.bottom - bounds.top + 5,bottom: bounds.bottom - shelf.top + 5});
  }
  const menuSizer = new ResizeObserver(sizeMapView);
  menuSizer.observe(mapShelf);
  menuSizer.observe(menuView.querySelector('.duo-top'));
  menuSizer.observe(preview);
  function closePreview() {
    clearTimeout(pendingFrame);
    clearTimeout(captureTimer);captureTimer = 0;
    if (previewFrame) {
      sendPreview('dispose');
      previewFrame.remove();
      previewFrame = null;
    }
    previewMap = null;
    preview.dataset.state = 'idle';
    viewActions.hidden = true;
    previewRetry.hidden = true;
    landmarkLabel.textContent = '';
  }
  function openPreview(spec) {
    closePreview();
    previewMap = spec.id;
    preview.dataset.state = 'loading';
    write(previewStatus,'正在布置' + spec.name + '…');
    // Keep the poster responsive when the player cycles through several cards quickly.
    pendingFrame = setTimeout(() => {
      const address = new URL(location.href);
      address.searchParams.set('view',spec.id);
      address.hash = new URLSearchParams({'live-preview':spec.id,'motion':motionEnabled?'1':'0'}).toString();
      const frame = document.createElement('iframe');
      frame.id = 'duo-live-frame';
      frame.title = spec.name + ' · 三维战场，可拖动旋转和点选地标';
      frame.src = address.href;
      previewFrame = frame;
      preview.insertBefore(frame,preview.querySelector('.duo-view-bar'));
    },60);
  }
  function refreshMapMotion() {
    const showing = !menuView.hidden && menuView.dataset.step === 'map';
    motionToggle.hidden = !showing;
    motionToggle.setAttribute('aria-pressed',String(motionEnabled));
    write(motionToggle.querySelector('span'),motionEnabled ? '暂停动效' : '开启动效');
    motionToggle.querySelector('use').setAttribute('href',motionEnabled?'#duo-pauseicon':'#duo-playicon');
    if (!showing || !selected) { closePreview(); return; }
    if (previewMap !== selected.id) openPreview(selected);
    else sendPreview('motion',{enabled:motionEnabled && !document.hidden});
  }
  window.addEventListener('message',event=>{
    const m = event.data;
    if (!previewFrame || event.source !== previewFrame.contentWindow ||
        !m || m.channel !== 'duo-preview' || m.map !== previewMap) return;
    switch (m.type) {
      case 'ready':
        preview.dataset.state = 'ready';
        sizeMapView();
        viewActions.hidden = false;
        write(previewStatus,matchMedia('(pointer:coarse)').matches?'滑动旋转 · 点选地标':'拖动旋转 · 滚轮缩放 · 点选地标');
        sendPreview('motion',{enabled:motionEnabled && !document.hidden});
        break;
      case 'picked':
        write(landmarkLabel,m.name||'');
        break;
      case 'backdrop':
        if (captureTimer && typeof m.image === 'string' && m.image.startsWith('data:image/jpeg;base64,')) {
          draftBackdrop = {map:m.map,image:m.image};
          setMenuStep(true,true);
        }
        break;
      case 'thumbnail': {
        const img = cards.querySelector('[data-map="'+previewMap+'"] img');
        if (img && typeof m.image === 'string' && m.image.startsWith('data:image/jpeg;base64,')) img.src = m.image;
        break;
      }
      case 'error':
        preview.dataset.state = 'error';
        viewActions.hidden = true;
        write(previewStatus,'三维预览暂时无法载入');
        previewRetry.hidden = false;
        break;
    }
  });
  byId('zoom-out').onclick = () => sendPreview('zoom',{delta:-1});
  byId('zoom-in').onclick = () => sendPreview('zoom',{delta:1});
  byId('view-reset').onclick = () => sendPreview('reset');
  byId('landmark-next').onclick = () => sendPreview('landmark-next');
  previewRetry.onclick = () => { if (selected) openPreview(selected); };
  motionToggle.onclick = () => { motionEnabled = !motionEnabled; refreshMapMotion(); };
  reducedMotion.addEventListener('change',e => { motionEnabled = !e.matches; refreshMapMotion(); });
  document.addEventListener('visibilitychange',refreshMapMotion);
  window.addEventListener('pagehide',closePreview);
  window.addEventListener('pageshow',e=>{ if(e.persisted) refreshMapMotion(); });
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#duo-' + name);
    svg.append(use);
    return svg;
  }
  function element(tag, className, content) {
    const el = document.createElement(tag);
    el.className = className;
    if (content) el.textContent = content;
    return el;
  }
  function heroCatalog() {
    return window.DUO_CHAMPIONS;
  }
  function renderMenuRoster() {
    const heroes = heroCatalog();
    const summary = byId('menu-roster');
    summary.hidden = draftTeam.length === 0;
    summary.replaceChildren(...draftTeam.map(id => {
      const hero = heroes[id];
      const item = element('span','duo-ally');
      item.style.setProperty('--hero-color',hero.color);
      item.append(icon(id),hero.name);
      return item;
    }));
  }
  function validTeam(team) {
    if (!Array.isArray(team)) return [];
    return [...new Set(team.filter(id => heroOrder.includes(id)))].slice(0,3);
  }
  function makeDraftPick(id) {
    const hero = heroCatalog()[id];
    const button = element('button','duo-pick cw-button');
    button.type = 'button';
    button.dataset.pick = id;
    button.style.setProperty('--hero-color',hero.color);
    button.setAttribute('aria-label',hero.name + '，' + teamRoles[id]);
    const mark = icon(id);
    mark.classList.add('duo-pick-mark');
    const check = element('span','duo-pick-state');
    button.title = hero.title + ' · ' + teamRoles[id];
    button.append(mark,element('b','',hero.name),check);
    const describe = () => write(byId('team-tip'),hero.name + ' · ' + teamRoles[id]);
    button.addEventListener('pointerenter',describe);
    button.addEventListener('focus',describe);
    button.addEventListener('pointerleave',draftHint);
    button.addEventListener('blur',draftHint);
    button.onclick = () => {
      const chosen = draftTeam.indexOf(id);
      if (chosen >= 0) draftTeam.splice(chosen,1);
      else if (draftTeam.length < 3) draftTeam.push(id);
      refreshDraft();
    };
    return button;
  }
  function draftHint() {
    const count = draftTeam.length;
    write(byId('team-tip'),count === 3 ? '点击已选英雄可换人。' : '还需选择 ' + (3 - count) + ' 位英雄。');
  }
  function refreshDraft() {
    const full = draftTeam.length === 3;
    const first = draftTeam[0];
    for (const button of draftGrid.children) {
      const id = button.dataset.pick;
      const included = draftTeam.includes(id);
      button.setAttribute('aria-pressed',String(included));
      button.disabled = full && !included;
      write(button.querySelector('.duo-pick-state'),included ? draftTeam.indexOf(id)+1 : '');
    }
    const lead = first ? ' · 首发手控 ' + heroCatalog()[first].name : '';
    write(byId('team-count'),'已选 ' + draftTeam.length + ' / 3' + lead);
    draftHint();
    deploy.disabled = !full;
    renderMenuRoster();
  }
  function setMenuStep(teamStep, focus = false) {
    draft.hidden = !teamStep;
    mapFeature.hidden = teamStep;
    mapShelf.hidden = teamStep;
    menuView.dataset.step = teamStep ? 'team' : 'map';
    refreshMapMotion();
    write(byId('step'),teamStep ? '选择英雄' : '选择战场');
    menuView.scrollTop = 0;
    if (teamStep) {
      byId('location-art').src = draftBackdrop?.map === selected.id ? draftBackdrop.image : artFor(selected.id);
      refreshDraft();
      if (focus) byId('draft-title').focus({preventScroll:true});
    } else if (focus) {
      byId('start').focus({preventScroll:true});
    }
  }
  function makeHeroButton(id) {
    const auto = id === 'auto';
    const data = auto ? {name:'全队自动'} : heroCatalog()[id];
    const button = element('button','duo-hero cw-button');
    button.type = 'button';
    button.dataset.hero = id;
    if (!auto) button.style.setProperty('--hero-color',data.color);
    button.setAttribute('aria-label',auto ? '全队自动' : '接管' + data.name);
    button.title = auto ? '交还指挥，所有英雄自动迎战' : data.title + ' · ' + data.name;
    const meta = element('span','duo-hero-meta');
    const name = element('b','',data.name);
    const mode = element('span','duo-mode');
    meta.append(name,mode);
    const vitality = auto ? element('span','duo-vitality') : null;
    if (vitality) meta.append(vitality);
    const mark = icon(auto ? 'helm' : id);
    button.append(mark,meta);
    button.onclick = () => handlers.onSelect(auto ? (currentState?.selected ? null : lastCommander) : id);
    heroNodes.set(id,{button,mode,name,vitality,mark:mark.querySelector('use')});
    return button;
  }
  function makeSkill(slot) {
    const card = element('div','duo-ability');
    const use = element('button','duo-use cw-button');
    use.type = 'button';
    use.dataset.skill = slot;
    const key = element('kbd','',slot);
    const name = element('b','');
    const readiness = element('span','duo-skill-state');
    const effect = element('span','duo-effect cw-plate');
    effect.id = 'duo-skill-description-' + slot;
    use.setAttribute('aria-describedby',effect.id);
    use.append(key,name,readiness);
    use.onclick = () => handlers.onSkill(slot);
    const buy = element('button','duo-buy cw-button');
    buy.type = 'button';
    buy.dataset.upgrade = slot;
    const level = element('span','duo-level');
    const price = element('span','duo-price');
    buy.append(icon('upgrade'),level,icon('coin'),price);
    buy.onclick = () => handlers.onUpgrade(slot);
    card.append(use,buy,effect);
    spells.set(slot,{use,name,readiness,effect,buy,level,price});
    return card;
  }
  function updateHelp() {
    const chosen = currentState?.selected;
    const touch = window.matchMedia('(pointer:coarse)').matches;
    commandDock.dataset.aiming = String(Boolean(aimSlot && chosen));
    cancel.hidden = !aimSlot || !chosen;
    if (aimSlot && chosen) {
      const ability = heroCatalog()[chosen].skills[aimSlot];
      write(help, ability.name + ' · ' + ability.desc + ' 点战场施放');
    } else if (touch) {
      write(help, chosen ? '点地移动，点敌追击 · 点技能后瞄准' : '点任一英雄接管');
    } else if (chosen) {
      write(help,'右键移动 / 追击　QWER 施法　Ctrl + 技能键升级');
    } else {
      write(help,'三位英雄自动迎战 · 左键点英雄接管');
    }
    for (const [slot,spell] of spells) spell.use.setAttribute('aria-pressed',String(slot === aimSlot));
  }
  function aiming(slot) {
    aimSlot = slots.includes(slot) ? slot : null;
    updateHelp();
  }
  function selectScene(spec) {
    selected = spec;
    const intro = summaries[spec.id];
    feature.src = artFor(spec.id);
    feature.alt = spec.name + '微缩战场全景';
    write(byId('location-name'), spec.name);
    write(byId('pitch'), intro);
    byId('recommended').hidden = spec.id !== 'B';
    for (const card of cards.children) card.setAttribute('aria-pressed', String(card.dataset.map === spec.id));
    if (menuView.dataset.step === 'map') refreshMapMotion();
  }
  function makeCard(spec) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'duo-map cw-button';
    card.dataset.map = spec.id;
    card.style.setProperty('--card-accent', spec.accent);
    card.setAttribute('aria-label', spec.name + (spec.id === 'B' ? '，推荐首战' : ''));
    const image = new Image();
    image.src = artFor(spec.id);
    image.alt = '';
    image.draggable = false;
    const name = document.createElement('span');
    name.className = 'duo-map-name';
    const letter = document.createElement('span');
    letter.className = 'duo-map-id';
    letter.textContent = spec.id;
    name.textContent = spec.name;
    const check = document.createElement('span');
    check.className = 'duo-map-check';
    check.append(icon('checked'));
    card.append(image,letter,name,check);
    card.addEventListener('click', () => selectScene(spec));
    return card;
  }
  function clearNotice() {
    window.clearTimeout(timer);
    feedback.hidden = true;
    feedback.textContent = '';
  }
  function menu(scenes, onStart, options = {}) {
    clearNotice();
    hud.hidden = true;
    modal.hidden = true;
    menuView.hidden = false;
    menuView.inert = false;
    menuView.scrollTop = 0;
    draftTeam = validTeam(options.team);
    draftGrid.replaceChildren(...heroOrder.map(makeDraftPick));
    cards.replaceChildren(...scenes.map(makeCard));
    selectScene(scenes.find(s => s.id === options.mapId) || scenes.find(s => s.id === 'B') || scenes[0]);
    refreshDraft();
    byId('start').onclick = () => {
      if (captureTimer) return;
      draftBackdrop = null;
      if (preview.dataset.state !== 'ready') { setMenuStep(true,true); return; }
      // Preserve the chosen viewpoint as the draft backdrop, then release the live renderer.
      captureTimer = setTimeout(() => setMenuStep(true,true),450);
      sendPreview('capture');
    };
    byId('change-map').onclick = () => setMenuStep(false,true);
    byId('recommend-team').onclick = () => {
      draftTeam = [...recommendedTeam];
      refreshDraft();
    };
    deploy.onclick = () => { if (draftTeam.length === 3) onStart(selected,[...draftTeam]); };
    setMenuStep(options.step === 'team');
  }
  function play(spec, actions, team) {
    handlers = actions;
    isPaused = false;
    hasEnded = false;
    inspectedHero = null;
    lastCommander = team[0];
    aimSlot = null;
    currentState = null;
    heroNodes.clear();
    spells.clear();
    roster.replaceChildren(...['auto',...validTeam(team)].map(makeHeroButton));
    skillbook.replaceChildren(...slots.map(makeSkill));
    skillbook.hidden = true;
    cancel.onclick = () => {
      if (handlers.onCancelAim) handlers.onCancelAim();
      else handlers.onSkill(null);
    };
    clearNotice();
    menuView.hidden = true;
    refreshMapMotion();
    modal.hidden = true;
    hud.hidden = false;
    hud.inert = false;
    hud.style.setProperty('--tint', spec.accent);
    write(byId('arena-name'), spec.name);
    pause.onclick = () => handlers.onPause();
    resume.onclick = () => handlers.onResume();
    restart.onclick = () => handlers.onRestart();
    byId('edit-team').onclick = () => handlers.onTeam();
    back.onclick = () => handlers.onMenu();
    const current = document.activeElement;
    if (current instanceof HTMLElement && current.closest('#duo-ui')) current.blur();
    updateHelp();
  }
  function update(state) {
    currentState = state;
    write(wave, state.wave + '/' + state.totalWaves);
    wave.title = state.waveName || '';
    write(tier, state.monsterLevel);
    write(life, state.lives + '/' + state.maxLives);
    write(gold, state.gold);
    write(kills, state.kills);
    if (state.selected) lastCommander = state.selected;
    for (const [id,node] of heroNodes) {
      const isTeam = id === 'auto';
      const selected = isTeam ? !state.selected : state.selected === id;
      const manual = !isTeam && state.heroes[id].mode === 'manual';
      const label = isTeam ? (selected ? '点击接管' + heroCatalog()[lastCommander].name : '点击交给全队自动') : manual ? '手控' : '自动';
      write(node.mode,label);
      if (isTeam && node.button.getAttribute('aria-pressed') !== String(selected)) {
        write(node.name,selected ? '全队自动' : '手动指挥');
        node.mark.setAttribute('href',selected ? '#duo-helm' : '#duo-hand');
        node.button.title = selected ? '重新接管英雄' : '交还指挥，所有英雄自动迎战';
        node.button.setAttribute('aria-label',selected ? '接管' + heroCatalog()[lastCommander].name : '全队自动');
      }
      if (isTeam) {
        const unit = state.heroes[state.selected];
        node.vitality.hidden = !Number.isFinite(unit?.hp);
        if (!node.vitality.hidden) {
          const info = ['生命 '+Math.ceil(unit.hp)+'/'+unit.maxHp];
          if (unit.shieldAmount >= 1) info.push('盾 '+Math.ceil(unit.shieldAmount));
          if (unit.maxEnergy) info.push('能量 '+Math.floor(unit.energy));
          else if (unit.maxMana) info.push('法力 '+Math.floor(unit.mana));
          else if (unit.id === 'yasuo') info.push('剑意 '+Math.floor(unit.flow||0));
          write(node.vitality,info.join(' · '));
        }
      }
      const mode = manual ? 'manual' : 'auto';
      if (node.button.dataset.mode !== mode) node.button.dataset.mode = mode;
      const pressed = String(selected);
      if (node.button.getAttribute('aria-pressed') !== pressed) node.button.setAttribute('aria-pressed',pressed);
    }
    if (state.selected !== inspectedHero) {
      inspectedHero = state.selected;
      skillbook.hidden = !inspectedHero;
      aimSlot = null;
      updateHelp();
      if (inspectedHero) {
        for (const [slot,ui] of spells) {
          const ability = heroCatalog()[inspectedHero].skills[slot];
          write(ui.name,ability.name);
          write(ui.effect,ability.desc);
          ui.use.title = slot + ' · ' + ability.name + ' · ' + ability.desc;
          ui.use.setAttribute('aria-label','施放' + ability.name);
        }
      }
    }
    if (!inspectedHero) return;
    const hero = state.heroes[inspectedHero];
    for (const [slot,ui] of spells) {
      const remaining = Math.max(0,hero.cooldowns[slot]);
      const followUp = hero.recasts?.[slot] || 0;
      const canPlay = state.status === 'playing' && !isPaused;
      const cost = hero.costs[slot];
      const affordable = state.gold >= cost;
      const ability = heroCatalog()[inspectedHero].skills[slot];
      const recast = hero.recastNames?.[slot] || ability.recastName || (inspectedHero==='riven' && slot==='Q' ? '第'+((hero.wingsStage||1)+1)+'段' : '可再施放');
      const needsFocus = inspectedHero === 'ashe' && slot === 'Q' && hero.focusStacks < 4;
      const noScout = inspectedHero === 'ashe' && slot === 'E' && hero.scoutCharges < 1;
      const noMana = !followUp && ability.mana && hero.mana < ability.mana[hero.levels[slot]-1];
      let readyText = '就绪';
      if (followUp) readyText = recast;
      else if (remaining > 0) readyText = (Math.ceil(remaining * 10) / 10).toFixed(1) + '秒';
      else if (needsFocus) readyText = '专注 '+hero.focusStacks+'/4';
      else if (noScout) readyText = '鹰灵充能中';
      else if (noMana) readyText = '法力不足';
      else if (inspectedHero === 'ashe' && slot === 'E' && hero.scoutCharges != null) readyText = '鹰灵 ×'+hero.scoutCharges;
      write(ui.readiness,readyText);
      write(ui.level,hero.levels[slot] + '级');
      write(ui.price,cost || '满级');
      const buyState = cost ? (affordable ? 'ready' : 'poor') : 'max';
      if (ui.buy.dataset.state !== buyState) ui.buy.dataset.state = buyState;
      ui.use.disabled = !canPlay || needsFocus || noScout || noMana || (remaining > 0 && !followUp);
      ui.buy.disabled = !canPlay || !cost || !affordable;
      const name = heroCatalog()[inspectedHero].skills[slot].name;
      const label = cost ? '升级' + name + '，' + cost + '金币' + (affordable ? '' : '，金币不足') : name + '已满级';
      if (ui.buy.title !== label) {
        ui.buy.title = label;
        ui.buy.setAttribute('aria-label',label);
      }
    }
  }
  function notice(message, kind = '') {
    if (hud.hidden || hasEnded) return;
    window.clearTimeout(timer);
    feedback.hidden = false;
    feedback.dataset.kind = kind;
    write(feedback, message);
    const delay = kind === 'freeze' || kind === 'combo' ? 2750 : 2200;
    timer = window.setTimeout(clearNotice, delay);
  }
  function showSkillGuide() {
    const guide=byId('spell-guide'), choices=byId('guide-team'), list=byId('guide-list');
    guide.open=false;choices.replaceChildren();
    function inspect(id) {
      const champion=heroCatalog()[id];
      list.replaceChildren();
      for(const [key,name,desc] of [['被动',...champion.passive],...slots.map(s=>[s,champion.skills[s].name,champion.skills[s].desc])]){
        const term=element('dt','',key+' · '+name);
        list.append(term,element('dd','',desc));
      }
      for(const button of choices.children)button.setAttribute('aria-pressed',String(button.dataset.unit===id));
    }
    for(const id of Object.keys(currentState.heroes)){
      const button=element('button','cw-button',heroCatalog()[id].name);button.type='button';button.dataset.unit=id;
      button.onclick=()=>inspect(id);choices.append(button);
    }
    inspect(currentState.selected||Object.keys(currentState.heroes)[0]);
  }
  function showDialog(title, copy, paused) {
    write(byId('dialog-title'), title);
    write(byId('dialog-copy'), copy);
    resume.hidden = !paused;
    byId('spell-guide').hidden=!paused;
    if(paused)showSkillGuide();
    restart.classList.toggle('duo-primary',!paused);
    byId('dialog-symbol').setAttribute('href',paused?'#duo-hourglass':currentState?.status==='won'?'#duo-banner':'#duo-skull');
    hud.inert = true;
    modal.hidden = false;
    (paused ? resume : restart).focus({preventScroll:true});
  }
  function paused(value) {
    if (hasEnded) return;
    isPaused = Boolean(value);
    if (isPaused) {
      showDialog('战斗暂停', byId('arena-name').textContent + ' · 第 ' + currentState.wave + ' 波', true);
    } else {
      modal.hidden = true;
      hud.inert = false;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
  }
  function end(state) {
    hasEnded = true;
    isPaused = false;
    clearNotice();
    const won = state.status === 'won';
    const detail = '守至第 ' + state.wave + ' 波 · 击退 ' + state.kills + ' 名敌军';
    showDialog(won ? '防守成功' : '防线失守', detail, false);
  }
  // Trap keyboard focus in pause/result dialogs while mouse and touch stay on the game field.
  modal.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const first = resume.hidden ? restart : resume;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      back.focus();
    } else if (!e.shiftKey && document.activeElement === back) {
      e.preventDefault();
      first.focus();
    }
  });
  window.DuoUI = {menu, play, update, notice, end, paused, aiming};
})();
