
/* Locally synthesized ambient sound. No recordings, services or network. */
const NIGHT_AUDIO=(()=>{
  let context=null,master=null,nodes=[],enabled=false,kind='wind',volume=.25,fade=1,media=null;
  const levels={wind:.13,forest:.11,ocean:.17,rain:.17,fire:.12,space:.08};
  function stopNodes(){nodes.forEach(n=>{try{n.stop?.();n.disconnect();}catch{}});nodes=[];}
  function gain(){if(master&&context)master.gain.setTargetAtTime(enabled?volume*fade:0,context.currentTime,.45);if(media){media.muted=!enabled;media.volume=Math.max(0,Math.min(1,volume*fade));}}
  function noise(){const buffer=context.createBuffer(1,context.sampleRate*8,context.sampleRate),d=buffer.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*4;}const source=context.createBufferSource();source.buffer=buffer;source.loop=true;return source;}
  function build(){stopNodes();if(!context||!enabled||media)return;const source=noise(),filter=context.createBiquadFilter(),level=context.createGain();filter.type='lowpass';filter.frequency.value=kind==='rain'?2600:kind==='forest'?1800:kind==='fire'?1100:450;level.gain.value=levels[kind]||.13;source.connect(filter);filter.connect(level);level.connect(master);source.start();nodes.push(source,filter,level);
    const wave=context.createOscillator(),depth=context.createGain();wave.frequency.value=kind==='ocean'?.075:kind==='fire'?.6:.12;depth.gain.value=(levels[kind]||.13)*.35;wave.connect(depth);depth.connect(level.gain);wave.start();nodes.push(wave,depth);
    if(kind==='space'){for(const f of [110,164.81,220]){const o=context.createOscillator(),a=context.createGain();o.frequency.value=f;a.gain.value=.009;o.connect(a);a.connect(master);o.start();nodes.push(o,a);}}
  }
  async function toggle(on){enabled=!!on;if(enabled&&!media){try{context=context||new(window.AudioContext||window.webkitAudioContext)();if(!master){master=context.createGain();master.gain.value=0;master.connect(context.destination);}await context.resume();build();}catch{enabled=false;}}if(!enabled)stopNodes();gain();return enabled;}
  function setScene(value,video=null){kind=value;media=video;if(!enabled){gain();return;}if(media){stopNodes();gain();}else if(context){build();gain();}else toggle(true);}
  function setVolume(v){volume=v/100;gain();}function setFade(v){if(v===fade)return;fade=v;gain();}
  function stop(){enabled=false;stopNodes();gain();media=null;if(context?.state==='running')context.suspend().catch(()=>{});}
  return{toggle,setScene,setVolume,setFade,stop,isEnabled:()=>enabled};
})();

export { NIGHT_AUDIO };
