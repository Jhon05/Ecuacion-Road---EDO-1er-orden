(function(){
  'use strict';

  const $=selector=>document.querySelector(selector);
  const $$=selector=>Array.from(document.querySelectorAll(selector));
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const TAU=Math.PI*2;

  const CONFIG={
    questionsPerWorld:25,
    hullMax:5,
    passScore:3,
    maxIntegrity:5,
    dataSpawnMin:620,
    dataSpawnMax:1050,
    maxQuestionAsteroids:8,
    hazardSpawnMin:340,
    hazardSpawnMax:560,
    maxHazards:24,
    maxActiveAstros:3,
    turboPitsPerLap:10,
    anomalySpawnMin:2500,
    anomalySpawnMax:4700,
    fireCooldown:190,
    fieldSpeed:1.12,
    worldBossBaseHp:13,
    finalBossHp:[18,22,26,30]
  };

  const els={
    boot:$('#bootScreen'),game:$('#gameScreen'),bootCanvas:$('#bootCanvas'),canvas:$('#gameCanvas'),mini:$('#miniCanvas'),
    name:$('#studentName'),launch:$('#launchBtn'),how:$('#howBtn'),chooseTopics:$('#chooseTopicsBtn'),selectedTopics:$('#selectedTopicsCompact'),
    chooseCar:$('#chooseCarBtn'),selectedCar:$('#selectedCarCompact'),bootCarPreview:$('#bootCarPreview'),showcaseCarName:$('#showcaseCarName'),
    worldLabel:$('#worldLabel'),worldLadder:$('#worldLadder'),hullBars:$('#hullBars'),hullText:$('#hullText'),score:$('#scoreText'),integrity:$('#integrityText'),sound:$('#soundBtn'),helpHud:$('#helpHudBtn'),
    phaseTag:$('#phaseTag'),sectorCounter:$('#sectorCounter'),missionTitle:$('#missionTitle'),missionTarget:$('#missionTarget'),routeFill:$('#routeFill'),
    questionProgressText:$('#questionProgressText'),objectCountText:$('#objectCountText'),enemyCountText:$('#enemyCountText'),streakText:$('#streakText'),
    eventChip:$('#eventChip'),bossHud:$('#bossHud'),bossPhase:$('#bossPhaseText'),bossName:$('#bossNameText'),bossHealthFill:$('#bossHealthFill'),bossHealthText:$('#bossHealthText'),
    anomalyCompass:$('#anomalyCompass'),compassArrow:$('#compassArrow'),anomalyName:$('#anomalyName'),anomalyDistance:$('#anomalyDistance'),
    combatPrompt:$('#combatPrompt'),cooldownFill:$('#cooldownFill'),scoreFloatLayer:$('#scoreFloatLayer'),fire:$('#fireBtn'),teacher:$('#teacherBtn'),pause:$('#pauseBtn'),
    drawer:$('#challengeDrawer'),messageKind:$('#messageKind'),qCounter:$('#questionCounter'),qBadge:$('#questionBadge'),qValue:$('#questionValue'),
    visualCaption:$('#visualCaption'),qBody:$('#questionBody'),answers:$('#answerArea'),feedback:$('#feedbackBox'),feedbackText:$('#feedbackText'),
    hint:$('#hintBtn'),submit:$('#submitBtn'),continue:$('#continueBtn'),finish:$('#finishBtn'),
    modal:$('#modal'),modalTitle:$('#modalTitle'),modalContent:$('#modalContent'),modalActions:$('#modalActions'),modalClose:$('#modalClose'),
    toast:$('#toast'),fullscreenGate:$('#fullscreenGate'),reenterFullscreen:$('#reenterFullscreenBtn'),
    securityGate:$('#securityGate'),securityGateTitle:$('#securityGateTitle'),securityGateCount:$('#securityGateCount'),securityGateText:$('#securityGateText'),securityGateDetail:$('#securityGateDetail'),securityPasswordInput:$('#securityPasswordInput'),securityPasswordFeedback:$('#securityPasswordFeedback'),securityGateBtn:$('#securityGateBtn')
  };

  const ctx=els.canvas.getContext('2d');
  const bctx=els.bootCanvas.getContext('2d');
  const mctx=els.mini.getContext('2d');

  const held={left:false,right:false,up:false,down:false};
  const bootStars=Array.from({length:130},(_,i)=>({
    x:(Math.sin(i*91.731)*43758.5453)%1,
    y:(Math.sin(i*47.117+2)*24634.6345)%1,
    z:.15+((i*37)%100)/100,
    s:.2+((i*13)%11)/8
  })).map(s=>({...s,x:Math.abs(s.x),y:Math.abs(s.y)}));

  let state=createInitialState();
  let missionPools=null;
  let gameRng=Math.random;
  let selectedAnswer=null;
  let answerLocked=true;
  let questionStartedAt=0;
  let pendingContinue=null;
  let lastFrame=0;
  let raf=0;
  let audioContext=null;
  let audioOn=true;
  let toastTimer=0;
  let modalLocked=false;
  const SECURITY_CONFIG={graceIncidents:1,penaltyPerIncident:.05,disqualifyAt:5,duplicateWindowMs:1400,blurDelayMs:320};
  let securityLastAt=0;
  let securityIgnoreUntil=0;
  let securityPaused=false;
  let integrityRulesAccepted=false;
  let reportDownloaded=false;
  let mathJaxQueue=Promise.resolve();

  function createInitialState(){
    return {
      student:'',mode:'practice',seed:0,selectedWorlds:[1,2,3,4],worldIndex:0,worldProgress:0,
      completedWorlds:[],score:0,lockedScore:0,hull:CONFIG.hullMax,integrity:0,integrityLog:[],
      streak:0,maxStreak:0,hints:0,answers:[],questionSerial:0,normalResolved:0,
      startedAt:null,endedAt:null,completed:false,disqualified:false,phase:'boot',phaseBeforePause:'flight',pausedAt:0,
      carModel:'sport',carColor:'blue',
      anomalyUsed:{},bossAttempts:{},grading:null,space:null,
      specialLapQuestions:0,
      stats:{
        dataCaptured:0,dataLost:0,minesDestroyed:0,minesHit:0,scrapDestroyed:0,scrapHit:0,
        enemiesDestroyed:0,enemyShotsDodged:0,bossesDestroyed:0,anomaliesSolved:0,anomaliesFailed:0,
        waveChecksCorrect:0,waveChecksFailed:0,finalLivesValidated:0,finalLifeFailures:0,
        normalCorrect:0,normalFailed:0,totalDamage:0,emergencyResets:0,shotsFired:0
      }
    };
  }

  function init(){
    FCScorm.init();
    const scormName=FCScorm.getStudentName();
    if(scormName)els.name.value=scormName;
    bind();
    updateTopicSummary();
    updateCarSummary();
    resizeAll();
    renderHull();
    animate(performance.now());
    exposeDebugApi();
  }

  function bind(){
    els.launch.addEventListener('click',launchGame);
    els.how.addEventListener('click',showHow);
    els.chooseTopics.addEventListener('click',openTopicSelector);
    els.chooseCar?.addEventListener('click',openCarSelector);
    els.sound.addEventListener('click',toggleSound);
    els.helpHud?.addEventListener('click',showHow);
    els.fire.addEventListener('pointerdown',event=>{event.preventDefault();firePulse();});
    els.canvas.addEventListener('pointerdown',event=>{if(state.phase==='flight'&&!els.drawer.hidden){return;}if(state.phase==='flight'){event.preventDefault();firePulse();}});
    els.hint.addEventListener('click',showHint);
    els.submit.addEventListener('click',submitAnswer);
    els.continue.addEventListener('click',continueAfterFeedback);
    els.finish.addEventListener('click',()=>confirmFinish(false));
    els.pause?.addEventListener('click',togglePause);
    els.teacher.addEventListener('click',()=>requestTeacherAccess('panel'));
    els.modalClose.addEventListener('click',()=>{if(!modalLocked)closeModal();});
    $('.modal-backdrop').addEventListener('click',()=>{if(!modalLocked)closeModal();});
    els.reenterFullscreen.addEventListener('click',reenterFullscreen);
    els.securityGateBtn.addEventListener('click',validateIntegrityUnlock);
    els.securityPasswordInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();validateIntegrityUnlock();}});

    $$('[data-panel]').forEach(button=>button.addEventListener('click',()=>openPanel(button.dataset.panel)));
    $$('[data-move]').forEach(button=>{
      const direction=button.dataset.move;
      const down=event=>{event.preventDefault();held[direction]=true;};
      const up=event=>{event.preventDefault();held[direction]=false;};
      button.addEventListener('pointerdown',down);
      button.addEventListener('pointerup',up);
      button.addEventListener('pointercancel',up);
      button.addEventListener('pointerleave',up);
    });

    document.addEventListener('keydown',onKeyDown,{passive:false,capture:true});
    document.addEventListener('keyup',onKeyUp,{passive:false,capture:true});
    window.addEventListener('resize',resizeAll);
    window.addEventListener('orientationchange',()=>setTimeout(resizeAll,220));
    window.visualViewport?.addEventListener('resize',()=>setTimeout(resizeAll,100));
    window.addEventListener('beforeunload',saveProgress);
    window.addEventListener('beforeprint',()=>{
      if(evaluationActive())integrityStrike('Intento de impresión o captura','El navegador abrió el flujo de impresión o guardado del contenido.');
    });
    window.addEventListener('blur',()=>{
      Object.keys(held).forEach(key=>held[key]=false);
      setTimeout(()=>{
        if(evaluationActive()&&!document.hidden&&!document.hasFocus())integrityStrike('Cambio de foco','La ventana del juego perdió el foco.');
      },SECURITY_CONFIG.blurDelayMs);
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&evaluationActive())integrityStrike('Cambio de pestaña o minimización','La pestaña quedó oculta o la ventana fue minimizada.');
    });
    document.addEventListener('contextmenu',event=>{
      if(!evaluationActive())return;
      event.preventDefault();
      integrityStrike('Intento de clic derecho','Se intentó abrir el menú contextual dentro de la evaluación.');
    },{capture:true});
    document.addEventListener('pointerdown',event=>{
      if(!evaluationActive()||event.button!==2)return;
      event.preventDefault();event.stopPropagation();
      integrityStrike('Intento de clic derecho','Se detectó el botón secundario del dispositivo apuntador.');
    },{capture:true,passive:false});
    document.addEventListener('auxclick',event=>{
      if(!evaluationActive()||event.button!==2)return;
      event.preventDefault();event.stopPropagation();
      integrityStrike('Intento de clic derecho','Se intentó usar el botón secundario dentro de la carrera.');
    },{capture:true});
    ['copy','cut','paste'].forEach(type=>document.addEventListener(type,event=>{
      if(!evaluationActive())return;
      event.preventDefault();
      const labels={copy:'Intento de copiar contenido',cut:'Intento de cortar contenido',paste:'Intento de pegar contenido'};
      integrityStrike(labels[type],'La acción fue bloqueada durante la evaluación.');
    },{capture:true}));
    document.addEventListener('dragstart',event=>{if(evaluationActive())event.preventDefault();},{capture:true});
    document.addEventListener('selectstart',event=>{if(evaluationActive())event.preventDefault();},{capture:true});
    window.addEventListener('popstate',()=>{
      if(!evaluationActive())return;
      try{history.pushState({pulso:true},'',location.href);}catch(_e){}
      integrityStrike('Intento de navegación','Se intentó abandonar la evaluación con los controles del navegador.');
    });
    document.addEventListener('fullscreenchange',handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange',handleFullscreenChange);
  }


  function evaluationActive(){
    // El control de integridad funciona durante toda carrera iniciada, igual que
    // en Conquista Integral. No depende de que el usuario haya dejado marcado
    // Entrenamiento o Evaluación en la pantalla inicial.
    return !!state.startedAt&&!state.completed&&!state.disqualified&&!els.game.hidden;
  }

  function onKeyDown(event){
    if(evaluationActive()){
      const key=String(event.key||'').toLowerCase();
      const restricted=['F12','F5','Escape'].includes(event.key)
        ||((event.ctrlKey||event.metaKey)&&['c','x','s','p','u','a','w','r','v'].includes(key))
        ||(event.ctrlKey&&event.shiftKey&&['i','j','c','k','t','s'].includes(key))
        ||(event.altKey&&['arrowleft','arrowright'].includes(key));
      if(restricted){
        event.preventDefault();event.stopPropagation();
        const label=event.key==='Escape'?'Intento de salir con Escape':`Atajo restringido: ${[event.ctrlKey||event.metaKey?'Ctrl/⌘':'',event.shiftKey?'Shift':'',event.key].filter(Boolean).join('+')}`;
        integrityStrike(label,event.key==='Escape'?'Se presionó Escape durante la evaluación. La sesión debe permanecer en pantalla completa.':'El atajo fue bloqueado durante la evaluación.');
        return;
      }
      if(event.key==='PrintScreen'){
        event.preventDefault();
        try{navigator.clipboard?.writeText('');}catch(_e){}
        integrityStrike('Intento de captura de pantalla','Se detectó la tecla PrintScreen.');
        return;
      }
    }

    const target=event.target;
    const typing=target&&['INPUT','TEXTAREA'].includes(target.tagName);
    if(typing&&event.key!=='Enter')return;
    const key=event.key.toLowerCase();
    if(['arrowleft','a'].includes(key)){event.preventDefault();held.left=true;}
    if(['arrowright','d'].includes(key)){event.preventDefault();held.right=true;}
    if(['arrowup','w'].includes(key)){event.preventDefault();held.up=true;}
    if(['arrowdown','s'].includes(key)){event.preventDefault();held.down=true;}
    if(event.code==='Space'&&!typing){event.preventDefault();if(!event.repeat)firePulse();}
    if(event.key==='Enter'&&state.phase==='question')submitAnswer();
  }

  function onKeyUp(event){
    if(evaluationActive()&&event.key==='PrintScreen'){
      event.preventDefault();
      try{navigator.clipboard?.writeText('');}catch(_e){}
      integrityStrike('Intento de captura de pantalla','Se detectó la tecla de captura de pantalla.');
    }
    const key=event.key.toLowerCase();
    if(['arrowleft','a'].includes(key))held.left=false;
    if(['arrowright','d'].includes(key))held.right=false;
    if(['arrowup','w'].includes(key))held.up=false;
    if(['arrowdown','s'].includes(key))held.down=false;
  }

  function resizeCanvas(canvas){
    const rect=canvas.getBoundingClientRect();
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const width=Math.max(1,Math.round(rect.width*dpr));
    const height=Math.max(1,Math.round(rect.height*dpr));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    canvas._dpr=dpr;
  }

  function resizeAll(){
    [els.bootCanvas,els.canvas,els.mini].forEach(resizeCanvas);
    if(!els.drawer.hidden)requestAnimationFrame(drawCurrentVisual);
  }

  function prepCanvas(canvas,context){
    const rect=canvas.getBoundingClientRect();
    const dpr=canvas._dpr||Math.min(window.devicePixelRatio||1,2);
    context.setTransform(dpr,0,0,dpr,0,0);
    context.clearRect(0,0,rect.width,rect.height);
    return {w:rect.width,h:rect.height,dpr};
  }

  async function launchGame(){
    if(!globalThis.FCQuestions){toast('El banco de preguntas no está disponible.');return;}
    const student=els.name.value.trim()||FCScorm.getStudentName()||'Estudiante';
    const mode=document.querySelector('input[name="mode"]:checked')?.value||'practice';
    const selected=state.selectedWorlds.slice();
    const selectedCarModel=state.carModel||'sport';
    const selectedCarColor=state.carColor||'blue';
    if(selected.length<2||selected.length>4){toast('Selecciona entre 2 y 4 vueltas matemáticas.');return;}

    if(!integrityRulesAccepted){
      showModal('Reglas de integridad de la evaluación',`<div class="integrity-rule-panel"><p>Durante toda la carrera se registran los intentos detectables de:</p><ul><li>salir de pantalla completa con Escape o controles del navegador;</li><li>capturar la pantalla con PrintScreen;</li><li>usar clic derecho;</li><li>cambiar de pestaña, minimizar o perder el foco;</li><li>copiar, cortar, pegar, imprimir, navegar o usar atajos restringidos.</li></ul><div class="integrity-rule-critical">AL QUINTO BLOQUEO EL QUIZ SE ANULA Y LA NOTA ENVIADA A BRIGHTSPACE QUEDA EN 0.00.</div><p>Cada bloqueo detiene la carrera y solo puede ser levantado por el docente.</p></div>`,[
        {label:'VOLVER',action:closeModal},
        {label:'ENTENDIDO · INICIAR',primary:true,action:()=>{integrityRulesAccepted=true;modalLocked=false;closeModal();launchGame();}}
      ],true);
      modalLocked=false;
      els.modalClose.hidden=false;
      return;
    }

    const fullscreenAvailable=!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);
    const fullscreenOk=await requestFullscreen();
    if(fullscreenAvailable&&!fullscreenOk){
      showModal('Pantalla completa obligatoria',`<p>La carrera evaluativa no puede comenzar sin pantalla completa.</p><p>Autoriza el permiso del navegador y vuelve a pulsar <strong>INICIAR CARRERA</strong>.</p>`,[{label:'ENTENDIDO',primary:true,action:closeModal}],true);
      modalLocked=false;els.modalClose.hidden=false;
      return;
    }

    state=createInitialState();
    securityPaused=false;securityLastAt=0;securityIgnoreUntil=0;
    els.securityGate.hidden=true;els.fullscreenGate.hidden=true;document.documentElement.classList.remove('integrity-alarm-active');
    state.student=student;
    state.mode=mode;
    state.selectedWorlds=selected;
    state.carModel=selectedCarModel;
    state.carColor=selectedCarColor;
    state.seed=(Date.now()^Math.floor(Math.random()*0x7fffffff))>>>0;
    state.startedAt=new Date();
    state.phase='flight';
    gameRng=FCQuestions.helpers.mulberry32(state.seed^0x51ACE);
    buildMission();
    startWorld(0);

    document.body.classList.add('playing','immersive');
    els.boot.hidden=true;
    els.game.hidden=false;
    reportDownloaded=false;
    try{history.pushState({road:true},'',location.href);}catch(_e){}

    resizeAll();
    requestAnimationFrame(()=>resizeAll());
    setTimeout(()=>{resizeAll();ensureMissionRunning();},180);
    setTimeout(()=>{resizeAll();ensureMissionRunning();},520);
    setTimeout(ensureMissionRunning,1200);

    try{
      const lockPromise=screen.orientation?.lock?.('landscape');
      if(lockPromise?.catch)lockPromise.catch(()=>{});
    }catch(_e){}

    saveProgress();
    beep(360,.08,'sine');
  }

  function ensureMissionRunning(){
    if(!state.startedAt||state.completed||els.game.hidden)return;
    if(!state.space){
      initSpace('field');
      state.phase='flight';
    }
    if(state.space.stage==='field'&&state.phase!=='question'&&state.phase!=='feedback'&&state.phase!=='paused'){
      state.phase='flight';
      const questions=state.space.objects.filter(object=>object.kind==='data').length;
      const hazards=state.space.objects.filter(object=>object.kind==='mine'||object.kind==='scrap').length;
      if(questions<2){
        for(let i=questions;i<2;i++)spawnFieldObject('data',{x:i%2?.89:.11,y:.08-i*.18,speed:.078+i*.006,drift:0,pitSide:i%2?'right':'left'});
      }
      if(hazards<7){
        for(let i=hazards;i<7;i++)spawnFieldObject(i%3===0?'mine':'scrap',{x:.09+(i%6)*.15,y:-.02-i*.065,speed:.16+i*.004,drift:(i%2?-.01:.01)});
      }
    }
    resizeAll();
  }

  function buildMission(){
    const normal=FCQuestions.build(state.seed);
    const anomalies=FCQuestions.buildAnomalies(state.seed);
    const bosses=FCQuestions.buildBosses(state.seed);
    const combatChecks=FCQuestions.buildCombatChecks(state.seed);
    const finalChallenges=FCQuestions.buildFinalChallenges(state.seed);
    const rng=FCQuestions.helpers.mulberry32(state.seed^0xCA1C);
    missionPools={normal:{},anomaly:{},boss:{},bossCursor:{},combatChecks:{},combatCheckCursor:{},finalBoss:[],finalBossCursor:0,finalLives:[],finalLifeCursor:0};

    for(const world of state.selectedWorlds){
      const selected=rigorousPitSelection(normal.filter(q=>q.world===world),CONFIG.questionsPerWorld,rng);
      missionPools.normal[world]=spreadCorrectAnswerPositions(expandQuestionPool(selected,CONFIG.questionsPerWorld,rng).map((q,index)=>annotateQuestion(q,'normal',world,index)),rng);
      missionPools.anomaly[world]=spreadCorrectAnswerPositions(shuffleCopy(anomalies.filter(q=>q.world===world),rng).map((q,index)=>annotateQuestion(q,'anomaly',world,index)),rng);
      missionPools.boss[world]=spreadCorrectAnswerPositions(shuffleCopy(bosses.filter(q=>q.world===world),rng).map((q,index)=>annotateQuestion(q,'boss',world,index)),rng);
      missionPools.bossCursor[world]=0;
      missionPools.combatChecks[world]=spreadCorrectAnswerPositions(shuffleCopy(combatChecks.filter(q=>q.world===world),rng).map((q,index)=>annotateQuestion(q,'waveCheckpoint',world,index)),rng);
      missionPools.combatCheckCursor[world]=0;
    }
    missionPools.finalBoss=spreadCorrectAnswerPositions(shuffleCopy(bosses.filter(q=>state.selectedWorlds.includes(q.world)),rng)
      .map((q,index)=>annotateQuestion(q,'finalBoss',q.world,index)),rng);
    missionPools.finalLives=spreadCorrectAnswerPositions(shuffleCopy(finalChallenges.filter(q=>state.selectedWorlds.includes(q.world)),rng)
      .map((q,index)=>annotateQuestion(q,'finalBossLife',q.world,index)),rng);

    const worldCount=state.selectedWorlds.length;
    const worldValue=5/worldCount;
    state.grading={
      worldCount,
      worldValue,
      normalValue:(worldValue*.80)/CONFIG.questionsPerWorld,
      worldBossValue:worldValue*.15,
      finalBossValue:worldValue*.05,
      normalShare:.80,
      worldBossShare:.15,
      finalBossShare:.05
    };
    state.lockedScore=clamp(Number(state.lockedScore||0),0,5);
    state.score=clamp(Number(state.score||0),state.lockedScore,currentScoreCeiling());
  }

  function progressiveTake(pool,count,rng){
    const groups=new Map();
    pool.forEach(q=>{const key=q.difficulty||1;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);});
    const ordered=[];
    Array.from(groups.keys()).sort((a,b)=>a-b).forEach(key=>ordered.push(...shuffleCopy(groups.get(key),rng)));
    return ordered.slice(0,count).map(deepClone);
  }

  function shuffleByDifficulty(pool,rng){
    const groups=new Map();
    pool.forEach(q=>{const key=q.difficulty||1;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);});
    const output=[];
    Array.from(groups.keys()).sort((a,b)=>a-b).forEach(key=>output.push(...shuffleCopy(groups.get(key),rng)));
    return output;
  }



  function rigorousPitSelection(pool,count,rng){
    const unguided=shuffleCopy(pool.filter(q=>q.requiresFullSolve&&q.solutionProvided===false),rng);
    const guided=shuffleCopy(pool.filter(q=>q.requiresFullSolve&&q.solutionProvided!==false),rng);
    const inverse=shuffleCopy(pool.filter(q=>q.reverseVerification),rng);
    const chosen=[];
    const used=new Set();
    const take=(source,quota)=>{
      for(const q of source){
        if(chosen.length>=count||quota<=0)break;
        if(used.has(q.id))continue;
        chosen.push(q);used.add(q.id);quota--;
      }
    };
    take(unguided,Math.min(5,unguided.length));
    take(guided,Math.min(4,guided.length));
    take(inverse,Math.min(6,inverse.length));
    const rigorous=shuffleCopy(pool.filter(q=>(q.rigorousPit||q.requiresFullSolve||q.reverseVerification||Number(q.difficulty||1)>=4)&&!used.has(q.id)),rng);
    take(rigorous,Math.max(0,Math.max(15,Math.ceil(count*.60))-chosen.length));
    const remainder=balancedDifficultySelection(pool.filter(q=>!used.has(q.id)),Math.max(0,count-chosen.length),rng);
    return shuffleByDifficulty([...chosen,...remainder].slice(0,count),rng);
  }

  function balancedDifficultySelection(pool,count,rng){
    const groups=new Map();
    pool.forEach(q=>{const key=Number(q.difficulty||1);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);});
    const keys=Array.from(groups.keys()).sort((a,b)=>a-b);
    if(!keys.length)return [];
    const chosen=[];
    let remaining=count;
    keys.forEach((key,index)=>{
      const groupsLeft=keys.length-index;
      const quota=Math.max(1,Math.ceil(remaining/groupsLeft));
      const candidates=shuffleCopy(groups.get(key),rng);
      chosen.push(...candidates.slice(0,Math.min(quota,candidates.length)));
      remaining=count-chosen.length;
    });
    if(chosen.length<count){
      const used=new Set(chosen.map(q=>q.id));
      chosen.push(...shuffleCopy(pool.filter(q=>!used.has(q.id)),rng).slice(0,count-chosen.length));
    }
    return shuffleByDifficulty(chosen.slice(0,count),rng);
  }

  function expandQuestionPool(basePool,count,rng){
    const source=basePool.length?basePool:[];
    if(!source.length)return [];
    const expanded=[];
    let cycle=0;
    while(expanded.length<count){
      const pass=shuffleCopy(source,rng).map(item=>{
        const q=deepClone(item);
        q.cloneCycle=cycle;
        return rerollRomanQuestion(q,rng);
      });
      expanded.push(...pass);
      cycle++;
    }
    return expanded.slice(0,count);
  }

  function romanLabel(indices){
    const symbols=['I','II','III','IV'];
    const values=indices.map(index=>symbols[index]);
    if(values.length===4)return 'Todas';
    if(values.length===0)return 'Ninguna';
    if(values.length===1)return values[0];
    return `${values.slice(0,-1).join(', ')} y ${values.at(-1)}`;
  }

  function romanCorrectIndices(label){
    const clean=String(label||'').trim();
    if(clean==='Todas')return [0,1,2,3];
    if(clean==='Ninguna')return [];
    const symbols=['I','II','III','IV'];
    return symbols.map((symbol,index)=>clean.split(/\s*(?:,|y)\s*/).includes(symbol)?index:-1).filter(index=>index>=0);
  }

  function rerollRomanQuestion(question,rng){
    if(question.type!=='roman'||!Array.isArray(question.options))return question;
    const items=Array.from(String(question.prompt).matchAll(/<li>([\s\S]*?)<\/li>/g)).map(match=>match[1]);
    if(items.length!==4)return question;
    const truths=Array.isArray(question.romanTruths)&&question.romanTruths.length===4
      ? question.romanTruths.map(Boolean)
      : items.map((_html,index)=>romanCorrectIndices(question.options[question.answer]?.html||'').includes(index));
    const entries=items.map((html,index)=>({html,truth:truths[index]}));
    const shuffled=FCQuestions.helpers.shuffle(entries,rng);
    const correct=romanLabel(shuffled.map((entry,index)=>entry.truth?index:-1).filter(index=>index>=0));
    const candidates=['I','II','III','IV','I y II','I y III','I y IV','II y III','II y IV','III y IV','I, II y III','I, II y IV','I, III y IV','II, III y IV','Todas','Ninguna'].filter(label=>label!==correct);
    const labels=FCQuestions.helpers.shuffle([correct,...FCQuestions.helpers.shuffle(candidates,rng).slice(0,5)],rng);
    question.prompt=String(question.prompt).replace(/<ol class="roman-list" type="I">[\s\S]*?<\/ol>/,`<ol class="roman-list" type="I">${shuffled.map(entry=>`<li>${entry.html}</li>`).join('')}</ol>`);
    question.romanTruths=shuffled.map(entry=>entry.truth);
    question.options=labels.map((html,index)=>({letter:String.fromCharCode(65+index),html,value:index}));
    question.answer=labels.indexOf(correct);
    question.explanation=`Las afirmaciones correctas son ${correct}. Cada enunciado fue verificado de manera independiente.`;
    return question;
  }

  function shuffleCopy(array,rng){return FCQuestions.helpers.shuffle(array.map(deepClone),rng);}
  function deepClone(value){return JSON.parse(JSON.stringify(value));}
  function annotateQuestion(question,event,world,index){
    question.sourceId=question.id;
    question.id=`${event.toUpperCase()}-W${world}-${String(index+1).padStart(2,'0')}-${question.id}`;
    question.event=event;
    question.world=world;
    return question;
  }

  function spreadCorrectAnswerPositions(pool,rng){
    let previous=-1;
    for(const question of pool){
      if(!Array.isArray(question.options)||question.options.length<2||!Number.isInteger(question.answer))continue;
      if(question.answer===previous){
        const size=question.options.length;
        const shift=1+Math.floor(rng()*(size-1));
        question.options=question.options.slice(shift).concat(question.options.slice(0,shift));
        question.answer=(question.answer-shift+size)%size;
        question.options.forEach((option,index)=>{option.letter=String.fromCharCode(65+index);option.value=index;});
      }
      previous=question.answer;
    }
    return pool;
  }

  function startWorld(index){
    if(state.completed)return;
    state.worldIndex=index;
    state.worldProgress=0;
    state.phase='flight';
    const world=currentWorldId();
    state.anomalyUsed[world]=0;
    initSpace('field');
    buildWorldLadder();
    updateHUD(performance.now());
    showEvent(`${String(index+1).padStart(2,'0')} · ${worldMeta(world).title.toUpperCase()}`,'good',1700);
    beep(430+index*70,.12,'triangle');
  }

  function initSpace(stage){
    const now=performance.now();
    const stars=Array.from({length:90},()=>({x:gameRng(),y:gameRng(),z:.2+gameRng()*.8,speed:.02+gameRng()*.13,size:.5+gameRng()*1.8}));
    state.space={
      stage,
      player:{x:.5,y:.82,vx:0,vy:0,tilt:0},
      stars,celestials:createCelestials(),objects:[],projectiles:[],enemyProjectiles:[],enemies:[],explosions:[],boss:null,
      nextDataAt:now+420,nextHazardAt:now+220,nextAnomalyAt:now+CONFIG.anomalySpawnMin+gameRng()*(CONFIG.anomalySpawnMax-CONFIG.anomalySpawnMin),
      nextFireAt:0,invulnerableUntil:0,flashUntil:0,transitionAt:0,transitionTarget:null,
      route:0,roadOffset:0,questionCursor:0,anomalySpawnSerial:0,worldStartedAt:now,waveCleared:false,worldBossCleared:false,finalForm:0
    };
    if(stage==='field'){
      for(let i=0;i<2;i++)spawnFieldObject('data',{x:i%2?.89:.11,y:.03-i*.18,speed:.078+i*.006,drift:0,pitSide:i%2?'right':'left'});
      for(let i=0;i<8;i++)spawnFieldObject(i%3===0?'mine':'scrap',{x:.20+(i%6)*.12,y:-.06-i*.07,speed:.15+i*.006,drift:0});
    }
  }

  function createCelestials(){
    return Array.from({length:12},(_,index)=>({
      x:index%2?.03+gameRng()*.09:.88+gameRng()*.09,
      y:.08+gameRng()*.72,
      r:.012+gameRng()*.025,
      depth:.2+gameRng()*.65,
      drift:0,
      phase:gameRng()*TAU,
      rings:false,
      color:index%3===0?'#f6d66d':index%3===1?'#5d8a4e':'#9ba9b5'
    }));
  }

  function currentWorldId(){return state.selectedWorlds[state.worldIndex]||state.selectedWorlds.at(-1)||1;}
  function worldMeta(id=currentWorldId()){return FCQuestions.catalog.find(item=>item.id===id)||FCQuestions.catalog[0];}

  function buildWorldLadder(){
    els.worldLadder.innerHTML=state.selectedWorlds.map((world,index)=>{
      const done=state.completedWorlds.includes(world);
      const active=index===state.worldIndex&&!state.completed;
      const locked=index>state.worldIndex;
      return `<button class="world-node ${done?'done':''} ${active?'active':''} ${locked?'locked':''}" type="button" title="${escapeHtml(worldMeta(world).title)}">${String(index+1).padStart(2,'0')}</button>`;
    }).join('');
  }

  function updateSpace(dt,now,w,h){
    if(!state.space||state.completed)return;
    updateStars(dt);
    if(state.phase==='paused'||state.phase==='question'||state.phase==='feedback'||state.phase==='finished')return;
    if(state.space.stage==='transition'){updateTransition(now);return;}

    updatePlayer(dt);
    updateProjectiles(dt,now,w,h);
    updateEnemyProjectiles(dt,now,w,h);
    updateExplosions(dt);

    if(state.space.stage==='field')updateField(dt,now,w,h);
    else if(state.space.stage==='wave')updateEnemyWave(dt,now,w,h);
    else if(state.space.stage==='worldBoss'||state.space.stage==='finalBoss')updateBoss(dt,now,w,h);
  }

  function updateStars(dt){
    if(!state.space)return;
    const speed=state.space.stage==='transition'?1.35:.62;
    state.space.roadOffset=(state.space.roadOffset+dt*speed)%1;
    for(const marker of state.space.stars){
      marker.y+=marker.speed*dt*speed;
      if(marker.y>1.05){marker.y=-.03;marker.x=gameRng();}
    }
  }

  function updatePlayer(dt){
    const player=state.space.player;
    const accel=1.55;
    if(held.left)player.vx-=accel*dt;
    if(held.right)player.vx+=accel*dt;
    if(held.up)player.vy-=accel*.72*dt;
    if(held.down)player.vy+=accel*.72*dt;
    const damping=Math.pow(.0008,dt);
    player.vx*=damping;
    player.vy*=damping;
    player.vx=clamp(player.vx,-.52,.52);
    player.vy=clamp(player.vy,-.42,.42);
    player.x=clamp(player.x+player.vx*dt,.16,.84);
    player.y=clamp(player.y+player.vy*dt,.24,.91);
    player.tilt=lerp(player.tilt,clamp(player.vx*1.3,-.32,.32),Math.min(1,dt*8));
  }

  function updateField(dt,now,w,h){
    const space=state.space;
    if(state.worldProgress>=CONFIG.questionsPerWorld){
      if(!space.transitionAt)space.transitionAt=now+900;
      if(now>=space.transitionAt)beginEnemyWave();
      return;
    }

    const dataCount=space.objects.filter(object=>object.kind==='data').length;
    if(now>=space.nextDataAt&&dataCount<CONFIG.maxQuestionAsteroids){
      spawnQuestionFormation();
      space.nextDataAt=now+CONFIG.dataSpawnMin+gameRng()*(CONFIG.dataSpawnMax-CONFIG.dataSpawnMin);
    }

    const hazardCount=space.objects.filter(object=>object.kind==='mine'||object.kind==='scrap').length;
    if(now>=space.nextHazardAt&&hazardCount<CONFIG.maxHazards){
      spawnHazardFormation();
      space.nextHazardAt=now+CONFIG.hazardSpawnMin+gameRng()*(CONFIG.hazardSpawnMax-CONFIG.hazardSpawnMin);
    }

    const activeTurbo=space.objects.filter(object=>object.kind==='anomaly').length;
    if(state.worldProgress>=1&&state.worldProgress<CONFIG.questionsPerWorld&&space.anomalySpawnSerial<CONFIG.turboPitsPerLap&&activeTurbo<CONFIG.maxActiveAstros&&now>=space.nextAnomalyAt){
      spawnFieldObject('anomaly',{x:.22+gameRng()*.56,y:-.12});
      space.nextAnomalyAt=now+CONFIG.anomalySpawnMin+gameRng()*(CONFIG.anomalySpawnMax-CONFIG.anomalySpawnMin);
    }

    for(const object of space.objects){
      object.y+=object.speed*dt*CONFIG.fieldSpeed;
      if(object.kind==='mine'&&object.aggressive&&object.y>.15&&object.y<.82){
        object.x+=clamp(space.player.x-object.x,-.2,.2)*dt*.46;
      }else object.x+=object.drift*dt;
      object.rotation=lerp(object.rotation,clamp(object.drift*5,-.2,.2),Math.min(1,dt*4));
      object.phase+=dt;
      object.x=clamp(object.x,(object.kind==='data'||object.kind==='anomaly')?.09:.16,(object.kind==='data'||object.kind==='anomaly')?.91:.84);
      if(object.y>1.16)object.dead=true;
    }

    for(const object of space.objects){
      if(object.dead||object.challengeActive)continue;
      if(object.kind==='data'||object.kind==='anomaly'){
        const dx=Math.abs(space.player.x-object.x);
        const dy=Math.abs(space.player.y-object.y);
        const zone=object.kind==='anomaly'?(object.zoneRadius||.145):.105;
        if(dx<zone&&dy<zone){
          if(object.kind==='data')captureDataObject(object);
          else captureAnomaly(object);
          break;
        }
        continue;
      }
      if(collidesNormalized(space.player,.027,object,object.r,w,h)){
        if(object.kind==='mine'){
          object.dead=true;state.stats.minesHit++;addExplosion(object.x,object.y,object.r,'danger');damagePlayer(1,'choque con rival agresivo');applyScore(-.02,'CHOQUE −0.02',object.x,object.y,'bad');
        }else{
          object.dead=true;state.stats.scrapHit++;addExplosion(object.x,object.y,object.r,'scrap');damagePlayer(.5,'impacto con barrera');applyScore(-.01,'BARRERA −0.01',object.x,object.y,'bad');
        }
      }
    }

    const before=space.objects.length;
    for(const object of space.objects){
      if(object.dead&&object.y>1&&object.kind==='data')state.stats.dataLost++;
    }
    space.objects=space.objects.filter(object=>!object.dead);
    if(before!==space.objects.length)saveProgress();
  }

  
