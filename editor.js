(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const icons = {
    cube:'<path d="M12 2.5 21 7.5v9L12 22l-9-5.5v-9z M3 7.5l9 5 9-5 M12 12.5V22"/>',
    block:'<path d="M12 5 19 9v7l-7 4-7-4V9z M5 9l7 4 7-4 M12 13v7"/>',
    add:'<path d="M12 4v16M4 12h16"/>',
    remove:'<path d="M4 12h16"/>',
    select:'<path stroke-dasharray="3 3" d="M4 4h16v16H4z"/>',
    move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
    paint:'<path d="m14 4 6 6-9 9-6-6z M5 13l-3 8 8-3 M15 3l2-1 5 5-1 2"/>',
    fill:'<path d="m5 10 7-7 8 8-7 7H9l-6-6z M7 8l8 8 M18 17c0 0-2 2-2 3a2 2 0 0 0 4 0c0-1-2-3-2-3z"/>',
    line:'<path d="M5 19 19 5"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/>',
    sphere:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    pyramid:'<path d="M12 3 22 16l-10 6-10-6z M12 3v19 M2 16l10-5 10 5"/>',
    undo:'<path d="m8 5-5 5 5 5 M3 10h11a6 6 0 0 1 0 12"/>',
    redo:'<path d="m16 5 5 5-5 5 M21 10H10a6 6 0 0 0 0 12"/>',
    fit:'<path d="M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5"/><circle cx="12" cy="12" r="3"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
    unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>';
  $('brandmark').innerHTML=icon('cube'); $('projectIcon').innerHTML=icon('cube');
  for (const id of ['undo','redo','fit']) $(id).innerHTML=icon(id);
  const axisColors=['#f38c80','#8cc9a4','#85adf4'],axisButtons=[];
  ['X','Y','Z'].forEach((axis,i)=>{
    const b=document.createElement('button');b.textContent=axis;b.style.color=axisColors[i];
    b.title='Vista pelo eixo '+axis;b.setAttribute('aria-label',b.title);
    b.onclick=()=>setAxisView(i);$('axisKey').append(b);axisButtons.push(b);
  });
  const toolDefs=[['add','Adicionar','A'],['remove','Remover','R'],['select','Selecionar','S'],['move','Mover','M'],['paint','Pintar','P'],['fill','Preencher','F'],['line','Linha','L']];
  const shapeDefs=[['block','Bloco','block'],['cube','Cubo','cube'],['sphere','Esfera','sphere'],['pyramid','Pirâmide','pyramid']];
  const colors=['#e99069','#f2c879','#e8d8ad','#ce6659','#a45454','#775367','#55b9ab','#398c91','#386a80','#6488bd','#796fa8','#b27eb0','#8cb76f','#527e62','#344d4a','#f3ede0','#9c9eaa','#505563'];
  let tool='add', shape='block', dims=[1,1,1], linked=false, fillMode='layer', color=colors[0], vox=new VoxelStore(), selected=new Set(), undoStack=[], redoStack=[], busy=false, cancelled=false;
  let yaw=.72, pitch=.52, zoom=1, target=[0,4,0], hover=null, drag=null, faces=[], frame=0, W=1,H=1, scale=1, basis, previewAnchor=null, pinned=false, lineStart=null, lineEnd=null, rotationPivot=null;
  let clipboard=null,pasteState=null,mirrorOn=false,mirrorAxis=0,mirrorPlane=0;
  let selectionMode='box',layerAxis=1;
  const SELECTION_DEBOUNCE_MS=350;
  let lastSelectionAt=-Infinity;
  const key=(x,y,z)=>x+','+y+','+z;
  const pos=k=>k.split(',').map(Number);
  function* pointsOf(keys){for(const k of keys)yield pos(k);}
  const reflected=p=>reflectVoxel(p,mirrorAxis,mirrorPlane);
  function put(x,y,z,c){
    vox.set(key(x,y,z),c);
    if(mirrorOn)vox.set(key(...reflected([x,y,z])),c);
  }
  function eraseVoxel(k){
    vox.delete(k);if(mirrorOn)vox.delete(key(...reflected(pos(k))));
  }
  function paintVoxel(k,c){
    if(vox.has(k))vox.set(k,c);
    if(mirrorOn){const other=key(...reflected(pos(k)));if(vox.has(other))vox.set(other,c);}
  }
  function mirrorTransform(original,next){
    if(!mirrorOn)return;
    const entries=[...next].map(k=>[k,vox.get(k)]);
    for(const k of original.selected)vox.delete(key(...reflected(pos(k))));
    for(const [k,c] of entries)vox.set(key(...reflected(pos(k))),c);
    for(const [k,c] of entries)vox.set(k,c);
  }
  const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const snapshot=()=>({vox:vox.clone(),selected:new Set(selected)});
  function remember(){undoStack.push(snapshot());if(undoStack.length>60)undoStack.shift();redoStack=[];historyUI();}
  function restore(s){vox=s.vox.clone();selected=new Set(s.selected);selectionChanged();rotationPivot=null;previewAnchor=null;pinned=false;refresh();}
  function historyUI(){$('undo').disabled=!undoStack.length;$('redo').disabled=!redoStack.length;}
  function undo(){if(!undoStack.length)return;redoStack.push(snapshot());restore(undoStack.pop());}
  function redo(){if(!redoStack.length)return;undoStack.push(snapshot());restore(redoStack.pop());}
  function sample(){
    vox.clear();selected.clear();
    // A small, stepped sandstone pavilion on a floating island.
    for(let y=0;y<4;y++)for(let x=-11;x<=11;x++)for(let z=-9;z<=9;z++){
      const r=(x/11.5)**2+(z/9.5)**2;
      if(r<.43+y*.19)put(x,y-3,z,y===3?'#527e62':((x*7+z*3+y*11)%5===0?'#a45454':'#775367'));
    }
    for(let x=-8;x<=8;x++)for(let z=-6;z<=6;z++){
      if((x/9)**2+(z/7)**2<1)put(x,1,z,'#8cb76f');
      if(Math.abs(x)<=5&&Math.abs(z)<=4){put(x,2,z,'#e8d8ad');if(Math.abs(x)===5||Math.abs(z)===4)put(x,3,z,'#ce6659');}
    }
    // Two pillars and a stepped arch facing the viewer.
    for(let x=-4;x<=4;x++)for(let y=4;y<=10;y++)for(let z=-2;z<=0;z++){
      const opening=y<=7?Math.abs(x)<=2:y===8?Math.abs(x)<=1:false;
      if(!opening)put(x,y,z,(y===10||Math.abs(x)===4)?'#e99069':'#e8d8ad');
    }
    for(let x=-5;x<=5;x++)for(let z=-3;z<=1;z++)put(x,11,z,'#ce6659');
    for(let x=-3;x<=3;x++)for(let z=-2;z<=0;z++)put(x,12,z,'#f2c879');
    for(const [tx,tz] of [[-8,1],[7,2],[-6,-5],[6,-5]]){
      for(let y=2;y<=4;y++)put(tx,y,tz,'#775367');
      for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)for(let y=4;y<=7;y++)
        if(x*x+z*z+(y-5.5)**2*1.5<=4.3)put(tx+x,y,tz+z,y===7?'#55b9ab':'#398c91');
    }
    target=[0,4,0];zoom=1;yaw=.72;pitch=.52;previewAnchor=null;
  }
  function setTool(t){tool=t;lastSelectionAt=-Infinity;hover=null;previewAnchor=null;pinned=false;lineStart=null;lineEnd=null;pasteState=null;rotationPivot=null;renderUI();invalidate();}
  function placementUI(){$('placement').hidden=!pinned;}
  async function commitPoints(points,volume,fitAfter=true){
    if(busy)return;
    const oldRedo=redoStack;remember();const previous=undoStack[undoStack.length-1],paintColor=color;
    const large=volume>100000;
    if(large){busy=true;cancelled=false;setBusy(true);}
    let count=0,completed=false;
    try{
      for(const q of points){
        put(q[0],q[1],q[2],q[3]||paintColor);
        if(large&&++count%25000===0){
          $('status').textContent=count.toLocaleString('pt-BR')+' voxels processados';
          await new Promise(resolve=>setTimeout(resolve,0));
          if(cancelled)break;
        }
      }
      if(cancelled&&large){undoStack.pop();redoStack=oldRedo;restore(previous);}else completed=true;
    }catch(err){
      undoStack.pop();redoStack=oldRedo;restore(previous);
      alert(err.openRegion?'A área não está fechada. Cercar o chão com voxels permite preenchê-la.':'Não foi possível concluir a operação. Verifique a memória disponível.');
    }finally{
      busy=false;cancelled=false;if(large)setBusy(false);
      pinned=false;previewAnchor=null;lineStart=null;lineEnd=null;if(large&&completed&&fitAfter)fit();refresh();
    }
    return completed;
  }
  function setBusy(on){
    document.querySelector('.topbar').inert=on;
    document.querySelector('.tools-panel').inert=on;
    $('canvas').style.pointerEvents=on?'none':'';
    $('shapeSection').inert=on;$('colorSection').inert=on;
    $('rotateSection').inert=on;
    $('positionSection').inert=on;$('selectionSection').inert=on;
    $('clipboardSection').inert=on;$('mirrorEnabled').disabled=on;$('mirrorSettings').inert=on;
    document.querySelectorAll('.dim input,#lock,#confirmShape').forEach(el=>el.disabled=on);
    $('cancelShape').textContent=on?'Interromper':'Cancelar';
    $('stopWork').hidden=!on;
  }
  function confirmShape(){if(pinned&&previewAnchor)commitPoints(shapePoints([...previewAnchor],[...dims]),dims.reduce((a,b)=>a*b,1));}
  function cancelShape(){if(busy){cancelled=true;return;}pinned=false;previewAnchor=null;placementUI();invalidate();}
  function renderUI(){
    $('tools').innerHTML='';
    for(const [id,label,shortcut] of toolDefs){
      const b=document.createElement('button');b.className='tool'+(tool===id?' active':'');b.title=label+' ('+shortcut+')';
      b.innerHTML=icon(id)+'<span>'+label+'</span><kbd>'+shortcut+'</kbd>';b.onclick=()=>setTool(id);$('tools').append(b);
    }
    $('inspectorTitle').textContent=toolDefs.find(t=>t[0]===tool)[1];$('headingIcon').innerHTML=icon(tool);
    $('shapeSection').style.display=tool==='add'?'':'none';
    $('sizeSection').style.display=tool==='add'?'':'none';
    $('fillSection').hidden=tool!=='fill';
    $('selectionSection').hidden=tool!=='select';
    $('selectionMode').value=selectionMode;
    $('boxOptions').hidden=selectionMode!=='box';$('layerOptions').hidden=selectionMode==='box';
    $('layerNote').textContent=selectionMode==='layer'?'Clique em um voxel para selecionar toda a camada nesse eixo.':'Clique em um voxel para selecionar apenas a cor dele na camada.';
    $('fillLayer').classList.toggle('active',fillMode==='layer');$('fillColor').classList.toggle('active',fillMode==='color');
    $('fillNote').textContent=fillMode==='layer'?'Clique em uma face para adicionar uma camada ou no chão dentro de uma borda fechada.':'Clique para recolorir uma região conectada da mesma cor.';
    $('shapes').innerHTML='';
    for(const [id,label,ic] of shapeDefs){
      const b=document.createElement('button');b.className='shape'+(shape===id?' active':'');b.innerHTML=icon(ic)+label;
      b.onclick=()=>{shape=id;dims=id==='block'?[1,1,1]:[5,5,5];previewAnchor=null;pinned=false;renderUI();invalidate();};$('shapes').append(b);
    }
    $('lock').innerHTML=icon(linked?'lock':'unlock');$('lock').classList.toggle('active',linked);$('lock').title=linked?'Desbloquear proporções':'Manter proporções';
    $('dimensions').innerHTML='';
    ['X','Y','Z'].forEach((axis,i)=>{
      const l=document.createElement('label');l.className='dim';
      l.innerHTML='<span style="color:'+['#f38c80','#8cc9a4','#85adf4'][i]+'">'+axis+'</span><input aria-label="Dimensão '+axis+'" type="number" min="1" step="1" value="'+dims[i]+'">';
      l.querySelector('input').onchange=e=>{setDim(i,Number(e.target.value)||1);syncDims();if(!pinned)previewAnchor=null;invalidate();};$('dimensions').append(l);
    });
    $('palette').innerHTML='';
    colors.forEach(c=>{const b=document.createElement('button');b.className='swatch'+(color===c?' active':'');b.style.background=c;b.title=c;b.onclick=()=>chooseColor(c);$('palette').append(b);});
    $('hexLabel').textContent=color.toUpperCase();$('customColor').value=color;
    const hints={add:'Clique para colocar · fixe formas para redimensionar',remove:'Clique ou arraste sobre os voxels para remover',select:selectionMode==='box'?'Clique ou arraste um retângulo · Shift adiciona à seleção':'Clique em um voxel para selecionar a camada · Shift adiciona',move:'Arraste a seleção ou os puxadores coloridos',paint:'Clique ou arraste para pintar',fill:fillMode==='layer'?'Clique em uma face ou dentro de uma área fechada':'Clique para preencher a região da mesma cor',line:'Clique no início e no fim da linha · Esc cancela'};
    $('hint').textContent=hints[tool];status();historyUI();placementUI();
  }
  function chooseColor(c){color=c;renderUI();invalidate();}
  function setDim(i,n){
    n=Number.isSafeInteger(Math.round(n))?Math.max(1,Math.round(n)):dims[i];
    if(linked){const ratio=n/dims[i];const next=dims.map(v=>Math.max(1,Math.round(v*ratio)));if(next.every(Number.isSafeInteger))dims=next;}
    else dims[i]=n;
  }
  function syncDims(){document.querySelectorAll('.dim input').forEach((el,i)=>el.value=dims[i]);}
  function status(){
    $('status').textContent=vox.size.toLocaleString('pt-BR')+' voxels';
    $('selectionStatus').textContent=selected.size?selected.size.toLocaleString('pt-BR')+' selecionado(s)':'Nenhuma seleção';
    $('rotateSection').hidden=!selected.size||!['select','move'].includes(tool);
    $('clipboardSection').hidden=!clipboard&&!['select','move'].includes(tool);
    $('copySelection').disabled=!selected.size;$('cutSelection').disabled=!selected.size;
    $('pasteSelection').disabled=!clipboard;
    const showPosition=selected.size>0&&['select','move'].includes(tool);
    $('positionSection').hidden=!showPosition;
    if(showPosition){
      const b=bounds(pointsOf(selected));
      document.querySelectorAll('#positionInputs input').forEach((el,i)=>el.value=b.min[i]);
    }
  }
  let toastTimer=0;
  function flash(message){
    $('toast').textContent=message;$('toast').hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2600);
  }
  function copySelection(){
    if(busy||!selected.size){flash('Selecione voxels para copiar.');return false;}
    clipboard={vox:vox.clone(),keys:new Set(selected),bounds:bounds(pointsOf(selected))};
    status();flash(selected.size.toLocaleString('pt-BR')+' voxel(s) copiado(s).');return true;
  }
  async function deleteSelection(){
    if(busy||!selected.size)return;
    const large=selected.size>100000,oldRedo=redoStack;
    remember();const previous=undoStack[undoStack.length-1];
    if(large){busy=true;cancelled=false;setBusy(true);}
    let count=0;
    try{
      for(const k of selected){
        eraseVoxel(k);
        if(large&&++count%25000===0){await new Promise(r=>setTimeout(r,0));if(cancelled)break;}
      }
      if(cancelled&&large){undoStack.pop();redoStack=oldRedo;restore(previous);}
      else{selected.clear();selectionChanged();rotationPivot=null;}
    }catch(err){undoStack.pop();redoStack=oldRedo;restore(previous);flash('Não foi possível remover a seleção.');}
    finally{if(large){busy=false;cancelled=false;setBusy(false);}refresh();}
  }
  async function cutSelection(){
    if(copySelection())await deleteSelection();
  }
  function startPaste(){
    if(busy||!clipboard){flash('Copie uma seleção primeiro.');return;}
    const {min,size}=clipboard.bounds;
    pinned=false;previewAnchor=null;lineStart=null;lineEnd=null;
    pasteState={anchor:[min[0]+size[0]+1,min[1],min[2]]};
    $('hint').textContent='Mova a prévia e clique para colar · Enter confirma · Esc cancela';
    invalidate();
  }
  function* pastedPoints(anchor){
    const min=clipboard.bounds.min;
    for(const k of clipboard.keys){
      const p=pos(k).map((v,i)=>v-min[i]+anchor[i]);
      yield [...p,clipboard.vox.get(k)];
    }
  }
  async function placePaste(){
    if(busy||!pasteState||!clipboard)return;
    const anchor=[...pasteState.anchor],source=clipboard;
    for(const p of pastedPoints(anchor)){
      const k=key(...p.slice(0,3)),other=mirrorOn?key(...reflected(p.slice(0,3))):null;
      if(vox.has(k)||(other&&vox.has(other))){flash('Há voxels no destino. Mova a prévia para uma área livre.');return;}
    }
    const done=await commitPoints(pastedPoints(anchor),source.keys.size,false);
    if(!done)return;
    selected=new Set();
    for(const p of pastedPoints(anchor))selected.add(key(...p.slice(0,3)));
    selectionChanged();pasteState=null;setTool('select');flash('Seleção colada.');
  }
  async function rotateSelection(axis,turn){
    if(busy||!selected.size)return;
    const b=bounds(pointsOf(selected));
    const pivot=rotationPivot||b.min.map((v,i)=>Math.round(v+(b.size[i]-1)/2));
    return transformSelection(k=>key(...rotatePoint(pos(k),pivot,axis,turn)),'rotação',pivot);
  }
  async function transformSelection(destination,action,pivotAfter=null){
    if(busy||!selected.size)return;
    const large=selected.size>100000,oldRedo=redoStack;
    let count=0,previous=null;
    if(large){busy=true;cancelled=false;setBusy(true);}
    const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
    try{
      const allowed=mirrorOn?new Set(selected):selected;
      if(mirrorOn)for(const k of selected)allowed.add(key(...reflected(pos(k))));
      for(const k of selected){
        const dest=destination(k);
        const other=mirrorOn?key(...reflected(pos(dest))):null;
        if((vox.has(dest)&&!allowed.has(dest))||(other&&vox.has(other)&&!allowed.has(other))){
          alert('A operação de '+action+' atingiria voxels fora da seleção. Escolha uma área livre.');return;
        }
        if(large&&++count%25000===0){await pause();if(cancelled)return;}
      }
      remember();previous=undoStack[undoStack.length-1];
      const original=selected,next=new Set();count=0;
      for(const k of original){
        vox.delete(k);
        if(large&&++count%25000===0){await pause();if(cancelled)break;}
      }
      if(cancelled&&large){undoStack.pop();redoStack=oldRedo;restore(previous);return;}
      count=0;
      for(const k of original){
        const dest=destination(k);vox.set(dest,previous.vox.get(k));next.add(dest);
        if(large&&++count%25000===0){await pause();if(cancelled)break;}
      }
      if(cancelled&&large){undoStack.pop();redoStack=oldRedo;restore(previous);return;}
      mirrorTransform(previous,next);
      selected=next;selectionChanged();rotationPivot=pivotAfter;
    }catch(err){
      if(previous){undoStack.pop();redoStack=oldRedo;restore(previous);}
      alert('Não foi possível concluir a operação de '+action+'.');
    }finally{
      if(large){busy=false;cancelled=false;setBusy(false);}
      refresh();
    }
  }
  function moveSelectionTo(){
    if(busy||!selected.size)return;
    const inputs=[...document.querySelectorAll('#positionInputs input')];
    const desired=inputs.map(el=>el.value.trim()===''?NaN:Number(el.value));
    if(!desired.every(Number.isSafeInteger)){alert('Informe coordenadas inteiras válidas.');return;}
    const b=bounds(pointsOf(selected)),delta=desired.map((v,i)=>v-b.min[i]);
    if(!delta.every(Number.isSafeInteger)){alert('As coordenadas excedem a precisão numérica disponível.');return;}
    if(!delta.some(Boolean))return;
    transformSelection(k=>{
      const q=add(pos(k),delta);
      if(!q.every(Number.isSafeInteger))throw Error('Coordenadas fora da precisão numérica');
      return key(...q);
    },'movimentação');
  }
  ['X','Y','Z'].forEach((axis,i)=>{
    const label=document.createElement('label');label.className='dim';
    const name=document.createElement('span');name.textContent=axis;name.style.color=axisColors[i];
    const input=document.createElement('input');input.type='number';input.step='1';input.setAttribute('aria-label','Posição '+axis);
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();moveSelectionTo();}};
    label.append(name,input);$('positionInputs').append(label);
  });
  $('applyPosition').onclick=moveSelectionTo;
  ['X','Y','Z'].forEach((axis,i)=>{
    const row=document.createElement('div');row.className='rotation-row';
    const label=document.createElement('span');label.textContent=axis;label.style.color=axisColors[i];row.append(label);
    for(const turn of [-1,1]){
      const b=document.createElement('button');b.textContent=turn<0?'−90°':'+90°';
      b.title='Rotacionar '+axis+' '+b.textContent;b.onclick=()=>rotateSelection(i,turn);row.append(b);
    }
    $('rotationControls').append(row);
  });
  function refresh(){renderUI();invalidate();}
  function invalidate(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw();});}
  function resize(){
    const rect=$('viewport').getBoundingClientRect();W=Math.max(1,rect.width);H=Math.max(1,rect.height);
    const dpr=Math.min(devicePixelRatio||1,2),c=$('canvas');c.width=W*dpr;c.height=H*dpr;
    c.getContext('2d').setTransform(dpr,0,0,dpr,0,0);invalidate();
  }
  function camera(){
    const s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    basis={right:[c,0,-s],up:[-s*sp,cp,-c*sp],depth:[s*cp,sp,c*cp]};
    scale=Math.min(W/34,H/25)*zoom;
    axisButtons.forEach((b,i)=>{
      const active=Math.abs(basis.depth[i])>.99999;
      b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
    });
  }
  function setAxisView(axis){
    camera();const sign=Math.abs(basis.depth[axis])>.99999?-Math.sign(basis.depth[axis]):1;
    if(axis===0){yaw=sign>0?Math.PI/2:-Math.PI/2;pitch=0;}
    if(axis===1){yaw=0;pitch=sign*Math.PI/2;}
    if(axis===2){yaw=sign>0?0:Math.PI;pitch=0;}
    invalidate();
  }
  function project(p){
    const d=p.map((v,i)=>v-target[i]);
    return [W*.5+dot(d,basis.right)*scale,H*.49-dot(d,basis.up)*scale,dot(d,basis.depth)];
  }
  const faceDefs=[
    [[1,0,0],[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],
    [[-1,0,0],[[0,0,1],[0,1,1],[0,1,0],[0,0,0]]],
    [[0,1,0],[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]],
    [[0,-1,0],[[0,0,1],[0,0,0],[1,0,0],[1,0,1]]],
    [[0,0,1],[[1,0,1],[1,1,1],[0,1,1],[0,0,1]]],
    [[0,0,-1],[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]]
  ];
  const shadeCache=new Map();
  let cacheStore=null,worldChunks=new Map(),meshChunks=new Map(),projectedChunks=new Map(),cameraStamp='',faceRevision=-1,renderFactor=1,lodStore=null,lodSource=null,lodRevision=-1,lodFactor=1,pickBins=new Map();
  let selectionVersion=0,meshSelectionStamp=0,sceneVersion=0,sceneLayer=null,layerVersion=-1;
  function selectionChanged(){selectionVersion++;}
  const BIN=64;
  function shade(c,n,highlight=false){
    const f=n[1]>0?1.12:n[1]<0?.57:n[0]!==0?.76:.91, k=c+f+':'+highlight;
    if(!shadeCache.has(k)){
      const v=parseInt(c.slice(1),16),rgb=[v>>16,(v>>8)&255,v&255].map(a=>Math.min(255,Math.round(a*f)));
      if(highlight){const tint=[255,173,130];for(let i=0;i<3;i++)rgb[i]=Math.round(rgb[i]*.72+tint[i]*.28);}
      shadeCache.set(k,'rgb('+rgb.join(',')+')');
    }
    return shadeCache.get(k);
  }
  function path(ctx,points){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();}
  function line(ctx,a,b,c,width=1){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke();}
  function solidFace(ctx,points,fill){
    // Expand the filled polygon slightly to cover antialiasing seams.
    let area=0;
    for(let i=0;i<4;i++){const a=points[i],b=points[(i+1)%4];area+=a[0]*b[1]-b[0]*a[1];}
    const sign=area>=0?1:-1,expanded=[];
    for(let i=0;i<4;i++){
      const a=points[(i+3)%4],b=points[i],c=points[(i+1)%4];
      const dx1=b[0]-a[0],dy1=b[1]-a[1],dx2=c[0]-b[0],dy2=c[1]-b[1];
      const l1=Math.hypot(dx1,dy1)||1,l2=Math.hypot(dx2,dy2)||1;
      const nx1=sign*dy1/l1,ny1=-sign*dx1/l1,nx2=sign*dy2/l2,ny2=-sign*dx2/l2;
      const d=Math.max(.25,1+nx1*nx2+ny1*ny2),amount=.65/d;
      expanded.push([b[0]+(nx1+nx2)*amount,b[1]+(ny1+ny2)*amount]);
    }
    path(ctx,expanded);ctx.fillStyle=fill;ctx.fill();
  }
  let previewLayer=null;
  function drawGhost(ctx,map,opacity,edgeWidth){
    if(mirrorOn){
      map=new Map(map);
      for(const [k,c] of [...map])map.set(key(...reflected(pos(k))),c);
    }
    const list=makeFaces(map);
    if(!$('edges').checked){
      const canvas=$('canvas');
      if(!list.length)return;
      let x0=W,y0=H,x1=0,y1=0;
      for(const f of list)for(const p of f.points){
        x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);
      }
      const dpr=canvas.width/W;
      const left=Math.max(0,Math.floor(x0-3)),top=Math.max(0,Math.floor(y0-3));
      const sw=Math.ceil((Math.min(W,x1+3)-left)*dpr),sh=Math.ceil((Math.min(H,y1+3)-top)*dpr);
      if(sw<=0||sh<=0)return;
      if(!previewLayer)previewLayer=document.createElement('canvas');
      const bw=Math.ceil(sw/64)*64,bh=Math.ceil(sh/64)*64;
      if(previewLayer.width!==bw||previewLayer.height!==bh){
        previewLayer.width=bw;previewLayer.height=bh;
      }
      const layer=previewLayer.getContext('2d');
      layer.setTransform(1,0,0,1,0,0);layer.clearRect(0,0,bw,bh);
      layer.setTransform(dpr,0,0,dpr,-left*dpr,-top*dpr);
      for(const f of list)solidFace(layer,f.points,shade(f.c,f.n));
      ctx.globalAlpha=opacity;ctx.drawImage(previewLayer,0,0,sw,sh,left,top,sw/dpr,sh/dpr);ctx.globalAlpha=1;
    }else{
      ctx.globalAlpha=opacity;
      for(const f of list){path(ctx,f.points);ctx.fillStyle=shade(f.c,f.n);ctx.fill();ctx.strokeStyle='#ffe1c2';ctx.lineWidth=edgeWidth;ctx.stroke();}
      ctx.globalAlpha=1;
    }
  }
  function makeFaces(map,ghost=false){
    const out=[];
    for(const [k,c] of map){
      const p=pos(k);
      for(const [n,verts] of faceDefs){
        if(dot(n,basis.depth)<=.001||map.has(key(...add(p,n))))continue;
        const points=verts.map(v=>project(add(p,v)));
        out.push({points,depth:points.reduce((s,v)=>s+v[2],0)/4,p,n,c,k,ghost});
      }
    }
    return out.sort((a,b)=>a.depth-b.depth);
  }
  function viewStore(){
    // At distant zoom levels, render occupied cells of a coarser grid.
    const factor=scale<3?2**Math.ceil(Math.log2(3/scale)):1;
    renderFactor=factor;
    if(factor===1){lodStore=null;lodSource=null;return vox;}
    if(lodSource!==vox||lodRevision!==vox.revision||lodFactor!==factor){
      lodStore=new VoxelStore();
      for(const [k,c] of vox){
        const p=pos(k).map(v=>Math.floor(v/factor)),id=key(...p);
        if(!lodStore.has(id))lodStore.set(id,c);
      }
      lodSource=vox;lodRevision=vox.revision;lodFactor=factor;
    }
    return lodStore;
  }
  function rebuildFaces(){
    const store=viewStore(),merged=!$('edges').checked||renderFactor!==1;
    const selectionStamp=merged&&renderFactor===1&&selected.size?selectionVersion:0;
    const stamp=[yaw,pitch,scale,W,H,...target,renderFactor,merged,selectionStamp].join(',');
    const changedStore=cacheStore!==store;
    if(changedStore){cacheStore=store;worldChunks.clear();meshChunks.clear();projectedChunks.clear();cameraStamp='';faceRevision=-1;}
    if(meshSelectionStamp!==selectionStamp){meshSelectionStamp=selectionStamp;meshChunks.clear();}
    const cameraChanged=cameraStamp!==stamp;
    if(!changedStore&&!cameraChanged&&faceRevision===store.revision)return;
    const dirty=changedStore?new Set(store.chunks.keys()):new Set(store.dirty);
    if(changedStore)for(const id of store.dirty)dirty.add(id);
    store.dirty.clear();
    for(const id of dirty){
      const chunk=store.chunks.get(id),surface=[];
      if(chunk)for(const [k,c] of chunk.data){
        const p=pos(k);
        for(const [n,verts] of faceDefs)if(!store.has(key(...add(p,n))))surface.push({p,n,verts,c,k});
      }
      if(surface.length)worldChunks.set(id,surface);else worldChunks.delete(id);
      projectedChunks.delete(id);meshChunks.delete(id);
    }
    if(cameraChanged)projectedChunks.clear();
    for(const [id,surface] of worldChunks){
      if(projectedChunks.has(id))continue;
      const out=[];
      let geometry=surface;
      if(merged){
        if(!meshChunks.has(id))meshChunks.set(id,mergeFaces(surface,16,renderFactor===1?selected:null));
        geometry=meshChunks.get(id);
      }
      for(const f of geometry){
        if(dot(f.n,basis.depth)<=.001)continue;
        const worldPoints=merged?f.points:null;
        const points=(worldPoints||f.verts.map(v=>add(f.p,v))).map(v=>project(v.map(n=>n*renderFactor)));
        const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
        if(Math.max(...xs)<0||Math.min(...xs)>W||Math.max(...ys)<0||Math.min(...ys)>H)continue;
        if(merged){
          const min=[0,1,2].map(i=>Math.min(...worldPoints.map(p=>p[i])));
          const max=[0,1,2].map(i=>Math.max(...worldPoints.map(p=>p[i])));
          out.push({...f,merged:true,min,max,points,depth:points.reduce((s,p)=>s+p[2],0)/4});
        }else out.push({...f,points,depth:points.reduce((s,p)=>s+p[2],0)/4});
      }
      projectedChunks.set(id,out);
    }
    faces=[];for(const list of projectedChunks.values())for(const f of list)faces.push(f);
    faces.sort((a,b)=>a.depth-b.depth);pickBins.clear();
    faces.forEach((f,i)=>{
      const xs=f.points.map(p=>p[0]),ys=f.points.map(p=>p[1]);
      for(let x=Math.floor(Math.min(...xs)/BIN);x<=Math.floor(Math.max(...xs)/BIN);x++)
        for(let y=Math.floor(Math.min(...ys)/BIN);y<=Math.floor(Math.max(...ys)/BIN);y++){
          const k=x+','+y;if(!pickBins.has(k))pickBins.set(k,[]);pickBins.get(k).push(i);
        }
    });
    cameraStamp=stamp;faceRevision=store.revision;sceneVersion++;
  }
  function faceCell(f,x,y){
    const axis=f.n.findIndex(v=>v!==0),u=(x-W*.5)/scale,v=-(y-H*.49)/scale;
    const origin=target.map((t,i)=>t+basis.right[i]*u+basis.up[i]*v);
    const boundary=f.min[axis]*renderFactor,t=(boundary-origin[axis])/basis.depth[axis];
    const p=origin.map((n,i)=>Math.max(f.min[i],Math.min(f.max[i]-1,Math.floor((n+basis.depth[i]*t)/renderFactor))));
    p[axis]=f.min[axis]-(f.n[axis]>0?1:0);
    return p;
  }
  function drawScene(ctx){
    const canvas=$('canvas');
    if(!sceneLayer)sceneLayer=document.createElement('canvas');
    if(sceneLayer.width!==canvas.width||sceneLayer.height!==canvas.height){
      sceneLayer.width=canvas.width;sceneLayer.height=canvas.height;layerVersion=-1;
    }
    const stamp=sceneVersion+':'+selectionVersion;
    if(layerVersion!==stamp){
      const layer=sceneLayer.getContext('2d');
      layer.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);layer.clearRect(0,0,W,H);
      const edges=$('edges').checked&&renderFactor===1;
      for(const f of faces){
        const active=f.merged?f.selected:selected.has(f.k);
        if(!edges)solidFace(layer,f.points,shade(f.c,f.n,active));
        else{
          path(layer,f.points);layer.fillStyle=shade(f.c,f.n);layer.fill();
          layer.strokeStyle=active?'#ffb188':'#17191e55';layer.lineWidth=active?1.8:.75;layer.stroke();
        }
      }
      layerVersion=stamp;
    }
    ctx.drawImage(sceneLayer,0,0,W,H);
  }
  function draw(){
    if(busy)return;
    camera();const ctx=$('canvas').getContext('2d');ctx.clearRect(0,0,W,H);
    if($('grid').checked){
      const step=Math.max(1,10**Math.floor(Math.log10(12/scale))),radius=Math.ceil(Math.max(W,H)/scale/step)*step;
      const cx=Math.round(target[0]/step)*step,cz=Math.round(target[2]/step)*step;
      for(let j=-Math.ceil(radius/step);j<=Math.ceil(radius/step);j++){
        const x=cx+j*step,z=cz+j*step;
        line(ctx,project([x,0,cz-radius]),project([x,0,cz+radius]),x===0?'#946257':'#41454d',x===0?1.4:.7);
        line(ctx,project([cx-radius,0,z]),project([cx+radius,0,z]),z===0?'#536f91':'#41454d',z===0?1.4:.7);
      }
    }
    rebuildFaces();
    $('detailLabel').textContent=renderFactor===1?'Visão 3D':'Visão 3D · detalhe 1/'+renderFactor;
    drawScene(ctx);
    if(mirrorOn)drawMirrorPlane(ctx);
    if(pasteState&&clipboard){
      if(clipboard.keys.size<=100000){
        const ghost=new Map();for(const p of pastedPoints(pasteState.anchor))ghost.set(key(...p.slice(0,3)),p[3]);
        drawGhost(ctx,ghost,.65,1);
      }else{
        drawBox(ctx,pasteState.anchor,clipboard.bounds.size);
        if(mirrorOn){const a=reflected(pasteState.anchor),axis=mirrorAxis;a[axis]-=clipboard.bounds.size[axis]-1;drawBox(ctx,a,clipboard.bounds.size);}
      }
    }else if(tool==='add'&&previewAnchor){
      if(dims.reduce((a,b)=>a*b,1)<=100000){
        const ghostMap=new Map();for(const p of shapePoints(previewAnchor,dims))ghostMap.set(key(...p),color);
        drawGhost(ctx,ghostMap,.58,1);
      }else{
        drawBox(ctx,previewAnchor,dims);
        if(mirrorOn){const a=reflected(previewAnchor);a[mirrorAxis]-=dims[mirrorAxis]-1;drawBox(ctx,a,dims);}
      }
      if(pinned)drawHandles(ctx,previewAnchor,dims);
    } else if(tool==='line'&&lineEnd){
      const start=lineStart||lineEnd,steps=lineLength(start,lineEnd);
      if(steps<20000){
        const ghost=new Map();for(const p of linePoints(start,lineEnd))ghost.set(key(...p),color);
        drawGhost(ctx,ghost,.7,.8);
      }else line(ctx,project(start.map(v=>v+.5)),project(lineEnd.map(v=>v+.5)),'#ffad82',3);
    } else if((tool==='move'||tool==='select')&&selected.size){
      const b=bounds(pointsOf(selected));if(b){drawBox(ctx,b.min,b.size);if(tool==='move')drawMoveHandles(ctx,b.min,b.size);}
    }
    if(drag?.type==='marquee'&&drag.last){
      const a=drag.start,b=drag.last;
      ctx.fillStyle='#ff986b25';ctx.strokeStyle='#ffad82';ctx.lineWidth=1.5;ctx.setLineDash([5,3]);
      ctx.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);ctx.setLineDash([]);
    }
  }
  function bounds(points){
    let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],found=false;
    for(const p of points){found=true;for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}}
    return found?{min,size:max.map((v,i)=>v-min[i]+1)}:null;
  }
  function corners(a,d){return Array.from({length:8},(_,i)=>a.map((v,j)=>v+((i>>j)&1)*d[j]));}
  function drawMirrorPlane(ctx){
    const axes=[0,1,2].filter(i=>i!==mirrorAxis),r=Math.max(W,H)/scale*.28;
    const points=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>{
      const p=[...target];p[mirrorAxis]=mirrorPlane;p[axes[0]]+=(a*2-1)*r;p[axes[1]]+=(b*2-1)*r;return project(p);
    });
    ctx.save();path(ctx,points);ctx.strokeStyle='#ffad8299';ctx.lineWidth=1.2;ctx.setLineDash([6,5]);ctx.stroke();ctx.restore();
  }
  function drawBox(ctx,a,d){
    const c=corners(a,d).map(project);
    for(let i=0;i<8;i++)for(let j=0;j<3;j++)if(!(i&(1<<j)))line(ctx,c[i],c[i|(1<<j)],'#ffad82',1.5);
  }
  function handlePoints(a,d){
    return [0,1,2].map(i=>{const p=a.map((v,j)=>v+d[j]/2);p[i]=a[i]+d[i];return project(p);});
  }
  function drawHandles(ctx,a,d){
    drawBox(ctx,a,d);
    handlePoints(a,d).forEach((p,i)=>{ctx.beginPath();ctx.arc(p[0],p[1],6,0,Math.PI*2);ctx.fillStyle=['#f38c80','#8cc9a4','#85adf4'][i];ctx.fill();ctx.strokeStyle='#22252b';ctx.lineWidth=2;ctx.stroke();});
  }
  function drawMoveHandles(ctx,a,d){
    const center=project(a.map((v,i)=>v+d[i]/2));
    moveHandles(a,d).forEach((p,i)=>{
      const c=['#f38c80','#8cc9a4','#85adf4'][i];line(ctx,center,p,c,3);
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(p[0],p[1],6,0,Math.PI*2);ctx.fill();
    });
  }
  function moveHandles(a,d){
    return [0,1,2].map(i=>{const p=a.map((v,j)=>v+d[j]/2);p[i]=a[i]+d[i]+1.8;return project(p);});
  }
  function* shapePoints(a,d){
    for(let x=0;x<d[0];x++)for(let y=0;y<d[1];y++)for(let z=0;z<d[2];z++){
      const nx=(x+.5-d[0]/2)/(d[0]/2),ny=(y+.5-d[1]/2)/(d[1]/2),nz=(z+.5-d[2]/2)/(d[2]/2);
      if(shape==='sphere'&&nx*nx+ny*ny+nz*nz>1)continue;
      if(shape==='pyramid'&&Math.max(Math.abs(nx),Math.abs(nz))>1-y/d[1])continue;
      yield [a[0]+x,a[1]+y,a[2]+z];
    }
  }
  function lineLength(a,b){return Math.max(...a.map((v,i)=>Math.abs(b[i]-v)));}
  function* linePoints(a,b){
    const steps=lineLength(a,b);
    if(!steps){yield [...a];return;}
    for(let j=0;j<=steps;j++)yield a.map((v,i)=>Math.round(v+(b[i]-v)*j/steps));
  }
  function inside(p,poly){
    let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
    }return hit;
  }
  function pick(p){
    const bin=pickBins.get(Math.floor(p[0]/BIN)+','+Math.floor(p[1]/BIN));if(!bin)return null;
    let f=null,best=-Infinity;
    for(let j=bin.length-1;j>=0;j--){
      const candidate=faces[bin[j]];if(!inside(p,candidate.points))continue;
      const [a,b,c]=candidate.points,dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-ex*dy;
      if(Math.abs(det)<1e-9)continue;
      const u=((p[0]-a[0])*ey-ex*(p[1]-a[1]))/det,v=(dx*(p[1]-a[1])-(p[0]-a[0])*dy)/det;
      const depth=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
      if(depth>best){best=depth;f=candidate;}
    }
    if(f){
      if(f.merged){const q=faceCell(f,p[0],p[1]);f={...f,p:q,k:key(...q)};}
      if(renderFactor===1)return f;
      // Intersect the view ray with the displayed coarse face.
      const u=(p[0]-W*.5)/scale,v=-(p[1]-H*.49)/scale;
      const origin=target.map((t,i)=>t+basis.right[i]*u+basis.up[i]*v);
      const axis=f.n.findIndex(n=>n!==0),boundary=(f.p[axis]+(f.n[axis]>0?1:0))*renderFactor;
      const t=(boundary-origin[axis])/basis.depth[axis];
      const q=origin.map((n,i)=>Math.max(f.p[i]*renderFactor,Math.min((f.p[i]+1)*renderFactor-1,Math.floor(n+basis.depth[i]*t))));
      q[axis]=boundary-(f.n[axis]>0?1:0);
      return {...f,p:q,k:key(...q)};
    }
    return null;
  }
  function plane(p,y=0){
    const u=(p[0]-W*.5)/scale,v=-(p[1]-H*.49)/scale;
    const r=basis.right,t=basis.up,dy=y-target[1];
    const aa=u-r[1]*dy,bb=v-t[1]*dy,det=r[0]*t[2]-r[2]*t[0];
    if(Math.abs(det)<1e-8){
      const origin=target.map((n,i)=>n+r[i]*u+t[i]*v),axis=Math.abs(basis.depth[0])>Math.abs(basis.depth[2])?0:2;
      const distance=(target[axis]-origin[axis])/basis.depth[axis];
      return origin.map((n,i)=>n+basis.depth[i]*distance);
    }
    return [target[0]+(aa*t[2]-r[2]*bb)/det,y,target[2]+(r[0]*bb-aa*t[0])/det];
  }
  function updateHover(p){
    hover=pick(p);
    if(pasteState&&clipboard){
      const base=hover?add(hover.p,hover.n):plane(p,0).map(Math.floor),s=clipboard.bounds.size;
      pasteState.anchor=[base[0]-Math.floor(s[0]/2),Math.max(0,base[1]),base[2]-Math.floor(s[2]/2)];
    }else if(tool==='add'&&!pinned){
      const base=hover?add(hover.p,hover.n):plane(p,0).map(Math.floor);
      previewAnchor=[base[0]-Math.floor(dims[0]/2),Math.max(0,base[1]),base[2]-Math.floor(dims[2]/2)];
    }
    if(tool==='line'){
      const base=hover?add(hover.p,hover.n):plane(p,0).map(Math.floor);
      lineEnd=[base[0],Math.max(0,base[1]),base[2]];
    }
    invalidate();
  }
  async function flood(f){
    const old=vox.get(f.k);if(old===color)return;
    const source=vox.clone(),oldRedo=redoStack;remember();const previous=undoStack[undoStack.length-1];
    const queue=[f.p],seen=new Set([f.k]);let count=0;
    busy=true;cancelled=false;setBusy(true);
    try{
      while(queue.length){
        const p=queue.pop(),k=key(...p);paintVoxel(k,color);
        for(const d of dirs){const q=add(p,d),id=key(...q);if(!seen.has(id)&&source.get(id)===old){seen.add(id);queue.push(q);}}
        if(++count%25000===0){await new Promise(r=>setTimeout(r,0));if(cancelled)break;}
      }
      if(cancelled){undoStack.pop();redoStack=oldRedo;restore(previous);}
    }catch(err){undoStack.pop();redoStack=oldRedo;restore(previous);flash('Não foi possível preencher a região.');}
    finally{busy=false;cancelled=false;setBusy(false);refresh();}
  }
  function fillLayer(f,p){
    const source=mirrorOn?vox.clone():vox;
    if(f){commitPoints(layerOnFace(source,f),Infinity,false);return;}
    if(Math.abs(basis.depth[1])<1e-6){$('hint').textContent='Use a vista Y para preencher o chão.';return;}
    const q=plane(p,0).map(Math.floor);q[1]=0;
    if(vox.has(key(...q)))return;
    commitPoints(enclosedGround(source,q),Infinity,false);
  }
  function editAt(p){
    const f=pick(p);if(!f)return;
    if(tool==='remove'){
      eraseVoxel(f.k);
      if(selected.delete(f.k)){rotationPivot=null;selectionChanged();}
      if(mirrorOn&&selected.delete(key(...reflected(f.p)))){rotationPivot=null;selectionChanged();}
    }
    if(tool==='paint')paintVoxel(f.k,color);
    status();invalidate();
  }
  function coords(e){const r=$('canvas').getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
  const canvas=$('canvas');
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('dblclick',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(busy)return;
    if(tool==='select'&&!pasteState&&e.button===0){
      const now=performance.now();
      if(now-lastSelectionAt<SELECTION_DEBOUNCE_MS){
        lastSelectionAt=now;e.preventDefault();return;
      }
    }
    const p=coords(e);canvas.setPointerCapture(e.pointerId);
    if(e.button===2||e.button===1){drag={type:e.button===2?'orbit':'pan',start:p,last:p,yaw,pitch,target:[...target]};return;}
    if(e.button!==0)return;
    if(pasteState){updateHover(p);placePaste();return;}
    if(tool==='add'&&previewAnchor&&pinned){
      const hp=handlePoints(previewAnchor,dims).findIndex(h=>Math.hypot(h[0]-p[0],h[1]-p[1])<11);
      if(hp>=0){drag={type:'resize',axis:hp,start:p,dims:[...dims],anchor:[...previewAnchor]};return;}
    }
    if(tool==='move'&&selected.size){
      const b=bounds(pointsOf(selected));
      const axis=moveHandles(b.min,b.size).findIndex(h=>Math.hypot(h[0]-p[0],h[1]-p[1])<12);
      if(axis>=0){drag={type:'moveAxis',axis,start:p,original:snapshot(),delta:[0,0,0]};return;}
    }
    updateHover(p);
    const f=pick(p);
    if(tool==='select'){
      if(selectionMode!=='box'){
        selectLayer(f,e.shiftKey,e.ctrlKey||e.metaKey);return;
      }
      drag={type:'marquee',start:p,last:p,hit:f,shift:e.shiftKey,subtract:e.ctrlKey||e.metaKey};return;
    }
    if(f&&renderFactor>1&&tool!=='add'&&tool!=='line'){
      $('hint').textContent='Aproxime o zoom para editar voxels individuais.';return;
    }
    if(tool==='line'&&lineEnd){
      if(!lineStart){lineStart=[...lineEnd];$('hint').textContent='Clique no ponto final da linha · Esc cancela';invalidate();}
      else{
        const a=[...lineStart],b=[...lineEnd];lineStart=null;lineEnd=null;
        $('hint').textContent='Clique no início e no fim da linha · Esc cancela';
        commitPoints(linePoints(a,b),lineLength(a,b)+1);
      }
      return;
    }
    if(tool==='add'&&previewAnchor){
      if(pinned){pinned=false;updateHover(p);}
      if(shape!=='block'||dims.some(v=>v!==1)){pinned=true;placementUI();invalidate();return;}
      remember();for(const q of shapePoints(previewAnchor,dims))put(...q,color);refresh();return;
    }
    if(tool==='fill'){
      if(fillMode==='layer')fillLayer(f,p);
      else if(f)flood(f);
      return;
    }
    if((tool==='paint'||tool==='remove')&&f){remember();drag={type:'edit',lastKey:f.k};editAt(p);return;}
    if(tool==='select'||tool==='move'){
      if(!f){if(!e.shiftKey){selected.clear();selectionChanged();refresh();}return;}
      rotationPivot=null;
      if(e.shiftKey){if(selected.has(f.k))selected.delete(f.k);else selected.add(f.k);}
      else if(!selected.has(f.k)){selected=new Set([f.k]);}
      selectionChanged();
      status();invalidate();
      if(tool==='move')drag={type:'move',start:p,original:snapshot(),delta:[0,0,0],height:f.p[1]};
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(busy)return;
    const p=coords(e);
    if(!drag){updateHover(p);return;}
    if(drag.type==='orbit'){yaw=drag.yaw-(p[0]-drag.start[0])*.008;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,drag.pitch+(p[1]-drag.start[1])*.008));invalidate();}
    else if(drag.type==='pan'){
      const dx=(p[0]-drag.start[0])/scale,dy=-(p[1]-drag.start[1])/scale;
      target=drag.target.map((v,i)=>v-dx*basis.right[i]-dy*basis.up[i]);invalidate();
    }else if(drag.type==='resize'){
      const a=drag.axis,vec=[basis.right[a]*scale,-basis.up[a]*scale],den=vec[0]**2+vec[1]**2;
      dims=[...drag.dims];setDim(a,drag.dims[a]+((p[0]-drag.start[0])*vec[0]+(p[1]-drag.start[1])*vec[1])/Math.max(1,den));
      previewAnchor=[...drag.anchor];syncDims();invalidate();
    }else if(drag.type==='edit'){
      const f=pick(p);if(f&&f.k!==drag.lastKey){drag.lastKey=f.k;editAt(p);}
    }else if(drag.type==='marquee'){
      drag.last=p;invalidate();
    }else if(drag.type==='moveAxis'){
      const a=drag.axis,vec=[basis.right[a]*scale,-basis.up[a]*scale],den=vec[0]**2+vec[1]**2;
      const delta=[0,0,0];delta[a]=Math.round(((p[0]-drag.start[0])*vec[0]+(p[1]-drag.start[1])*vec[1])/Math.max(1,den));
      applyMove(delta);
    }else if(drag.type==='move'){
      const a=plane(drag.start,drag.height),b=plane(p,drag.height),delta=[Math.round(b[0]-a[0]),0,Math.round(b[2]-a[2])];
      applyMove(delta);
    }
  });
  function applyMove(delta){
    if(key(...delta)===key(...drag.delta))return;
    rotationPivot=null;
    // Restore only cells touched by the previous drag position.
    if(drag.touched)for(const k of drag.touched){
      const c=drag.original.vox.get(k);
      if(c===undefined)vox.delete(k);else vox.set(k,c);
    }
    drag.delta=delta;drag.touched=new Set(drag.original.selected);selected=new Set();
    for(const k of drag.original.selected){
      vox.delete(k);
      if(mirrorOn)drag.touched.add(key(...reflected(pos(k))));
    }
    for(const k of drag.original.selected){
      const dest=key(...add(pos(k),delta));
      vox.set(dest,drag.original.vox.get(k));drag.touched.add(dest);selected.add(dest);
      if(mirrorOn)drag.touched.add(key(...reflected(pos(dest))));
    }
    mirrorTransform(drag.original,selected);
    selectionChanged();
    status();invalidate();
  }
  function finishMarquee(d){
    rotationPivot=null;
    const a=d.start,b=d.last,area=Math.hypot(a[0]-b[0],a[1]-b[1])>=5;
    if(area&&$('visibleOnly').checked&&renderFactor>1){
      $('hint').textContent='Aproxime o zoom para selecionar somente os voxels visíveis.';invalidate();return;
    }
    if(!d.shift&&!d.subtract)selected.clear();
    if(area){
      const left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]),top=Math.min(a[1],b[1]),bottom=Math.max(a[1],b[1]);
      if($('visibleOnly').checked){
        for(const k of frontKeysInRect(faces,[left,top,right,bottom],W,H,(f,x,y)=>f.merged?key(...faceCell(f,x,y)):f.k)){
          if(d.subtract)selected.delete(k);else selected.add(k);
        }
      }else{
        for(const [k] of vox){
          const q=pos(k);for(let i=0;i<3;i++)q[i]+=.5;
          const s=project(q);
          if(s[0]>=left&&s[0]<=right&&s[1]>=top&&s[1]<=bottom){
            if(d.subtract)selected.delete(k);else selected.add(k);
          }
        }
      }
    }else if(d.hit){
      if(renderFactor>1){$('hint').textContent='Aproxime o zoom para selecionar um voxel individual.';}
      else if(d.subtract)selected.delete(d.hit.k);
      else if(d.shift&&selected.has(d.hit.k))selected.delete(d.hit.k);
      else selected.add(d.hit.k);
    }
    // Ignore rapid follow-up clicks after a successful selection.
    if(selected.size&&(area||d.hit))lastSelectionAt=performance.now();
    selectionChanged();status();invalidate();
  }
  async function selectLayer(f,shift,subtract){
    if(!f||busy)return;
    if(renderFactor>1){$('hint').textContent='Aproxime o zoom para escolher a camada exata.';return;}
    const axis=layerAxis,coordinate=f.p[axis],wanted=vox.get(f.k);
    const next=shift||subtract?new Set(selected):new Set();
    const large=vox.size>100000;let scanned=0;
    if(large){busy=true;cancelled=false;setBusy(true);}
    try{
      for(const [id,chunk] of vox.chunks){
        if(Number(id.split(',')[axis])!==Math.floor(coordinate/16))continue;
        for(const [k,c] of chunk.data){
          if(pos(k)[axis]===coordinate&&(selectionMode!=='layerColor'||c===wanted)){
            if(subtract)next.delete(k);else next.add(k);
          }
          if(large&&++scanned%25000===0){await new Promise(r=>setTimeout(r,0));if(cancelled)return;}
        }
      }
      selected=next;rotationPivot=null;selectionChanged();lastSelectionAt=performance.now();
    }catch(err){flash('Não foi possível selecionar a camada.');}
    finally{if(large){busy=false;cancelled=false;setBusy(false);}refresh();}
  }
  function endDrag(){
    if(drag?.type==='marquee')finishMarquee(drag);
    if((drag?.type==='move'||drag?.type==='moveAxis')&&drag.delta.some(Boolean)){
      undoStack.push(drag.original);if(undoStack.length>60)undoStack.shift();redoStack=[];historyUI();invalidate();
    }
    const resized=drag?.type==='resize';drag=null;if(resized)invalidate();
  }
  canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
  canvas.addEventListener('pointerleave',()=>{if(!drag&&!pinned){hover=null;previewAnchor=null;if(!lineStart)lineEnd=null;invalidate();}});
  function setZoom(z){if(Number.isFinite(z)&&z>0)zoom=Math.max(Number.EPSILON,Math.min(1/Number.EPSILON,z));invalidate();}
  canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001));},{passive:false});
  function fit(){
    yaw=.72;pitch=.52;zoom=1;
    function* fitPoints(){
      if(pinned&&previewAnchor){yield previewAnchor;yield previewAnchor.map((v,i)=>v+dims[i]-1);}
      else yield* pointsOf(vox.keys());
    }
    const b=bounds(fitPoints());
    if(b){
      target=b.min.map((v,i)=>v+b.size[i]/2);camera();
      const span=axis=>b.size.reduce((sum,n,i)=>sum+n*Math.abs(axis[i]),0);
      zoom=Math.min(W*.84/(scale*span(basis.right)),H*.8/(scale*span(basis.up)));
    }else target=[0,2,0];
    invalidate();
  }
  $('fit').onclick=fit;$('zoomIn').onclick=()=>setZoom(zoom*1.2);$('zoomOut').onclick=()=>setZoom(zoom/1.2);
  $('undo').onclick=undo;$('redo').onclick=redo;$('lock').onclick=()=>{linked=!linked;renderUI();};
  $('confirmShape').onclick=confirmShape;$('cancelShape').onclick=cancelShape;
  $('fillLayer').onclick=()=>{fillMode='layer';renderUI();};
  $('fillColor').onclick=()=>{fillMode='color';renderUI();};
  $('selectionMode').onchange=e=>{selectionMode=e.target.value;lastSelectionAt=-Infinity;renderUI();};
  $('layerAxis').onchange=e=>{layerAxis=Number(e.target.value);};
  $('copySelection').onclick=copySelection;$('cutSelection').onclick=cutSelection;$('pasteSelection').onclick=startPaste;
  $('mirrorEnabled').onchange=e=>{
    mirrorOn=e.target.checked;$('mirrorSettings').hidden=!mirrorOn;
    flash(mirrorOn?'Espelho ativado.':'Espelho desativado.');invalidate();
  };
  $('mirrorAxis').onchange=e=>{mirrorAxis=Number(e.target.value);invalidate();};
  $('mirrorPlane').onchange=e=>{
    const n=e.target.value.trim()===''?NaN:Number(e.target.value);
    if(!Number.isSafeInteger(n*2)){e.target.value=mirrorPlane;flash('Use um plano em passos de 0,5.');return;}
    mirrorPlane=n;invalidate();
  };
  $('stopWork').onclick=()=>{cancelled=true;};
  $('customColor').oninput=e=>chooseColor(e.target.value);
  $('grid').onchange=invalidate;$('edges').onchange=invalidate;
  $('resetScene').onclick=()=>{if(vox.size&&!confirm('Criar uma cena vazia? Você pode desfazer esta ação.'))return;remember();vox.clear();selected.clear();selectionChanged();pinned=false;previewAnchor=null;fit();refresh();};
  $('save').onclick=()=>{
    const name=$('projectName').value,parts=['{"version":1,"name":'+JSON.stringify(name)+',"voxels":['];
    let batch=[],first=true;
    for(const [k,c] of vox){
      batch.push(JSON.stringify([...pos(k),c]));
      if(batch.length===8192){parts.push((first?'':',')+batch.join(','));first=false;batch=[];}
    }
    if(batch.length)parts.push((first?'':',')+batch.join(','));parts.push(']}');
    download(new Blob(parts,{type:'application/json'}),(name.trim()||'cena')+'.json');
  };
  function download(blob,name){
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('exportVox').onclick=()=>{
    try{
      const parts=encodeVox(vox);
      download(new Blob(parts,{type:'application/octet-stream'}),($('projectName').value.trim()||'cena')+'.vox');
    }catch(err){alert(err.message||'Não foi possível exportar o arquivo VOX.');}
  };
  $('export').onclick=()=>{
    const vertices=[],polygons=[],indices=new Map();
    for(const [k,c] of vox){
      const p=pos(k),rgb=parseInt(c.slice(1),16);
      const colorValues=[rgb>>16,(rgb>>8)&255,rgb&255].map(v=>(v/255).toFixed(4)).join(' ');
      for(const [n,vs] of faceDefs){
        if(vox.has(key(...add(p,n))))continue;
        const ids=vs.map(v=>{
          const q=add(p,v),id=key(...q)+c;
          if(!indices.has(id)){indices.set(id,vertices.length+1);vertices.push('v '+q.join(' ')+' '+colorValues);}
          return indices.get(id);
        });
        polygons.push('f '+ids.join(' '));
      }
    }
    const blob=new Blob(['# Voxel Studio - OBJ with vertex colors\n',vertices.join('\n'),'\n',polygons.join('\n'),'\n'],{type:'text/plain'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=($('projectName').value.trim()||'cena')+'.obj';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      const data=JSON.parse(await file.text());
      if(!Array.isArray(data.voxels)||!data.voxels.every(v=>Array.isArray(v)&&v.length===4&&v.slice(0,3).every(Number.isSafeInteger)&&typeof v[3]==='string'&&/^#[0-9a-f]{6}$/i.test(v[3])))throw Error();
      const imported=new VoxelStore();for(const [x,y,z,c] of data.voxels)imported.set(key(x,y,z),c.toLowerCase());
      remember();vox=imported;selected.clear();selectionChanged();pinned=false;previewAnchor=null;$('projectName').value=String(data.name||file.name).slice(0,48);fit();refresh();
    }catch{alert('Não foi possível abrir este projeto JSON.');}finally{e.target.value='';}
  };
  document.addEventListener('keydown',e=>{
    if(busy){if(e.key==='Escape')cancelled=true;return;}
    if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;
    if(pasteState&&e.key==='Escape'){
      pasteState=null;flash('Colagem cancelada.');invalidate();renderUI();return;
    }
    if(pasteState&&e.key==='Enter'){e.preventDefault();placePaste();return;}
    if(tool==='line'&&e.key==='Escape'){lineStart=null;lineEnd=null;$('hint').textContent='Clique no início e no fim da linha · Esc cancela';invalidate();return;}
    if(pinned&&e.key==='Enter'){e.preventDefault();confirmShape();return;}
    if(pinned&&e.key==='Escape'){cancelShape();return;}
    if(e.ctrlKey||e.metaKey){
      const k=e.key.toLowerCase();
      if(k==='c'){e.preventDefault();copySelection();}
      else if(k==='x'){e.preventDefault();cutSelection();}
      else if(k==='v'){e.preventDefault();startPaste();}
      else if(k==='z'){e.preventDefault();e.shiftKey?redo():undo();}
      else if(k==='y'){e.preventDefault();redo();}
      return;
    }
    const k=e.key.toUpperCase(),t=toolDefs.find(t=>t[2]===k);
    if(k==='F'&&e.shiftKey){fit();return;}
    if(t)setTool(t[0]);
    else if(k==='ESCAPE'){selected.clear();selectionChanged();previewAnchor=null;refresh();}
    else if((k==='DELETE'||k==='BACKSPACE')&&selected.size){e.preventDefault();deleteSelection();}
  });
  sample();renderUI();new ResizeObserver(resize).observe($('viewport'));resize();
})();
