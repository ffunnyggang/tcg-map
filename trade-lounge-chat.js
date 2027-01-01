(() => {
'use strict';
const $=id=>document.getElementById(id), uid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const el=(tag,cls='',value='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value)n.textContent=value;return n;};
const btn=(value,fn,cls='')=>{const n=el('button',cls,value);n.type='button';n.addEventListener('click',fn);return n;};
const clean=(v,n=120)=>typeof v==='string'?Array.from(v).slice(0,n).join(''):'';
const reasonLabels={abuse:'욕설·비방',spam:'스팸·광고',privacy:'개인정보 노출',other:'기타'};
function mount({getClient,isPlaying,canSend,sendMessage,muted,onMuteChange,onModal,speaker=()=>null,openBinder=()=>{}}){
 const dock=$('chat-dock'),form=$('chat-form'),input=$('chat'),note=$('chat-note'),playfield=document.querySelector('.playfield');
 if(!dock||!form||!input||!note||!playfield)return null;
 let scope='nearby',expanded=false,admin=false,busy=false,lastSend=0,epoch=0,historySeq=0,statusSeq=0,historyBusy=false,statusBusy=false,rows=[],lastKey='',lastNotice='',currentNotice=null;
 let wasPlaying=false,wasReady=false;
 const mutedNames=new Map(),reported=new Set();
 const notice=el('div','trade-chat-notice');notice.id='trade-chat-notice';notice.hidden=true;notice.setAttribute('role','status');const noticeTitle=el('strong','','공지'),noticeBody=el('span');notice.append(noticeTitle,noticeBody);playfield.append(notice);
 const err=(e,fallback)=>{const t=String(e?.message||e||'');return /TABLE_REQUIRED/i.test(t)?'트레이드존에 입장한 뒤 이용해 주세요.':/SLOW_DOWN/i.test(t)?'잠시 뒤 다시 시도해 주세요.':/CHAT_UNAVAILABLE/i.test(t)?'현재 확인할 수 없는 메시지예요.':/BAD_MESSAGE/i.test(t)?'문자수와 연락처·링크 제한을 확인해 주세요.':/ADMIN_REQUIRED/i.test(t)?'운영자 권한이 필요해요.':/REJOIN_REQUIRED|ROOM_CLOSED/i.test(t)?'라운지에 다시 입장해 주세요.':fallback;};
 async function rpc(action,payload={}){if(!isPlaying())throw Error('REJOIN_REQUIRED');const c=getClient();if(!c?.rpc)throw Error('REJOIN_REQUIRED');const r=await c.rpc('trade_lounge_chat',{p_action:action,p_payload:payload});if(r.error)throw r.error;return r.data;}
 const bar=form.querySelector('.row'),sendButton=$('send'),dismiss=$('keyboard-close');
 const paths={
  down:'M6 9l6 6 6-6',close:'M6 6l12 12M6 18 18 6',
  quick:'M14 2 3 14h8l-1 8 11-13h-8Z',history:'M6 18.5 2.5 21l.8-6.2A9.5 9.5 0 1 1 6 18.5ZM8 10h8m-8 4h5',
  reply:'M9 5 3 11l6 6m-6-6h10q8 0 8 9',send:'M12 20V4m-7 7 7-7 7 7',
  book:'M6 3h12q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V5q0-2 2-2ZM9 3v18m-7-6h4M2 9h4m6-1h5',
  more:'M4 12h.1M12 12h.1M20 12h.1'
 };
 function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  p.setAttribute('d',paths[name]);if(name==='more')p.setAttribute('stroke-width','4');
  svg.append(p);return svg;
 }
 function tool(b,name,label){
  b.title=label;b.setAttribute('aria-label',label);b.replaceChildren(icon(name),el('span','chat-sr',label));return b;
 }
 const scopeButton=btn('',()=>toggle('scope'),'trade-chat-target');
 const targetText=el('span','');scopeButton.append(targetText,icon('down'));
 const history=tool(btn('',()=>toggle('history'),'trade-chat-action'),'history','최근 대화');
 const quick=tool(btn('',()=>toggle('quick'),'trade-chat-action'),'quick','빠른 말');
 const manage=btn('운영',()=>openAdmin(),'trade-chat-action chat-manage');manage.hidden=true;
 tool(sendButton,'send','보내기');tool(dismiss,'down','키패드 닫기');
 const entry=el('div','chat-entry');
 entry.append(scopeButton,input);bar.replaceChildren(history,quick,entry,sendButton);
 history.setAttribute('aria-pressed','false');
 for(const b of [history,quick])b.querySelector('.chat-sr').className='chat-button-label';
 const panels={},labels={nearby:'주변',hall:'전체'};
 let opened='',editing=false,composing=false,timer=0,moreId='';
 function sheet(name,title,button,cls){
  const panel=el('section','chat-sheet '+cls),head=el('div','trade-chat-log-head');
  panel.id='chat-'+name+'-sheet';panel.setAttribute('aria-label',title);panel.hidden=true;
  button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
  const close=tool(btn('',()=>{if(name==='history')setHistory(false);else show('');button.focus({preventScroll:true});},'chat-dismiss'),'close',title+' 닫기');
  head.append(el('strong','',title),close);panel.append(head);dock.insertBefore(panel,form);
  panels[name]={button,panel,head};return panel;
 }
 const toolbar=sheet('scope','채팅 채널',scopeButton,'trade-chat-toolbar');
 const nearby=btn('주변',()=>choose('nearby'),'trade-chat-channel');
 const hall=btn('전체',()=>choose('hall'),'trade-chat-channel');
 const help=el('p','chat-channel-hint');
 hall.dataset.hall='';toolbar.append(nearby,hall,help);
 help.textContent='전체 채팅은 모든 참여자가 최근 대화에서 볼 수 있어요. 말풍선은 두 채널 모두 주변에만 보여요.';
 const quickPanel=sheet('quick','빠른 말',quick,'trade-chat-quick');
 panels.quick.head.firstChild.after(el('small','','고른 문구는 입력창에 들어가요'));
 const phrases=el('div','chat-phrases');
 for(const phrase of ['바인더 볼 수 있을까요?','어떤 카드 찾으세요?','제 바인더도 열었어요!','감사합니다!']){
  phrases.append(btn(phrase,()=>{
   if(input.value.trim()){msg('작성 중인 글을 먼저 보내거나 지워 주세요.');return;}
   if(!canSend()||busy)return;
   input.value=phrase;show('');refreshControls();
   if(document.documentElement.classList.contains('keyboard-navigation'))sendButton.focus({preventScroll:true});
  },'trade-chat-phrase'));
 }
 quickPanel.append(phrases);
 const logPanel=sheet('history','최근 대화',history,'trade-chat-history');
 const logHead=panels.history.head,logTitle=el('small','chat-log-label');
 const unmute=el('details','trade-chat-muted'),mutedList=el('div','trade-chat-muted-list');
 unmute.append(el('summary','','숨김 0명'),mutedList);
 logHead.firstChild.after(logTitle,unmute,manage);
 const log=el('div','trade-chat-log');log.setAttribute('role','log');log.setAttribute('aria-live','off');logPanel.append(log);
 function msg(value,error=false){
  clearTimeout(timer);note.textContent=value;note.dataset.chatError=String(error);note.hidden=!value;
  if(value)timer=setTimeout(()=>{note.hidden=true;note.textContent='';},error?3600:1950);
 }
 note.hidden=true;note.textContent='';
 // The transcript stays pinned independently of the two temporary tools.
 const stack=el('div','chat-stack');
 dock.insertBefore(stack,form);stack.append(logPanel,toolbar,quickPanel);
 const grip=el('button','chat-grip');grip.type='button';
 grip.setAttribute('aria-controls','show-chat-log');log.id='show-chat-log';
 grip.append(el('span',''));logPanel.prepend(grip);
 let drag=null,requestHeight=0,frame=0,skipClick=false,lo=130,hi=440,rest=180;
 const drafts={nearby:'',hall:''};
 function scheduleLayout(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;layoutSheets();});
 }
 function layoutSheets(){
  const floating=opened?panels[opened].panel:null;
  if(!expanded&&!floating){playfield.style.removeProperty('--chat-lift');return;}
  const typing=$('game').classList.contains('typing');
  const field=playfield.getBoundingClientRect();
  const available=Math.max(0,form.getBoundingClientRect().top-field.top);
  const reserve=typing?12:Math.min(152,available*.35);
  const max=Math.max(94,Math.floor(available-reserve));
  const minLog=expanded?Math.min(118,Math.floor(max*.51)):0;
  if(floating)floating.style.maxHeight=Math.max(45,max-minLog)+'px';
  if(expanded){
   hi=Math.max(64,Math.min(600,max-(floating?.offsetHeight||0)));
   lo=Math.min(144,hi);
   rest=Math.min(hi,Math.max(169,Math.min(206,Math.round(field.height*.29))));
   const value=Math.max(lo,Math.min(hi,requestHeight||rest));
   const atEnd=log.scrollHeight-log.clientHeight-log.scrollTop<32;
   logPanel.classList.toggle('chat-tight',value<192);
   logPanel.style.height=value+'px';
   const large=value>rest+12;
   grip.setAttribute('aria-expanded',String(large));
   grip.title=large?'최근 대화 줄이기':'최근 대화 펼치기';
   grip.setAttribute('aria-label',grip.title);
   if(atEnd)log.scrollTop=log.scrollHeight;
  }
  const lift=stack.offsetHeight;
  playfield.style.setProperty('--chat-lift',lift+'px');
 }
 function setHeight(value){
  requestHeight=Math.min(hi,Math.max(lo,Math.round(value)));
  scheduleLayout();
 }
 grip.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||drag)return;
  skipClick=false;drag={id:e.pointerId,y:e.clientY,h:logPanel.offsetHeight};
  grip.setPointerCapture(e.pointerId);
 });
 grip.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dy=drag.y-e.clientY;
  if(Math.abs(dy)>4)skipClick=true;
  if(skipClick)setHeight(drag.h+dy);
 });
 for(const event of ['lostpointercapture','pointercancel','pointerup'])grip.addEventListener(event,e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(event==='pointerup'&&Math.abs(drag.y-e.clientY)>4){
   skipClick=true;setHeight(drag.h+drag.y-e.clientY);layoutSheets();
  }
  drag=null;
 });
 grip.addEventListener('click',e=>{
  if(skipClick&&e.detail!==0){skipClick=false;return;}
  setHeight(logPanel.offsetHeight>rest+12?rest:hi);
 });
 grip.addEventListener('keydown',e=>{
  if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  setHeight(e.key==='Home'?lo:e.key==='End'?hi:logPanel.offsetHeight+(e.key==='ArrowUp'?52:-52));
 });
 if(typeof ResizeObserver==='function'){
  const sizes=new ResizeObserver(scheduleLayout);sizes.observe(playfield);sizes.observe(form);
 }
 window.addEventListener('resize',scheduleLayout);
 window.visualViewport?.addEventListener('resize',scheduleLayout);
 function clearHistory(){
  historySeq++;rows=[];lastKey='';moreId='';unmute.open=false;log.replaceChildren();
 }
 function setHistory(value){
  if(value===expanded)return;
  expanded=value;logPanel.hidden=!value;
  history.setAttribute('aria-expanded',String(value));history.setAttribute('aria-pressed',String(value));
  clearHistory();
  if(value){msg('');renderLog();void refreshHistory();}
  else drag=null;
  layoutSheets();
 }
 function show(next){
  if(opened===next)return;
  opened=next;
  for(const name of ['scope','quick']){
   const {button,panel}=panels[name];panel.hidden=name!==next;button.setAttribute('aria-expanded',String(name===next));
  }
  if(next){msg('');unmute.open=false;}
  layoutSheets();
 }
 function toggle(name){
  if(name==='history'){show('');setHistory(!expanded);return;}
  if(name==='quick'&&editing)input.blur();
  show(opened===name?'':name);
 }
 function setScope(value){
  scope=value;dock.dataset.channel=scope;
  targetText.textContent=labels[scope];
  scopeButton.setAttribute('aria-label','채팅 채널: '+labels[scope]);
  nearby.setAttribute('aria-pressed',String(scope==='nearby'));
  hall.setAttribute('aria-pressed',String(scope==='hall'));
  input.placeholder=scope==='hall'?'전체에 말 걸기':'말 걸기…';
  const hint=scope==='hall'?'참여자 전체에 메시지 보내기':'가까운 사람에게 메시지 보내기';
  input.setAttribute('aria-label',hint);form.setAttribute('aria-label',hint);logTitle.textContent=labels[scope];
 }
 function choose(next){
  if(busy||!isPlaying())return;
  if(composing)input.blur();
  if(scope!==next){
   // Switching channels must never carry a local draft into the room-wide channel.
   drafts[scope]=input.value;input.value=drafts[next];setScope(next);
   clearHistory();
   if(expanded){renderLog();void refreshHistory();}
  }
  show('');refreshControls();
  if(!editing)scopeButton.focus({preventScroll:true});
 }
 function refreshControls(){
  const active=isPlaying(),ready=active&&canSend()&&!busy;
  scopeButton.disabled=!active||busy;hall.disabled=nearby.disabled=!active||busy;
  quick.disabled=!ready;history.disabled=!active;
  sendButton.disabled=!ready||!input.value.trim();
  for(const n of phrases.children)n.disabled=!ready;
 }
 input.addEventListener('focus',()=>{editing=true;show('');refreshControls();});
 input.addEventListener('blur',()=>{editing=composing=false;refreshControls();});
 input.addEventListener('input',()=>{if(opened)show('');refreshControls();});
 input.addEventListener('compositionstart',()=>{composing=true;refreshControls();});
 input.addEventListener('compositionend',()=>{composing=false;refreshControls();});
 // An IME confirmation key is not a request to send. An explicit tap
 // on the arrow, on the other hand, commits the final syllable first.
 let confirming=false;
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(e.isComposing||composing||e.keyCode===229)){
   confirming=true;setTimeout(()=>{confirming=false;},0);
  }
 });
 sendButton.addEventListener('click',e=>{if(e.detail>0&&composing)input.blur();});
 // Keep keyboard focus stable while selecting the audience or sending.
 dock.addEventListener('mousedown',e=>{
  if(editing&&(scopeButton.contains(e.target)||toolbar.contains(e.target)||grip.contains(e.target)||sendButton.contains(e.target)))e.preventDefault();
 });
 document.addEventListener('pointerdown',e=>{if(opened&&!dock.contains(e.target)&&!e.target.closest('dialog'))show('');},true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&opened&&!document.querySelector('dialog[open]')){
   e.preventDefault();const b=panels[opened].button;show('');b.focus({preventScroll:true});
  }
 });
 async function send(raw){
  const body=clean(raw,60).trim();
  if(!body||composing||confirming||!canSend()||busy||!isPlaying())return;
  if(Date.now()-lastSend<2000){msg('2초에 한 번씩 보낼 수 있어요.');return;}
  const v=epoch,channel=scope;busy=true;refreshControls();
  try{
   if(await sendMessage(body,channel)){
    if(v!==epoch)return;lastSend=Date.now();
    if(input.value===raw)input.value='';
    if(!expanded&&scope===channel)msg(labels[channel]+'에 보냈어요.');
    if(expanded)void refreshHistory();
   }
  }catch(e){
   if(v===epoch){
    msg(err(e,'메시지를 보내지 못했어요. 다시 시도해 주세요.'),true);
   }
  }finally{if(v===epoch){busy=false;refreshControls();}}
 }
 form.addEventListener('submit',event=>{event.preventDefault();void send(input.value);});
 function paintMuted(){const ids=[...muted];unmute.querySelector('summary').textContent='숨김 '+ids.length+'명';mutedList.replaceChildren();for(const id of ids){const b=btn((mutedNames.get(id)||'참가자')+' · 표시',()=>{muted.delete(id);lastKey='';onMuteChange();renderLog();},'trade-chat-mini');mutedList.append(b);}}
 function toggleMute(item){mutedNames.set(item.actor_id,item.author_name);muted.add(item.actor_id);lastKey='';onMuteChange();renderLog();msg('이 참가자의 채팅을 숨겼어요.');}
 function reply(row){
  if(!canSend())return;
  const prefix='@'+row.author_name+' ';
  const body=input.value.startsWith(prefix)?input.value:prefix+input.value;
  if(body.length>input.maxLength){msg('글자 수가 많아 답장할 이름을 넣을 수 없어요.',true);return;}
  input.value=body;show('');refreshControls();input.focus({preventScroll:true});
  input.setSelectionRange(body.length,body.length);msg(scope==='hall'?'모든 참여자에게 보이는 답장이에요.':'주변에 보이는 답장이에요.');
 }
 function renderLog(){
  if(!expanded)return;
  const visible=rows.filter(x=>!muted.has(x.actor_id));
  const speakers=new Map();
  for(const row of visible)if(!speakers.has(row.actor_id))speakers.set(row.actor_id,speaker(row.actor_id));
  const key=JSON.stringify([scope,visible.map(x=>x.id),[...muted],[...reported],moreId,
   [...speakers.values()].map(s=>[s?.look,s?.canView])]);
  if(lastKey===key)return;
  lastKey=key;paintMuted();unmute.hidden=!muted.size;
  const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<32,oldScroll=log.scrollTop;
  const fragment=document.createDocumentFragment();
  if(!visible.length)fragment.append(el('p','trade-chat-empty','최근 대화가 없어요.'));
  for(const row of visible){
   const article=el('article','trade-chat-line'+(row.own?' mine':''));
   const person=speakers.get(row.actor_id),avatar=el('div','chat-avatar');
   avatar.setAttribute('aria-hidden','true');
   if(person){const sprite=el('span','sprite');person.paint(sprite);avatar.append(sprite);}
   else avatar.textContent=Array.from(row.author_name)[0]||'·';
   const content=el('div','chat-message'),head=el('div','trade-chat-line-top');
   head.append(el('strong','',row.own?'나':row.author_name));
   const time=new Date(row.sent_at);
   if(Number.isFinite(time.getTime()))head.append(el('time','',time.toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})));
   content.append(head,el('p','',row.body));
   article.append(avatar,content);
   if(!row.own){
    const controls=el('div','chat-line-tools');
    const answer=tool(btn('',()=>reply(row),'chat-reply'),'reply',row.author_name+' 님에게 공개 답장');
    const more=tool(btn('',()=>{
     const next=moreId!==row.id;
     for(const n of log.querySelectorAll('.trade-chat-line-actions'))n.hidden=true;
     for(const n of log.querySelectorAll('.chat-more'))n.setAttribute('aria-expanded','false');
     moreId=next?row.id:'';actions.hidden=!next;more.setAttribute('aria-expanded',String(next));
     if(next)actions.scrollIntoView({block:'nearest'});
    },'chat-more'),'more',row.author_name+' 님 메시지 더보기');
    more.setAttribute('aria-expanded',String(moreId===row.id));controls.append(answer,more);article.append(controls);
    const actions=el('div','trade-chat-line-actions');actions.hidden=moreId!==row.id;
    const hide=btn('숨기기',()=>{moreId='';toggleMute(row);},'trade-chat-mini');
    const reportButton=btn(reported.has(row.id)?'신고됨':'신고',()=>openReport(row),'trade-chat-mini');
    reportButton.disabled=reported.has(row.id);actions.append(hide,reportButton);
    if(person?.canView){
     const link=btn('',()=>{
      // Check current membership on tap as well as at render time, using actor IDs only.
      if(!speaker(row.actor_id)?.canView){renderLog();msg('지금은 이 바인더를 볼 수 없어요.',true);return;}
      openBinder(row.actor_id);
     },'chat-open-binder');
     link.append(icon('book'),document.createTextNode('바인더 보기'));
     link.setAttribute('aria-label',row.author_name+' 님 바인더 보기');
     article.append(link);
    }
    article.append(actions);
   }
   fragment.append(article);
  }
  log.replaceChildren(fragment);log.scrollTop=atEnd?log.scrollHeight:oldScroll;
 }
 async function refreshHistory(){if(!expanded||!isPlaying()||document.hidden||historyBusy)return;const v=epoch,s=++historySeq,channel=scope;historyBusy=true;try{const d=await rpc('history',{scope:channel});if(v!==epoch||s!==historySeq||channel!==scope||!expanded||!isPlaying())return;rows=(Array.isArray(d?.messages)?d.messages:[]).filter(r=>uid.test(r?.id||'')&&uid.test(r?.actor_id||'')).slice(-25).map(r=>({id:r.id,actor_id:r.actor_id,author_name:clean(r.author_name,40)||'참가자',body:clean(r.body,60),sent_at:r.sent_at,own:r.own===true}));for(const r of rows)mutedNames.set(r.actor_id,r.author_name);renderLog();}catch(e){if(v===epoch&&s===historySeq){rows=[];lastKey='';renderLog();msg(err(e,'대화를 불러오지 못했어요.'),true);}}finally{if(v===epoch){historyBusy=false;if(s!==historySeq&&expanded&&isPlaying())setTimeout(()=>void refreshHistory(),0);}}}
 function paintNotice(){const expires=new Date(currentNotice?.expires_at||0).getTime(),body=expires>Date.now()?clean(currentNotice?.body,120):'';if(lastNotice===body&&notice.hidden===!body)return;lastNotice=body;noticeBody.textContent=body;notice.hidden=!body;}
 async function refreshStatus(){if(!isPlaying()||document.hidden||statusBusy)return;const v=epoch,s=++statusSeq;statusBusy=true;try{const d=await rpc('status');if(v!==epoch||s!==statusSeq||!isPlaying())return;admin=d?.admin===true;manage.hidden=!admin;currentNotice=d?.notice||null;paintNotice();if(!admin&&adminDialog.open)adminDialog.close();}catch(_){if(v===epoch){admin=false;manage.hidden=true;currentNotice=null;paintNotice();if(adminDialog.open)adminDialog.close();}}finally{if(v===epoch)statusBusy=false;}}
 const reportDialog=el('dialog','dialog trade-chat-dialog'),reportTitle=el('h2','','메시지 신고');reportDialog.setAttribute('aria-label','메시지 신고');const reportMessage=el('p','trade-chat-report-body');const reason=el('select');reason.setAttribute('aria-label','신고 이유');for(const [v,l] of Object.entries(reasonLabels)){const o=el('option','',l);o.value=v;reason.append(o);}const reportStatus=el('p','hint'),reportSend=btn('신고 보내기',()=>void report(),'primary');const reportActions=el('div','trade-chat-dialog-actions');reportActions.append(btn('취소',()=>reportDialog.close()),reportSend);reportDialog.append(reportTitle,reportMessage,reason,reportStatus,reportActions);document.body.append(reportDialog);let reportRow=null;
 reportDialog.addEventListener('close',()=>{reportRow=null;reportStatus.textContent='';});function openReport(row){if(!isPlaying()||row.own||reported.has(row.id))return;reportRow=row;reportMessage.textContent=row.author_name+' · '+row.body;reason.value='abuse';reportStatus.textContent='';onModal?.();reportDialog.showModal();}
 async function report(){const row=reportRow,v=epoch;if(!row||reportSend.disabled)return;reportSend.disabled=true;try{await rpc('report',{id:row.id,reason:reason.value});if(v!==epoch)return;reported.add(row.id);if(reportDialog.open)reportDialog.close();lastKey='';renderLog();msg('신고를 접수했어요.');}catch(e){if(v===epoch&&reportDialog.open)reportStatus.textContent=err(e,'신고하지 못했어요.');}finally{reportSend.disabled=false;}}
 const adminDialog=el('dialog','dialog trade-chat-dialog');adminDialog.setAttribute('aria-label','채팅 운영');const ah=el('div','trade-chat-log-head');ah.append(el('h2','','채팅 운영'),btn('닫기',()=>adminDialog.close()));const announcement=el('textarea');announcement.maxLength=120;announcement.rows=3;announcement.placeholder='공지 내용 (최대 120자, 20분간 표시)';announcement.setAttribute('aria-label','공지 내용');const adminStatus=el('p','hint');const adminActions=el('div','trade-chat-dialog-actions');adminActions.append(btn('공지 등록',()=>void postNotice(false),'primary'),btn('공지 내리기',()=>void postNotice(true)));const reportHead=el('div','trade-chat-log-head');reportHead.append(el('h3','','미처리 신고'),btn('새로고침',()=>void getReports()));const reportsBox=el('div','trade-chat-report-list');adminDialog.append(ah,announcement,adminActions,adminStatus,reportHead,reportsBox);document.body.append(adminDialog);
 function openAdmin(){if(!admin||!isPlaying())return;announcement.value=clean(currentNotice?.body,120);adminStatus.textContent='';onModal?.();adminDialog.showModal();void getReports();}
 let adminBusy=false;async function postNotice(clear){if(!admin||adminBusy)return;const body=announcement.value.trim();if(!clear&&!body){adminStatus.textContent='공지 내용을 입력해 주세요.';return;}const v=epoch;adminBusy=true;try{await rpc(clear?'notice-clear':'notice-set',{text:body});if(v!==epoch)return;adminStatus.textContent=clear?'공지를 내렸어요.':'공지를 등록했어요.';if(clear)announcement.value='';currentNotice=clear?null:{body,expires_at:new Date(Date.now()+1200000).toISOString()};paintNotice();void refreshStatus();}catch(e){if(v===epoch)adminStatus.textContent=err(e,'공지를 저장하지 못했어요.');}finally{if(v===epoch)adminBusy=false;}}
 async function getReports(){const v=epoch;try{const d=await rpc('reports');if(v!==epoch||!adminDialog.open||!admin)return;reportsBox.replaceChildren();for(const r of (Array.isArray(d?.reports)?d.reports:[]).slice(0,30)){if(!uid.test(r?.id||''))continue;const row=el('article','trade-chat-line');row.append(el('strong','',clean(r.author_name,40)+' · '+(reasonLabels[r.reason]||'신고')),el('p','',clean(r.body,60)),btn('처리 완료',async()=>{try{await rpc('report-handled',{id:r.id});if(v===epoch)void getReports();}catch(e){if(v===epoch)adminStatus.textContent=err(e,'처리하지 못했어요.');}},'trade-chat-mini'));reportsBox.append(row);}if(!reportsBox.childElementCount)reportsBox.append(el('p','trade-chat-empty','미처리 신고가 없어요.'));}catch(e){if(v===epoch)reportsBox.replaceChildren(el('p','hint',err(e,'신고 목록을 불러오지 못했어요.')));}}
 let nextRosterCheck=0;
 function update(){
  const active=isPlaying(),ready=active&&!!canSend();
  if(active!==wasPlaying||ready!==wasReady){
   const entering=active&&!wasPlaying;
   wasPlaying=active;wasReady=ready;
   refreshControls();if(entering)void refreshStatus();nextRosterCheck=0;
  }
  if(expanded&&active&&performance.now()>=nextRosterCheck){
   nextRosterCheck=performance.now()+100;renderLog();
  }
  paintNotice();
 }
 function reset(){
  epoch++;statusSeq++;show('');setHistory(false);clearHistory();reported.clear();mutedNames.clear();
  requestHeight=0;drafts.nearby=drafts.hall='';
  admin=false;manage.hidden=true;historyBusy=statusBusy=busy=adminBusy=false;
  lastSend=0;currentNotice=null;lastNotice='';notice.hidden=true;noticeBody.textContent='';
  editing=composing=false;msg('');input.value='';
  if(reportDialog.open)reportDialog.close();if(adminDialog.open)adminDialog.close();
  reportsBox.replaceChildren();reportRow=null;
  wasPlaying=wasReady=false;setScope('nearby');refreshControls();
 }
 dock.classList.add('chat-compact');setScope('nearby');refreshControls();
 setInterval(()=>{if(isPlaying()&&!document.hidden&&expanded)void refreshHistory();},5000);
 setInterval(()=>{if(isPlaying()&&!document.hidden)void refreshStatus();},15000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&isPlaying()){void refreshStatus();if(expanded)void refreshHistory();}});
 update();return {update,reset,msg,refreshStatus,scheduleLayout,modalOpen:()=>reportDialog.open||adminDialog.open};
}
window.FUNY_TRADE_CHAT={mount};
})();