function spawnQuestionFormation(){
    const active=state.space.objects.filter(object=>object.kind==='data').length;
    const available=Math.max(0,CONFIG.maxQuestionAsteroids-active);
    if(!available)return;
    const amount=Math.min(available,3+Math.floor(gameRng()*3));
    const firstSide=gameRng()<.5?'left':'right';
    const lanes=[.21,.325,.44,.56,.675,.79];
    for(let i=0;i<amount;i++){
      const side=i===0?firstSide:(firstSide==='left'?'right':'left');
      const roadside=gameRng()<.48;
      const pitSide=roadside?side:'road';
      const x=roadside?(side==='left'?.11:.89):lanes[Math.floor(gameRng()*lanes.length)];
      spawnFieldObject('data',{x,y:-.09-i*.18,speed:.075+gameRng()*.022,drift:roadside?0:(gameRng()<.5?-.012:.012),pitSide,aggressive:false,onRoad:!roadside,label:roadside?'PITS':'PREGUNTA'});
    }
  }

  function spawnHazardFormation(){
    const lanes=[.21,.325,.44,.56,.675,.79];
    const roll=gameRng();
    if(roll<.34){
      const gap=Math.floor(gameRng()*lanes.length);
      for(let lane=0;lane<lanes.length;lane++){
        if(lane===gap||Math.abs(lane-gap)===1&&gameRng()<.3)continue;
        spawnFieldObject(gameRng()<.42?'mine':'scrap',{x:lanes[lane],y:-.08-Math.abs(lane-gap)*.014,speed:.15+gameRng()*.05,drift:0});
      }
    }else if(roll<.68){
      const amount=4+Math.floor(gameRng()*3);
      const start=Math.floor(gameRng()*(lanes.length-amount+1));
      for(let i=0;i<amount;i++)spawnFieldObject(i%3===0?'mine':'scrap',{x:lanes[start+i],y:-.08-i*.075,speed:.16+i*.006,drift:0,aggressive:i===0});
    }else{
      const amount=4+Math.floor(gameRng()*4);
      for(let i=0;i<amount;i++)spawnFieldObject(gameRng()<.48?'mine':'scrap',{x:lanes[Math.floor(gameRng()*lanes.length)],y:-.08-i*.07,speed:.17+gameRng()*.055,drift:0,aggressive:gameRng()<.2});
    }
  }

  function spawnFieldObject(kind,overrides={}){
    const world=currentWorldId();
    const turboIndex=kind==='anomaly'?Number(state.space?.anomalySpawnSerial||0):Number(state.anomalyUsed[world]||0);
    if(kind==='anomaly'&&state.space)state.space.anomalySpawnSerial=turboIndex+1;
    const base={uid:`OBJ-${Date.now()}-${Math.floor(gameRng()*1e7)}`,kind,x:.20+gameRng()*.60,y:-.09,rotation:0,phase:gameRng()*TAU,drift:0,spin:0,dead:false,world,challengeActive:false};
    if(kind==='data')Object.assign(base,{r:.036+gameRng()*.004,speed:.074+gameRng()*.018,hp:999,label:'PITS',vehicle:'rally',color:gameRng()<.5?'#1aa7ff':'#8ed53b',aggressive:false,pitSide:gameRng()<.5?'left':'right',onRoad:false});
    if(kind==='mine')Object.assign(base,{r:.031+gameRng()*.006,speed:.15+gameRng()*.065,hp:2,label:'RIVAL',vehicle:'rival',color:'#e33e52',aggressive:gameRng()<.48});
    if(kind==='scrap')Object.assign(base,{r:.025+gameRng()*.01,speed:.16+gameRng()*.07,hp:1,label:'BARRERA',vertices:7+Math.floor(gameRng()*4),barrier:gameRng()<.5?'cone':'block'});
    if(kind==='anomaly'){
      const label=anomalyLabel(world,turboIndex);
      Object.assign(base,{r:.064+gameRng()*.006,speed:.068,drift:0,hp:999,label,glow:1,turboIndex,color:anomalyColor(label,turboIndex),alertTier:0,vehicle:'truck',pitSide:gameRng()<.5?'left':'right',zoneRadius:.145});
    }
    Object.assign(base,overrides);
    if(kind==='data'||kind==='anomaly'){
      if(base.pitSide==='left')base.x=.11;
      else if(base.pitSide==='right')base.x=.89;
      else base.x=clamp(base.x,.20,.80);
    }else base.x=clamp(base.x,.17,.83);
    state.space.objects.push(base);
  }

  function anomalyLabel(world,index=0){
    const labels={
      1:['PICARD','CAUCHY'],
      2:['CLAIRAUT','LAGRANGE'],
      3:['BERNOULLI','EULER'],
      4:['LOTKA','VERHULST']
    };
    const pool=labels[world]||['EDO'];
    return pool[index%pool.length];
  }

  function anomalyColor(label,index=0){
    const colors={
      PICARD:'#36f1ff',CAUCHY:'#b7ff3c',CLAIRAUT:'#ff5ad9',LAGRANGE:'#9c7cff',
      BERNOULLI:'#ffca3a',EULER:'#ff7b42',LOTKA:'#54f0b4',VERHULST:'#ff6f91'
    };
    const palette=['#36f1ff','#b7ff3c','#ff5ad9','#9c7cff','#ffca3a','#ff7b42','#54f0b4','#ff6f91'];
    return colors[label]||palette[index%palette.length];
  }

  function directionName(dx,dy){
    const horizontal=Math.abs(dx)>.10?(dx>0?'DERECHA':'IZQUIERDA'):'';
    const vertical=Math.abs(dy)>.12?(dy>0?'ATRÁS':'ADELANTE'):'';
    return [vertical,horizontal].filter(Boolean).join('–')||'MUY CERCA';
  }

  function captureDataObject(object){
    if(state.phase!=='flight'||state.worldProgress>=CONFIG.questionsPerWorld||object.challengeActive)return;
    object.challengeActive=true;
    object.speed=0;object.drift=0;object.spin=0;
    state.stats.dataCaptured++;
    showEvent(object.onRoad?'PREGUNTA ACADÉMICA EN PISTA':'ENTRADA SEGURA A PITS · ASISTENCIA ACADÉMICA','good',1050);
    beep(720,.08,'triangle');
    const pool=missionPools.normal[currentWorldId()];
    const cursor=state.space.questionCursor||0;
    const q=pool[cursor%pool.length];
    state.space.questionCursor=cursor+1;
    openChallenge(q,'normal',{
      reward:state.grading.normalValue,
      penalty:state.grading.normalValue*.5,
      cover:1,
      target:{uid:object.uid,x:object.x,y:object.y,r:object.r,label:object.label,kind:'data'}
    });
  }

  function captureAnomaly(object){
    if(state.phase!=='flight'||object.challengeActive)return;
    const world=currentWorldId();
    const used=Number(state.anomalyUsed[world]||0);
    state.anomalyUsed[world]=used+1;
    object.challengeActive=true;
    object.speed=0;object.drift=0;object.spin=0;
    const pool=missionPools.anomaly[world];
    const q=pool[used%pool.length];
    const cover=3;
    showEvent(`CAMIÓN PITS TURBO ${Math.min(CONFIG.turboPitsPerLap,used+1)}/${CONFIG.turboPitsPerLap} · BONO ×3 Y CALCULADORA`,'good',1600);
    beep(920,.13,'triangle');
    openChallenge(q,'anomaly',{
      reward:state.grading.normalValue*3,
      penalty:state.grading.normalValue,
      cover,
      target:{uid:object.uid,x:object.x,y:object.y,r:object.r,label:object.label,kind:'anomaly'}
    });
  }

  function beginEnemyWave(){
    if(state.completed||state.space.stage!=='field')return;
    const space=state.space;
    space.stage='wave';
    space.transitionAt=0;
    space.objects=[];
    space.enemyProjectiles=[];
    const count=10+state.worldIndex*3;
    space.waveInitialCount=count;
    space.waveDestroyedCount=0;
    space.waveCheckpointPassed=false;
    space.waveCheckpointPending=false;
    space.waveCrashPending=false;
    space.waveCheckpointAttempts=0;
    for(let i=0;i<count;i++)spawnEnemy(i,count);
    showEvent(`${count} AUTOS FÓRMULA 1 PRESIONAN LA VUELTA Y TE CIERRAN EL PASO`,'danger',1850);
    beep(150,.22,'sawtooth');
    updateHUD(performance.now());
  }

  function spawnEnemy(index,total){
    const world=currentWorldId();
    const columns=Math.min(6,total);
    const row=Math.floor(index/columns);
    const col=index%columns;
    const spacing=.58/Math.max(1,columns-1);
    const baseX=columns===1?.5:.21+col*spacing;
    const baseY=.14+row*.115+(col%2?.025:0);
    state.space.enemies.push({
      id:`R-${world}-${index}-${Date.now()}-${Math.floor(gameRng()*1e5)}`,
      kind:['f1-red','f1-orange','f1-violet','f1-cyan'][world-1]||'f1-red',
      x:baseX,y:baseY,baseX,baseY,
      r:.029+(world-1)*.002,hp:2+(world>=3?1:0),maxHp:2+(world>=3?1:0),
      color:['#ff4058','#ff9d35','#9a68ef','#31cce0'][(index+world)%4],
      phase:gameRng()*TAU,frequency:.7+gameRng()*.55,amplitude:.018+gameRng()*.035,
      nextShot:performance.now()+800+gameRng()*1200,dead:false,challengeActive:false
    });
  }

function triggerCrashQuestion(enemy){
  const space=state.space;
  if(!space||space.stage!=='wave'||state.phase!=='flight'||space.waveCrashPending||enemy.challengeActive)return;
  enemy.challengeActive=true;
  space.waveCrashPending=true;
  const world=currentWorldId();
  const pool=missionPools.combatChecks[world]||[];
  const cursor=missionPools.combatCheckCursor[world]||0;
  missionPools.combatCheckCursor[world]=cursor+1;
  const q=deepClone(pool[cursor%pool.length]);
  q.id=`WAVE-CRASH-${world}-${cursor+1}-${q.sourceId||q.id}`;
  showEvent('CHOQUE CON F1 RIVAL · DESAFÍO DE CALCULADORA','danger',1600);
  openChallenge(q,'waveCheckpoint',{
    reward:state.grading.normalValue*2,
    penalty:state.grading.normalValue,
    cover:0,
    target:{kind:'enemyCrash',id:enemy.id,x:enemy.x,y:enemy.y,r:enemy.r}
  });
}

function triggerWaveCheckpointQuestion(){

    const space=state.space;
    if(!space||space.stage!=='wave'||space.waveCheckpointPassed||space.waveCheckpointPending||state.phase!=='flight')return;
    const threshold=Math.ceil((space.waveInitialCount||space.enemies.length)/2);
    if((space.waveDestroyedCount||0)<threshold)return;
    space.waveCheckpointPending=true;
    space.waveCheckpointAttempts=(space.waveCheckpointAttempts||0)+1;
    const world=currentWorldId();
    const pool=missionPools.combatChecks[world]||[];
    const cursor=missionPools.combatCheckCursor[world]||0;
    missionPools.combatCheckCursor[world]=cursor+1;
    const q=deepClone(pool[cursor%pool.length]);
    q.id=`WAVE-CHECK-${world}-${cursor+1}-${q.sourceId||q.id}`;
    showEvent('50 % DE LOS RIVALES SUPERADOS · CONTROL MATEMÁTICO','danger',1500);
    openChallenge(q,'waveCheckpoint',{
      reward:state.grading.normalValue*2,
      penalty:state.grading.normalValue,
      cover:0,
      waveDestroyed:space.waveDestroyedCount,
      waveThreshold:threshold
    });
  }

  function respawnWaveDestroyedEnemies(){
    const space=state.space;
    if(!space)return;
    const count=Math.max(1,Number(space.waveDestroyedCount||0));
    const current=space.enemies.length;
    for(let i=0;i<count;i++)spawnEnemy(current+i,current+count);
    space.waveDestroyedCount=0;
    space.waveCheckpointPassed=false;
    space.waveCheckpointPending=false;
    space.waveCrashPending=false;
    space.enemyProjectiles=[];
    showEvent(`${count} RIVALES REGRESAN POR ERROR MATEMÁTICO`,'danger',1800);
  }

  
function updateEnemyWave(dt,now,w,h){
    const space=state.space;
    for(const enemy of space.enemies){
      if(enemy.dead)continue;
      enemy.phase+=dt*enemy.frequency;
      if(!enemy.challengeActive){
        enemy.x=clamp(enemy.baseX+Math.sin(enemy.phase)*enemy.amplitude + clamp(space.player.x-enemy.baseX,-.12,.12)*.18,.06,.94);
        enemy.y=enemy.baseY+Math.cos(enemy.phase*.7)*.018;
      }
      if(now>=enemy.nextShot&&!enemy.challengeActive){spawnEnemyShot(enemy,false);enemy.nextShot=now+950+gameRng()*1050;}
      if(collidesNormalized(space.player,.03,enemy,enemy.r,w,h)){
        triggerCrashQuestion(enemy);
        break;
      }
    }
    space.enemies=space.enemies.filter(enemy=>!enemy.dead);
    triggerWaveCheckpointQuestion();
    if(!space.enemies.length&&space.waveCheckpointPassed){
      if(!space.waveCleared){space.waveCleared=true;space.transitionAt=now+1050;showEvent('VUELTA DE RIVALES F1 SUPERADA','good',1200);beep(620,.12,'triangle');}
      if(now>=space.transitionAt)beginWorldBoss();
    }
  }

  function spawnEnemyShot(source,bossShot){
    const player=state.space.player;
    const dx=player.x-source.x,dy=player.y-source.y;
    const length=Math.hypot(dx,dy)||1;
    const speed=bossShot?.43:.32;
    const count=bossShot&&source.pattern==='spread'?3:1;
    for(let i=0;i<count;i++){
      const offset=count===1?0:(i-1)*.08;
      state.space.enemyProjectiles.push({x:source.x,y:source.y+(source.r||.04)*.65,vx:dx/length*speed+offset,vy:dy/length*speed,r:bossShot?.008:.006,damage:bossShot?.75:.5,life:4,kind:bossShot?'boss':'enemy',dead:false});
    }
  }

  function guardianLayout(count){
    const layouts={
      1:[[.50,.24]],
      2:[[.34,.23],[.66,.23]],
      3:[[.23,.22],[.50,.27],[.77,.22]],
      4:[[.16,.22],[.39,.27],[.61,.27],[.84,.22]]
    };
    return layouts[count]||layouts[1];
  }

  function syncBossAggregate(boss){
    if(!boss?.members)return boss;
    boss.hp=boss.members.reduce((sum,member)=>sum+Math.max(0,member.hp),0);
    boss.maxHp=boss.members.reduce((sum,member)=>sum+member.maxHp,0);
    boss.dead=boss.members.every(member=>member.dead||member.hp<=0);
    boss.livingCount=boss.members.filter(member=>!member.dead&&member.hp>0).length;
    return boss;
  }

  
