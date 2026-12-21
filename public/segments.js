// Short clips contain the same eased camera path in each direction. Native
// playback keeps image decoding, frame scheduling and interpolation off the UI thread.
const segments=(()=>{
  let efficient=false, fast=false, buffered=null, active=null;
  const connection=navigator.connection;
  const touch=matchMedia('(pointer: coarse)');
  const save=()=>connection?.saveData||/2g|3g/.test(connection?.effectiveType);
  const capable=document.createElement('video').canPlayType('video/mp4; codecs="av01.0.09M.08"');
  if(capable&&navigator.mediaCapabilities){
    navigator.mediaCapabilities.decodingInfo({type:'file',video:{
      contentType:'video/mp4; codecs="av01.0.09M.08"',width:1920,height:1080,
      framerate:60,bitrate:18000000
    }}).then(c=>{efficient=c.supported&&c.smooth&&c.powerEfficient}).catch(()=>{});
  }
  // Use the extra temporal samples only on high-refresh displays with
  // hardware AV1 decoding. The 120 Hz exports run on a doubled 60 Hz clock.
  let previous=0,count=0;
  function sample(now){
    if(previous&&now-previous<10)count++;
    previous=now;
    if(count>=6){fast=true;return}
    if(now<1800)requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);

  function discard(node){
    if(!node)return;
    node.pause();
    node.removeAttribute('src');node.load();node.remove();
  }
  function source(index,reverse){
    const useAv1=efficient&&!touch.matches;
    const rate=useAv1&&fast&&index<7&&!save()?120:60;
    const name=(useAv1?'a':'x')+index+'-'+rate+(reverse?'-back':'');
    return {name,rate};
  }
  function open(index,reverse){
    const key=index+':'+reverse;
    if(buffered?.key===key)return buffered;
    discard(buffered?.node);
    const {name,rate}=source(index,reverse);
    const node=document.createElement('video');
    node.muted=true;node.defaultMuted=true;node.playsInline=true;node.hidden=true;
    node.setAttribute('aria-hidden','true');node.disablePictureInPicture=true;
    node.preload='auto';node.src='media/'+name+'.mp4'+(name.startsWith('x')?'?v=2':'');
    main.insertBefore(node,canvas);
    buffered={node,rate,key};
    return buffered;
  }
  function prime(index,reverse){
    if(save()||document.hidden||reduced.matches||index<0||index>=scenic.length-1)return;
    if(index>=7&&camera)return;
    open(index,reverse);
  }
  function warmFrom(position){
    const index=scenic.findIndex(point=>point>position+.1)-1;
    if(!active)prime(index,false);
  }
  function isBuffered(node){
    const ranges=node.buffered;
    for(let i=0;i<ranges.length;i++){
      if(ranges.start(i)<=node.currentTime+.05&&ranges.end(i)>=node.duration-.05)return true;
    }
    return false;
  }
  function canPrepareFlight(){
    return !active||isBuffered(active.node);
  }
  function stop(){
    if(active){
      const {node}=active;
      active=null;
      if(node.hidden)discard(node);
      else node.pause();
    }
  }
  function hide(except){
    for(const node of main.querySelectorAll('video')){
      if(node!==v&&node!==except){
        node.hidden=true;
        if(node!==buffered?.node&&node!==active?.node)discard(node);
      }
    }
  }
  function start(move){
    const reverse=move.to<move.from;
    const i=scenic.indexOf(move.to)-(reverse?0:1);
    if(i<0||i>=scenic.length-1||move.from<scenic[i]||move.from>scenic[i+1])return;
    if(i>=7&&camera&&!reduced.matches)return;
    const first=scenic[i+(reverse?1:0)],last=move.to;
    const clip=open(i,reverse);
    buffered=null;active=clip;
    const {node,rate}=clip;
    const progress=(move.from-first)/(last-first);
    const ramp=.17, edge=Math.min(progress,1-progress)*(1-ramp);
    const part=edge<ramp/2?Math.sqrt(2*ramp*edge):edge+ramp/2;
    const offset=progress<.5?part:1-part;
    const failed=()=>{
      if(active!==clip)return;
      if(rate===120||efficient)efficient=false;
      stop();move.clip=null;move.from=current;move.elapsed=0;
      move.duration=620+Math.abs(move.to-current)*5.7;
      wake();
    };
    move.clip={node,first,i,reverse,failed,started:performance.now()};
    node.onerror=failed;
    if(offset>0)node.currentTime=offset*(.62+Math.abs(last-first)*.0057)*rate/60;
    node.playbackRate=rate/60;
    node.play().catch(failed);
  }
  function progress(move){
    const clip=move.clip,{node,first,i,reverse}=clip;
    if(node.ended){displayed=move.to;return 1}
    if(node.seeking||node.readyState<2||!Number.isFinite(node.duration)){
      if(performance.now()-clip.started>6000)clip.failed();
      return null;
    }
    if(node.hidden)view(node);
    const u=Math.min(1,node.currentTime/(node.duration-1/60));
    // Look ahead once the current request has enough data to finish the shot.
    // Early on constrained connections, use the remaining bandwidth for this clip.
    const remaining=node.duration-node.currentTime;
    const throughEnd=isBuffered(node);
    if(!clip.next&&(throughEnd||remaining<.20)&&(pending||(!reverse&&i<6))){
      clip.next=true;
      prime(i+(reverse?-1:1),reverse);
    }
    const r=.17,k=Math.min(u,1-u);
    const ramp=(k<r?k*k/(2*r):k-r/2)/(1-r);
    current=first+(move.to-first)*(u<.5?ramp:1-ramp);
    displayed=Math.round(current);
    return u;
  }
  function warmPoolFallback(){
    if(!camera&&!buffered)prime(7,false);
  }
  return {start,progress,stop,hide,warmFrom,warmPoolFallback,canPrepareFlight};
})();
