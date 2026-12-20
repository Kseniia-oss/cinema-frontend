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
      <select aria-label="Швидкість" value={state.rate} onChange={e => {configure(video,{ playbackRate: Number(e.target.value) })}}>
        {[0.5,0.75,1,1.25,1.5,1.75,2].map(n=><option key={n} value={n}>{n}×</option>)}
      </select>
      <button aria-label="Повноекранний режим" onClick={fullscreen}>⛶</button>
    </div>
  </>
}