function beginWorldBoss(){
    if(state.completed)return;
    const world=currentWorldId();
    const names={1:'DUELISTAS F1 · EXISTENCIA',2:'DUELISTAS F1 · EXACTITUD',3:'DUELISTAS F1 · BERNOULLI',4:'DUELISTAS F1 · MODELOS'};
    const models=['ledger','parabola','harmonic','oracle'];
    const count=2;
    const layout=guardianLayout(count);
    const members=layout.map(([baseX,baseY],index)=>({
      id:`SPECIAL-F1-${world}-${index+1}`,
      x:baseX,y:baseY,baseX,baseY,
      r:.06,
      hp:1,maxHp:1,
      vx:(index%2?1:-1)*(.03+.005*world),phase:index*1.8,
      model:models[world-1],variant:index,dead:false,
      pattern:'single'
    }));
    state.space.stage='worldBoss';
    state.space.enemyProjectiles=[];
    state.space.enemies=[];
    state.space.specialRaceProgress=0;
    state.space.specialRaceTarget=2;
    state.space.boss={
      kind:'world',model:models[world-1],name:names[world],count,members,
      x:.5,y:.24,r:.082,hp:2,maxHp:2,
      vx:.10+.02*world,phase:0,shielded:true,challengePending:true,challengeAt:performance.now()+700,
      nextShot:performance.now()+2400,pattern:'single',dead:false,livingCount:count
    };
    state.space.waveCleared=false;
    showEvent(`${names[world]} · RESPONDE 2 PREGUNTAS CORRECTAS PARA CERRAR LA VUELTA`,'danger',2000);
    updateBossHud();
  }

  function beginFinalBoss(){
    state.phase='flight';
    state.space.stage='finalBoss';
    state.space.objects=[];
    state.space.enemies=[];
    state.space.enemyProjectiles=[];
    state.space.finalMaxLives=4;
    state.space.finalLives=4;
    state.space.finalRound=1;
    state.space.finalDefeatPending=false;
    spawnFinalBossRound();
    showEvent('F1 META FINAL · 4 VALIDACIONES MATEMÁTICAS','danger',1900);
    beep(95,.35,'sawtooth');
    updateBossHud();
  }

  function spawnFinalBossRound(){
    const space=state.space;
    const round=clamp(Number(space.finalRound||1),1,4);
    const remaining=clamp(Number(space.finalLives||4),1,4);
    const model=round%2===1?'swan':'leviathan';
    const names=['F1 DELTA','F1 SIGMA','F1 OMEGA','F1 INFINITO'];
    const hp=CONFIG.finalBossHp[round-1]||CONFIG.finalBossHp.at(-1);
    space.boss={
      kind:'final',model,name:names[round-1],form:round,x:.5,y:.16,r:.10+round*.008,
      hp,maxHp:hp,vx:.15+round*.025,phase:0,
      shielded:false,challengePending:false,challengeAt:0,nextShot:performance.now()+1500,
      pattern:round>=2?'spread':'single',dead:false,livesRemaining:remaining
    };
    space.enemyProjectiles=[];
    space.finalDefeatPending=false;
    showEvent(`${names[round-1]} · VIDA ${remaining} / 4`,'danger',1300);
  }

  function triggerFinalLifeQuestion(){
    const space=state.space;
    if(!space||space.stage!=='finalBoss'||space.finalDefeatPending)return;
    space.finalDefeatPending=true;
    const pool=missionPools.finalLives||[];
    const cursor=missionPools.finalLifeCursor||0;
    missionPools.finalLifeCursor=cursor+1;
    const q=deepClone(pool[cursor%pool.length]);
    q.id=`FINAL-LIFE-${cursor+1}-${q.sourceId||q.id}`;
    openChallenge(q,'finalBossLife',{
      reward:(state.grading.finalBossValue||0)/4,
      penalty:Math.max(state.grading.normalValue||.03,(state.grading.finalBossValue||.1)/4),
      cover:0,
      lifeBefore:space.finalLives,
      round:space.finalRound
    });
  }

  function updateBoss(dt,now,w,h){
    const boss=state.space.boss;
    if(!boss||boss.dead)return;
    boss.phase+=dt;

    if(boss.members){
      for(const member of boss.members){
        if(member.dead)continue;
        member.phase+=dt*(1.05+member.variant*.08);
        member.x=clamp(member.baseX+Math.sin(member.phase)*(.035+.005*member.variant),.07,.93);
        member.y=member.baseY+Math.cos(member.phase*.75)*.018;
        if(!boss.shielded&&collidesNormalized(state.space.player,.03,member,member.r*.78,w,h))damagePlayer(1.25,`colisión con F1 especial ${member.variant+1}`);
      }
      syncBossAggregate(boss);
    }else{
      boss.x+=boss.vx*dt;
      if(boss.x<.16||boss.x>.84){boss.vx*=-1;boss.x=clamp(boss.x,.16,.84);}
      boss.y=.20+Math.sin(boss.phase*(boss.kind==='final'?1.8:1.25))*.025;
      if(!boss.shielded&&collidesNormalized(state.space.player,.03,boss,boss.r*.78,w,h))damagePlayer(1.25,'colisión con el F1 especial de la vuelta');
    }

    if(boss.challengePending&&now>=boss.challengeAt&&state.phase==='flight'){
      boss.challengePending=false;
      triggerBossQuestion(boss.kind==='final'?'finalBoss':'worldBoss');
      return;
    }
    if(!boss.shielded&&now>=boss.nextShot){
      spawnBossPattern(boss);
      boss.nextShot=now+(boss.kind==='final'?700:1050)-Math.min(250,(boss.form||1)*100)+gameRng()*380;
    }
  }

  function spawnBossPattern(boss){
    if(boss.members){
      const living=boss.members.filter(member=>!member.dead&&member.hp>0);
      for(const member of living)spawnEnemyShot(member,true);
      return;
    }
    if(boss.kind==='final'&&boss.form>=2){
      const player=state.space.player;
      const dx=player.x-boss.x,dy=player.y-boss.y;const len=Math.hypot(dx,dy)||1;
      for(let i=-2;i<=2;i++)state.space.enemyProjectiles.push({x:boss.x,y:boss.y+.05,vx:dx/len*.38+i*.055,vy:dy/len*.38,r:.008,damage:.7,life:4,kind:'boss',dead:false});
    }else spawnEnemyShot(boss,true);
  }

  function triggerBossQuestion(kind){
    const world=currentWorldId();
    let pool,cursor;
    if(kind==='finalBoss'){
      pool=missionPools.finalBoss;
      cursor=missionPools.finalBossCursor||0;
      missionPools.finalBossCursor=cursor+1;
    }else{
      pool=missionPools.boss[world];
      cursor=missionPools.bossCursor[world]||0;
      missionPools.bossCursor[world]=cursor+1;
    }
    const q=deepClone(pool[cursor%pool.length]);
    q.id=`${kind.toUpperCase()}-${q.world}-${cursor+1}-${q.sourceId||q.id}`;
    const reward=kind==='finalBoss'?state.grading.finalBossValue:state.grading.worldBossValue;
    openChallenge(q,kind,{reward,cover:0});
  }

  function updateProjectiles(dt,now,w,h){
    const space=state.space;
    for(const projectile of space.projectiles){
      projectile.x+=projectile.vx*dt;
      projectile.y+=projectile.vy*dt;
      projectile.life-=dt;
      if(projectile.life<=0||projectile.y<-.08||projectile.x<-.05||projectile.x>1.05)projectile.dead=true;
    }

    if(space.stage==='field'){
      outer:for(const projectile of space.projectiles){
        if(projectile.dead)continue;
        for(const object of space.objects){
          if(object.dead)continue;
          if(collidesNormalized(projectile,projectile.r,object,object.r,w,h)){
            if(object.kind==='data'||object.kind==='anomaly'){
              projectile.dead=true;
              addScoreFloat('SIN EFECTO',projectile.x,projectile.y,'info');
              break;
            }
            projectile.dead=true;
            object.hp--;
            addExplosion(object.x,object.y,object.r*.6,'pulse');
            if(object.hp<=0){
              object.dead=true;
              if(object.kind==='mine'){state.stats.minesDestroyed++;addScoreFloat('MINA NEUTRALIZADA',object.x,object.y,'info');}
              else{state.stats.scrapDestroyed++;addScoreFloat('RIESGO DISUELTO',object.x,object.y,'info');}
              beep(260,.055,'square');
            }
            break;
          }
        }
      }
      space.objects=space.objects.filter(object=>!object.dead);
    }

    if(space.stage==='wave'){
      for(const projectile of space.projectiles){
        if(projectile.dead)continue;
        for(const enemy of space.enemies){
          if(enemy.dead)continue;
          if(collidesNormalized(projectile,projectile.r,enemy,enemy.r,w,h)){
            projectile.dead=true;enemy.hp--;addExplosion(projectile.x,projectile.y,.014,'pulse');
            if(enemy.hp<=0){enemy.dead=true;space.waveDestroyedCount=(space.waveDestroyedCount||0)+1;state.stats.enemiesDestroyed++;addExplosion(enemy.x,enemy.y,enemy.r,'danger');addScoreFloat('RIVAL SUPERADO',enemy.x,enemy.y,'good');beep(390,.08,'square');}
            break;
          }
        }
      }
      space.enemies=space.enemies.filter(enemy=>!enemy.dead);
      triggerWaveCheckpointQuestion();
    }

    if((space.stage==='worldBoss'||space.stage==='finalBoss')&&space.boss&&!space.boss.shielded){
      const boss=space.boss;
      for(const projectile of space.projectiles){
        if(projectile.dead)continue;
        if(boss.members){
          const target=boss.members.find(member=>!member.dead&&member.hp>0&&collidesNormalized(projectile,projectile.r,member,member.r,w,h));
          if(!target)continue;
          projectile.dead=true;target.hp--;addExplosion(projectile.x,projectile.y,.018,'pulse');
          if(target.hp<=0){
            target.hp=0;target.dead=true;
            addExplosion(target.x,target.y,target.r*1.35,'boss');
            addScoreFloat(`F1 ESPECIAL ${target.variant+1} SUPERADO`,target.x,target.y,'good');
            beep(120,.22,'sawtooth');
          }
          syncBossAggregate(boss);
          if(boss.dead){defeatBoss();break;}
        }else if(collidesNormalized(projectile,projectile.r,boss,boss.r,w,h)){
          projectile.dead=true;boss.hp--;addExplosion(projectile.x,projectile.y,.018,'pulse');
          if(boss.hp<=0){defeatBoss();break;}
        }
      }
    }
    space.projectiles=space.projectiles.filter(projectile=>!projectile.dead);
  }

  function updateEnemyProjectiles(dt,now,w,h){
    const space=state.space;
    for(const projectile of space.enemyProjectiles){
      projectile.x+=projectile.vx*dt;
      projectile.y+=projectile.vy*dt;
      projectile.life-=dt;
      if(projectile.life<=0||projectile.x<-.08||projectile.x>1.08||projectile.y<-.1||projectile.y>1.1){projectile.dead=true;continue;}
      if(now<space.invulnerableUntil)continue;
      if(collidesNormalized(projectile,projectile.r,space.player,.029,w,h)){
        projectile.dead=true;damagePlayer(projectile.damage,projectile.kind==='boss'?'ataque del F1 especial':'ataque del rival');
      }
    }
    space.enemyProjectiles=space.enemyProjectiles.filter(projectile=>!projectile.dead);
  }

  function firePulse(){
    if(!state.space||state.completed||state.phase!=='flight'||state.space.stage==='transition')return;
    const now=performance.now();
    if(now<state.space.nextFireAt)return;
    state.space.nextFireAt=now+CONFIG.fireCooldown;
    const player=state.space.player;
    state.space.projectiles.push({x:player.x-.014,y:player.y-.04,vx:-.025,vy:-1.05,r:.005,life:1.6,dead:false});
    state.space.projectiles.push({x:player.x+.014,y:player.y-.04,vx:.025,vy:-1.05,r:.005,life:1.6,dead:false});
    state.stats.shotsFired+=2;
    beep(610,.035,'square',.025);
  }

  function damagePlayer(amount,source){
    const now=performance.now();
    if(!state.space||now<state.space.invulnerableUntil||state.completed)return;
    state.hull=clamp(Math.round((state.hull-amount)*2)/2,0,CONFIG.hullMax);
    state.stats.totalDamage+=amount;
    state.streak=0;
    state.space.invulnerableUntil=now+850;
    state.space.flashUntil=now+360;
    addExplosion(state.space.player.x,state.space.player.y,.035,'danger');
    addScoreFloat(`DAÑO · ${source.toUpperCase()}`,state.space.player.x,state.space.player.y,'bad');
    beep(120,.16,'sawtooth');
    if(state.hull<=0){
      state.hull=2;
      state.stats.emergencyResets++;
      state.space.enemyProjectiles=[];
      applyScore(-.15,'REINICIO −0.15',state.space.player.x,state.space.player.y,'bad');
      showEvent('REINGRESO A LA CARRETERA · RESISTENCIA 2/5','danger',1500);
    }
    updateHUD(now);
    saveProgress();
  }

  function defeatBoss(){
    const boss=state.space.boss;
    if(!boss)return;
    if(!boss.members&&boss.dead)return;
    if(boss.members&&!boss.members.every(member=>member.dead||member.hp<=0))return;
    boss.dead=true;
    state.stats.bossesDestroyed++;
    if(boss.members){
      for(const member of boss.members)addExplosion(member.x,member.y,member.r*1.15,'boss');
    }else addExplosion(boss.x,boss.y,boss.r*1.3,'boss');
    beep(90,.5,'sawtooth');

    if(state.space.stage==='worldBoss'){
      const world=currentWorldId();
      if(!state.completedWorlds.includes(world))state.completedWorlds.push(world);
      const isLastSelectedWorld=state.worldIndex===state.selectedWorlds.length-1;
      if(!isLastSelectedWorld){
        const secured=state.completedWorlds.length*state.grading.worldValue;
        secureScoreFloor(secured,'VUELTA SUPERADA · PISO FIJO');
      }else{
        showEvent(`${boss.name} DESMANTELADO · FALTA EL NIVEL FINAL`,'good',1700);
      }
      state.space.stage='transition';
      state.phase='transition';
      state.space.transitionAt=performance.now()+2100;
      state.space.transitionTarget=isLastSelectedWorld?'finalBoss':'nextWorld';
      buildWorldLadder();
      saveProgress();
      return;
    }

    if(state.space.stage==='finalBoss'){
      state.space.finalLives=Math.max(0,Number(state.space.finalLives||4)-1);
      state.space.finalRound=Math.min(4,Number(state.space.finalRound||1));
      showEvent(`F1 META SUPERADO · VALIDA LA ETAPA ${state.space.finalRound}`,'danger',1500);
      triggerFinalLifeQuestion();
      return;
    }
  }

  function updateTransition(now){
    if(now<state.space.transitionAt)return;
    const target=state.space.transitionTarget;
    if(target==='nextWorld')startWorld(state.worldIndex+1);
    else if(target==='finalBoss'){
      state.phase='flight';
      state.space.transitionTarget=null;
      beginFinalBoss();
    }
  }

  function collidesNormalized(a,ar,b,br,w,h){
    const dx=(a.x-b.x)*w,dy=(a.y-b.y)*h;
    return Math.hypot(dx,dy)<(ar+br)*Math.min(w,h)*.88;
  }

  function addExplosion(x,y,r,kind){
    if(!state.space)return;
    state.space.explosions.push({x,y,r,kind,life:1,age:0,seed:gameRng()*TAU});
  }

  function updateExplosions(dt){
    for(const explosion of state.space.explosions){explosion.age+=dt;explosion.life-=dt*1.45;}
    state.space.explosions=state.space.explosions.filter(explosion=>explosion.life>0);
  }

  function openChallenge(question,kind,config){
    if(!question||state.completed)return;
    state.phase='question';
    state.questionSerial++;
    const q=deepClone(question);
    q._hintUsed=false;
    q._attempts=0;
    state.currentChallenge={question:q,kind,reward:config.reward,penalty:config.penalty??null,cover:config.cover||0,resolved:false,target:config.target||null};
    selectedAnswer=null;
    answerLocked=false;
    pendingContinue=null;
    questionStartedAt=Date.now();

    els.drawer.hidden=false;
    els.continue.hidden=true;
    els.submit.hidden=false;
    els.submit.disabled=false;
    els.hint.disabled=false;
    els.messageKind.textContent=challengeLabel(kind);
    els.qCounter.textContent=questionCounterLabel(kind);
    els.qBadge.textContent=q.badge;
    const risk=config.penalty??defaultPenalty(kind,config.reward);
    els.qValue.textContent=`+${config.reward.toFixed(2)} / −${risk.toFixed(2)}`;
    els.visualCaption.textContent=visualCaption(q.visual);
    els.qBody.innerHTML=q.prompt;
    renderAnswerArea(q);
    setFeedback('Selecciona o escribe una respuesta y luego valida el procedimiento.','neutral');
    typeset().then(()=>{resizeCanvas(els.mini);drawCurrentVisual();});
    updateHUD(performance.now());
  }

  function challengeLabel(kind){
    if(kind==='waveCheckpoint'&&state.currentChallenge?.target?.kind==='enemyCrash')return 'CHOQUE CON F1 RIVAL · CALCULADORA';
    if(kind==='worldBoss')return 'DUELISTAS F1 ESPECIALES';
    return ({normal:'PIT DE ASISTENCIA ACADÉMICA',anomaly:'CAMIÓN PITS TURBO ESPECIAL',waveCheckpoint:'CONTROL DE MEDIA CARRERA',worldBoss:'DUELISTAS F1 ESPECIALES',finalBoss:'META FINAL',finalBossLife:'VALIDACIÓN DE ETAPA FINAL'})[kind]||'DESAFÍO';
  }

  function questionCounterLabel(kind){
    if(kind==='normal')return `PREGUNTA ${state.worldProgress+1} / ${CONFIG.questionsPerWorld} DE LA VUELTA`;
    if(kind==='anomaly')return `CAMIÓN PITS TURBO ${Math.min(CONFIG.turboPitsPerLap,Number(state.anomalyUsed[currentWorldId()]||0)+1)} / ${CONFIG.turboPitsPerLap} · BONO ×${state.currentChallenge?.cover||3}`;
    if(kind==='waveCheckpoint'&&state.currentChallenge?.target?.kind==='enemyCrash')return 'CHOQUE F1 · RESUELVE Y LO INMOVILIZAS';
    if(kind==='waveCheckpoint')return `CONTROL 50 % · INTENTO ${state.space?.waveCheckpointAttempts||1}`;
    if(kind==='worldBoss')return `F1 ESPECIALES · ${state.space?.specialRaceProgress||0} / ${state.space?.specialRaceTarget||2} SUPERADAS`;
    if(kind==='finalBossLife')return `CAMIÓN FINAL · ETAPA ${state.space?.finalRound||1} DE 4`;
    return `META FINAL`;
  }

  function visualCaption(visual){
    const labels={plot:'GRÁFICA MATEMÁTICA',mapping:'RELACIÓN ENTRE VARIABLES',model:'TABLERO DE CÁLCULO',composition:'SECUENCIA DE OPERACIONES',table:'TABLA DE PROCEDIMIENTO',catalog:'CATÁLOGO DE REGLAS',sets:'INTERSECCIÓN DE CONDICIONES',transformCards:'PROTOCOLO MATEMÁTICO',piecewise:'MODELO POR TRAMOS'};
    return labels[visual?.kind]||'LECTURA MATEMÁTICA';
  }

  function calculatorMarkup(inputId,previewId,{answerMode=false}={}){
    const label=answerMode?'RESPUESTA MATEMÁTICA':'CALCULADORA DE APOYO';
    const help=answerMode
      ?'Escribe o construye una respuesta exacta. Se aceptan π, e, raíces, potencias, fracciones y paréntesis.'
      :'Utiliza este teclado como borrador de cálculo. La selección de la respuesta se realiza en las opciones superiores.';
    return `<div class="math-calculator ${answerMode?'answer-calculator':'scratch-calculator'}" aria-label="${label}">
      <div class="calculator-title"><strong>${label}</strong><span>${answerMode?'ENTRADA EVALUADA':'BORRADOR NO EVALUADO'}</span></div>
      <div class="math-entry-row">
        <input id="${inputId}" class="numeric-input math-expression-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${label}" placeholder="Ej. π, 3π/2, sqrt(2), e^2">
        <div id="${previewId}" class="math-expression-preview" aria-live="polite">\(\text{Escribe una expresión}\)</div>
      </div>
      <div class="math-keypad" role="group" aria-label="Teclado matemático">
        <button type="button" data-math-key="7">7</button><button type="button" data-math-key="8">8</button><button type="button" data-math-key="9">9</button><button type="button" data-math-key="/">÷</button><button type="button" data-math-key="pi" class="constant-key">π</button>
        <button type="button" data-math-key="4">4</button><button type="button" data-math-key="5">5</button><button type="button" data-math-key="6">6</button><button type="button" data-math-key="*">×</button><button type="button" data-math-key="e" class="constant-key">e</button>
        <button type="button" data-math-key="1">1</button><button type="button" data-math-key="2">2</button><button type="button" data-math-key="3">3</button><button type="button" data-math-key="-">−</button><button type="button" data-math-key="^">xʸ</button>
        <button type="button" data-math-key="0">0</button><button type="button" data-math-key=".">.</button><button type="button" data-math-key="(">(</button><button type="button" data-math-key=")">)</button><button type="button" data-math-key="+">+</button>
        <button type="button" data-math-key="sqrt(" class="function-key">√</button><button type="button" data-math-key="BACK" class="utility-key">⌫</button><button type="button" data-math-key="CLEAR" class="utility-key wide-key">LIMPIAR</button>
      </div>
      <span class="numeric-help">${help}</span>
    </div>`;
  }

  function attachMathCalculator(inputId,previewId,{submitOnEnter=false}={}){
    const input=$(`#${inputId}`);
    const preview=$(`#${previewId}`);
    if(!input||!preview)return;
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&submitOnEnter){event.preventDefault();submitAnswer();}
    });
    input.addEventListener('input',()=>updateMathExpressionPreview(inputId,previewId));
    const calculator=input.closest('.math-calculator');
    $$('.math-keypad button',calculator).forEach(button=>button.addEventListener('click',()=>handleMathKey(button.dataset.mathKey||'',inputId,previewId)));
    requestAnimationFrame(()=>updateMathExpressionPreview(inputId,previewId));
  }

  function renderAnswerArea(q){
    if(q.type==='numeric'){
      els.answers.innerHTML=calculatorMarkup('numericAnswer','mathExpressionPreview',{answerMode:true});
      attachMathCalculator('numericAnswer','mathExpressionPreview',{submitOnEnter:true});
      requestAnimationFrame(()=>$('#numericAnswer')?.focus());
      return;
    }
    let answerHtml='';
    if(q.type==='tf'){
      answerHtml=`<div class="option-grid tf-grid"><button class="option-btn" type="button" data-value="true"><span class="option-letter">V</span><span class="option-content">VERDADERO</span></button><button class="option-btn" type="button" data-value="false"><span class="option-letter">F</span><span class="option-content">FALSO</span></button></div>`;
    }else{
      answerHtml=`<div class="option-grid">${q.options.map((option,index)=>`<button class="option-btn" type="button" data-value="${index}"><span class="option-letter">${option.letter||String.fromCharCode(65+index)}</span><span class="option-content">${option.html}</span></button>`).join('')}</div>`;
    }
    els.answers.innerHTML=answerHtml+calculatorMarkup('scratchInput','scratchPreview',{answerMode:false});
    $$('.option-btn').forEach(button=>button.addEventListener('click',()=>selectAnswer(button.dataset.value,button)));
    attachMathCalculator('scratchInput','scratchPreview',{submitOnEnter:false});
  }

  function selectAnswer(raw,button){
    if(answerLocked||button.disabled)return;
    const q=state.currentChallenge?.question;
    selectedAnswer=q.type==='tf'?raw==='true':Number(raw);
    $$('.option-btn').forEach(item=>item.classList.remove('selected'));
    button.classList.add('selected');
    beep(510,.035,'sine',.025);
  }

  function submitAnswer(){
    if(answerLocked||!state.currentChallenge)return;
    const challenge=state.currentChallenge;
    const q=challenge.question;
    let value=selectedAnswer;
    if(q.type==='numeric'){
      const input=$('#numericAnswer');
      value=parseNumeric(input?.value||'');
      if(!Number.isFinite(value)){toast('Escribe una respuesta numérica válida.');return;}
    }else if(value===null){toast('Selecciona una respuesta.');return;}

    q._attempts++;
    const correct=isCorrect(q,value);
    if(correct)resolveCorrectAnswer(challenge,value);
    else resolveWrongAnswer(challenge,value);
  }

  function handleMathKey(key,inputId='numericAnswer',previewId='mathExpressionPreview'){
    const input=$(`#${inputId}`);
    if(!input)return;
    const start=input.selectionStart??input.value.length;
    const end=input.selectionEnd??start;
    if(key==='CLEAR'){
      input.value='';
      input.setSelectionRange(0,0);
    }else if(key==='BACK'){
      if(start!==end)input.setRangeText('',start,end,'end');
      else if(start>0)input.setRangeText('',start-1,start,'end');
    }else input.setRangeText(key,start,end,'end');
    input.focus();
    input.dispatchEvent(new Event('input',{bubbles:true}));
    updateMathExpressionPreview(inputId,previewId);
    beep(470,.025,'sine',.018);
  }

  function updateMathExpressionPreview(inputId='numericAnswer',previewId='mathExpressionPreview'){
    const input=$(`#${inputId}`);
    const preview=$(`#${previewId}`);
    if(!input||!preview)return;
    const raw=input.value.trim();
    if(!raw){preview.classList.remove('invalid');preview.innerHTML='\\(\\text{Escribe una expresión}\\)';typeset([preview]);return;}
    try{
      const parsed=parseMathExpression(raw,true);
      preview.classList.remove('invalid');
      preview.innerHTML=`\\[${mathAstToLatex(parsed.ast)}\\]`;
    }catch(_error){
      preview.classList.add('invalid');
      preview.innerHTML='\\(\\text{Expresión incompleta o no válida}\\)';
    }
    typeset([preview]);
  }

  function tokenizeMathExpression(raw){
    const source=String(raw??'')
      .trim()
      .replace(/,/g,'.')
      .replace(/[×·]/g,'*')
      .replace(/÷/g,'/')
      .replace(/−/g,'-')
      .replace(/π/gi,'pi')
      .replace(/√/g,'sqrt');
    const tokens=[];
    let i=0;
    while(i<source.length){
      const ch=source[i];
      if(/\s/.test(ch)){i++;continue;}
      if(/[0-9.]/.test(ch)){
        const match=source.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
        if(!match)throw new Error('Número inválido');
        const value=Number(match[0]);
        if(!Number.isFinite(value))throw new Error('Número inválido');
        tokens.push({type:'number',value,raw:match[0]});i+=match[0].length;continue;
      }
      if(/[A-Za-z]/.test(ch)){
        const match=source.slice(i).match(/^[A-Za-z]+/);
        const name=match[0].toLowerCase();
        if(!['pi','e','sqrt'].includes(name))throw new Error('Símbolo no permitido');
        tokens.push({type:name==='sqrt'?'function':'constant',value:name});i+=match[0].length;continue;
      }
      if('+-*/^()'.includes(ch)){tokens.push({type:ch});i++;continue;}
      throw new Error('Carácter no permitido');
    }
    const expanded=[];
    const endsValue=t=>t&&(t.type==='number'||t.type==='constant'||t.type===')');
    const startsValue=t=>t&&(t.type==='number'||t.type==='constant'||t.type==='function'||t.type==='(');
    tokens.forEach((token,index)=>{
      const previous=expanded.at(-1);
      if(endsValue(previous)&&startsValue(token))expanded.push({type:'*'});
      expanded.push(token);
    });
    return expanded;
  }

  function parseMathExpression(raw,withAst=false){
    const tokens=tokenizeMathExpression(raw);
    let position=0;
    const peek=()=>tokens[position];
    const take=type=>peek()?.type===type?tokens[position++]:null;
    const parseExpression=()=>{
      let node=parseTerm();
      while(peek()&&['+','-'].includes(peek().type)){
        const op=tokens[position++].type;node={type:'binary',op,left:node,right:parseTerm()};
      }
      return node;
    };
    const parseTerm=()=>{
      let node=parseUnary();
      while(peek()&&['*','/'].includes(peek().type)){
        const op=tokens[position++].type;node={type:'binary',op,left:node,right:parseUnary()};
      }
      return node;
    };
    const parseUnary=()=>{
      if(take('+'))return parseUnary();
      if(take('-'))return{type:'unary',op:'-',value:parseUnary()};
      return parsePower();
    };
    const parsePower=()=>{
      let node=parsePrimary();
      if(take('^'))node={type:'binary',op:'^',left:node,right:parseUnary()};
      return node;
    };
    const parsePrimary=()=>{
      const token=peek();
      if(!token)throw new Error('Expresión incompleta');
      if(token.type==='number'){position++;return{type:'number',value:token.value,raw:token.raw};}
      if(token.type==='constant'){position++;return{type:'constant',name:token.value};}
      if(token.type==='function'){
        position++;
        const argument=take('(')?(()=>{const node=parseExpression();if(!take(')'))throw new Error('Falta paréntesis');return node;})():parsePrimary();
        return{type:'function',name:token.value,argument};
      }
      if(take('(')){
        const node=parseExpression();if(!take(')'))throw new Error('Falta paréntesis');return{type:'group',value:node};
      }
      throw new Error('Expresión no válida');
    };
    const ast=parseExpression();
    if(position!==tokens.length)throw new Error('Expresión no válida');
    const evaluate=node=>{
      switch(node.type){
        case'number':return node.value;
        case'constant':return node.name==='pi'?Math.PI:Math.E;
        case'group':return evaluate(node.value);
        case'unary':return-evaluate(node.value);
        case'function':{
          const value=evaluate(node.argument);return node.name==='sqrt'&&value>=0?Math.sqrt(value):NaN;
        }
        case'binary':{
          const a=evaluate(node.left),b=evaluate(node.right);
          if(node.op==='+')return a+b;if(node.op==='-')return a-b;if(node.op==='*')return a*b;if(node.op==='/')return b===0?NaN:a/b;if(node.op==='^')return Math.pow(a,b);
        }
      }
      return NaN;
    };
    const value=evaluate(ast);
    if(!Number.isFinite(value))throw new Error('Resultado no finito');
    return withAst?{value,ast}:value;
  }

  function mathAstToLatex(node,parentPrecedence=0){
    const precedence={'+':1,'-':1,'*':2,'/':2,'^':3};
    if(node.type==='number')return node.raw||String(node.value);
    if(node.type==='constant')return node.name==='pi'?'\\pi':'e';
    if(node.type==='group')return`\\left(${mathAstToLatex(node.value)}\\right)`;
    if(node.type==='unary')return`-${mathAstToLatex(node.value,4)}`;
    if(node.type==='function')return`\\sqrt{${mathAstToLatex(node.argument)}}`;
    if(node.type==='binary'){
      const current=precedence[node.op];
      let latex;
      if(node.op==='/')latex=`\\dfrac{${mathAstToLatex(node.left)}}{${mathAstToLatex(node.right)}}`;
      else if(node.op==='^')latex=`${mathAstToLatex(node.left,current)}^{${mathAstToLatex(node.right)}}`;
      else{
        const operator=node.op==='*'?'\\cdot':node.op;
        latex=`${mathAstToLatex(node.left,current)} ${operator} ${mathAstToLatex(node.right,current+(node.op==='-'?1:0))}`;
      }
      return current<parentPrecedence?`\\left(${latex}\\right)`:latex;
    }
    return'';
  }

  function parseNumeric(raw){
    try{return parseMathExpression(raw,false);}catch(_error){return NaN;}
  }

  function isCorrect(q,value){
    if(q.type==='numeric')return Math.abs(Number(value)-Number(q.answerValue))<=(q.tolerance??1e-9);
    if(q.type==='tf')return value===q.answer;
    return Number(value)===Number(q.answer);
  }

  function defaultPenalty(kind,reward){
    if(kind==='normal')return state.grading?.normalValue*.5||Math.max(.02,reward*.5);
    if(kind==='anomaly')return state.grading?.normalValue||Math.max(.03,reward/3);
    return Math.min(kind.includes('Boss')?.08:.05,Math.max(.02,reward*.35));
  }

  function resolveCorrectAnswer(challenge,value){
    answerLocked=true;
    challenge.resolved=true;
    const q=challenge.question;
    const hintMultiplier=q._hintUsed?.75:1;
    const attemptMultiplier=q._attempts>1?.60:1;
    const reward=challenge.reward*hintMultiplier*attemptMultiplier;
    state.streak++;
    state.maxStreak=Math.max(state.maxStreak,state.streak);
    if(challenge.kind==='normal')state.stats.normalCorrect++;
    if(challenge.kind==='anomaly')state.stats.anomaliesSolved++;
    applyScore(reward,`+${reward.toFixed(2)}`,.5,.45,'good');
    recordAnswer(q,challenge,true,value,reward);
    revealCorrectState(q,value,true);
    const adjustments=[];
    if(q._hintUsed)adjustments.push('la pista conservó el 75% del valor');
    if(q._attempts>1)adjustments.push('el segundo intento conservó el 60% del valor');
    setFeedback(`<strong>Respuesta validada.</strong> ${q.explanation}${adjustments.length?`<br><em>${adjustments.join(' y ')}.</em>`:''}`,'good');
    els.submit.disabled=true;
    els.hint.disabled=true;
    els.continue.hidden=false;
    els.continue.textContent=continueLabel(challenge.kind,true);
    pendingContinue=()=>completeChallenge(challenge,true);
    beep(760,.13,'triangle');
    saveProgress();
  }

  function resolveWrongAnswer(challenge,value){
    const q=challenge.question;
    const penalty=challenge.penalty??defaultPenalty(challenge.kind,challenge.reward);
    state.streak=0;
    applyScore(-penalty,`−${penalty.toFixed(2)}`,.5,.45,'bad');
    damagePlayer(challenge.kind.includes('Boss')?1:.75,'respuesta incorrecta');
    recordAnswer(q,challenge,false,value,-penalty);
    revealCorrectState(q,value,false,q._attempts>=2);

    const maxAttempts=(challenge.kind==='waveCheckpoint'||challenge.kind==='finalBossLife')?1:(state.mode==='exam'?1:2);
    if(q._attempts<maxAttempts){
      setFeedback(`<strong>La respuesta no coincide.</strong> Revisa el procedimiento e inténtalo una vez más. ${q._hintUsed?'Usa la explicación de la pista.':'La pista sigue disponible.'}`,'bad');
      selectedAnswer=null;
      if(q.type==='numeric'){
        const input=$('#numericAnswer');if(input){input.value='';input.focus();}
      }else{
        const chosen=findOptionButton(q,value);if(chosen){chosen.disabled=true;chosen.classList.add('wrong');}
        $$('.option-btn').forEach(item=>item.classList.remove('selected'));
      }
      beep(170,.13,'sawtooth');
      saveProgress();
      return;
    }

    answerLocked=true;
    challenge.resolved=false;
    if(challenge.kind==='normal')state.stats.normalFailed++;
    if(challenge.kind==='anomaly')state.stats.anomaliesFailed++;
    setFeedback(`<strong>Desafío no resuelto.</strong> ${q.explanation}`,'bad');
    els.submit.disabled=true;
    els.hint.disabled=true;
    els.continue.hidden=false;
    els.continue.textContent=continueLabel(challenge.kind,false);
    pendingContinue=()=>completeChallenge(challenge,false);
    beep(120,.22,'sawtooth');
    saveProgress();
  }

  function revealCorrectState(q,value,correct,revealAnswer=false){
    if(q.type==='numeric')return;
    $$('.option-btn').forEach(button=>{
      const candidate=q.type==='tf'?button.dataset.value==='true':Number(button.dataset.value);
      if(candidate===value)button.classList.add(correct?'correct':'wrong');
      if(revealAnswer&&candidate===q.answer)button.classList.add('correct');
    });
  }

  function findOptionButton(q,value){
    return $$('.option-btn').find(button=>(q.type==='tf'?button.dataset.value==='true':Number(button.dataset.value))===value)||null;
  }

  function continueLabel(kind,success){
    if(kind==='normal')return success?'SALIR DE PITS Y CONTINUAR':'REGISTRAR ERROR Y SALIR DE PITS';
    if(kind==='anomaly')return success?'SALIR DEL CAMIÓN PITS CON BONO ×3':'SALIR DEL CAMIÓN PITS SIN BONO';
    if(kind==='waveCheckpoint'&&state.currentChallenge?.target?.kind==='enemyCrash')return success?'INMOVILIZAR F1 Y CONTINUAR':'DEJAR ESCAPAR AL F1';
    if(kind==='waveCheckpoint')return success?'CONFIRMAR RIVALES SUPERADOS':'REINCORPORAR RIVALES';
    if(kind==='finalBossLife')return success?'VALIDAR ETAPA DEFINITIVAMENTE':'RESTAURAR ETAPA DEL CAMIÓN';
    if(kind==='worldBoss'||kind==='finalBoss')return success?'REGISTRAR PUNTO Y CONTINUAR':'REINTENTAR EL DUELO';
    return 'CONTINUAR CARRERA';
  }

  function continueAfterFeedback(){
    if(typeof pendingContinue!=='function')return;
    const action=pendingContinue;
    pendingContinue=null;
    action();
  }

  function resolveQuestionTarget(challenge,success){
    const target=challenge?.target;
    if(!target||!state.space)return;
    const object=state.space.objects.find(item=>item.uid===target.uid);
    if(success){
      if(object){object.dead=true;object.challengeActive=false;}
      addExplosion(target.x,target.y,target.r*1.25,'data');
      addScoreFloat(target.kind==='anomaly'?'BONO ×3 · PIT TURBO':'RESPUESTA CORRECTA · ASISTENCIA COMPLETADA',target.x,target.y,'good');
      showEvent(target.kind==='anomaly'?'CAMIÓN PITS COMPLETADO · BONO ×3':'SERVICIO EN PITS COMPLETADO','good',1100);
      beep(980,.12,'triangle');
    }else{
      if(object){
        object.challengeActive=false;
        object.y=Math.max(-.12,object.y-.18);
        object.x=object.pitSide==='left'?.11:.89;
        object.speed=target.kind==='anomaly'?.12:.16;
        object.drift=0;
      }
      addExplosion(target.x,target.y,target.r*.7,target.kind==='anomaly'?'scrap':'danger');
      addScoreFloat(target.kind==='anomaly'?'PIT TURBO FALLADO · PENALIZACIÓN':'ERROR · PENALIZACIÓN',target.x,target.y,'bad');
      showEvent(target.kind==='anomaly'?'CAMIÓN PITS CERRADO; APARECERÁ OTRO':'RESPUESTA INCORRECTA · EL PUESTO DE PITS SE CIERRA','danger',1200);
      beep(140,.12,'sawtooth');
    }
    state.space.objects=state.space.objects.filter(item=>!item.dead);
  }


