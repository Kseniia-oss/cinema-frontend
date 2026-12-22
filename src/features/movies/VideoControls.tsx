import { useEffect, useState, type RefObject } from 'react'

function configure(video: HTMLVideoElement, changes: Partial<Pick<HTMLVideoElement,'muted'|'controls'|'currentTime'|'playbackRate'>>) {
  Object.assign(video,changes)
}

function clock(seconds: number) {
  const n = Math.max(0,Math.floor(seconds || 0))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2,'0')
}

export default function VideoControls({ media }: { media: RefObject<HTMLVideoElement | null> }) {
  const [video, setVideo] = useState<HTMLVideoElement>()
  const [state, set] = useState({time:0, duration:0, paused:true, muted:false, rate:1})
  const [panel, show] = useState<''|'Налаштування'|'Швидкість'|'Якість'|'Субтитри'>('')
  const [error, report] = useState('')
  useEffect(() => {
    const v = media.current
    if (!v) return
    const sync = () => {
      setVideo(v)
      set({time:v.currentTime, duration:Number.isFinite(v.duration) ? v.duration : 0, paused:v.paused, muted:v.muted, rate:v.playbackRate})
    }
    const events = ['timeupdate','loadedmetadata','durationchange','play','pause','volumechange','ratechange']
    events.forEach(event => v.addEventListener(event,sync))
    const toggle = () => v.paused ? void v.play().catch(() => report('Натисни відтворення ще раз.')) : v.pause()
    v.addEventListener('click',toggle)
    configure(v,{controls:false})
    sync()
    return () => {
      events.forEach(event => v.removeEventListener(event,sync))
      v.removeEventListener('click',toggle)
      configure(v,{controls:true})
    }
  }, [media])
  if (!video) return null
  const play = () => {
    report('')
    if (video.paused) void video.play().catch(() => report('Не вдалося почати перегляд.'))
    else video.pause()
  }
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (video.parentElement?.requestFullscreen) await video.parentElement.requestFullscreen()
      else {
        const native = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }
        if (native.webkitEnterFullscreen) native.webkitEnterFullscreen()
        else report('Повноекранний режим недоступний.')
      }
    } catch { report('Браузер не дозволив повноекранний режим.') }
  }
  const tracks = Array.from(video.textTracks).filter(t => t.kind === 'captions' || t.kind === 'subtitles')
  const quality = video.videoHeight ? video.videoHeight+'p' : 'Авто'
  const captions = (index: number) => {
    tracks.forEach((track,i) => { track.mode = i === index ? 'showing' : 'disabled' })
    show('')
  }
  const picture = async () => {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture()
      else await video.requestPictureInPicture()
      show('')
    } catch { report('Режим «Картинка в картинці» недоступний.') }
  }
  return <>
    {state.paused && <button className="video-start" aria-label="Продовжити перегляд" onClick={play}>▶</button>}
    {error && <span role="alert">{error}</span>}
    <div className="video-controls">
      <input aria-label="Позиція перегляду" type="range" min={0} step={0.1} max={state.duration} value={state.time}
        style={{background:'linear-gradient(90deg,#c52bba '+100*state.time/(state.duration || 1)+'%,#fff7 0)'}}
        onChange={e => { configure(video,{ currentTime: Number(e.target.value) }) }}/>
      <button aria-label="Назад на 10 секунд" onClick={() => { configure(video,{ currentTime: Math.max(0,state.time-10) }) }}>↶</button>
      <button aria-label={state.paused?'Відтворити':'Пауза'} onClick={play}>{state.paused?'▶':'Ⅱ'}</button>
      <button aria-label="Вперед на 10 секунд" onClick={() => { configure(video,{ currentTime: Math.min(state.duration,state.time+10) }) }}>↷</button>
      <button aria-label={state.muted?'Увімкнути звук':'Вимкнути звук'} onClick={() => { configure(video,{ muted: !video.muted }) }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 9h4l6-5v16l-6-5H3Z"/><path d={state.muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14'}/></svg>
      </button>
      <span>{clock(state.time)} / {clock(state.duration)}</span>
      <div className="player-menu" onKeyDown={e => { if(e.key==='Escape') show('') }}
        onBlur={e => { if(!e.currentTarget.contains(e.relatedTarget)) show('') }}>
        <button aria-label="Налаштування" aria-expanded={!!panel} onClick={() => show(panel?'':'Налаштування')}>
          <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none"><circle cx="12" cy="12" r="3.5"/><path d="M10 2h4l.8 2.6 2 .9 2.6-.9 2 3.5-1.9 2v3.8l1.9 2-2 3.5-2.6-.9-2 .9L14 22h-4l-.8-2.6-2-.9-2.6.9-2-3.5 1.9-2v-3.8l-1.9-2 2-3.5 2.6.9 2-.9Z"/></svg>
        </button>
        {panel && <div className="player-popup" data-panel={panel} role="group" aria-label={panel}>
          {panel!=='Налаштування' && <button onClick={()=>show('Налаштування')}>‹ {panel}</button>}
          {panel==='Налаштування' && <>
            <button onClick={()=>show('Якість')}>Якість <b>{quality} ›</b></button>
            <button onClick={()=>show('Швидкість')}>Швидкість <b>{state.rate}× ›</b></button>
            <button onClick={()=>show('Субтитри')}>Субтитри <b>{tracks.find(t=>t.mode==='showing')?.language || 'Вимк.'} ›</b></button>
          </>}
          {panel==='Швидкість' && [0.5,0.75,1,1.25,1.5,2].map(n=><button key={n} aria-pressed={state.rate===n} onClick={()=>{configure(video,{playbackRate:n});show('')}}>{n+'×'}</button>)}
          {panel==='Якість' && <button aria-pressed="true" onClick={()=>show('')}>Оригінал · {quality}</button>}
          {panel==='Субтитри' && (tracks.length ? <>
            <button aria-pressed={!tracks.some(t=>t.mode==='showing')} onClick={()=>captions(-1)}>Вимкнено</button>
            {tracks.map((t,i)=><button key={i} aria-pressed={t.mode==='showing'} onClick={()=>captions(i)}>{t.label||t.language||'Доріжка '+(i+1)}</button>)}
          </> : <p>Для цього відео немає субтитрів.</p>)}
        </div>}
      </div>
      {document.pictureInPictureEnabled && <button className="pip" aria-label="Картинка в картинці" onClick={picture}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="4" width="20" height="16" rx="3"/><rect x="11" y="11" width="8" height="6" rx="1"/></svg>
      </button>}
      <button aria-label="Повноекранний режим" onClick={fullscreen}>⛶</button>
    </div>
  </>
}
