const clock=seconds=>{
 if(!Number.isFinite(seconds))return '–:––';
 const elapsed=Math.max(0,Math.floor(seconds));
 const minutes=Math.floor(elapsed/60);
 return minutes+':'+String(elapsed%60).padStart(2,'0');
};

export function wireAudioProgress(media,controls,signal,reportError){
 const play=controls.querySelector('[data-audio-toggle]');
 const seek=controls.querySelector('[data-audio-seek]');
 const times=controls.querySelector('[data-audio-time]');
 const fill=controls.querySelector('[data-audio-fill]');
 function update(){
  const known=Number.isFinite(media.duration)&&media.duration>0;
  const position=known?Math.min(media.duration,media.currentTime):0;
  seek.disabled=!known;seek.max=known?String(media.duration):'1';
  seek.value=String(position);
  seek.setAttribute('aria-valuetext',known?clock(position)+' of '+clock(media.duration):'Duration unavailable');
  fill.style.transform=`scaleX(${known?position/media.duration:0})`;
  times.value=clock(media.currentTime)+' / '+clock(media.duration);
  play.disabled=!media.hasAttribute('src');
  play.textContent=media.paused||media.ended?'Play':'Pause';
 }
 for(const event of ['loadedmetadata','durationchange','timeupdate','seeking','seeked','play','pause','ended','emptied','waiting','playing'])
  media.addEventListener(event,update,{signal});
 seek.addEventListener('input',()=>{if(!seek.disabled)media.currentTime=Number(seek.value);},{signal});
 play.addEventListener('click',()=>{
  if(media.paused||media.ended)void media.play().catch(error=>{if(!signal.aborted)reportError(error);});
  else media.pause();
 },{signal});
 update();
 return update;
}