function completeLapStage(){
  const world=currentWorldId();
  if(!state.completedWorlds.includes(world))state.completedWorlds.push(world);
  const isLastSelectedWorld=state.worldIndex===state.selectedWorlds.length-1;
  if(!isLastSelectedWorld){
    const secured=state.completedWorlds.length*state.grading.worldValue;
    secureScoreFloor(secured,'VUELTA SUPERADA · PISO FIJO');
    state.space.stage='transition';
    state.phase='transition';
    state.space.transitionAt=performance.now()+1700;
    state.space.transitionTarget='nextWorld';
    showEvent(`VUELTA ${state.worldIndex+1} SUPERADA · AVANZAS A LA SIGUIENTE`, 'good', 1800);
    buildWorldLadder();
    saveProgress();
    return;
  }
  state.lockedScore=5;
  state.score=5;
  showEvent('ÚLTIMA VUELTA COMPLETADA · META FINAL · NOTA 5.00', 'good', 2300);
  updateHUD(performance.now());
  saveProgress();
  setTimeout(()=>finishMission(false),1200);
}

function completeChallenge(challenge,success){

    hideChallenge();
    const kind=challenge.kind;
    if(kind==='normal'){
      resolveQuestionTarget(challenge,success);
      if(success){
        state.worldProgress=Math.min(CONFIG.questionsPerWorld,state.worldProgress+1);
        state.normalResolved++;
      }
      state.phase='flight';
      if(state.worldProgress>=CONFIG.questionsPerWorld){state.space.objects=[];state.space.transitionAt=performance.now()+850;showEvent('25 ASISTENCIAS ACADÉMICAS COMPLETADAS','good',1300);}
    }else if(kind==='anomaly'){
      resolveQuestionTarget(challenge,success);
      if(success){
        const advance=Math.min(3,Math.max(0,CONFIG.questionsPerWorld-state.worldProgress));
        state.worldProgress=Math.min(CONFIG.questionsPerWorld,state.worldProgress+advance);
        state.normalResolved+=advance;
        showEvent(`CAMIÓN PITS SUPERADO · +${advance} DESAFÍOS DE AVANCE`,'good',1450);
      }
      state.phase='flight';
      if(state.worldProgress>=CONFIG.questionsPerWorld){
        state.space.objects=[];
        state.space.transitionAt=performance.now()+850;
        showEvent('VUELTA COMPLETADA CON BONO TURBO','good',1500);
      }
    
}else if(kind==='waveCheckpoint'){
  state.phase='flight';
  if(challenge.target?.kind==='enemyCrash'){
    const enemyId=challenge.target.id;
    const enemy=state.space.enemies.find(item=>item.id===enemyId);
    state.space.waveCrashPending=false;
    if(success){
      if(enemy)enemy.dead=true;
      state.space.enemies=state.space.enemies.filter(item=>!item.dead);
      state.space.waveDestroyedCount=(state.space.waveDestroyedCount||0)+1;
      state.stats.enemiesDestroyed++;
      addScoreFloat('F1 INMOVILIZADO',challenge.target.x,challenge.target.y,'good');
      showEvent('RESPUESTA CORRECTA · EL F1 QUEDA INMOVILIZADO EN LA VÍA','good',1500);
      beep(780,.11,'triangle');
    }else{
      if(enemy)enemy.challengeActive=false;
      damagePlayer(.5,'choque con F1 rival');
      showEvent('ERROR DE CALCULADORA · EL F1 SIGUE PRESIONANDO','danger',1400);
    }
  }else if(success){
    state.space.waveCheckpointPassed=true;
    state.space.waveCheckpointPending=false;
    state.stats.waveChecksCorrect++;
    showEvent('CONTROL SUPERADO · LOS RIVALES NO PUEDEN REGRESAR','good',1500);
  }else{
    state.stats.waveChecksFailed++;
    respawnWaveDestroyedEnemies();
  }
}else if(kind==='finalBossLife')
{
      state.phase='flight';
      const space=state.space;
      if(success){
        state.stats.finalLivesValidated++;
        space.finalDefeatPending=false;
        if(space.finalLives<=0){
          state.lockedScore=5;
          state.score=5;
          showEvent('CUATRO VIDAS ELIMINADAS · NOTA 5.00 ASEGURADA','good',2200);
          updateHUD(performance.now());
          saveProgress();
          setTimeout(()=>finishMission(false),1200);
        }else{
          space.finalRound=Math.min(4,(space.finalRound||1)+1);
          spawnFinalBossRound();
        }
      }else{
        state.stats.finalLifeFailures++;
        space.finalLives=Math.min(space.finalMaxLives||4,(space.finalLives||0)+1);
        space.finalDefeatPending=false;
        showEvent(`RESPUESTA INCORRECTA · EL F1 META RECUPERA UNA ETAPA (${space.finalLives}/4)`,'danger',1900);
        spawnFinalBossRound();
      }
    
}else if(kind==='worldBoss'||kind==='finalBoss'){
  state.phase='flight';
  const boss=state.space.boss;
  if(kind==='worldBoss'){
    if(success){
      state.space.specialRaceProgress=(state.space.specialRaceProgress||0)+1;
      if(state.space.specialRaceProgress>=(state.space.specialRaceTarget||2)){
        showEvent('DOS PREGUNTAS SUPERADAS · VUELTA CERRADA', 'good', 1700);
        completeLapStage();
      }else{
        showEvent(`F1 ESPECIAL SUPERADO · ${state.space.specialRaceProgress}/2`, 'good', 1350);
        if(boss){boss.challengePending=true;boss.challengeAt=performance.now()+700;}
      }
    }else if(boss){
      boss.challengePending=true;
      boss.challengeAt=performance.now()+700;
      showEvent('REINTENTO CONTRA LOS F1 ESPECIALES', 'danger', 1200);
    }
  }else if(boss){
    if(success){
      boss.shielded=false;
      boss.challengePending=false;
      state.space.invulnerableUntil=performance.now()+700;
      showEvent('BLINDAJE MATEMÁTICO DESACTIVADO','good',1000);
    }else{
      boss.shielded=true;
      boss.challengePending=true;
      boss.challengeAt=performance.now()+650;
      showEvent('EL BLINDAJE SE REACTIVA','danger',900);
    }
  }
}
selectedAnswer=null;
    updateHUD(performance.now());
    saveProgress();
  }

  function hideChallenge(){
    els.drawer.hidden=true;
    els.qBody.innerHTML='';
    els.answers.innerHTML='';
    mctx.clearRect(0,0,els.mini.width,els.mini.height);
    state.currentChallenge=null;
    answerLocked=true;
    els.continue.hidden=true;
    els.submit.hidden=false;
  }

  function showHint(){
    const q=state.currentChallenge?.question;
    if(!q||q._hintUsed||answerLocked)return;
    q._hintUsed=true;
    state.hints++;
    els.hint.disabled=true;
    const reduced=state.currentChallenge.reward*.75;
    const risk=state.currentChallenge.penalty??defaultPenalty(state.currentChallenge.kind,state.currentChallenge.reward);
    els.qValue.textContent=`+${reduced.toFixed(2)} / −${risk.toFixed(2)}`;
    setFeedback(`<strong>Pista:</strong> ${q.hint}`,'hinting');
    typeset();
    saveProgress();
  }

  function recordAnswer(q,challenge,correct,value,delta){
    state.answers.push({
      id:q.id,sourceId:q.sourceId||q.id,world:q.world,badge:q.badge,event:challenge.kind,
      correct,value:formatResponseValue(q,value),expected:correctAnswerText(q),delta:Number(delta.toFixed(4)),
      valueHtml:responseHtml(q,value),expectedHtml:correctAnswerHtml(q),
      attempt:q._attempts,hint:!!q._hintUsed,hintText:q.hint||'',timeSec:Math.max(0,Math.round((Date.now()-questionStartedAt)/1000)),
      prompt:stripHtml(q.prompt),promptHtml:q.prompt||'',explanation:stripHtml(q.explanation),explanationHtml:q.explanation||''
    });
  }

  function formatResponseValue(q,value){
    if(q.type==='tf')return value?'Verdadero':'Falso';
    if(q.type==='numeric')return cleanDisplayNumber(value);
    return stripHtml(q.options?.[Number(value)]?.html||String(value));
  }

  function correctAnswerText(q){
    if(q.type==='numeric')return cleanDisplayNumber(q.answerValue);
    if(q.type==='tf')return q.answer?'Verdadero':'Falso';
    return stripHtml(q.options?.[q.answer]?.html||'');
  }

  function responseHtml(q,value){
    if(q.type==='numeric')return escapeHtml(cleanDisplayNumber(value));
    if(q.type==='tf')return value?'Verdadero':'Falso';
    return q.options?.[Number(value)]?.html||escapeHtml(String(value));
  }

  function correctAnswerHtml(q){
    if(q.type==='numeric')return escapeHtml(cleanDisplayNumber(q.answerValue));
    if(q.type==='tf')return q.answer?'Verdadero':'Falso';
    return q.options?.[q.answer]?.html||'';
  }

  function cleanDisplayNumber(value){
    const number=Number(value);
    return Number.isInteger(number)?String(number):String(Number(number.toFixed(6)));
  }

  function securedFloor(){
    return clamp(Number(state.lockedScore||0),0,5);
  }

  function currentScoreCeiling(){
    const floor=securedFloor();
    const worldValue=Number(state.grading?.worldValue||5);
    const isLastWorld=state.worldIndex===state.selectedWorlds.length-1;
    const stage=state.space?.stage||'field';
    const reserveFinalBoss=isLastWorld&&stage!=='finalBoss'&&!state.completed;
    const available=reserveFinalBoss?worldValue*.90:worldValue;
    return clamp(floor+available,floor,5);
  }

  function secureScoreFloor(target,label='PUNTAJE ASEGURADO'){
    const next=clamp(Number(target)||0,0,5);
    if(next<=securedFloor()+1e-9)return false;
    state.lockedScore=next;
    state.score=Math.max(state.score,next);
    addScoreFloat(`${label} ${next.toFixed(2)}`,state.space?.player?.x??.5,state.space?.player?.y??.42,'good');
    showEvent(`${label} · ${next.toFixed(2)} / 5.00`,'good',1650);
    updateHUD(performance.now());
    saveProgress();
    return true;
  }

  function applyScore(delta,label,x=.5,y=.5,kind=delta>=0?'good':'bad'){
    const before=state.score;
    const floor=state.disqualified?0:securedFloor();
    const ceiling=state.disqualified?5:currentScoreCeiling();
    state.score=clamp(state.score+delta,floor,ceiling);
    const applied=state.score-before;
    if(Math.abs(applied)>1e-9)addScoreFloat(label||`${applied>=0?'+':''}${applied.toFixed(2)}`,x,y,kind);
    else if(delta<0&&before<=floor+1e-9)addScoreFloat(`PISO FIJO ${floor.toFixed(2)}`,x,y,'info');
    updateHUD(performance.now());
    return applied;
  }

  function addScoreFloat(text,x,y,kind='info'){
    const node=document.createElement('span');
    node.className=`score-float ${kind}`;
    node.textContent=text;
    node.style.left=`${clamp(x,0,1)*100}%`;
    node.style.top=`${clamp(y,0,1)*100}%`;
    els.scoreFloatLayer.appendChild(node);
    setTimeout(()=>node.remove(),1250);
  }

  function showEvent(text,kind='info',duration=1100){
    els.eventChip.textContent=text;
    els.eventChip.className=`event-chip ${kind}`;
    els.eventChip.hidden=false;
    clearTimeout(els.eventChip._timer);
    els.eventChip._timer=setTimeout(()=>{els.eventChip.hidden=true;},duration);
  }

  function setFeedback(html,kind='neutral'){
    els.feedback.className=`feedback-box ${kind}`;
    els.feedbackText.innerHTML=html;
    typeset();
  }

  function typeset(customNodes){
    const nodes=(Array.isArray(customNodes)&&customNodes.length?customNodes:[els.qBody,els.answers,els.feedback,els.modalContent]).filter(Boolean);
    const render=async()=>{
      if(!window.MathJax?.typesetPromise)return;
      els.drawer?.classList.remove('mathjax-ready');
      try{window.MathJax.typesetClear?.(nodes);}catch(_e){}
      await window.MathJax.typesetPromise(nodes);
      els.drawer?.classList.add('mathjax-ready');
    };
    mathJaxQueue=mathJaxQueue.then(async()=>{
      if(window.MathJax?.startup?.promise)await window.MathJax.startup.promise;
      await render();
    }).catch(error=>console.warn('MathJax SVG:',error));
    return mathJaxQueue;
  }

  function updateHUD(now){
    if(!state.startedAt)return;
    const world=currentWorldId();
    const meta=worldMeta(world);
    const stage=state.space?.stage||'field';
    els.worldLabel.textContent=`${String(state.worldIndex+1).padStart(2,'0')} · ${meta.title.toUpperCase()}`;
    els.sectorCounter.textContent=`VUELTA ${state.worldIndex+1} / ${state.selectedWorlds.length}`;
    els.score.textContent=`${state.score.toFixed(2)} / 5.00 · FIJO ${securedFloor().toFixed(2)}`;
    els.integrity.textContent=`${state.integrity} / ${CONFIG.maxIntegrity}`;
    els.questionProgressText.textContent=`${state.worldProgress} / ${CONFIG.questionsPerWorld}`;
    els.objectCountText.textContent=String((state.space?.objects||[]).filter(object=>object.kind==='data'||object.kind==='anomaly').length);
    els.enemyCountText.textContent=String((state.space?.enemies?.length||0)+(state.space?.boss&&!state.space.boss.dead?1:0));
    els.streakText.textContent=String(state.streak);
    els.routeFill.style.width=`${stage==='field'?state.worldProgress/CONFIG.questionsPerWorld*100:100}%`;
    renderHull();
    updateMissionText(stage);
    updateBossHud();
    updateAnomalyCompass(now);
    updateCooldown(now);
    buildWorldLadder();
    syncPauseButton();
  }

  function updateMissionText(stage){
    if(state.phase==='transition'||stage==='transition'){
      els.phaseTag.textContent='CAMBIO DE VUELTA';els.missionTitle.textContent='RECONFIGURANDO CARRETERA';els.missionTarget.textContent='El automóvil cruza el puesto de control hacia la siguiente vuelta matemática.';return;
    }
    if(stage==='field'){
      els.phaseTag.textContent='CONDUCCIÓN';
      els.missionTitle.textContent=state.worldProgress>=CONFIG.questionsPerWorld?'RIVALES FÓRMULA 1 EN APROXIMACIÓN':'PITS LATERALES Y PREGUNTAS EN PISTA';
      els.missionTarget.textContent=state.worldProgress>=CONFIG.questionsPerWorld?'Prepárate para superar a los F1 rivales y resolver preguntas de calculadora si te cierran el paso.':'Hay una alta densidad de PITS avanzados: muchos exigen resolver la EDO completa y calcular una constante; otros presentan la solución y exigen reconstruir la EDO. Los vehículos PITS del borde nunca buscan chocar. También aparecen preguntas académicas en plena carretera. Los desafíos especiales ×3 aparecen en un CAMIÓN PITS TURBO con brújula y zona luminosa. Acércate a esa zona de asistencia para activar la pregunta; la carrera se pausa de forma segura y continúa desde el mismo punto. Los rivales rojos sí pueden cerrarte el paso.';
    }else if(stage==='wave'){
      els.phaseTag.textContent='F1';els.missionTitle.textContent='SUPERA A LOS RIVALES FÓRMULA 1';els.missionTarget.textContent='Los rivales F1 intentarán encerrarte. Si hay choque, se activa una pregunta de calculadora más difícil; si aciertas, ese rival queda inmovilizado. Al 50% aparece un control matemático de media carrera.';
      els.phaseTag.textContent='RIVALES';els.missionTitle.textContent='GRUPO DE AUTOS RIVALES';els.missionTarget.textContent=state.space.waveCheckpointPassed?'Supera los rivales restantes. El control del 50 % ya fue aprobado.':'Al superar la mitad aparece una pregunta avanzada. Si fallas, los rivales superados regresan a la carretera.';
    }else if(stage==='worldBoss'){
      els.phaseTag.textContent='F1 ESPECIAL';els.missionTitle.textContent='DUELO FINAL DE LA VUELTA';els.missionTarget.textContent='Los Fórmula 1 especiales lanzan preguntas constantemente. Debes superar 2 preguntas correctas para cerrar la vuelta y avanzar a la siguiente.';
    }else if(stage==='finalBoss'){
      els.phaseTag.textContent='CIRCUITO FINAL';els.missionTitle.textContent=state.space.boss?.name||'CAMIÓN FINAL';els.missionTarget.textContent='Supera el camión guardián cuatro veces. Cada etapa exige una pregunta compleja; un error restaura una etapa.';
    }
  }

  function renderHull(){
    const full=Math.floor(state.hull);
    const partial=state.hull-full>=.5;
    els.hullBars.innerHTML=Array.from({length:CONFIG.hullMax},(_,index)=>{
      const active=index<full||index===full&&partial;
      const danger=active&&state.hull<=2;
      return `<i class="${active?'on':''} ${danger?'danger':''}" style="${index===full&&partial?'opacity:.55':''}"></i>`;
    }).join('');
    els.hullText.textContent=`${state.hull.toFixed(state.hull%1?1:0)} / ${CONFIG.hullMax}`;
  }

  function updateBossHud(){
    const boss=state.space?.boss;
    if(boss?.members)syncBossAggregate(boss);
    const visible=boss&&!boss.dead&&(state.space.stage==='worldBoss'||state.space.stage==='finalBoss');
    els.bossHud.hidden=!visible;
    if(!visible)return;
    if(state.space.stage==='finalBoss')els.bossPhase.textContent=`META FINAL · ETAPA ${state.space.finalLives||0} / 4 · RONDA ${state.space.finalRound||1}`;
    else els.bossPhase.textContent=`FÓRMULA 1 ESPECIALES · ${boss.livingCount||boss.count||1} EN PISTA`;
    els.bossName.textContent=`${boss.name}${boss.shielded?' · BLINDAJE ACTIVO':''}`;
    const ratio=clamp(boss.hp/boss.maxHp,0,1);
    els.bossHealthFill.style.width=`${ratio*100}%`;
    els.bossHealthText.textContent=boss.shielded?'BLINDAJE':`${Math.round(ratio*100)}%`;
  }

  
