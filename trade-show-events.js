/* Beta-only photo wall and event counter. Render only the visitor's own atlas, never a map screenshot. */
(() => {
  'use strict';
  // Supply an event ID only after enabling and checking a public Garapon event.
  // Even with a configured ID, never join automatically or rely on tester privileges.
  const GARAPON_EVENT_ID='';
  const $=id=>document.getElementById(id);
  const element=(tag,cls,label)=>{
    const node=document.createElement(tag);node.className=cls;
    if(label!==undefined)node.textContent=label;
    if(tag==='button')node.type='button';
    return node;
  };
  let revision=0,previewUrl='';
  function reset(){
    revision++;
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    previewUrl='';
  }
  const valid=token=>revision===token&&$('booth-dialog').open;
  async function image(url){
    const img=new Image();img.src=url;
    await img.decode();return img;
  }
  function renderCard(avatar,banner,nickname,story){
    const canvas=document.createElement('canvas'),w=1080,h=story?1920:1350;
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#251358';ctx.fillRect(0,0,w,h);
    const rect=(x,y,width,height,r,fill,stroke='',widthPx=4)=>{
      const d=ctx;d.beginPath();d.moveTo(x+r,y);d.arcTo(x+width,y,x+width,y+height,r);
      d.arcTo(x+width,y+height,x,y+height,r);d.arcTo(x,y+height,x,y,r);d.arcTo(x,y,x+width,y,r);
      d.closePath();d.fillStyle=fill;d.fill();if(stroke){d.strokeStyle=stroke;d.lineWidth=widthPx;d.stroke()}
    };
    rect(32,32,w-64,h-64,45,'#251358','#c3b0fb',5);
    rect(55,55,w-110,h-110,27,'#251358','#7752c4',3);
    const bh=story?460:340, bw=bh*banner.naturalWidth/banner.naturalHeight;
    ctx.drawImage(banner,(w-bw)/2,story?157:85,bw,bh);
    const cy=story?1050:747;
    function disc(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
    function star(x,y,r,c){
      ctx.save();ctx.translate(x,y);ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(0,-r);
      for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])ctx.quadraticCurveTo(0,0,a*r,b*r);
      ctx.fill();ctx.restore();
    }
    ctx.save();ctx.translate(540,cy);ctx.scale(story?1:.79,story?1:.79);
    disc(0,0,435,'#39216f');disc(0,0,372,'#573498');disc(0,0,304,'#8764d5');
    for(const k of [-1,1]){
      ctx.save();ctx.translate(290*k,22);ctx.rotate(.28*k);
      rect(-106,-155,212,310,20,k===-1?'#61c8c9':'#f087b5','#fff8ea',10);
      rect(-90,-139,180,278,12,'transparent','#fff9ee',3);
      star(0,0,80,'#fff5cb');ctx.restore();
    }
    star(-390,-186,75,'#fff2b5');star(346,-247,52,'#91ffdc');star(427,160,26,'#f1add7');
    ctx.fillStyle='#2b175477';ctx.beginPath();ctx.ellipse(0,267,195,36,0,0,Math.PI*2);ctx.fill();
    const tile=avatar.naturalWidth/3;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(avatar,tile,0,tile,tile,-333,-354,666,666);
    ctx.restore();
    ctx.textAlign='center';ctx.textBaseline='middle';
    const lineY=story?1563:1147;
    if(nickname){
      rect(122,lineY-53,836,106,53,'#92f5db');
      ctx.font='bold 52px system-ui, sans-serif';ctx.fillStyle='#23163f';
      ctx.fillText(nickname,540,lineY,746);
    }
    ctx.font='bold 32px system-ui, sans-serif';ctx.fillStyle='#f4eaff';
    ctx.fillText('FUNY PIN    •    I WAS HERE',540,lineY+(nickname?102:12));
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG')),'image/png'));
  }
  function photo(me,getAtlas){
    reset();const token=revision,host=$('booth-content');
    const group=element('div','show-wall'),bar=element('div','show-formats');
    const story=element('button','','스토리 9:16'),feed=element('button','','피드 4:5');
    bar.append(story,feed);
    const picture=element('img','show-picture');picture.alt='내 아바타로 만든 퍼니카드쇼 참석 이미지';picture.hidden=true;
    const check=element('input','');check.type='checkbox';check.checked=false;
    const name=element('label','show-nickname');name.append(check,document.createTextNode('내 닉네임 표시'));name.hidden=!me?.name;
    const actions=element('div','show-photo-actions'),save=element('a','show-button','이미지 저장'),share=element('button','show-button','공유하기');
    const hint=element('p','hint','이미지를 만들고 있어요.');hint.setAttribute('role','status');
    actions.append(save,share);actions.hidden=true;
    group.append(bar,picture,name,actions,hint);host.replaceChildren(group);
    let vertical=true,renderId=0,photoFile;
    const assets=Promise.all([getAtlas().then(image),image('./trade-realtime-funnycardshow.webp?v=20261230-products10')]);
    async function refresh(){
      const id=++renderId;
      story.setAttribute('aria-pressed',String(vertical));feed.setAttribute('aria-pressed',String(!vertical));
      actions.hidden=true;picture.hidden=true;photoFile=null;hint.textContent='이미지를 만들고 있어요.';
      try{
        const [avatar,banner]=await assets;
        if(!valid(token)||renderId!==id)return;
        const blob=await renderCard(avatar,banner,check.checked?me.name:'',vertical);
        if(!valid(token)||renderId!==id)return;
        if(previewUrl)URL.revokeObjectURL(previewUrl);
        previewUrl=URL.createObjectURL(blob);picture.src=previewUrl;
        const fileName='FUNY-CARD-SHOW-'+(vertical?'story':'feed')+'.png';
        save.href=previewUrl;save.download=fileName;
        try{photoFile=new File([blob],fileName,{type:'image/png'});
          share.hidden=!(navigator.share&&navigator.canShare?.({files:[photoFile]}));
        }catch{share.hidden=true;}
        picture.hidden=false;actions.hidden=false;
        hint.textContent='내 아바타만 담겨요. 저장이 안 되면 이미지를 길게 눌러 주세요.';
      }catch{if(valid(token)&&renderId===id)hint.textContent='이미지를 만들지 못했어요. 창을 닫고 다시 시도해 주세요.';}
    }
    story.onclick=()=>{if(!vertical){vertical=true;void refresh()}};
    feed.onclick=()=>{if(vertical){vertical=false;void refresh()}};
    check.onchange=refresh;
    share.onclick=async()=>{
      if(!photoFile||!valid(token))return;
      try{await navigator.share({files:[photoFile]});}
      catch(e){if(valid(token)&&e.name!=='AbortError')hint.textContent='이미지를 저장한 뒤 인스타그램에서 올려 주세요.';}
    };
    void refresh();
  }
  async function garapon(client){
    reset();const token=revision,host=$('booth-content');
    const empty=element('div','show-event');
    empty.append(element('strong','','이벤트 준비 중'),element('p','hint','이벤트가 열리면 여기서 갸라폰에 참여할 수 있어요.'));
    host.replaceChildren(empty);
    if(!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(GARAPON_EVENT_ID))return;
    try{
      const {data,error}=await client.rpc('garapon_get_event_state',{p_event_id:GARAPON_EVENT_ID});
      if(!valid(token)||error||!data?.ok||data.event?.status!=='active'||data.is_tester)return;
      const visit=element('a','show-button','이벤트 보러 가기');
      visit.href='/garapon-event-test.html?event='+encodeURIComponent(GARAPON_EVENT_ID);
      visit.target='_blank';visit.rel='noopener noreferrer';
      empty.replaceChildren(element('strong','',data.event.title||'갸라폰 이벤트'),visit);
    }catch{/* Keep the counter in its unavailable state. */}
  }
  window.FUNY_SHOW_EVENTS={photo,garapon,reset};
})();
