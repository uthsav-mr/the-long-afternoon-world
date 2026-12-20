(() => {
  'use strict';

  let context, master, air, pink, white, falls, canopy, bank, birds;
  const levels={birds: .58, water: .26, breeze: .49, steps: .37, music: .3};
  let music, musicFadesAt=0;
  let muted = true;
  let nextStep = 0, nextMix = 0;
  let foot = 1;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);

  function gain(level, output) {
    const node = context.createGain();
    node.gain.value = level;
    node.connect(output);
    return node;
  }

  function stereo(pan, output) {
    if (!context.createStereoPanner) return gain(1, output);
    const node = context.createStereoPanner();
    node.pan.value = pan;
    node.connect(output);
    return node;
  }

  function filter(type, hz, output) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = 0.65;
    node.connect(output);
    return node;
  }

  // Reuse a single bank of noise at independent offsets and speeds.
  function makeNoise() {
    const rate = context.sampleRate;
    const length = Math.floor(rate * 8.3);
    const overlap = Math.floor(rate * 0.18);
    pink = context.createBuffer(1, length, rate);
    white = context.createBuffer(1, length, rate);
    const leaves = pink.getChannelData(0);
    const spray = white.getChannelData(0);
    let low = 0, mid = 0, high = 0;
    for (let i = 0; i < length + overlap; i++) {
      const raw = rand(-1, 1);
      low = 0.99765 * low + raw * 0.099;
      mid = 0.963 * mid + raw * 0.296;
      high = 0.57 * high + raw * 1.053;
      const sample = 0.14 * (low + mid + high + raw * 0.185);
      if (i < length) {
        leaves[i] = sample;
        spray[i] = raw;
      } else {
        const j = i - length;
        const mix = j / overlap;
        leaves[j] = mix * leaves[j] + (1 - mix) * sample;
        spray[j] = mix * spray[j] + (1 - mix) * raw;
      }
    }
  }

  function layer(buffer, speed, pan, low, high, volume, destination) {
    const source = context.createBufferSource();
    const level = gain(volume, stereo(pan, destination));
    const cutoff = filter('lowpass', high, level);
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = speed;
    source.connect(filter('highpass', low, cutoff));
    source.start(0, rand(0, buffer.duration));
    return { volume: level.gain, cutoff: cutoff.frequency };
  }

  // A short, damped return from the trees around the garden.
  function createSpace() {
    air = gain(1, master);
    for (const side of [-1, 1]) {
      const echo = context.createDelay(0.2);
      echo.delayTime.value = side < 0 ? 0.087 : 0.137;
      air.connect(echo);
      const tail = filter('lowpass', 2850, gain(0.13, stereo(side * 0.65, master)));
      echo.connect(tail);
      tail.connect(gain(0.22, echo));
    }
  }

  // Fold the head of the recording over the end to avoid a hard loop point.
  async function field(key, destination, low, high) {
    const bytes=Uint8Array.from(atob(NATURE[key]),ch=>ch.charCodeAt(0));
    const recording=await context.decodeAudioData(bytes.buffer);
    const overlap=Math.round(recording.sampleRate*2.6);
    const count=recording.length-overlap;
    const loop=context.createBuffer(recording.numberOfChannels,count,recording.sampleRate);
    for(let c=0;c<loop.numberOfChannels;c++){
      const raw=recording.getChannelData(c),samples=loop.getChannelData(c);
      samples.set(raw.subarray(overlap));
      for(let i=0;i<overlap;i++){
        const a=Math.PI*i*.5/overlap;
        samples[count-overlap+i]=samples[count-overlap+i]*Math.cos(a)+raw[i]*Math.sin(a);
      }
      if(key==='water')for(let i=0;i<count;i++)samples[i]=.052*Math.tanh(samples[i]/.052);
    }
    const source=context.createBufferSource();
    source.buffer=loop;
    source.loop=true;
    const fadeIn=gain(0,destination);
    source.connect(filter('highpass',low,filter('lowpass',high,fadeIn)));
    fadeIn.gain.setTargetAtTime(1,context.currentTime,.97);
    source.start();
  }

  // The master is already joined at a quiet point. Keep the complete 120 s
  // period, including the attack across the downbeat, on the audio clock.
  async function willowLight() {
    if(!window.SCORE)return;
    const data=await (await fetch('data:audio/mpeg;base64,'+window.SCORE)).arrayBuffer();
    const source=context.createBufferSource();
    source.buffer=await context.decodeAudioData(data);
    source.loop=true;
    source.loopStart=0;
    source.loopEnd=Math.min(120,source.buffer.duration);
    source.connect(music);
    source.start();
  }

  function fade() {
    master.gain.setTargetAtTime(muted || document.hidden ? 0 : 0.85, context.currentTime, 0.09);
  }

  function start() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      master = gain(0, context.destination);
      createSpace();
      makeNoise();
      canopy = [-1,1].map(side=>layer(pink,.92+side*.04,side*.74,140,1050,.003,master));
      birds=gain(0,master);
      bank=gain(0,master);
      music=gain(0,master);
      willowLight().catch(()=>console.warn('Willow Light could not be decoded. Garden sounds remain available.'));
      field('birds',birds,335,5800);
      field('water',bank,110,2500);
      const waterfallPosition=stereo(0,master);
      const water=gain(0,waterfallPosition);
      layer(pink,.72,0,156,980,.038,water);
      falls={pan:waterfallPosition.pan,volume:water.gain};
      document.addEventListener('visibilitychange', fade);
    }
    muted = false;
    if (context.state === 'suspended' || context.state === 'interrupted') context.resume().catch(() => {});
    fade();
  }

  function mute(value) {
    if (!value) return start();
    muted = true;
    if (context) fade();
  }

  function envelope(output, time, peak, attack, duration, sustain = 0) {
    const level = gain(0, output);
    level.gain.setValueAtTime(0, time);
    level.gain.linearRampToValueAtTime(peak, time + attack);
    if (sustain) level.gain.linearRampToValueAtTime(peak * 0.65, time + duration * sustain);
    level.gain.exponentialRampToValueAtTime(0.00001, time + duration);
    return level;
  }

  function tone(output, time, frequencies, peak, attack, duration, sustain = 0) {
    const source = context.createOscillator();
    source.frequency.setValueAtTime(frequencies[0], time);
    for (let i = 1; i < frequencies.length; i++) {
      const at = time + duration * i / (frequencies.length - 1);
      source.frequency.exponentialRampToValueAtTime(frequencies[i], at);
    }
    source.connect(envelope(output, time, peak, attack, duration, sustain));
    source.start(time);
    source.stop(time + duration);
  }

  function rustle(output, time, buffer, hz, peak, attack, duration) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(filter('bandpass', hz, envelope(output, time, peak, attack, duration)));
    source.start(time, rand(0, buffer.duration - duration), duration);
  }

  function update({fall=0, shore=0, wind=.4, steps=0, night=0, pan=0}={}) {
    if(!context||muted||document.hidden)return;
    const t=context.currentTime;
    if(t<nextMix)return;
    nextMix=t+.06;
    const bells=t<musicFadesAt;
    music.gain.setTargetAtTime(levels.music*(bells?.15:.35),t,bells?.18:.84);
    falls.volume.setTargetAtTime(levels.water*fall*fall,t,.67);
    if(falls.pan)falls.pan.setTargetAtTime(pan*.58,t,.45);
    bank.gain.setTargetAtTime(levels.water*shore*.79,t,1.1);
    const pause=.76+.22*Math.sin(t*.124)+.14*Math.sin(t*.211);
    birds.gain.setTargetAtTime(levels.birds*2.23*pause*(1-.4*night-.19*shore),t,1.3);
    canopy.forEach(({volume,cutoff},i)=>{
      volume.setTargetAtTime(levels.breeze*(.006+.039*wind),t,.68);
      cutoff.setTargetAtTime(640+730*wind,t,.6);
    });
    if (t >= nextStep && steps > 0.16) {
      foot *= -1;
      const output = stereo(foot * 0.18, master);
      rustle(output, t, pink, rand(105, 165), 0.38 * steps * levels.steps, 0.025, 0.24);
      rustle(output, t + 0.04, pink, rand(890, 1760), 0.135 * steps * levels.steps, 0.05, 0.29);
      nextStep = t + 0.65 - steps * 0.19 + rand(-0.018, 0.018);
    }
  }

  function chime(index) {
    if (!context || muted) return;
    musicFadesAt=context.currentTime+3.2;
    const pitch = [523.25, 587.33, 659.26, 784, 880, 1046.5][index] || 523.25;
    const t = context.currentTime;
    const output = stereo(rand(-0.23, 0.23), air);
    rustle(output, t, pink, 1700, 0.085, 0.005, 0.1);
    tone(output, t, [pitch], 0.085, 0.009, 4.3);
    tone(output, t, [pitch + 1.3], 0.022, 0.014, 3.7);
    tone(output, t, [pitch * 2.013], 0.026, 0.007, 2.6);
    tone(output, t, [pitch * 3.96], 0.012, 0.005, 0.97);
  }

  function splash(level = 1) {
    level *= levels.water;
    if (!context || muted) return;
    const t = context.currentTime;
    {
      const output = stereo((0.6 - level) * 0.55, air);
      const at = t;
      rustle(output, at, pink, 390, 0.52 * level, 0.008, 0.4);
      rustle(output, at, white, 2550, 0.28 * level, 0.012, 0.37);
      for (let i = 0; i < 8; i++) {
        const pitch = rand(280, 1260);
        tone(output, at + rand(0, 0.21), [pitch, pitch * 1.8, pitch * 2], 0.034 * level, 0.004, 0.12);
      }
    }
  }

  let nextCue=0
  function cue(type, strength=1) {
    if(!context||muted||context.currentTime<nextCue)return
    const t=context.currentTime,level=Math.min(strength,1)
    nextCue=t+.095
    if(type==='rose'||type==='fur'){
      const leaves=type==='rose'
      const out=stereo(rand(-.24,.24),master)
      rustle(out,t,pink,leaves?1550:560,(leaves?.13:.075)*level,.04,leaves?.62:.33)
      if(leaves)rustle(out,t+.12,pink,3400,.075*level,.08,.46)
    }else if(type==='cat'){
      for(let i=0;i<21;i++)tone(master,t+i*.043,[93,82],.025,.016,.064)
    }else if(type==='pour'||type==='sip'){
      rustle(master,t,pink,850,.075,.03,.31)
      for(let j=0;j<5;j++){
        const hz=rand(245,500)+level*325
        tone(master,t+j*.041,[hz,hz*1.32],.013,.012,.071)
      }
    }else if(type==='bite'){
      for(let i=0;i<6;i++)rustle(master,t+i*.025,white,rand(630,3500),.03,.007,.08)
    }else{
      const hz=type==='catch'?880:type==='pack'?310:610
      tone(air,t,[hz,hz*.997],.043,.009,.46)
      tone(air,t+.043,[hz*1.5],.021,.014,.52)
    }
  }
  window.gardenSound = { levels, start, mute, update, chime, splash, cue };
})();