function updateAnomalyCompass(){
  const player=state.space?.player;
  if(!player){els.anomalyCompass.hidden=true;return;}
  const turbo=(state.space?.objects||[]).filter(object=>object.kind==='anomaly'&&!object.dead).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
  els.anomalyCompass.hidden=!turbo||state.phase!=='flight';
  if(!turbo)return;
  const dx=turbo.x-player.x,dy=turbo.y-player.y;
  const rawDistance=Math.hypot(dx,dy);
  const angle=Math.atan2(dy,dx)*180/Math.PI+90;
  const distance=Math.round(rawDistance*1000);
  const direction=directionName(dx,dy);
  const color=turbo.color||'#ffd34e';
  els.compassArrow.style.transform=`rotate(${angle}deg)`;
  els.anomalyCompass.style.setProperty('--astro-color',color);
  els.anomalyCompass.dataset.proximity=distance<90?'critical':distance<180?'near':'far';
  els.anomalyName.textContent=`CAMIÓN PITS ${turbo.label}`;
  els.anomalyDistance.textContent=`${direction} · DISTANCIA ${distance} · ZONA PITS ×3`;
  const tier=distance<70?3:distance<135?2:distance<230?1:0;
  if(tier>Number(turbo.alertTier||0)){
    turbo.alertTier=tier;
    const messages={
      1:`CAMIÓN PITS ${turbo.label} DETECTADO · SIGUE LA BRÚJULA`,
      2:`CAMIÓN PITS ${turbo.label} CERCA · BUSCA LA ZONA LUMINOSA`,
      3:`CAMIÓN PITS ${turbo.label} MUY CERCA · ENTRA A LA ZONA DE ASISTENCIA`
    };
    showEvent(messages[tier],tier===3?'good':'info',980);
    beep(tier===3?980:tier===2?780:620,.07,'triangle');
  }
}

  function updateCooldown(now){
    if(!state.space)return;
    const remaining=clamp((state.space.nextFireAt-now)/CONFIG.fireCooldown,0,1);
    els.cooldownFill.style.width=`${(1-remaining)*100}%`;
  }

  let animationErrorShown=false;

  function animate(time){
    const dt=Math.min(.04,Math.max(0,(time-lastFrame)/1000||0));
    lastFrame=time;
    try{
      if(!els.boot.hidden)drawBoot(time);
      if(!els.game.hidden){
        const {w,h}=prepCanvas(els.canvas,ctx);
        if(state.space){
          updateSpace(dt,time,w,h);
          drawGame(time,w,h);
          updateHUD(time);
        }else{
          drawStartupField(ctx,w,h,time);
        }
      }
    }catch(error){
      console.error('Ecuación Road · error recuperable de animación:',error);
      drawRuntimeRecovery(ctx,els.canvas,error);
      if(!animationErrorShown){
        animationErrorShown=true;
        toast('Se recuperó un error gráfico. La carrera continúa.');
      }
    }finally{
      raf=requestAnimationFrame(animate);
    }
  }

  function drawStartupField(context,w,h,time){
    const gradient=context.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#0a2942');
    gradient.addColorStop(.45,'#35543c');
    gradient.addColorStop(1,'#20252b');
    context.fillStyle=gradient;
    context.fillRect(0,0,w,h);
    context.save();
    context.fillStyle='rgba(255,211,78,.92)';
    context.font='900 18px Arial';
    context.textAlign='center';
    context.fillText('PREPARANDO LA RUTA DE ECUACIONES DIFERENCIALES…',w/2,h/2);
    context.restore();
  }

  function drawRuntimeRecovery(context,canvas,error){
    try{
      const rect=canvas.getBoundingClientRect();
      const w=Math.max(1,rect.width),h=Math.max(1,rect.height);
      context.setTransform(canvas._dpr||1,0,0,canvas._dpr||1,0,0);
      context.fillStyle='#020814';
      context.fillRect(0,0,w,h);
      context.fillStyle='#20e3ff';
      context.font='900 17px Arial';
      context.textAlign='center';
      context.fillText('RECUPERANDO CAMPO DE CONDUCCIÓN…',w/2,h/2-8);
      context.fillStyle='#9bb6ca';
      context.font='12px Arial';
      context.fillText(String(error?.message||'Error gráfico').slice(0,110),w/2,h/2+18);
    }catch(_e){}
  }

  function drawBoot(time){
    const {w,h}=prepCanvas(els.bootCanvas,bctx);
    const t=time*.001;
    const horizon=h*.38;
    const sky=bctx.createLinearGradient(0,0,0,horizon);
    sky.addColorStop(0,'#061524');sky.addColorStop(1,'#16506b');
    bctx.fillStyle=sky;bctx.fillRect(0,0,w,horizon);
    const sun=bctx.createRadialGradient(w*.75,h*.17,0,w*.75,h*.17,Math.min(w,h)*.18);
    sun.addColorStop(0,'rgba(255,241,172,.88)');sun.addColorStop(.16,'rgba(255,200,70,.3)');sun.addColorStop(1,'rgba(255,200,70,0)');
    bctx.fillStyle=sun;bctx.fillRect(0,0,w,horizon);
    bctx.fillStyle='#173a25';
    bctx.beginPath();bctx.moveTo(0,horizon);for(let x=0;x<=w;x+=w/14){bctx.lineTo(x,horizon-20-Math.sin(x*.013+t*.08)*34-Math.abs(Math.sin(x*.003))*40);}bctx.lineTo(w,horizon);bctx.closePath();bctx.fill();
    bctx.fillStyle='#375435';bctx.fillRect(0,horizon,w,h-horizon);
    const roadTopL=w*.43,roadTopR=w*.57,roadBottomL=w*.08,roadBottomR=w*.92;
    bctx.fillStyle='#252a2f';bctx.beginPath();bctx.moveTo(roadTopL,horizon);bctx.lineTo(roadTopR,horizon);bctx.lineTo(roadBottomR,h);bctx.lineTo(roadBottomL,h);bctx.closePath();bctx.fill();
    bctx.strokeStyle='#d8d5ca';bctx.lineWidth=4;bctx.beginPath();bctx.moveTo(roadTopL,horizon);bctx.lineTo(roadBottomL,h);bctx.moveTo(roadTopR,horizon);bctx.lineTo(roadBottomR,h);bctx.stroke();
    const offset=(t*.32)%1;
    for(let lane=1;lane<4;lane++){
      for(let i=-1;i<13;i++){
        const p=(i/12+offset)%1;const p2=Math.min(1,p+.045+.08*p);if(p<0)continue;
        const y1=horizon+(h-horizon)*p*p,y2=horizon+(h-horizon)*p2*p2;
        const xTop=w*(.43+.14*lane/4),xBottom=w*(.08+.84*lane/4);
        const x1=lerp(xTop,xBottom,p),x2=lerp(xTop,xBottom,p2);
        bctx.strokeStyle=lane===2?'#ffd34e':'rgba(255,255,255,.86)';bctx.lineWidth=1+5*p;bctx.beginPath();bctx.moveTo(x1,y1);bctx.lineTo(x2,y2);bctx.stroke();
      }
    }
  }

  function drawGame(time,w,h){
    if(!state.space){drawStartupField(ctx,w,h,time);return;}
    drawSpaceBackground(ctx,w,h,time);
    if(state.space.stage==='transition')drawWarpTransition(ctx,w,h,time);
    else{
      drawObjects(ctx,w,h,time);
      drawEnemies(ctx,w,h,time);
      drawBoss(ctx,w,h,time);
      drawProjectiles(ctx,w,h,time);
      drawEnemyProjectiles(ctx,w,h,time);
      drawPlayer(ctx,w,h,time);
      drawExplosions(ctx,w,h,time);
    }
    if(state.space.flashUntil>time){
      const alpha=(state.space.flashUntil-time)/360;
      ctx.fillStyle=`rgba(255,65,105,${alpha*.28})`;ctx.fillRect(0,0,w,h);
    }
    if(state.phase==='question'||state.phase==='feedback'){
      ctx.fillStyle='rgba(8,4,13,.28)';ctx.fillRect(0,0,w,h);
    }
  }

  function drawSpaceBackground(c,w,h,time){
    const world=currentWorldId();
    const palettes=[['#0b3452','#6d8a4a'],['#142c4a','#7a613a'],['#251d45','#435f46'],['#321c32','#74543f']];
    const [skyColor,groundColor]=palettes[(world-1)%palettes.length];
    const horizon=h*.18;
    const sky=c.createLinearGradient(0,0,0,horizon+h*.24);
    sky.addColorStop(0,skyColor);sky.addColorStop(1,'#86adc0');
    c.fillStyle=sky;c.fillRect(0,0,w,h*.42);
    c.fillStyle=groundColor;c.fillRect(0,horizon,w,h-horizon);

    c.fillStyle='rgba(21,42,31,.82)';
    c.beginPath();c.moveTo(0,horizon+h*.06);
    for(let x=0;x<=w;x+=w/18)c.lineTo(x,horizon+h*.04-Math.sin(x*.011+world)*h*.035-Math.abs(Math.sin(x*.0037))*h*.06);
    c.lineTo(w,h*.44);c.lineTo(0,h*.44);c.closePath();c.fill();

    const topL=w*.18,topR=w*.82,bottomL=w*.08,bottomR=w*.92;
    c.fillStyle='#77766f';c.beginPath();c.moveTo(topL-18,horizon);c.lineTo(topR+18,horizon);c.lineTo(bottomR+34,h);c.lineTo(bottomL-34,h);c.closePath();c.fill();
    const asphalt=c.createLinearGradient(0,horizon,0,h);asphalt.addColorStop(0,'#35393d');asphalt.addColorStop(1,'#1d2125');
    c.fillStyle=asphalt;c.beginPath();c.moveTo(topL,horizon);c.lineTo(topR,horizon);c.lineTo(bottomR,h);c.lineTo(bottomL,h);c.closePath();c.fill();

    // Textura de asfalto y sensación de velocidad, estable entre fotogramas.
    c.save();c.globalAlpha=.16;
    for(let i=0;i<42;i++){
      const p=((i/42)+(state.space?.roadOffset||0)*.7)%1;
      const y=horizon+(h-horizon)*p;
      const left=lerp(topL,bottomL,p),right=lerp(topR,bottomR,p);
      const x=left+(right-left)*(((i*37)%101)/100);
      c.fillStyle=i%3===0?'#9da3a7':'#11161a';c.fillRect(x,y,1+p*3,1+p*2);
    }
    c.restore();

    // Pianos de competición rojo/blanco en ambos bordes.
    for(let i=0;i<28;i++){
      const p=i/28,p2=(i+1)/28;
      const y1=horizon+(h-horizon)*p,y2=horizon+(h-horizon)*p2;
      const l1=lerp(topL,bottomL,p),l2=lerp(topL,bottomL,p2),r1=lerp(topR,bottomR,p),r2=lerp(topR,bottomR,p2);
      c.fillStyle=i%2===0?'#f4f4ef':'#d83343';
      c.beginPath();c.moveTo(l1-3-p*8,y1);c.lineTo(l1+2,y1);c.lineTo(l2+2,y2);c.lineTo(l2-3-p2*8,y2);c.closePath();c.fill();
      c.beginPath();c.moveTo(r1-2,y1);c.lineTo(r1+3+p*8,y1);c.lineTo(r2+3+p2*8,y2);c.lineTo(r2-2,y2);c.closePath();c.fill();
    }

    c.strokeStyle='#f2f1e8';c.lineWidth=4;c.beginPath();c.moveTo(topL,horizon);c.lineTo(bottomL,h);c.moveTo(topR,horizon);c.lineTo(bottomR,h);c.stroke();

    // Zonas laterales de asistencia PITS: están fuera de los carriles normales.
    c.save();
    c.setLineDash([10,8]);c.lineWidth=3;c.strokeStyle='rgba(183,255,60,.78)';
    c.beginPath();c.moveTo(topL-11,horizon);c.lineTo(bottomL-19,h);c.moveTo(topR+11,horizon);c.lineTo(bottomR+19,h);c.stroke();
    c.setLineDash([]);c.fillStyle='rgba(183,255,60,.78)';c.font='900 11px Arial';c.textAlign='center';
    c.fillText('PITS',Math.max(28,bottomL-28),h-20);c.fillText('PITS',Math.min(w-28,bottomR+28),h-20);
    c.restore();
    c.save();c.strokeStyle='rgba(214,226,232,.72)';c.lineWidth=2.5;
    c.beginPath();c.moveTo(topL-28,horizon);c.lineTo(bottomL-48,h);c.moveTo(topR+28,horizon);c.lineTo(bottomR+48,h);c.stroke();
    c.strokeStyle='rgba(42,57,66,.9)';c.lineWidth=5;c.beginPath();c.moveTo(topL-34,horizon);c.lineTo(bottomL-55,h);c.moveTo(topR+34,horizon);c.lineTo(bottomR+55,h);c.stroke();c.restore();
    const offset=state.space?.roadOffset||0;
    const lanes=6;
    for(let lane=1;lane<lanes;lane++){
      for(let i=-2;i<15;i++){
        const p=(i/13+offset)%1;if(p<0)continue;
        const p2=Math.min(1,p+.032+.05*p);
        const y1=horizon+(h-horizon)*p,y2=horizon+(h-horizon)*p2;
        const topX=lerp(topL,topR,lane/lanes),bottomX=lerp(bottomL,bottomR,lane/lanes);
        const x1=lerp(topX,bottomX,p),x2=lerp(topX,bottomX,p2);
        c.strokeStyle=lane===3?'rgba(255,211,78,.95)':'rgba(255,255,255,.78)';c.lineWidth=1+4*p;
        c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
      }
    }

    for(const marker of state.space.stars){
      const y=horizon+(h-horizon)*marker.y;
      const side=marker.x<.5?-1:1;
      const x=side<0?lerp(topL-12,bottomL-30,marker.y):lerp(topR+12,bottomR+30,marker.y);
      c.fillStyle=marker.z>.6?'#d8d5c8':'#919c89';c.fillRect(x-2,y-8,4,16);
      if(marker.z>.72){c.fillStyle='#dbe8ef';c.fillRect(x-7,y-9,14,4);}
    }
    drawCelestials(c,w,h,time);
  }

  function drawCelestials(c,w,h,time){
    for(const body of state.space.celestials||[]){
      const x=body.x*w,y=body.y*h,r=body.r*Math.min(w,h)*(1.1-body.depth*.25);
      c.save();c.translate(x,y);c.globalAlpha=.35+body.depth*.35;
      c.fillStyle=body.color;c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=1;
      if(body.color==='#5d8a4e'){
        c.beginPath();c.arc(0,0,r,0,TAU);c.arc(r*.7,-r*.2,r*.72,0,TAU);c.arc(-r*.65,-r*.15,r*.65,0,TAU);c.fill();
      }else{
        c.fillRect(-r*.6,-r*1.5,r*.18,r*3);c.fillRect(r*.42,-r*1.5,r*.18,r*3);
        c.fillStyle='#e8ecee';c.fillRect(-r,-r*.72,r*2,r*1.2);
      }
      c.restore();
    }
  }

  function drawObjects(c,w,h,time){
    for(const object of state.space.objects){
      if(object.kind==='data')drawDataCrystal(c,w,h,object,time);
      else if(object.kind==='mine')drawDebtMine(c,w,h,object,time);
      else if(object.kind==='scrap')drawScrap(c,w,h,object,time);
      else if(object.kind==='anomaly')drawAnomaly(c,w,h,object,time);
    }
  }

  function drawRoadCar(c,x,y,r,{color='#1aa7ff',label='',model='sport',rotation=0,glow='',enemy=false,lights=true}={}){
    c.save();c.translate(x,y);c.rotate(rotation||0);
    if(model==='formula'){
      if(glow){c.shadowColor=glow;c.shadowBlur=r*.75;}
      c.fillStyle='rgba(0,0,0,.42)';c.beginPath();c.ellipse(0,r*.28,r*.92,r*1.4,0,0,TAU);c.fill();c.shadowBlur=0;
      c.fillStyle='#07090b';
      for(const [wx,wy] of [[-.72,-.62],[.72,-.62],[-.72,.58],[.72,.58]]){c.beginPath();c.roundRect(wx*r-r*.16,wy*r-r*.34,r*.32,r*.68,r*.08);c.fill();}
      const body=c.createLinearGradient(-r,0,r,0);body.addColorStop(0,hexToRgba(color,.5));body.addColorStop(.43,color);body.addColorStop(.52,'#f7fbff');body.addColorStop(.61,color);body.addColorStop(1,hexToRgba(color,.45));
      c.fillStyle=body;c.strokeStyle='rgba(255,255,255,.48)';c.lineWidth=Math.max(1,r*.035);
      c.beginPath();c.moveTo(0,-r*1.45);c.lineTo(r*.22,-r*.84);c.lineTo(r*.48,-r*.42);c.lineTo(r*.43,r*.86);c.quadraticCurveTo(0,r*1.22,-r*.43,r*.86);c.lineTo(-r*.48,-r*.42);c.lineTo(-r*.22,-r*.84);c.closePath();c.fill();c.stroke();
      c.fillStyle=color;c.strokeStyle='rgba(255,255,255,.38)';
      c.beginPath();c.roundRect(-r*.9,-r*1.18,r*1.8,r*.18,r*.06);c.fill();c.stroke();
      c.beginPath();c.roundRect(-r*.82,r*.88,r*1.64,r*.22,r*.06);c.fill();c.stroke();
      c.fillStyle='#07131d';c.beginPath();c.ellipse(0,-r*.15,r*.25,r*.38,0,0,TAU);c.fill();
      c.strokeStyle='rgba(218,245,255,.7)';c.lineWidth=Math.max(1.5,r*.06);c.beginPath();c.arc(0,-r*.18,r*.3,Math.PI*.05,Math.PI*.95);c.stroke();
      c.fillStyle='#f4f8fb';c.beginPath();c.arc(0,-r*.25,r*.12,0,TAU);c.fill();
      c.fillStyle=enemy?'#ff314f':'#fff0a4';c.shadowColor=c.fillStyle;c.shadowBlur=r*.28;c.beginPath();c.ellipse(-r*.18,-r*1.26,r*.09,r*.055,0,0,TAU);c.ellipse(r*.18,-r*1.26,r*.09,r*.055,0,0,TAU);c.fill();c.shadowBlur=0;
      if(label){c.fillStyle='rgba(2,10,17,.9)';c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1;c.beginPath();c.roundRect(-r*.4,r*.26,r*.8,r*.34,r*.08);c.fill();c.stroke();c.fillStyle='#fff';c.font=`900 ${Math.max(8,r*.27)}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,r*.43);}
      c.restore();return;
    }
    if(glow){c.shadowColor=glow;c.shadowBlur=r*.7;}
    c.fillStyle='rgba(0,0,0,.34)';c.beginPath();c.ellipse(0,r*.3,r*.82,r*1.34,0,0,TAU);c.fill();
    c.shadowBlur=0;
    c.fillStyle='#090b0d';
    c.fillRect(-r*.75,-r*.72,r*.22,r*.58);c.fillRect(r*.53,-r*.72,r*.22,r*.58);
    c.fillRect(-r*.75,r*.28,r*.22,r*.58);c.fillRect(r*.53,r*.28,r*.22,r*.58);
    const grad=c.createLinearGradient(-r,0,r,0);
    grad.addColorStop(0,hexToRgba(color,.55));grad.addColorStop(.42,color);grad.addColorStop(.53,'#f4fbff');grad.addColorStop(.62,color);grad.addColorStop(1,hexToRgba(color,.48));
    c.fillStyle=grad;c.strokeStyle='rgba(255,255,255,.42)';c.lineWidth=Math.max(1,r*.04);
    c.beginPath();
    if(model==='truck'){c.roundRect(-r*.82,-r*1.30,r*1.64,r*2.60,r*.24);}
    else if(model==='rally'){c.roundRect(-r*.62,-r*1.18,r*1.24,r*2.36,r*.22);}
    else if(model==='classic'){c.roundRect(-r*.58,-r*1.14,r*1.16,r*2.28,r*.34);}
    else{c.moveTo(0,-r*1.28);c.quadraticCurveTo(r*.62,-r*1.08,r*.62,-r*.55);c.lineTo(r*.7,r*.84);c.quadraticCurveTo(0,r*1.28,-r*.7,r*.84);c.lineTo(-r*.62,-r*.55);c.quadraticCurveTo(-r*.62,-r*1.08,0,-r*1.28);c.closePath();}
    c.fill();c.stroke();
    c.fillStyle=enemy?'#2b1117':'#173444';c.strokeStyle='rgba(218,245,255,.55)';c.lineWidth=Math.max(1,r*.035);
    if(model==='truck'){
      c.beginPath();c.roundRect(-r*.45,-r*.84,r*.9,r*.64,r*.15);c.fill();c.stroke();
      c.fillStyle='rgba(177,225,246,.45)';c.fillRect(-r*.33,-r*.74,r*.66,r*.20);
      c.fillStyle='rgba(4,15,22,.92)';c.fillRect(-r*.56,.02,r*1.12,r*.46);
      c.strokeStyle='rgba(255,255,255,.35)';c.strokeRect(-r*.56,.02,r*1.12,r*.46);
      c.fillStyle='#f5fbff';c.font=`900 ${Math.max(8,r*.24)}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText('PITS',0,r*.24);
    }else{
      c.beginPath();c.roundRect(-r*.38,-r*.72,r*.76,r*.72,r*.16);c.fill();c.stroke();
      c.fillStyle='rgba(177,225,246,.45)';c.fillRect(-r*.29,-r*.62,r*.58,r*.22);
    }
    if(lights){c.fillStyle=enemy?'#ff5066':'#fff4b1';c.shadowColor=c.fillStyle;c.shadowBlur=r*.32;c.beginPath();c.ellipse(-r*.34,-r*1.03,r*.13,r*.08,0,0,TAU);c.ellipse(r*.34,-r*1.03,r*.13,r*.08,0,0,TAU);c.fill();c.shadowBlur=0;}
    c.fillStyle='#ff334e';c.beginPath();c.ellipse(-r*.34,r*.98,r*.13,r*.08,0,0,TAU);c.ellipse(r*.34,r*.98,r*.13,r*.08,0,0,TAU);c.fill();
    if(label){c.fillStyle='#071016';c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1;c.beginPath();c.roundRect(-r*.42,r*.12,r*.84,r*.4,r*.09);c.fill();c.stroke();c.fillStyle='#f5fbff';c.font=`900 ${Math.max(8,r*.3)}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,r*.33);}
    c.restore();
  }

  function drawDataCrystal(c,w,h,object,time){
    const x=object.x*w,y=object.y*h,r=object.r*Math.min(w,h);
    const pulse=.75+.25*Math.sin(time*.007+object.phase);
    drawRoadCar(c,x,y,r,{color:object.color,label:object.label,model:object.vehicle||'sport',rotation:object.rotation,glow:`rgba(32,227,255,${pulse})`});
    c.save();c.translate(x,y);
    c.strokeStyle='rgba(183,255,60,.92)';c.lineWidth=Math.max(2,r*.08);c.setLineDash([5,4]);c.beginPath();c.roundRect(-r*1.15,-r*1.55,r*2.3,r*3.1,r*.3);c.stroke();c.setLineDash([]);
    c.fillStyle='#eaffd7';c.font=`900 ${Math.max(8,r*.22)}px Arial`;c.textAlign='center';c.fillText(object.onRoad?'PREGUNTA EN PISTA':'PIT DE ASISTENCIA',0,r*1.72);c.restore();
  }

  function drawDebtMine(c,w,h,object,time){
    const x=object.x*w,y=object.y*h,r=object.r*Math.min(w,h);
    drawRoadCar(c,x,y,r,{color:object.color||'#e33e52',label:'RIVAL',model:'rally',rotation:object.rotation,glow:'rgba(255,61,83,.7)',enemy:true});
    c.save();c.translate(x,y);c.fillStyle='#ffd5db';c.font=`900 ${Math.max(7,r*.21)}px Arial`;c.textAlign='center';c.fillText(object.aggressive?'BUSCA CHOQUE':'RIESGO',0,r*1.66);c.restore();
  }

  function drawScrap(c,w,h,object){
    const x=object.x*w,y=object.y*h,r=object.r*Math.min(w,h);
    c.save();c.translate(x,y);
    if(object.barrier==='cone'){
      c.fillStyle='#ff8b2f';c.strokeStyle='#fff4df';c.lineWidth=Math.max(1,r*.12);
      for(const dx of[-r*.45,r*.45]){c.beginPath();c.moveTo(dx,-r);c.lineTo(dx-r*.42,r*.72);c.lineTo(dx+r*.42,r*.72);c.closePath();c.fill();c.stroke();c.fillStyle='#f8f8f2';c.fillRect(dx-r*.28,r*.05,r*.56,r*.2);c.fillStyle='#ff8b2f';}
    }else{
      c.fillStyle='#e7a52d';c.strokeStyle='#2a2c2f';c.lineWidth=Math.max(2,r*.1);c.beginPath();c.roundRect(-r*1.1,-r*.55,r*2.2,r*1.1,r*.18);c.fill();c.stroke();
      c.strokeStyle='#202428';c.lineWidth=r*.18;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*r*.45-r*.35,-r*.48);c.lineTo(i*r*.45+r*.35,r*.48);c.stroke();}
    }
    c.restore();
  }

  
function drawAnomaly(c,w,h,object,time){
  const x=object.x*w,y=object.y*h,r=object.r*Math.min(w,h);
  const color=object.color||'#ffd34e';
  const pulse=1+Math.sin(time*.006+object.phase)*.1;
  const zone=object.zoneRadius||.145;
  const zx=(zone*Math.min(w,h))*1.05, zy=(zone*Math.min(w,h))*1.35;
  c.save();c.translate(x,y);
  const halo=c.createRadialGradient(0,0,r*.2,0,0,r*3.0);
  halo.addColorStop(0,hexToRgba(color,.84));halo.addColorStop(.30,hexToRgba(color,.24));halo.addColorStop(1,hexToRgba(color,0));
  c.fillStyle=halo;c.beginPath();c.arc(0,0,r*2.9*pulse,0,TAU);c.fill();
  c.strokeStyle=hexToRgba(color,.95);c.lineWidth=Math.max(2,r*.09);c.setLineDash([10,8]);
  c.beginPath();c.roundRect(-zx*.78,-zy*.68,zx*1.56,zy*1.36,r*.34);c.stroke();
  c.setLineDash([]);
  c.fillStyle=hexToRgba(color,.12);c.beginPath();c.roundRect(-zx*.78,-zy*.68,zx*1.56,zy*1.36,r*.34);c.fill();
  c.fillStyle='#fff9d8';c.font=`900 ${Math.max(10,r*.22)}px Arial`;c.textAlign='center';c.fillText('ZONA PITS ×3',0,-zy*.92);
  for(let i=0;i<2;i++){c.save();c.rotate(time*(.00022+i*.00011)+i*.7);c.strokeStyle=hexToRgba(color,.66-i*.15);c.lineWidth=2;c.beginPath();c.ellipse(0,0,r*(1.5+i*.42),r*(.65+i*.16),i*.25,0,TAU);c.stroke();c.restore();}
  c.restore();
  drawRoadCar(c,x,y,r,{color,label:'PITS',model:'truck',glow:color});
  c.save();c.translate(x,y);c.fillStyle='#fff';c.font=`900 ${Math.max(9,r*.23)}px Arial`;c.textAlign='center';c.fillText(`CAMIÓN PITS ${object.label}`,0,r*1.88);c.restore();
}

function drawEnemies(c,w,h,time){
    for(const enemy of state.space.enemies)drawEnemy(c,w,h,enemy,time);
  }

  function drawEnemy(c,w,h,enemy,time){
    const x=enemy.x*w,y=enemy.y*h,r=enemy.r*Math.min(w,h);
    drawRoadCar(c,x,y,r,{color:enemy.color||'#ff4058',label:'F1',model:String(enemy.kind||'').startsWith('f1')?'formula':enemy.kind==='rally'?'rally':enemy.kind==='muscle'?'classic':'sport',rotation:Math.sin(enemy.phase)*.08,glow:'rgba(255,67,91,.55)',enemy:true});
    c.save();c.translate(x,y);c.fillStyle='rgba(8,3,12,.78)';c.fillRect(-r*.68,r*1.38,r*1.36,4);c.fillStyle=enemy.hp/enemy.maxHp>.5?'#b7ff3c':'#ff4fd8';c.fillRect(-r*.68,r*1.38,r*1.36*(enemy.hp/enemy.maxHp),4);c.restore();
  }

  function drawBoss(c,w,h,time){
    const boss=state.space.boss;
    if(!boss||boss.dead)return;
    const drawOne=(member,shielded)=>{
      if(member.dead)return;
      const x=member.x*w,y=member.y*h,r=member.r*Math.min(w,h);
      c.save();c.translate(x,y);
      drawWorldBossModel(c,r,member.model,time+(member.variant||0)*310);
      if(shielded){
        c.strokeStyle=`rgba(255,211,78,${.48+.24*Math.sin(time*.006+(member.variant||0))})`;c.lineWidth=3;
        c.beginPath();c.roundRect(-r*1.35,-r*1.62,r*2.7,r*3.24,r*.38);c.stroke();
        c.setLineDash([8,6]);c.strokeStyle='rgba(158,231,47,.7)';c.beginPath();c.roundRect(-r*1.5,-r*1.78,r*3,r*3.56,r*.42);c.stroke();c.setLineDash([]);
      }
      if(boss.members){c.fillStyle='rgba(3,10,14,.9)';c.strokeStyle='rgba(255,211,78,.5)';c.beginPath();c.roundRect(-r*.72,r*1.55,r*1.44,17,6);c.fill();c.stroke();c.fillStyle='#fff';c.font='900 9px system-ui';c.textAlign='center';c.fillText(`CAMIÓN ${1+(member.variant||0)}`,0,r*1.55+12);}
      c.restore();
    };
    if(boss.members){
      if(boss.kind==='world'){
        const palette=['#ff365c','#20d6ff','#ffd24d','#a76dff'];
        for(const member of boss.members){
          if(member.dead)continue;
          const x=member.x*w,y=member.y*h,r=member.r*Math.min(w,h);
          drawRoadCar(c,x,y,r,{color:palette[(member.variant+currentWorldId())%palette.length],label:`F1-${member.variant+1}`,model:'formula',rotation:Math.sin(member.phase)*.07,glow:'rgba(255,211,78,.62)',enemy:true});
          if(boss.shielded){c.save();c.translate(x,y);c.strokeStyle=`rgba(255,221,95,${.55+.22*Math.sin(time*.006+member.variant)})`;c.lineWidth=3;c.setLineDash([8,6]);c.beginPath();c.ellipse(0,0,r*1.35,r*1.7,0,0,TAU);c.stroke();c.setLineDash([]);c.restore();}
        }
        return;
      }
      for(const member of boss.members)drawOne(member,boss.shielded);return;
    }
    drawOne(boss,boss.shielded);
  }

  function drawWorldBossModel(c,r,model,time){
    const colors={ledger:'#8d2f45',parabola:'#6f4aa8',harmonic:'#147f91',matrix:'#b56a25',swan:'#7e3f91',leviathan:'#a5223e'};
    const color=colors[model]||'#8d2f45';
    c.shadowColor=hexToRgba(color,.8);c.shadowBlur=24;
    c.fillStyle='#090b0d';c.fillRect(-r*1.25,-r*.72,r*.28,r*.62);c.fillRect(r*.97,-r*.72,r*.28,r*.62);c.fillRect(-r*1.25,r*.48,r*.28,r*.62);c.fillRect(r*.97,r*.48,r*.28,r*.62);
    const grad=c.createLinearGradient(-r,0,r,0);grad.addColorStop(0,hexToRgba(color,.55));grad.addColorStop(.45,color);grad.addColorStop(.55,'#f7f8f2');grad.addColorStop(.64,color);grad.addColorStop(1,hexToRgba(color,.48));
    c.fillStyle=grad;c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=2;c.beginPath();c.roundRect(-r,-r*1.45,r*2,r*2.9,r*.3);c.fill();c.stroke();
    c.fillStyle='#173444';c.beginPath();c.roundRect(-r*.72,-r*1.12,r*1.44,r*.72,r*.16);c.fill();
    c.fillStyle='#fff5b0';c.shadowColor='#fff5b0';c.shadowBlur=12;c.beginPath();c.ellipse(-r*.58,-r*1.25,r*.18,r*.1,0,0,TAU);c.ellipse(r*.58,-r*1.25,r*.18,r*.1,0,0,TAU);c.fill();c.shadowBlur=0;
    c.fillStyle='#081017';c.strokeStyle='rgba(255,255,255,.55)';c.beginPath();c.roundRect(-r*.65,-r*.12,r*1.3,r*.75,r*.15);c.fill();c.stroke();
    c.fillStyle='#b7ff3c';c.font=`900 ${Math.max(12,r*.32)}px Georgia`;c.textAlign='center';c.textBaseline='middle';c.fillText(model==='parabola'?'∂':model==='harmonic'?'∫':'Σ',0,r*.25);
    c.fillStyle='#ff4058';c.beginPath();c.ellipse(-r*.58,r*1.18,r*.18,r*.1,0,0,TAU);c.ellipse(r*.58,r*1.18,r*.18,r*.1,0,0,TAU);c.fill();
    c.shadowBlur=0;
  }

  function drawSwanBoss(c,r,time){drawWorldBossModel(c,r,'swan',time);}

  function drawLeviathanBoss(c,r,time){drawWorldBossModel(c,r,'leviathan',time);}

  function drawProjectiles(c,w,h,time){
    c.save();c.globalCompositeOperation='lighter';
    for(const p of state.space.projectiles){
      const x=p.x*w,y=p.y*h,r=Math.max(2,p.r*Math.min(w,h));
      const grad=c.createLinearGradient(x,y+16,x,y-20);grad.addColorStop(0,'rgba(255,211,78,0)');grad.addColorStop(.5,'#ffd34e');grad.addColorStop(1,'#f7ffff');
      c.strokeStyle=grad;c.lineWidth=r*1.7;c.beginPath();c.moveTo(x,y+14);c.lineTo(x,y-13);c.stroke();
      c.fillStyle='#f7ffff';c.beginPath();c.arc(x,y-13,r,0,TAU);c.fill();
    }
    c.restore();
  }

  function drawEnemyProjectiles(c,w,h){
    c.save();
    for(const p of state.space.enemyProjectiles){
      const x=p.x*w,y=p.y*h,r=Math.max(3,p.r*Math.min(w,h)*1.4);
      c.fillStyle=p.kind==='boss'?'rgba(82,36,112,.86)':'rgba(18,18,20,.88)';c.strokeStyle=p.kind==='boss'?'#c786ff':'#596067';c.lineWidth=2;
      c.beginPath();c.ellipse(x,y,r*1.4,r*.72,0,0,TAU);c.fill();c.stroke();
    }
    c.restore();
  }

  function drawPlayer(c,w,h,time){
    const player=state.space.player;
    const x=player.x*w,y=player.y*h;
    const scale=Math.min(w,h)*.034;
    const colors={blue:'#1aa7ff',red:'#ff3f54',green:'#8cdb2f',yellow:'#ffd33e',purple:'#a56eff',white:'#e8eef3'};
    const models={sport:'sport',classic:'classic',rally:'rally'};
    c.save();c.translate(x,y);c.rotate(player.tilt);
    const pulse=1+Math.sin(time*.02)*.14;
    c.globalCompositeOperation='lighter';
    for(const offset of[-.3,.3]){
      const grad=c.createLinearGradient(0,scale*.8,0,scale*2.4*pulse);grad.addColorStop(0,'rgba(255,211,78,.9)');grad.addColorStop(.5,'rgba(255,115,44,.48)');grad.addColorStop(1,'rgba(255,70,70,0)');
      c.fillStyle=grad;c.beginPath();c.moveTo(scale*offset-scale*.11,scale*.88);c.lineTo(scale*offset+scale*.11,scale*.88);c.lineTo(scale*offset,scale*2.2*pulse);c.closePath();c.fill();
    }
    c.restore();
    drawRoadCar(c,x,y,scale,{color:colors[state.carColor]||colors.blue,label:'∫',model:models[state.carModel]||'sport',rotation:player.tilt,glow:'rgba(158,231,47,.55)'});
    if(performance.now()<state.space.invulnerableUntil){c.save();c.translate(x,y);c.strokeStyle=`rgba(158,231,47,${.38+.3*Math.sin(time*.015)})`;c.lineWidth=2.5;c.beginPath();c.roundRect(-scale*1.1,-scale*1.65,scale*2.2,scale*3.3,scale*.38);c.stroke();c.restore();}
  }

  function drawExplosions(c,w,h,time){
    for(const explosion of state.space.explosions){
      const x=explosion.x*w,y=explosion.y*h,r=explosion.r*Math.min(w,h)*(1+explosion.age*2.2);
      const alpha=clamp(explosion.life,0,1);
      c.save();c.translate(x,y);c.globalAlpha=alpha;c.globalCompositeOperation='lighter';
      const color=explosion.kind==='data'?'158,231,47':explosion.kind==='boss'?'255,64,88':explosion.kind==='danger'?'255,64,88':'255,211,78';
      c.strokeStyle=`rgba(${color},${alpha})`;c.lineWidth=2;c.beginPath();c.ellipse(0,0,r*1.25,r*.72,0,0,TAU);c.stroke();
      for(let i=0;i<8;i++){const angle=explosion.seed+i*TAU/8;c.strokeStyle=`rgba(${color},${alpha*.72})`;c.beginPath();c.moveTo(Math.cos(angle)*r*.2,Math.sin(angle)*r*.2);c.lineTo(Math.cos(angle)*r,Math.sin(angle)*r);c.stroke();}
      c.restore();
    }
  }

  function drawWarpTransition(c,w,h,time){
    drawSpaceBackground(c,w,h,time);
    const progress=1-clamp((state.space.transitionAt-time)/2100,0,1);
    c.fillStyle=`rgba(5,12,10,${.22+.32*Math.sin(progress*Math.PI)})`;c.fillRect(0,0,w,h);
    for(let i=0;i<28;i++){
      const p=(i/28+progress*1.8)%1;const y=h*.18+(h*.82)*p;
      c.strokeStyle=i%2?'rgba(255,255,255,.18)':'rgba(255,211,78,.32)';c.lineWidth=1+8*p;
      c.beginPath();c.moveTo(w*.5,y);c.lineTo(w*.5+(i%2?1:-1)*w*.44*p,y+h*.08*p);c.stroke();
    }
    c.fillStyle='#f4fbff';c.font=`900 ${Math.max(22,w*.025)}px Impact, sans-serif`;c.textAlign='center';c.fillText(state.space.transitionTarget==='finalBoss'?'ENTRANDO AL CIRCUITO FINAL':'CRUZANDO A LA SIGUIENTE VUELTA',w/2,h*.48);
    c.fillStyle='#ffd34e';c.font=`700 ${Math.max(10,w*.009)}px Arial`;c.fillText('RECALCULANDO RUTA MATEMÁTICA',w/2,h*.53);
  }

  function polygon(c,x,y,r,sides,rotation=0){
    for(let i=0;i<sides;i++){
      const angle=rotation+i*TAU/sides,px=x+Math.cos(angle)*r,py=y+Math.sin(angle)*r;
      if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.closePath();
  }

  function roundedRectPath(c,x,y,w,h,r){
    const radius=Math.min(r,w/2,h/2);
    c.beginPath();
    c.moveTo(x+radius,y);
    c.lineTo(x+w-radius,y);c.quadraticCurveTo(x+w,y,x+w,y+radius);
    c.lineTo(x+w,y+h-radius);c.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);
    c.lineTo(x+radius,y+h);c.quadraticCurveTo(x,y+h,x,y+h-radius);
    c.lineTo(x,y+radius);c.quadraticCurveTo(x,y,x+radius,y);
    c.closePath();
  }

  function hexToRgba(hex,alpha){
    const clean=hex.replace('#','');
    const full=clean.length===3?clean.split('').map(ch=>ch+ch).join(''):clean;
    const number=parseInt(full,16);
    return `rgba(${number>>16&255},${number>>8&255},${number&255},${alpha})`;
  }

  // ------------------------------------------------------------------
  // VISUALIZACIONES DE PREGUNTAS
  // ------------------------------------------------------------------
  function drawCurrentVisual(){
    const visual=state.currentChallenge?.question?.visual;
    if(!visual||els.drawer.hidden)return;
    const {w,h}=prepCanvas(els.mini,mctx);
    drawVisualBackground(mctx,w,h);
    if(visual.kind==='plot')drawPlotVisual(mctx,w,h,visual);
    else if(visual.kind==='mapping')drawMappingVisual(mctx,w,h,visual);
    else if(visual.kind==='model')drawModelVisual(mctx,w,h,visual);
    else if(visual.kind==='composition')drawCompositionVisual(mctx,w,h,visual);
    else if(visual.kind==='table')drawTableVisual(mctx,w,h,visual);
    else if(visual.kind==='catalog')drawCatalogVisual(mctx,w,h,visual);
    else if(visual.kind==='sets')drawSetsVisual(mctx,w,h,visual);
    else if(visual.kind==='transformCards')drawTransformCards(mctx,w,h,visual);
    else if(visual.kind==='piecewise')drawPiecewiseVisual(mctx,w,h,visual);
    else drawFallbackVisual(mctx,w,h);
  }

  function drawVisualBackground(c,w,h){
    c.fillStyle='#090610';c.fillRect(0,0,w,h);
    const grad=c.createRadialGradient(w*.55,h*.45,0,w*.55,h*.45,Math.max(w,h)*.75);grad.addColorStop(0,'rgba(72,239,189,.06)');grad.addColorStop(1,'rgba(9,6,16,0)');c.fillStyle=grad;c.fillRect(0,0,w,h);
    c.strokeStyle='rgba(255,213,139,.04)';c.lineWidth=1;
    for(let x=0;x<w;x+=28){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
    for(let y=0;y<h;y+=28){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
  }

  function drawPlotVisual(c,w,h,v){
    const pad={l:48,r:18,t:18,b:38};
    const xMin=Number(v.xMin??-5),xMax=Number(v.xMax??5),yMin=Number(v.yMin??-5),yMax=Number(v.yMax??5);
    const mapX=x=>pad.l+(x-xMin)/(xMax-xMin)*(w-pad.l-pad.r);
    const mapY=y=>h-pad.b-(y-yMin)/(yMax-yMin)*(h-pad.t-pad.b);
    const inside=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=xMin&&x<=xMax&&y>=yMin&&y<=yMax;

    if(v.shadeDomain){
      const x1=clamp(mapX(v.shadeDomain[0]),pad.l,w-pad.r),x2=clamp(mapX(v.shadeDomain[1]),pad.l,w-pad.r);
      c.fillStyle='rgba(72,239,189,.055)';c.fillRect(Math.min(x1,x2),pad.t,Math.abs(x2-x1),h-pad.t-pad.b);
    }
    c.strokeStyle='rgba(255,244,223,.09)';c.lineWidth=1;
    const xStep=niceStep((xMax-xMin)/7),yStep=niceStep((yMax-yMin)/6);
    c.font='10px Arial';c.fillStyle='rgba(202,187,214,.65)';
    for(let x=Math.ceil(xMin/xStep)*xStep;x<=xMax+1e-9;x+=xStep){const px=mapX(x);c.beginPath();c.moveTo(px,pad.t);c.lineTo(px,h-pad.b);c.stroke();if(Math.abs(x)>1e-9)c.fillText(formatTick(x),px-7,h-pad.b+15);}
    for(let y=Math.ceil(yMin/yStep)*yStep;y<=yMax+1e-9;y+=yStep){const py=mapY(y);c.beginPath();c.moveTo(pad.l,py);c.lineTo(w-pad.r,py);c.stroke();if(Math.abs(y)>1e-9)c.fillText(formatTick(y),5,py+3);}
    c.strokeStyle='rgba(255,244,223,.36)';c.lineWidth=1.4;
    if(xMin<=0&&xMax>=0){const px=mapX(0);c.beginPath();c.moveTo(px,pad.t);c.lineTo(px,h-pad.b);c.stroke();}
    if(yMin<=0&&yMax>=0){const py=mapY(0);c.beginPath();c.moveTo(pad.l,py);c.lineTo(w-pad.r,py);c.stroke();}

    (v.asymptotes||[]).forEach(a=>{
      c.save();c.setLineDash([5,5]);c.strokeStyle='rgba(255,92,126,.55)';c.lineWidth=1.2;c.beginPath();
      if(Number.isFinite(a.x)){const px=mapX(a.x);c.moveTo(px,pad.t);c.lineTo(px,h-pad.b);}
      if(Number.isFinite(a.y)){const py=mapY(a.y);c.moveTo(pad.l,py);c.lineTo(w-pad.r,py);}
      c.stroke();c.restore();
    });

    const palette=['#20e3ff','#b7ff3c','#ff4fd8','#7f6bff','#f4fbff'];
    (v.curves||[]).forEach((curve,index)=>{
      c.strokeStyle=palette[index%palette.length];c.lineWidth=2.4;c.beginPath();
      let drawing=false,lastY=null;
      const samples=Math.max(240,Math.round(w*1.4));
      for(let i=0;i<=samples;i++){
        const x=xMin+(xMax-xMin)*i/samples;
        const y=evaluateCurve(curve,x);
        const px=mapX(x),py=mapY(y);
        const valid=Number.isFinite(y)&&py>pad.t-30&&py<h-pad.b+30&&(!Number.isFinite(lastY)||Math.abs(py-lastY)<h*.52);
        if(!valid){drawing=false;lastY=null;continue;}
        if(!drawing){c.moveTo(px,py);drawing=true;}else c.lineTo(px,py);
        lastY=py;
      }
      c.stroke();
    });

    if(v.convexChord&&v.curves?.[0]){
      const curve=v.curves[0],xa=xMin+(xMax-xMin)*.28,xb=xMin+(xMax-xMin)*.72,ya=evaluateCurve(curve,xa),yb=evaluateCurve(curve,xb);
      if(inside(xa,ya)&&inside(xb,yb)){c.save();c.setLineDash([7,4]);c.strokeStyle='rgba(255,244,223,.55)';c.lineWidth=1.4;c.beginPath();c.moveTo(mapX(xa),mapY(ya));c.lineTo(mapX(xb),mapY(yb));c.stroke();c.restore();}
    }
    if(v.horizontalTest){
      const y=yMin+(yMax-yMin)*.44;c.save();c.setLineDash([6,5]);c.strokeStyle='rgba(255,92,126,.62)';c.beginPath();c.moveTo(pad.l,mapY(y));c.lineTo(w-pad.r,mapY(y));c.stroke();c.restore();
    }
    (v.points||[]).forEach(([x,y])=>{
      if(!inside(x,y))return;c.fillStyle='#f4fbff';c.strokeStyle='#140b1b';c.lineWidth=2;c.beginPath();c.arc(mapX(x),mapY(y),4,0,TAU);c.fill();c.stroke();
    });
    c.fillStyle='rgba(218,204,226,.75)';c.font='10px Arial';c.textAlign='right';c.fillText(v.xLabel||'x',w-pad.r,h-8);c.save();c.translate(12,pad.t);c.rotate(-Math.PI/2);c.textAlign='right';c.fillText(v.yLabel||'y',0,0);c.restore();
    if(v.legend){
      c.textAlign='left';(v.curves||[]).forEach((curve,index)=>{const x=pad.l+8+index*72;c.fillStyle=palette[index%palette.length];c.fillRect(x,pad.t+4,12,3);c.fillStyle='rgba(255,244,223,.78)';c.fillText(curve.label||`f${index+1}`,x+17,pad.t+9);});
    }
  }

  function evaluateCurve(curve,x){
    const h=Number(curve.h||0),k=Number(curve.k||0),a=Number(curve.a??1),b=Number(curve.b??1),c=Number(curve.c||0);
    if(curve.kind==='line')return Number(curve.m)*x+Number(curve.b||0);
    if(curve.kind==='quadratic')return a*Math.pow(x-h,2)+k;
    if(curve.kind==='abs')return a*Math.abs(x-h)+k;
    if(curve.kind==='rational')return a/(x-h)+k;
    if(curve.kind==='polynomial')return (curve.coeffs||[]).reduce((sum,coef,index)=>sum+Number(coef)*Math.pow(x,index),0);
    if(curve.kind==='sqrt')return x>=h?a*Math.sqrt(x-h)+k:NaN;
    if(curve.kind==='sin')return k+a*Math.sin(b*(x-c));
    if(curve.kind==='cos')return k+a*Math.cos(b*(x-c));
    if(curve.kind==='tan')return k+a*Math.tan(b*(x-c));
    if(curve.kind==='atan')return k+a*Math.atan(b*(x-c));
    if(curve.kind==='exp')return k+a*Math.pow(Number(curve.base||Math.E),x-h);
    if(curve.kind==='log')return x>h?k+a*Math.log(x-h)/Math.log(Number(curve.base||Math.E)):NaN;
    return NaN;
  }

  function niceStep(raw){
    if(!Number.isFinite(raw)||raw<=0)return 1;
    const power=Math.pow(10,Math.floor(Math.log10(raw)));const fraction=raw/power;
    return (fraction<1.5?1:fraction<3?2:fraction<7?5:10)*power;
  }
  function formatTick(value){const rounded=Math.abs(value)<1e-9?0:Number(value.toFixed(2));return String(rounded);}

  function drawMappingVisual(c,w,h,v){
    c.fillStyle='rgba(255,244,223,.82)';c.font='800 11px Arial';c.textAlign='center';c.fillText(v.title||'RELACIÓN',w/2,24);
    const leftX=w*.28,rightX=w*.72;const top=50;const usable=h-78;
    const left=v.left||[],right=v.right||[];
    const points=[];
    left.forEach((label,index)=>{const y=top+(index+.5)*usable/Math.max(1,left.length);points.push({side:'l',index,x:leftX,y});drawMappingNode(c,leftX,y,label,'#20e3ff');});
    right.forEach((label,index)=>{const y=top+(index+.5)*usable/Math.max(1,right.length);points.push({side:'r',index,x:rightX,y});drawMappingNode(c,rightX,y,label,'#b7ff3c');});
    c.strokeStyle='rgba(255,244,223,.46)';c.lineWidth=1.5;
    (v.arrows||[]).forEach(([from,to])=>{const a=points.find(p=>p.side==='l'&&p.index===from),b=points.find(p=>p.side==='r'&&p.index===to);if(!a||!b)return;drawArrowLine(c,a.x+28,a.y,b.x-28,b.y);});
    c.fillStyle='rgba(183,169,195,.7)';c.font='9px Arial';c.fillText('DOMINIO',leftX,h-14);c.fillText('RANGO',rightX,h-14);
  }

  function drawMappingNode(c,x,y,label,color){
    c.fillStyle='rgba(17,10,25,.9)';c.strokeStyle=color;c.lineWidth=1.5;c.beginPath();c.arc(x,y,23,0,TAU);c.fill();c.stroke();c.fillStyle='#f4fbff';c.font='700 11px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(String(label),x,y);
  }

  function drawArrowLine(c,x1,y1,x2,y2){
    const angle=Math.atan2(y2-y1,x2-x1);c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.beginPath();c.moveTo(x2,y2);c.lineTo(x2-Math.cos(angle-.45)*8,y2-Math.sin(angle-.45)*8);c.lineTo(x2-Math.cos(angle+.45)*8,y2-Math.sin(angle+.45)*8);c.closePath();c.fillStyle=c.strokeStyle;c.fill();
  }

  function drawModelVisual(c,w,h,v){
    c.textAlign='center';c.fillStyle='#b7ff3c';c.font='900 11px Arial';c.fillText(v.title||'CÁLCULO',w/2,28);
    const boxW=Math.min(w*.82,350),boxH=66,x=(w-boxW)/2,y=48;
    roundRect(c,x,y,boxW,boxH,14);c.fillStyle='rgba(255,182,74,.08)';c.fill();c.strokeStyle='rgba(255,182,74,.35)';c.stroke();
    c.fillStyle='#f4fbff';c.font=`900 ${Math.max(17,Math.min(27,w*.055))}px Georgia`;c.fillText(v.formula||'f(x)',w/2,y+40);
    const metrics=v.metrics||[];const cardW=Math.min(120,(w-36)/Math.max(1,metrics.length));
    metrics.forEach((item,index)=>{const cx=w/2+(index-(metrics.length-1)/2)*(cardW+8);roundRect(c,cx-cardW/2,y+86,cardW,74,10);c.fillStyle='rgba(72,239,189,.055)';c.fill();c.strokeStyle='rgba(72,239,189,.22)';c.stroke();c.fillStyle='rgba(184,169,195,.78)';c.font='8px Arial';c.fillText(String(item[0]).toUpperCase(),cx,y+109);c.fillStyle='#b9f7ff';c.font='900 18px Arial';c.fillText(String(item[1]),cx,y+139);});
  }

  function drawCompositionVisual(c,w,h,v){
    c.fillStyle='#b7ff3c';c.font='900 11px Arial';c.textAlign='center';c.fillText(v.title||'COMPOSICIÓN',w/2,27);
    const nodes=v.nodes||[];const positions=[];
    const horizontal=w>360||nodes.length<=3;
    nodes.forEach((label,index)=>{
      let x,y;
      if(horizontal){x=34+(w-68)*(nodes.length===1?.5:index/(nodes.length-1));y=h*.52;}
      else{x=index%2?w*.7:w*.3;y=55+Math.floor(index/2)*75;}
      positions.push({x,y});
    });
    c.strokeStyle='rgba(255,244,223,.43)';c.lineWidth=1.5;
    (v.arrows||[]).forEach(([from,to])=>{const a=positions[from],b=positions[to];if(a&&b)drawArrowLine(c,a.x+Math.sign(b.x-a.x)*31,a.y,b.x-Math.sign(b.x-a.x)*31,b.y);});
    positions.forEach((p,index)=>{roundRect(c,p.x-30,p.y-24,60,48,10);c.fillStyle=index%2?'rgba(72,239,189,.1)':'rgba(255,182,74,.1)';c.fill();c.strokeStyle=index%2?'#b7ff3c':'#20e3ff';c.stroke();c.fillStyle='#f4fbff';c.font=`800 ${nodes.length>4?9:11}px Arial`;wrapCanvasText(c,String(nodes[index]),p.x,p.y-4,52,12);});
  }

  function drawTableVisual(c,w,h,v){
    c.fillStyle='#b7ff3c';c.font='900 11px Arial';c.textAlign='center';c.fillText(v.title||'TABLA',w/2,25);
    const headers=v.headers||[],rows=v.rows||[];const cols=Math.max(1,headers.length);const x=24,y=42,tableW=w-48,rowH=Math.min(34,(h-y-18)/Math.max(1,rows.length+1));const colW=tableW/cols;
    headers.forEach((head,index)=>{c.fillStyle='rgba(255,182,74,.16)';c.fillRect(x+index*colW,y,colW,rowH);c.strokeStyle='rgba(255,213,139,.25)';c.strokeRect(x+index*colW,y,colW,rowH);c.fillStyle='#b9f7ff';c.font='800 10px Arial';c.fillText(String(head),x+(index+.5)*colW,y+rowH*.65);});
    rows.forEach((row,r)=>row.forEach((value,col)=>{const yy=y+(r+1)*rowH;c.fillStyle=r%2?'rgba(255,255,255,.025)':'rgba(72,239,189,.035)';c.fillRect(x+col*colW,yy,colW,rowH);c.strokeStyle='rgba(255,213,139,.12)';c.strokeRect(x+col*colW,yy,colW,rowH);c.fillStyle='#dcefff';c.font='10px Arial';c.fillText(String(value),x+(col+.5)*colW,yy+rowH*.65);}));
  }

  function drawCatalogVisual(c,w,h,v){
    c.fillStyle='#b7ff3c';c.font='900 11px Arial';c.textAlign='center';c.fillText('CATÁLOGO ESENCIAL',w/2,26);
    const items=v.items||[];const cols=2,rows=Math.ceil(items.length/cols),gap=10,cardW=(w-46-gap)/cols,cardH=(h-58-(rows-1)*gap)/rows;
    items.forEach((item,index)=>{const col=index%cols,row=Math.floor(index/cols),x=18+col*(cardW+gap),y=42+row*(cardH+gap);roundRect(c,x,y,cardW,cardH,11);c.fillStyle=index%2?'rgba(72,239,189,.06)':'rgba(255,182,74,.06)';c.fill();c.strokeStyle=index%2?'rgba(72,239,189,.26)':'rgba(255,182,74,.26)';c.stroke();c.fillStyle='#91abc0';c.font='8px Arial';c.fillText(item[0],x+cardW/2,y+18);c.fillStyle=index%2?'#b7ff3c':'#20e3ff';c.font=`900 ${Math.min(28,cardH*.38)}px Georgia`;c.fillText(item[1],x+cardW/2,y+cardH*.67);});
  }

  function drawSetsVisual(c,w,h,v){
    c.fillStyle='#b7ff3c';c.font='900 11px Arial';c.textAlign='center';c.fillText(v.title||'DOMINIOS',w/2,26);
    const r=Math.min(w,h)*.24,cx1=w*.42,cx2=w*.58,cy=h*.54;
    c.globalAlpha=.72;c.fillStyle='rgba(255,182,74,.22)';c.beginPath();c.arc(cx1,cy,r,0,TAU);c.fill();c.fillStyle='rgba(72,239,189,.22)';c.beginPath();c.arc(cx2,cy,r,0,TAU);c.fill();c.globalAlpha=1;
    c.strokeStyle='#20e3ff';c.beginPath();c.arc(cx1,cy,r,0,TAU);c.stroke();c.strokeStyle='#b7ff3c';c.beginPath();c.arc(cx2,cy,r,0,TAU);c.stroke();
    c.fillStyle='#f4fbff';c.font='800 11px Arial';c.fillText(v.left||'Dom(f)',cx1-r*.45,cy);c.fillText(v.right||'Dom(g)',cx2+r*.45,cy);c.fillStyle='#b9f7ff';c.fillText(v.middle||'∩',w/2,cy+4);
  }

  function drawTransformCards(c,w,h,v){
    c.fillStyle='#b7ff3c';c.font='900 11px Arial';c.textAlign='center';c.fillText('TRANSFORMACIONES',w/2,26);
    const items=v.items||[];const cardW=(w-50)/2,cardH=(h-64)/2;
    items.forEach((item,index)=>{const x=18+(index%2)*(cardW+14),y=42+Math.floor(index/2)*(cardH+8);roundRect(c,x,y,cardW,cardH,10);c.fillStyle=index%2?'rgba(72,239,189,.055)':'rgba(255,182,74,.055)';c.fill();c.strokeStyle=index%2?'rgba(72,239,189,.25)':'rgba(255,182,74,.25)';c.stroke();c.fillStyle='#f4fbff';c.font='900 15px Georgia';c.fillText(item[0],x+cardW/2,y+cardH*.43);c.fillStyle=index%2?'#b7ff3c':'#20e3ff';c.font='900 24px Arial';c.fillText(item[1],x+cardW/2,y+cardH*.76);});
  }

  function drawPiecewiseVisual(c,w,h,v){
    const threshold=Number(v.threshold||10),m1=Number(v.slopes?.[0]||1),m2=Number(v.slopes?.[1]||.5),fixed=Number(v.fixed||0);
    drawPlotVisual(c,w,h,{kind:'plot',xMin:0,xMax:threshold*2,yMin:Math.max(0,fixed-30),yMax:fixed+m1*threshold+m2*threshold+60,xLabel:'q',yLabel:'C(q)',points:[[threshold,fixed+m1*threshold]],curves:[{kind:'piecewise-eval'}]});
    const pad={l:48,r:18,t:18,b:38};const mapX=x=>pad.l+x/(threshold*2)*(w-pad.l-pad.r);const yMin=Math.max(0,fixed-30),yMax=fixed+m1*threshold+m2*threshold+60;const mapY=y=>h-pad.b-(y-yMin)/(yMax-yMin)*(h-pad.t-pad.b);
    c.strokeStyle='#20e3ff';c.lineWidth=2.5;c.beginPath();c.moveTo(mapX(0),mapY(fixed));c.lineTo(mapX(threshold),mapY(fixed+m1*threshold));c.lineTo(mapX(threshold*2),mapY(fixed+m1*threshold+m2*threshold));c.stroke();
  }

  function drawFallbackVisual(c,w,h){c.fillStyle='#20e3ff';c.font='900 58px Georgia';c.textAlign='center';c.fillText(currentWorldId()<=2?'∂':'∫',w/2,h/2+15);}

  function roundRect(c,x,y,w,h,r){
    const radius=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+radius,y);c.arcTo(x+w,y,x+w,y+h,radius);c.arcTo(x+w,y+h,x,y+h,radius);c.arcTo(x,y+h,x,y,radius);c.arcTo(x,y,x+w,y,radius);c.closePath();
  }

  function wrapCanvasText(c,text,x,y,maxWidth,lineHeight){
    const words=text.split(/\s+/);let line='',lines=[];
    for(const word of words){const test=line?`${line} ${word}`:word;if(c.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);
    lines.slice(0,3).forEach((value,index)=>c.fillText(value,x,y+(index-(Math.min(lines.length,3)-1)/2)*lineHeight));
  }

  // ------------------------------------------------------------------
  // MENÚS, INTEGRIDAD, INFORMES Y SCORM
  // ------------------------------------------------------------------
  function showHow(){
    showModal('Manual de conducción',`
      <ol>
        <li><strong>Selecciona entre 2 y 4 vueltas matemáticas</strong> y elige el automóvil y su color.</li>
        <li>Conduce con <strong>flechas o WASD</strong>. Todos los automóviles avanzan en la misma dirección; el desplazamiento de la carretera representa la velocidad relativa.</li>
        <li>Los <strong>vehículos PITS de asistencia</strong> aparecen en los costados, fuera de los carriles normales. Acércate a su zona iluminada para activar una pregunta sin choque, sin daño y sin perder resistencia.</li>
        <li>Después de leer la retroalimentación, pulsa <strong>Continuar carrera</strong>: el automóvil sale de pits y el juego sigue exactamente donde estaba.</li>
        <li>Solo los <strong>rivales rojos</strong> pueden cambiar de carril para buscar el choque. Las barreras y conos también restan resistencia y nota.</li>
        <li>Activa el <strong>Pulso Turbo</strong> con Espacio, clic o el botón TURBO para superar autos rivales y camiones guardianes.</li>
        <li>Al superar el <strong>50 % de los rivales</strong> aparece un control matemático avanzado. Si fallas, regresan los rivales ya superados.</li>
        <li>Los <strong>PITS turbo</strong> aparecen repetidamente, son guiados por el indicador y cada acierto vale por tres asistencias normales.</li>
        <li>Cada vuelta termina con un duelo ante <strong>Fórmula 1 especiales</strong>. Debes superar dos preguntas correctas para cerrar la vuelta.</li>
        <li>Las pistas conservan el <strong>75 % del valor</strong>. Cada vuelta aprobada asegura un piso de nota. La quinta incidencia de integridad anula el intento con 0.00.</li>
      </ol>
      <p>La carrera evalúa nociones generales, problemas de valor inicial, existencia y unicidad, variables separables, ecuaciones homogéneas, exactas, factor integrante, ecuaciones lineales, Bernoulli, trayectorias ortogonales, mezclas, poblaciones y modelo logístico.</p>`);
  }

  function carModelName(model){return ({sport:'Vector GT',classic:'Clásico Sigma',rally:'Rally Integral'})[model]||'Vector GT';}
  function carColorName(color){return ({blue:'Azul eléctrico',red:'Rojo turbo',green:'Verde neón',yellow:'Amarillo solar',purple:'Violeta vectorial',white:'Blanco polar'})[color]||'Azul eléctrico';}

  function openCarSelector(){
    const models=[
      {id:'sport',icon:'🏎️',name:'Vector GT',desc:'Ágil y deportivo'},
      {id:'classic',icon:'🚘',name:'Clásico Sigma',desc:'Carrocería tradicional'},
      {id:'rally',icon:'🚙',name:'Rally Integral',desc:'Robusto para la carretera'}
    ];
    const colors=[['blue','Azul eléctrico','#1aa7ff'],['red','Rojo turbo','#ff3f54'],['green','Verde neón','#8cdb2f'],['yellow','Amarillo solar','#ffd33e'],['purple','Violeta vectorial','#a56eff'],['white','Blanco polar','#e8eef3']];
    const modelCards=models.map(item=>`<label class="car-option ${state.carModel===item.id?'active':''}"><input type="radio" name="carModelChoice" value="${item.id}" ${state.carModel===item.id?'checked':''}><span class="car-option-preview">${item.icon}</span><strong>${item.name}</strong><small>${item.desc}</small></label>`).join('');
    const colorCards=colors.map(([id,name,hex])=>`<label class="color-choice ${state.carColor===id?'active':''}" style="--swatch:${hex}"><input type="radio" name="carColorChoice" value="${id}" ${state.carColor===id?'checked':''}><i class="color-swatch"></i><span>${name}</span></label>`).join('');
    showModal('Seleccionar automóvil',`<p>El modelo y el color son visuales; la calificación y la dificultad son iguales para todos.</p><div class="car-selector">${modelCards}</div><h3>Color</h3><div class="color-selector">${colorCards}</div>`,[
      {label:'CANCELAR',action:closeModal},
      {label:'GUARDAR AUTOMÓVIL',primary:true,action:saveCarSelection}
    ]);
    $$('input[name="carModelChoice"]').forEach(input=>input.addEventListener('change',()=>$$('.car-option').forEach(card=>card.classList.toggle('active',card.querySelector('input').checked))));
    $$('input[name="carColorChoice"]').forEach(input=>input.addEventListener('change',()=>$$('.color-choice').forEach(card=>card.classList.toggle('active',card.querySelector('input').checked))));
  }

  function saveCarSelection(){
    state.carModel=document.querySelector('input[name="carModelChoice"]:checked')?.value||state.carModel||'sport';
    state.carColor=document.querySelector('input[name="carColorChoice"]:checked')?.value||state.carColor||'blue';
    updateCarSummary();
    closeModal();
  }

  function updateCarSummary(){
    const model=state.carModel||'sport',color=state.carColor||'blue';
    const label=`${carModelName(model)} · ${carColorName(color)}`;
    if(els.selectedCar)els.selectedCar.textContent=label;
    if(els.showcaseCarName)els.showcaseCarName.textContent=label.toUpperCase();
    if(els.bootCarPreview)els.bootCarPreview.className=`boot-car-preview car-${model} color-${color}`;
  }

  function openTopicSelector(){
    const cards=FCQuestions.catalog.map(item=>{
      const active=state.selectedWorlds.includes(item.id);
      return `<label class="topic-card ${active?'active':''}"><input type="checkbox" value="${item.id}" ${active?'checked':''}><span class="topic-number">${String(item.id).padStart(2,'0')}</span><span class="topic-copy"><strong>${escapeHtml(item.title)}</strong><small>${item.topics.map(escapeHtml).join(' · ')}</small></span><span class="topic-checkmark">✓</span></label>`;
    }).join('');
    showModal('Configurar ruta matemática',`<p class="topic-limit">Selecciona mínimo 2 y máximo 4 vueltas. Cada vuelta constituye un nivel completo de la carrera.</p><div class="topic-selector">${cards}</div>`,[
      {label:'CANCELAR',action:closeModal},
      {label:'GUARDAR RUTA',primary:true,action:saveTopicSelection}
    ]);
    $$('.topic-card input').forEach(input=>input.addEventListener('change',()=>{
      const checked=$$('.topic-card input:checked');
      if(checked.length>4){input.checked=false;toast('El máximo es de 4 vueltas.');}
      $$('.topic-card').forEach(card=>card.classList.toggle('active',card.querySelector('input').checked));
    }));
  }

  function saveTopicSelection(){
    const selected=$$('.topic-card input:checked').map(input=>Number(input.value)).sort((a,b)=>a-b);
    if(selected.length<2||selected.length>4){toast('Debes seleccionar entre 2 y 4 vueltas.');return;}
    state.selectedWorlds=selected;
    updateTopicSummary();
    closeModal();
  }

  function updateTopicSummary(){
    const count=state.selectedWorlds.length;
    els.selectedTopics.textContent=`${count} vuelta${count===1?'':'s'} activada${count===1?'':'s'}`;
  }

  function syncPauseButton(){
    if(!els.pause)return;
    const paused=state.phase==='paused';
    els.pause.classList.toggle('active',paused);
    const icon=els.pause.querySelector('span');
    const label=els.pause.querySelector('b');
    if(icon)icon.textContent=paused?'▶':'Ⅱ';
    if(label)label.textContent=paused?'CONTINUAR':'PAUSA';
    els.pause.setAttribute('aria-label',paused?'Continuar el juego':'Pausar el juego');
    els.pause.title=paused?'Continuar el juego':'Pausar el juego';
  }

  function togglePause(){
    if(!state.startedAt||state.completed)return;
    if(state.phase==='question'||state.phase==='feedback'){
      toast('La carrera ya está detenida mientras se resuelve la pregunta.');
      return;
    }
    if(state.phase==='paused'){
      state.phase=state.phaseBeforePause||'flight';
      showEvent('CARRERA REANUDADA','good',900);
      beep(620,.07,'triangle');
    }else{
      state.phaseBeforePause=state.phase;
      state.phase='paused';
      state.pausedAt=performance.now();
      showEvent('JUEGO EN PAUSA','neutral',1200);
      beep(260,.08,'sine');
    }
    syncPauseButton();
    updateHUD(performance.now());
  }

  function pauseForDialog(){
    if(state.completed)return;
    if(state.phase!=='paused'){
      state.phaseBeforePause=state.phase;
      state.phase='paused';
    }
    syncPauseButton();
  }

  function resumeAfterDialog(){
    modalLocked=false;
    closeModal();
    if(!state.completed&&state.phase==='paused')state.phase=state.phaseBeforePause||'flight';
    syncPauseButton();
  }

  function openPanel(panel){
    if(!state.startedAt||state.completed&&panel!=='log')return;
    pauseForDialog();
    if(panel==='mission'){
      const meta=worldMeta();
      showModal('Carrera actual',`<p><strong>${escapeHtml(meta.title)}</strong></p><p>${meta.topics.map(escapeHtml).join(' · ')}</p><p>Desafíos completados: <strong>${state.worldProgress}/${CONFIG.questionsPerWorld}</strong>. Escenario actual: <strong>${escapeHtml(state.space?.stage||'campo')}</strong>.</p><p>Cada vuelta seleccionada vale <strong>${state.grading.worldValue.toFixed(2)}</strong> puntos. Piso asegurado: <strong>${securedFloor().toFixed(2)}</strong>. Solo la fracción de la vuelta actual puede subir o bajar.</p>`,[{label:'VOLVER AL JUEGO',primary:true,action:resumeAfterDialog}],true);
    }else if(panel==='log'){
      const rows=state.answers.slice(-12).reverse().map(a=>`<tr><td>${escapeHtml(a.event)}</td><td>${escapeHtml(a.badge)}</td><td class="${a.correct?'status-good':'status-bad'}">${a.correct?'✓':'✗'}</td><td>${a.delta>=0?'+':''}${a.delta.toFixed(2)}</td><td>${a.timeSec}s</td></tr>`).join('');
      showModal('Bitácora de desafíos',`<table class="progress-table"><thead><tr><th>EVENTO</th><th>DESAFÍO</th><th>RESULTADO</th><th>ENERGÍA</th><th>TIEMPO</th></tr></thead><tbody>${rows||'<tr><td colspan="5">Aún no hay respuestas registradas.</td></tr>'}</tbody></table>`,[{label:'VOLVER AL JUEGO',primary:true,action:resumeAfterDialog}],true);
    }else if(panel==='progress'){
      const rows=state.selectedWorlds.map((world,index)=>`<tr><td>${index+1}</td><td>${escapeHtml(worldMeta(world).title)}</td><td>${state.completedWorlds.includes(world)?'Completado':index===state.worldIndex?`${state.worldProgress}/${CONFIG.questionsPerWorld}`:'Pendiente'}</td></tr>`).join('');
      showModal('Progreso de campaña',`<table class="progress-table"><thead><tr><th>#</th><th>VUELTA</th><th>ESTADO</th></tr></thead><tbody>${rows}</tbody></table><p>Energía académica: <strong>${state.score.toFixed(2)} / 5.00</strong> · Mejor racha: <strong>${state.maxStreak}</strong> · Pits turbo resueltos: <strong>${state.stats.anomaliesSolved}</strong>.</p>`,[{label:'VOLVER AL JUEGO',primary:true,action:resumeAfterDialog}],true);
    }else if(panel==='help'){resumeAfterDialog();showHow();}
  }

  function showModal(title,html,actions=[{label:'CERRAR',action:closeModal,primary:true}],locked=false){
    modalLocked=locked;
    els.modalTitle.textContent=title;
    els.modalContent.innerHTML=html;
    els.modalActions.innerHTML='';
    actions.forEach(action=>{
      const button=document.createElement('button');button.type='button';button.textContent=action.label;if(action.primary)button.classList.add('primary');button.addEventListener('click',action.action);els.modalActions.appendChild(button);
    });
    els.modalClose.hidden=locked;
    els.modal.hidden=false;
    typeset();
  }

  function closeModal(){
    if(modalLocked)return;
    els.modal.hidden=true;
    els.modalContent.innerHTML='';
    els.modalActions.innerHTML='';
  }

  function toast(message){
    els.toast.textContent=message;
    els.toast.hidden=false;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>{els.toast.hidden=true;},2600);
  }

  function toggleSound(){
    audioOn=!audioOn;
    const icon=els.sound.querySelector('span');
    const label=els.sound.querySelector('b');
    if(icon)icon.textContent=audioOn?'◖)))':'◖×';
    if(label)label.textContent=audioOn?'SONIDO':'SILENCIO';
    els.sound.setAttribute('aria-label',audioOn?'Silenciar sonido':'Activar sonido');
    if(audioOn)beep(520,.05,'sine');
  }

  function beep(frequency,duration=.06,type='sine',volume=.035){
    if(!audioOn)return;
    try{
      audioContext=audioContext||new (window.AudioContext||window.webkitAudioContext)();
      const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
      oscillator.type=type;oscillator.frequency.value=frequency;gain.gain.setValueAtTime(volume,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+duration);
      oscillator.connect(gain);gain.connect(audioContext.destination);oscillator.start();oscillator.stop(audioContext.currentTime+duration);
    }catch(_e){}
  }

  function isFullscreen(){return !!(document.fullscreenElement||document.webkitFullscreenElement);}
  async function requestFullscreen(){
    if(isFullscreen())return true;
    const target=document.documentElement;const request=target.requestFullscreen||target.webkitRequestFullscreen;
    if(!request)return false;
    try{const result=request.call(target,{navigationUI:'hide'});if(result?.then)await result;return true;}
    catch(_first){try{const result=request.call(target);if(result?.then)await result;return true;}catch(_second){return false;}}
  }

  function handleFullscreenChange(){
    if(!state.startedAt||state.completed)return;
    if(!isFullscreen()){
      state.phaseBeforePause=state.phase==='paused'?state.phaseBeforePause:state.phase;
      state.phase='paused';
      state.pausedAt=performance.now();
      integrityStrike('Salida de pantalla completa','Se abandonó la pantalla completa mediante Escape o un control del navegador.');
      els.fullscreenGate.hidden=true;
    }else{
      els.fullscreenGate.hidden=true;
      if(!securityPaused&&state.phase==='paused')state.phase=state.phaseBeforePause||'flight';
      resizeAll();
    }
  }

  async function reenterFullscreen(){
    const ok=await requestFullscreen();
    if(!ok){toast('El navegador no autorizó la pantalla completa. Revisa el permiso del sitio.');return;}
    els.fullscreenGate.hidden=true;
    if(!securityPaused&&state.phase==='paused')state.phase=state.phaseBeforePause||'flight';
  }

  function integrityStrike(reason,detail=''){
    if(!evaluationActive()||securityPaused)return false;
    const now=Date.now();
    if(now<securityIgnoreUntil)return false;
    if(now-securityLastAt<SECURITY_CONFIG.duplicateWindowMs)return false;
    securityLastAt=now;
    state.phaseBeforePause=state.phase==='paused'?state.phaseBeforePause:state.phase;
    state.phase='paused';
    securityPaused=true;
    state.integrity++;
    const effect=state.integrity===1?'Advertencia y bloqueo':state.integrity<SECURITY_CONFIG.disqualifyAt?'−0.05 y bloqueo':'Intento anulado';
    state.integrityLog.push({number:state.integrity,time:now,reason,detail,effect});

    if(state.integrity>=SECURITY_CONFIG.disqualifyAt){
      state.disqualified=true;state.completed=true;state.score=0;state.lockedScore=0;state.endedAt=new Date();state.phase='finished';
      updateHUD(performance.now());
      saveProgress();
      FCScorm.finish(0,'failed','integrity-disqualified');
      els.fullscreenGate.hidden=true;
      els.securityGate.hidden=true;
      document.documentElement.classList.remove('integrity-alarm-active');
      downloadReport(true);
      showModal('QUIZ ANULADO POR INTEGRIDAD',`<div class="integrity-lock-panel critical-lock"><div class="integrity-lock-banner danger"><strong>INCIDENCIA 5 DE 5</strong>El intento fue anulado automáticamente y la nota enviada a Brightspace quedó en <b>0.00 / 5.00</b>.</div><div class="integrity-lock-meta"><span><b>Evento</b><br>${escapeHtml(reason)}</span><span><b>Estado</b><br>Intento anulado</span>${detail?`<span><b>Detalle</b><br>${escapeHtml(detail)}</span>`:''}</div><div class="integrity-flashline">EVALUACIÓN FINALIZADA · NOTA 0.00</div></div>`,[{label:'DESCARGAR INFORME',primary:true,action:()=>downloadReport(false)}],true);
      return true;
    }

    if(state.integrity>SECURITY_CONFIG.graceIncidents)applyScore(-SECURITY_CONFIG.penaltyPerIncident,'INTEGRIDAD −0.05',.5,.25,'bad');
    updateHUD(performance.now());
    saveProgress();
    showSecurityGate(reason,detail);
    return true;
  }

  function showSecurityGate(reason,detail='',feedback=''){
    const first=state.integrity===1;
    const penalty=first?'Advertencia sin descuento.':`Penalización aplicada: −0.05. Quedan ${SECURITY_CONFIG.disqualifyAt-state.integrity} incidencias antes de anular el quiz.`;
    els.fullscreenGate.hidden=true;
    document.documentElement.classList.add('integrity-alarm-active');
    els.securityGateTitle.textContent=`BLOQUEO DE SEGURIDAD ${state.integrity} DE ${SECURITY_CONFIG.disqualifyAt}`;
    els.securityGateCount.textContent=`Incidencia ${state.integrity} de ${SECURITY_CONFIG.disqualifyAt} · Nota actual ${state.score.toFixed(2)}`;
    els.securityGateText.textContent=reason;
    els.securityGateDetail.innerHTML=`<strong>Registro:</strong> ${escapeHtml(detail||reason)}<br><strong>Efecto:</strong> ${escapeHtml(penalty)}<br><strong>Reanudación:</strong> contraseña docente y pantalla completa obligatoria.`;
    els.securityPasswordInput.value='';
    els.securityPasswordFeedback.textContent=feedback;
    els.securityGateBtn.textContent=isFullscreen()?'VALIDAR Y CONTINUAR':'VALIDAR Y REGRESAR A PANTALLA COMPLETA';
    els.securityGate.hidden=false;
    setTimeout(()=>els.securityPasswordInput.focus(),50);
    beep(150,.16,'sawtooth');
  }

  function validTeacherPassword(value,date=new Date()){
    const normalized=String(value||'').replace(/\D/g,'').slice(0,4);
    return [0,-60000,60000].some(offset=>normalized===deviceTeacherPassword(new Date(date.getTime()+offset)));
  }

  async function validateIntegrityUnlock(){
    if(!securityPaused||state.disqualified||state.completed)return;
    const value=els.securityPasswordInput.value||'';
    if(!validTeacherPassword(value)){
      els.securityPasswordFeedback.textContent='Contraseña docente incorrecta. La carrera permanece bloqueada.';
      els.securityPasswordInput.value='';els.securityPasswordInput.focus();
      beep(140,.12,'sawtooth');
      return;
    }
    securityIgnoreUntil=Date.now()+1800;
    const fullscreenSupported=!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);
    let ok=!fullscreenSupported||isFullscreen()||await requestFullscreen();
    if(ok&&fullscreenSupported&&!isFullscreen()){
      await new Promise(resolve=>setTimeout(resolve,150));
      ok=isFullscreen();
    }
    if(!ok){
      els.securityPasswordFeedback.textContent='Contraseña válida, pero el navegador no autorizó la pantalla completa.';
      els.securityGateBtn.textContent='VOLVER A INTENTAR PANTALLA COMPLETA';
      return;
    }
    securityPaused=false;
    els.securityGate.hidden=true;
    els.fullscreenGate.hidden=true;
    document.documentElement.classList.remove('integrity-alarm-active');
    state.phase=state.phaseBeforePause||'flight';
    resizeAll();
    showEvent('BLOQUEO LEVANTADO POR EL DOCENTE','good',1100);
    beep(820,.1,'triangle');
  }

  function deviceTeacherPassword(date=new Date()){
    return `${String(date.getHours()).padStart(2,'0')}${String(date.getMinutes()).padStart(2,'0')}`;
  }

  function requestTeacherAccess(purpose='panel'){
    if(!state.startedAt){toast('La consola docente está disponible durante la carrera.');return;}
    state.phaseBeforePause=state.phase==='paused'?state.phaseBeforePause:state.phase;
    state.phase='paused';
    showModal('Acceso docente',`<div class="teacher-access"><p class="teacher-note">Introduce la contraseña docente para acceder a la consola autorizada.</p><label>CONTRASEÑA DOCENTE<input id="teacherPasswordInput" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••"></label><p id="teacherPasswordFeedback"></p></div>`,[
      {label:'CANCELAR',action:cancelTeacherAccess},
      {label:'VALIDAR',primary:true,action:()=>validateTeacherPassword(purpose)}
    ],true);
    setTimeout(()=>$('#teacherPasswordInput')?.focus(),40);
    $('#teacherPasswordInput')?.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();validateTeacherPassword(purpose);}});
  }

  function cancelTeacherAccess(){
    modalLocked=false;closeModal();
    if(!state.completed)state.phase=state.phaseBeforePause||'flight';
    syncPauseButton();
  }

  function validateTeacherPassword(purpose){
    const input=$('#teacherPasswordInput');
    const value=String(input?.value||'').replace(/\D/g,'').slice(0,4);
    if(!validTeacherPassword(value)){
      const feedback=$('#teacherPasswordFeedback');
      if(feedback)feedback.innerHTML='<span style="color:#ff8edb;font-weight:900">Contraseña docente incorrecta.</span>';
      if(input){input.value='';input.focus();}
      beep(140,.12,'sawtooth');
      return;
    }
    modalLocked=false;els.modal.hidden=true;
    if(purpose==='finish'){confirmFinish(true);return;}
    showTeacherPanel();
  }

  function showTeacherPanel(){
    const scormState=FCScorm.wasInitialized?'Conectado / detectado':'No detectado en esta vista';
    showModal('Consola docente',`<p class="teacher-note"><strong>Sesión autorizada.</strong> SCORM 1.2: ${escapeHtml(scormState)} · Nota actual: ${state.score.toFixed(2)} / 5.00 · Integridad: ${state.integrity}/5.</p><div class="teacher-panel-grid"><button id="teacherReportBtn" type="button">DESCARGAR INFORME</button><button id="teacherFullscreenBtn" type="button">REACTIVAR PANTALLA COMPLETA</button><button id="teacherFinishBtn" class="danger" type="button">FINALIZAR Y ENVIAR NOTA</button><button id="teacherCloseBtn" type="button">VOLVER A LA CARRERA</button></div>`,[],true);
    $('#teacherReportBtn').addEventListener('click',()=>downloadReport(false));
    $('#teacherFullscreenBtn').addEventListener('click',async()=>{await requestFullscreen();resizeAll();});
    $('#teacherFinishBtn').addEventListener('click',()=>{modalLocked=false;confirmFinish(true);});
    $('#teacherCloseBtn').addEventListener('click',cancelTeacherAccess);
  }

  function confirmFinish(_teacherAuthorized=false){
    if(!state.startedAt||state.completed)return;
    pauseForDialog();
    showModal('¿Finalizar el juego?',`<div class="finish-confirmation"><p>La nota actual es <strong>${state.score.toFixed(2)} / 5.00</strong> y el piso asegurado es <strong>${securedFloor().toFixed(2)} / 5.00</strong>.</p><p>Has completado <strong>${state.completedWorlds.length}/${state.selectedWorlds.length}</strong> vueltas y registrado <strong>${state.answers.length}</strong> respuestas.</p><div class="finish-warning">Al confirmar, la carrera termina, la nota se envía a Brightspace mediante SCORM y se genera el informe HTML detallado con MathJax.</div><p><strong>¿Deseas finalizar definitivamente?</strong></p></div>`,[
      {label:'CONTINUAR JUGANDO',action:resumeAfterDialog},
      {label:'DESCARGAR INFORME PROVISIONAL',action:()=>downloadReport(false)},
      {label:'SÍ, FINALIZAR Y ENVIAR',primary:true,action:()=>finishMission(true)}
    ],true);
  }

  function finishMission(manual){
    if(state.completed&&!state.disqualified)return;
    state.completed=true;
    state.endedAt=new Date();
    state.phase='finished';
    const status=state.score>=CONFIG.passScore?'passed':'failed';
    FCScorm.finish(state.score,status,manual?'manual-finish':'completed');
    saveProgress();
    downloadReport(true);
    modalLocked=false;
    showModal('Carrera finalizada',`<p>Nota final: <strong>${state.score.toFixed(2)} / 5.00</strong> · Piso asegurado: <strong>${securedFloor().toFixed(2)}</strong>.</p><p>Estado: <strong>${status==='passed'?'APROBADO':'NO APROBADO'}</strong>.</p><p>Vueltas completadas: <strong>${state.completedWorlds.length}/${state.selectedWorlds.length}</strong> · Mejor racha: <strong>${state.maxStreak}</strong>.</p><p>El informe HTML contiene la bitácora completa de preguntas, respuestas, pistas e incidencias.</p>`,[
      {label:'DESCARGAR INFORME',primary:true,action:()=>downloadReport(false)},
      {label:'CERRAR',action:closeModal}
    ]);
    updateHUD(performance.now());
  }

  function saveProgress(){
    if(!state.startedAt)return;
    try{
      const snapshot={
        version:2,student:state.student,mode:state.mode,seed:state.seed,selectedWorlds:state.selectedWorlds,carModel:state.carModel,carColor:state.carColor,
        worldIndex:state.worldIndex,worldProgress:state.worldProgress,completedWorlds:state.completedWorlds,
        score:state.score,lockedScore:state.lockedScore,hull:state.hull,integrity:state.integrity,streak:state.streak,maxStreak:state.maxStreak,
        hints:state.hints,answers:state.answers,startedAt:state.startedAt,completed:state.completed,stats:state.stats
      };
      localStorage.setItem('ecuacionRoadState',JSON.stringify(snapshot));
    }catch(_e){}
    FCScorm.saveProgress(state);
  }

  async function downloadReport(auto){
    if(auto&&reportDownloaded)return;
    const rawHtml=buildReportHtml();
    let html;
    try{
      html=await renderStandaloneReportMath(rawHtml);
    }catch(error){
      console.error('Informe no generado:',error);
      toast('No se descargó el informe porque MathJax no terminó de renderizar. Intenta nuevamente.');
      return;
    }
    const blob=new Blob([html],{type:'text/html;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');
    anchor.href=url;anchor.download=`Ecuacion_Road_${safeFileName(state.student||'Estudiante')}_${new Date().toISOString().slice(0,10)}.html`;
    document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
    if(auto)reportDownloaded=true;
  }

  async function waitForReportMathJax(timeoutMs=12000){
    const started=Date.now();
    while(Date.now()-started<timeoutMs){
      if(window.MathJax?.startup?.promise&&(window.MathJax.tex2svgPromise||window.MathJax.tex2svg)&&window.MathJax.typesetPromise){
        try{await window.MathJax.startup.promise;return true;}catch(_e){}
      }
      await new Promise(resolve=>setTimeout(resolve,80));
    }
    return false;
  }

  async function renderStandaloneReportMath(rawHtml){
    const ready=await waitForReportMathJax();
    if(!ready)throw new Error('MathJax no estuvo disponible para construir el informe.');
    const parsed=new DOMParser().parseFromString(rawHtml,'text/html');
    const sourceReport=parsed.querySelector('.adventure-report');
    if(!sourceReport)throw new Error('No se encontró la estructura del informe.');
    const host=document.createElement('div');
    host.setAttribute('aria-hidden','true');
    host.style.cssText='position:fixed;left:-100000px;top:0;width:1080px;opacity:.001;pointer-events:none;z-index:-1;background:#fff;';
    host.innerHTML=sourceReport.outerHTML;
    document.body.appendChild(host);
    try{
      await MathJax.startup.promise;
      const explicitNodes=[...host.querySelectorAll('[data-report-tex]')];
      for(const node of explicitNodes){
        const tex=decodeURIComponent(node.getAttribute('data-report-tex')||'');
        const rendered=MathJax.tex2svgPromise
          ?await MathJax.tex2svgPromise(tex,{display:true})
          :MathJax.tex2svg(tex,{display:true});
        node.replaceChildren(rendered);
        node.removeAttribute('data-report-tex');
      }
      try{MathJax.typesetClear?.([host]);}catch(_e){}
      await MathJax.typesetPromise([host]);
      const renderedCount=host.querySelectorAll('mjx-container[jax="SVG"]').length;
      if(renderedCount<explicitNodes.length)throw new Error(`MathJax renderizó ${renderedCount} de ${explicitNodes.length} bloques obligatorios.`);
      const unresolved=[...host.querySelectorAll('.formula-latex')].filter(node=>/\\\[|\\frac|\\dfrac|\\text|\\int|\\sum/.test(node.textContent||''));
      if(unresolved.length)throw new Error(`Persisten ${unresolved.length} fórmulas sin renderizar.`);
      const rendered=host.firstElementChild;
      if(!rendered)throw new Error('No se obtuvo el informe renderizado.');
      sourceReport.replaceWith(parsed.importNode(rendered,true));
      parsed.querySelectorAll('script').forEach(script=>script.remove());
      parsed.querySelectorAll('[data-report-tex]').forEach(node=>node.removeAttribute('data-report-tex'));
      parsed.documentElement.classList.add('math-ready','math-svg-embedded');
      return '<!doctype html>'+parsed.documentElement.outerHTML;
    }finally{
      host.remove();
    }
  }

  function buildReportHtml(){
    const ended=state.endedAt||new Date();
    const duration=state.startedAt?formatDuration(ended-new Date(state.startedAt)):'0 min 00 s';
    const correct=state.answers.filter(a=>a.correct).length;
    const wrong=state.answers.length-correct;
    const precision=state.answers.length?Math.round(correct/state.answers.length*100):0;
    const status=state.disqualified?'Intento anulado por integridad':state.score>=CONFIG.passScore?'Aprobado':'No aprobado';
    const scormStatus=FCScorm.wasInitialized?'nota enviada o preparada para Brightspace':'SCORM no detectado al abrir localmente';
    const reportDate=new Date().toLocaleString('es-CO');
    const eventNames={normal:'Pit de asistencia académica',anomaly:'Pit turbo',waveCheckpoint:'Control de media carrera',worldBoss:'Fórmula 1 especial de la vuelta',finalBoss:'Circuito final',finalBossLife:'Validación de etapa final'};
    const reportTexMarkup=(tex,extraClass='formula-latex')=>{
      const source=String(tex??'').replace(/^\\\[/,'').replace(/\\\]$/,'');
      return `<div class="latex ${extraClass} report-tex" data-report-tex="${escapeHtml(encodeURIComponent(source))}"></div>`;
    };
    const selectedTitles=state.selectedWorlds.map(world=>worldMeta(world).title).join(', ');

    const worldStats=state.selectedWorlds.map((world,index)=>{
      const answers=state.answers.filter(a=>Number(a.world)===Number(world));
      const hits=answers.filter(a=>a.correct).length;
      const pct=answers.length?Math.round(hits/answers.length*100):0;
      const balance=answers.reduce((sum,a)=>sum+Number(a.delta||0),0);
      const meta=worldMeta(world);
      const stage=state.completedWorlds.includes(world)?'Completado':index===state.worldIndex?`${state.worldProgress}/${CONFIG.questionsPerWorld} asistencias`:'Pendiente';
      return {world,index,meta,answers,hits,pct,balance,stage};
    });
    const worldRows=worldStats.map(item=>`<tr><td>${item.index+1}</td><td><strong>${escapeHtml(item.meta.title)}</strong><br><small>${item.meta.topics.map(escapeHtml).join(' · ')}</small></td><td>${item.hits}/${item.answers.length}</td><td>${item.answers.length?`${item.pct}%`:'Sin preguntas'}</td><td>${item.balance>=0?'+':''}${item.balance.toFixed(2)}</td><td>${escapeHtml(item.stage)}</td></tr>`).join('');
    const progressBars=worldStats.map(item=>`<div><div class="report-bar-label"><strong>${escapeHtml(item.meta.title)}</strong><span>${item.answers.length?`${item.pct}%`:'0%'}</span></div><div class="report-bar"><i style="width:${item.pct}%"></i></div></div>`).join('');

    const integrityDescriptions={
      'Salida de pantalla completa':'Se abandonó el modo de pantalla completa mediante Escape o un control del navegador.',
      'Pérdida de foco de la evaluación':'La ventana del juego dejó de estar activa.',
      'Cambio de pestaña o ventana':'La evaluación dejó de estar visible.',
      'Intento de abrir el menú contextual':'Se intentó abrir el menú contextual durante la evaluación.'
    };
    const integrityRows=state.integrityLog.map(item=>`<tr><td>${item.number}</td><td>${new Date(item.time).toLocaleString('es-CO')}</td><td><strong>${escapeHtml(item.reason)}</strong><br><span class="report-muted">${escapeHtml(item.detail||integrityDescriptions[item.reason]||'Se registró una acción restringida durante la evaluación.')}</span></td><td>${escapeHtml(item.effect)}</td></tr>`).join('');

    let quickInsight='No hay suficientes respuestas para emitir una lectura académica.';
    let insightClass='warning';
    if(state.disqualified){quickInsight='El intento fue anulado automáticamente al alcanzar la quinta incidencia de integridad.';insightClass='critical';}
    else if(precision>=85){quickInsight='El estudiante mostró dominio sólido y alta precisión en los métodos seleccionados.';insightClass='positive';}
    else if(precision>=60){quickInsight='El desempeño es aceptable, pero conviene reforzar los procedimientos con menor precisión.';}
    else if(state.answers.length){quickInsight='Se requiere reforzar la identificación del método y la ejecución algebraica antes de una nueva evaluación.';insightClass='critical';}

    const weakest=worldStats.filter(w=>w.answers.length).sort((a,b)=>a.pct-b.pct)[0];
    const improvement=state.disqualified
      ?'Debe repetirse la evaluación respetando pantalla completa y evitando cambios de foco, pestaña, copia, clic derecho o atajos restringidos.'
      :weakest
        ?`Conviene reforzar <strong>${escapeHtml(weakest.meta.title)}</strong>, comenzando por clasificación de la ecuación, planteamiento del método, uso del dato inicial y verificación en la EDO.`
        :'Conviene realizar una sesión corta de entrenamiento antes de iniciar la evaluación completa.';

    const formulaLibrary={
      1:{title:'PVI, existencia y variables separables',latex:String.raw`\[y'=f(x,y),\qquad y(x_0)=y_0,\qquad \frac{dy}{g(y)}=h(x)\,dx.\]`,result:'Un PVI combina una ecuación diferencial con un dato inicial; en una separable se agrupan las variables antes de integrar.',method:'Identifica el orden y el dominio, separa variables, integra y usa la condición inicial.',error:'Dividir por una expresión que puede ser cero u olvidar soluciones de equilibrio.'},
      2:{title:'Homogéneas, exactas y factor integrante',latex:String.raw`\[y=vx,\qquad y'=v+xv',\qquad M_y=N_x,\qquad \mu(x)=e^{\int g(x)dx}.\]`,result:'Una homogénea se reduce con y=vx; una exacta proviene de una función potencial.',method:'Comprueba primero la estructura y solo después elige la sustitución o el factor integrante.',error:'Confundir homogeneidad con linealidad o comparar derivadas cruzadas incorrectas.'},
      3:{title:'Lineales de primer orden y Bernoulli',latex:String.raw`\[y'+P(x)y=Q(x),\qquad \mu=e^{\int P(x)dx},\qquad v=y^{1-n}.\]`,result:'El factor integrante convierte el lado izquierdo en la derivada de un producto; Bernoulli se linealiza con v=y^{1-n}.',method:'Normaliza la ecuación, construye el factor integrante y aplica el dato inicial al final.',error:'Usar un signo incorrecto en el factor integrante o en la transformación de Bernoulli.'},
      4:{title:'Trayectorias, mezclas y poblaciones',latex:String.raw`\[m_{\perp}=-\frac1m,\qquad Q'=\text{entrada}-\text{salida},\qquad P'=kP,\qquad P'=rP\left(1-\frac{P}{K}\right).\]`,result:'Los modelos se construyen mediante pendientes ortogonales, balances de materia y leyes de crecimiento.',method:'Define variables y unidades, formula el balance o la ley, resuelve el PVI e interpreta el dominio.',error:'Usar concentraciones o volúmenes inconsistentes y confundir la tasa r con la capacidad K.'}
    };
    const formulaCards=state.selectedWorlds.map(world=>{const f=formulaLibrary[world];return `<article class="formula-block"><h3>${escapeHtml(f.title)}</h3>${reportTexMarkup(f.latex)}<ul><li><strong>Resultado central:</strong> ${f.result}</li><li><strong>Método recomendado:</strong> ${f.method}</li><li><strong>Error frecuente:</strong> ${f.error}</li></ul></article>`;}).join('');

    const answerCards=state.answers.map((a,index)=>{
      const prompt=a.promptHtml||escapeHtml(a.prompt);
      const response=a.valueHtml||escapeHtml(a.value);
      const expected=a.expectedHtml||escapeHtml(a.expected);
      const explanation=a.explanationHtml||escapeHtml(a.explanation);
      const hint=a.hint?`<div class="hint-report used"><strong>Pista utilizada:</strong> ${a.hintText||'Se utilizó una pista durante el intento.'}</div>`:`<div class="hint-report unused"><strong>Pista:</strong> no utilizada.</div>`;
      return `<article class="question-card"><div class="qtop"><span>${index+1}</span><div><h3>${escapeHtml(a.badge)}</h3><p>${escapeHtml(eventNames[a.event]||a.event)} · Vuelta ${a.world}</p></div><b class="${a.correct?'ok':'bad'}">${a.correct?'CORRECTA':'INCORRECTA'}</b></div><div class="question-prompt-report">${prompt}</div><div class="question-footer-grid"><span><strong>Respuesta registrada</strong><div class="latex choice-mx">${response}</div></span><span><strong>Respuesta correcta</strong><div class="latex choice-mx">${expected}</div></span></div>${hint}<div class="solution"><strong>Procedimiento y retroalimentación</strong><div>${explanation}</div></div><div class="question-footer-grid"><span><strong>Tiempo:</strong> ${a.timeSec}s</span><span><strong>Efecto en la nota:</strong> ${a.delta>=0?'+':''}${Number(a.delta).toFixed(2)}</span><span><strong>Intento:</strong> ${a.attempt}</span><span><strong>Evento:</strong> ${escapeHtml(eventNames[a.event]||a.event)}</span></div></article>`;
    }).join('');

    return String.raw`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Informe final · ${escapeHtml(state.student)} · Ecuación Road</title><style>
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#eef4fc;color:#10243d;font-family:Georgia,"Times New Roman",serif;line-height:1.58}.standalone-report-shell{width:min(1080px,calc(100% - 28px));margin:22px auto 58px}.standalone-report-note{margin:0 0 14px;padding:11px 15px;border-radius:14px;background:#0c3b73;color:#fff;text-align:center;font:800 13px/1.4 Arial,sans-serif}.standalone-report-tools{position:sticky;top:8px;z-index:20;display:flex;justify-content:flex-end;gap:10px;margin:0 0 14px;padding:10px;border:1px solid #c9d9ee;border-radius:16px;background:rgba(247,251,255,.94);backdrop-filter:blur(8px);box-shadow:0 8px 24px rgba(8,35,74,.08)}.standalone-report-tools button{border:0;border-radius:12px;padding:9px 14px;background:#082d76;color:#fff;font-family:Arial,sans-serif;font-weight:800;cursor:pointer}.standalone-report-tools button.secondary{background:#e4edf9;color:#143a72}.adventure-report{width:100%;margin:0 auto}.adventure-report *{box-sizing:border-box;max-width:100%}.adventure-hero,.adventure-section,.question-card{background:#fff;border:1px solid #dfe8f5;border-radius:22px;padding:24px;margin:20px 0;box-shadow:0 10px 28px rgba(8,35,74,.07)}.adventure-hero{background:linear-gradient(145deg,#031327,#073d72 58%,#087f95);color:#fff;text-align:center}.hero-icon{font-size:58px}.adventure-hero h1{margin:8px 0;color:#6ff4ff;font-size:clamp(2rem,5vw,4rem)}.adventure-hero p{margin:5px 0;font-weight:700}.adventure-report h2{margin:0 0 16px;color:#062f8a;border-bottom:3px solid #dfe8f5;padding-bottom:8px;font-size:clamp(1.45rem,3vw,2rem)}.adventure-report h3,.adventure-report h4{color:#0a357d}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:12px 0 16px}.metric{background:#082d76;color:#fff;border-radius:16px;padding:16px}.metric b{display:block;font-size:1.7rem;color:#6ff4ff}.metric span{font-family:Arial,sans-serif;font-size:.86rem;font-weight:800}.report-insight{margin-top:14px;padding:13px 15px;border-radius:14px;border-left:6px solid #50709c;background:#eef4fb}.report-insight.positive{border-color:#15945f;background:#e8f8f0}.report-insight.warning{border-color:#d49a12;background:#fff7da}.report-insight.critical{border-color:#c92c4c;background:#ffecef}.adventure-report table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden}.adventure-report td,.adventure-report th{border-bottom:1px solid #e7edf5;padding:10px;text-align:left;vertical-align:top}.adventure-report th{background:#062f8a;color:#fff;font-family:Arial,sans-serif}.report-muted{color:#667b96;font-size:.9rem}.topic-progress-list{display:grid;gap:11px;margin-top:18px}.report-bar-label{display:flex;justify-content:space-between;gap:12px;font-family:Arial,sans-serif}.report-bar{height:14px;border-radius:999px;background:#dce7f4;overflow:hidden}.report-bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#0d6fe8,#20ad71)}.formula-grid,.twocol{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.formula-block{background:#fbfdff;border:1px solid #dfe8f5;border-top:4px solid #1769d2;border-radius:16px;padding:14px}.latex,.solution,.hint-report{background:#f7fbff;border:1px solid #dfe8f5;border-radius:14px;padding:13px;margin:10px 0;overflow-x:auto}.hint-report{background:#fff8d5;border-color:#e5c760}.hint-report.used{border-left:6px solid #d5a625}.hint-report.unused{background:#f7f9fc;border-color:#ccd8e6;border-left:6px solid #879bb5}.solution{background:#f4f9ff;border-left:6px solid #1769d2}.qtop{display:flex;gap:12px;align-items:center}.qtop>span{width:42px;height:42px;min-width:42px;border-radius:50%;display:grid;place-items:center;background:#062f8a;color:#fff;font-family:Arial,sans-serif;font-weight:900}.qtop>div{min-width:0;flex:1}.qtop h3{margin:0}.qtop p{margin:2px 0 0;color:#5c6f8c}.qtop>b{margin-left:auto;padding:8px 13px;border-radius:999px;white-space:nowrap;font-family:Arial,sans-serif}.qtop .ok{background:#e4f8ee;color:#0b754f}.qtop .bad{background:#ffe7ed;color:#a80f32}.question-footer-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}.question-footer-grid span{padding:10px 12px;background:#eef4ff;border-radius:12px}.question-prompt-report{font-size:1.08rem}.math-display-shell{display:block;width:100%;margin:.65rem 0;padding:.72rem 1rem;border:1px solid #bfd4ef;border-left:6px solid #1769d2;border-radius:14px;background:linear-gradient(180deg,#fbfdff,#edf5ff);overflow-x:auto;text-align:center}.choice-mx{display:flex;min-height:2rem;align-items:center;justify-content:center;text-align:center}.adventure-report mjx-container{font-size:116%!important;color:#061f43!important;max-width:100%;overflow-x:auto;overflow-y:hidden}.formula-latex mjx-container{font-size:138%!important;display:block!important;margin:.2rem auto!important}.question-prompt-report mjx-container{font-size:124%!important}mjx-container[jax="SVG"]>svg{overflow:visible;max-width:100%;height:auto;shape-rendering:geometricPrecision}.math-svg-embedded mjx-container{display:block}.math-svg-embedded .latex{white-space:normal}.adventure-footer{text-align:right;color:#667;margin:20px 4px}@media(max-width:780px){.standalone-report-shell{width:calc(100% - 16px);margin-top:8px}.standalone-report-tools{position:static;display:grid;grid-template-columns:1fr 1fr}.metrics,.twocol,.formula-grid,.question-footer-grid{grid-template-columns:1fr}.adventure-hero,.adventure-section,.question-card{padding:16px}.qtop{align-items:flex-start;flex-wrap:wrap}.qtop>b{margin-left:54px}}@media print{@page{size:auto;margin:13mm}body{background:#fff}.standalone-report-shell{width:100%;margin:0}.standalone-report-note,.standalone-report-tools{display:none!important}.adventure-hero,.adventure-section,.question-card{box-shadow:none!important}.adventure-report h2,.qtop{break-after:avoid}.formula-block{break-inside:avoid}}
</style></head><body><main class="standalone-report-shell"><div class="standalone-report-note">Informe HTML autónomo generado por Ecuación Road · Fórmulas MathJax SVG incrustadas · Compatible con impresión y guardado como PDF.</div><nav class="standalone-report-tools"><button type="button" onclick="window.print()">Imprimir / Guardar PDF</button><button type="button" class="secondary" onclick="window.scrollTo({top:0,behavior:'smooth'})">Volver al inicio</button></nav><div class="adventure-report">
<section class="adventure-hero"><div class="hero-icon">🏎️ y′</div><h1>Informe Ecuación Road</h1><p>Ruta de primer orden · Ecuaciones diferenciales</p><p>${escapeHtml(reportDate)}</p></section>
<section class="adventure-section"><h2>Resumen de carrera</h2><div class="metrics"><div class="metric"><b>${state.score.toFixed(2)}</b><span>Nota final / 5.00</span></div><div class="metric"><b>${securedFloor().toFixed(2)}</b><span>Puntaje asegurado</span></div><div class="metric"><b>${correct}/${state.answers.length}</b><span>Aciertos académicos</span></div><div class="metric"><b>${precision}%</b><span>Precisión académica</span></div><div class="metric"><b>${state.integrity}</b><span>Incidencias de integridad</span></div><div class="metric"><b>${duration}</b><span>Duración</span></div></div><p><strong>Estudiante:</strong> ${escapeHtml(state.student)} · <strong>Estado:</strong> ${escapeHtml(status)} · <strong>SCORM:</strong> ${escapeHtml(scormStatus)}.</p><p><strong>Vueltas seleccionadas:</strong> ${escapeHtml(selectedTitles||'Ninguno')}.</p><p><strong>Conducción:</strong> ${state.stats.dataCaptured} entradas seguras a pits · ${state.stats.anomaliesSolved} pits turbo resueltos · ${state.stats.enemiesDestroyed} rivales superados · ${state.stats.waveChecksCorrect} controles de media carrera superados · ${state.stats.finalLivesValidated}/4 etapas finales validadas · ${state.stats.bossesDestroyed} duelos F1 especiales superados.</p><div class="report-insight ${insightClass}"><strong>Lectura rápida:</strong> ${quickInsight}</div></section>
<section class="adventure-section"><h2>Esquema de calificación por vueltas</h2><p>La nota máxima de 5.00 se divide en partes iguales entre los ${state.selectedWorlds.length} vueltas seleccionadas. Cada vuelta vale <strong>${state.grading.worldValue.toFixed(2)}</strong> puntos. Al superar una vuelta, su valor se convierte en un piso fijo que ninguna respuesta incorrecta, choque o penalización ordinaria puede disminuir.</p>${reportTexMarkup(String.raw`V_{\text{vuelta}}=\frac{5.00}{${state.selectedWorlds.length}}=${state.grading.worldValue.toFixed(2)},\qquad \text{Nota}=\text{piso asegurado}+\text{saldo de la vuelta actual}.`)}<div class="twocol"><div class="formula-block"><h3>Progreso asegurado</h3><ul><li>Vuelta superada: fija permanentemente su fracción de 5.00.</li><li>Con dos vueltas, el primero asegura 2.50.</li><li>Superar el nivel final fija la nota en 5.00.</li></ul></div><div class="formula-block"><h3>Ganancias y pérdidas</h3><ul><li>Solo afectan la fracción correspondiente a la vuelta actual.</li><li>La nota nunca baja del piso de los vueltas ya superadas.</li><li>La quinta incidencia de integridad sí anula el intento y fija 0.00.</li></ul></div></div></section>
<section class="adventure-section"><h2>Integridad de la sesión</h2><p>Se controlan pantalla completa, cambio de pestaña, minimización, pérdida de foco, clic derecho, copiar/cortar/pegar, navegación, captura y atajos restringidos.</p><table><thead><tr><th>#</th><th>Fecha y hora</th><th>Incidencia</th><th>Efecto</th></tr></thead><tbody>${integrityRows||'<tr><td colspan="4">Sin incidencias.</td></tr>'}</tbody></table><div class="report-insight ${state.disqualified?'critical':state.integrity?'warning':'positive'}"><strong>Resultado:</strong> ${state.disqualified?'el intento fue anulado automáticamente y la nota final quedó en 0.00.':state.integrity?`se registraron ${state.integrity} incidencias sin alcanzar la anulación.`:'la sesión terminó sin incidencias de integridad.'}</div></section>
<section class="adventure-section"><h2>Desempeño por vuelta</h2><table><thead><tr><th>#</th><th>Vuelta evaluada</th><th>Aciertos</th><th>Precisión</th><th>Balance</th><th>Estado</th></tr></thead><tbody>${worldRows}</tbody></table><div class="topic-progress-list">${progressBars}</div></section>
<section class="adventure-section"><h2>Plan de mejora</h2><div class="report-insight ${state.disqualified?'critical':precision>=80?'positive':'warning'}"><strong>Recomendación:</strong> ${improvement}</div></section>
<section class="adventure-section"><h2>Formulario teórico en LaTeX</h2><p>Las fórmulas corresponden a los vueltas seleccionadas y sirven para reconstruir los procedimientos evaluados.</p><div class="formula-grid">${formulaCards}</div></section>
<section class="adventure-section"><h2>Indicadores de carrera</h2><div class="twocol"><div class="formula-block"><h3>Desempeño académico</h3><ul><li><strong>Precisión:</strong> ${precision}%.</li><li><strong>Pistas utilizadas:</strong> ${state.hints}.</li><li><strong>Correctas / incorrectas:</strong> ${correct} / ${wrong}.</li><li><strong>Balance final:</strong> ${state.score.toFixed(2)} puntos.</li></ul></div><div class="formula-block"><h3>Carrera y rivales</h3><ul><li><strong>Pulsos turbo:</strong> ${state.stats.shotsFired}.</li><li><strong>Pits turbo correctos:</strong> ${state.stats.anomaliesSolved}.</li><li><strong>Pits turbo fallidos:</strong> ${state.stats.anomaliesFailed}.</li><li><strong>Daño recibido:</strong> ${Number(state.stats.totalDamage||0).toFixed(2)}.</li></ul></div></div></section>
<section class="adventure-section"><h2>Preguntas y retroalimentación</h2><p>Cada tarjeta conserva el enunciado, la respuesta registrada, la respuesta correcta, la pista, el procedimiento y el efecto en la nota.</p></section>${answerCards||'<section class="adventure-section"><p>No se registraron preguntas respondidas.</p></section>'}<footer class="adventure-footer">Ecuación Road v1.3 · Informe generado ${escapeHtml(reportDate)}.</footer></div></main></body></html>`;
  }

  function stripHtml(html){
    const element=document.createElement('div');element.innerHTML=String(html||'').replace(/<br\s*\/?>/gi,' ');return (element.textContent||element.innerText||'').replace(/\s+/g,' ').trim();
  }
  function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));}
  function safeFileName(value){return String(value||'Estudiante').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,50)||'Estudiante';}
  function formatDuration(milliseconds){const total=Math.max(0,Math.round(milliseconds/1000)),hours=Math.floor(total/3600),minutes=Math.floor((total%3600)/60),seconds=total%60;return hours?`${hours} h ${minutes} min ${seconds} s`:`${minutes} min ${seconds} s`;}

  function exposeDebugApi(){
    const api={
      version:'1.3.0-road-mathjax-hd-verified',
      getState:()=>deepClone({...state,space:undefined,currentChallenge:state.currentChallenge?{kind:state.currentChallenge.kind,question:state.currentChallenge.question}:null}),
      getQuestionCounts:()=>({normal:FCQuestions.build(1).length,anomaly:FCQuestions.buildAnomalies(1).length,boss:FCQuestions.buildBosses(1).length,combatChecks:FCQuestions.buildCombatChecks(1).length,finalChallenges:FCQuestions.buildFinalChallenges(1).length}),
      openTopicSelector,
      drawCurrentVisual,
      parseMathExpression:raw=>parseMathExpression(raw,false),
      mathExpressionLatex:raw=>mathAstToLatex(parseMathExpression(raw,true).ast),
      integrityStatus:()=>({active:evaluationActive(),paused:securityPaused,count:state.integrity,gateVisible:!els.securityGate.hidden,fullscreen:isFullscreen()})
    };
    if(window.FC_DEBUG===true){
      Object.assign(api,{
        getRuntime:()=>({phase:state.phase,stage:state.space?.stage,objects:state.space?.objects?.length||0,enemies:state.space?.enemies?.length||0,boss:state.space?.boss?{name:state.space.boss.name,hp:state.space.boss.hp,shielded:state.space.boss.shielded}:null}),
        forceChallenge:(kind='normal')=>{
          if(!state.startedAt||state.completed)return false;
          if(kind==='normal')openChallenge(missionPools.normal[currentWorldId()][Math.min(state.worldProgress,CONFIG.questionsPerWorld-1)],'normal',{reward:state.grading.normalValue,cover:1});
          else if(kind==='anomaly')openChallenge(missionPools.anomaly[currentWorldId()][0],'anomaly',{reward:state.grading.normalValue*3,penalty:state.grading.normalValue,cover:3});
          else triggerBossQuestion(kind==='finalBoss'?'finalBoss':'worldBoss');
          return true;
        },
        forceWave:()=>{state.worldProgress=CONFIG.questionsPerWorld;beginEnemyWave();return true;},
        forceWorldBoss:()=>{beginWorldBoss();return true;}
      });
    }
    window.FCGame=api;
  }

  init();
})();
