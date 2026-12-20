import { useEffect, useRef, useState } from 'react'

const slides = [
  ['about','Історії, які захоплюють',"Від гучних прем’єр до прихованих перлин — знайди кіно, яке залишиться з тобою."],
  ['friends','Поділися кіно з друзями','Обери фільм і надішли друзям посилання, навіть якщо ви зараз далеко одне від одного.'],
  ['popcorn','Твій вечір починається тут','Обирай, що дивитися сьогодні. А ми допоможемо знайти щось особливе.'],
]
export default function Welcome() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [step, setStep] = useState(0)
  const [art,title,body] = slides[step]
  useEffect(() => {
    const modal = dialog.current
    if (!modal || !matchMedia('(max-width:760px)').matches || location.hash) return
    try { if (localStorage.getItem('astera.welcome')) return } catch { return }
    modal.showModal()
    return () => modal.close()
  }, [])
  function finish() {
    dialog.current?.close()
    try { localStorage.setItem('astera.welcome','1') } catch { return }
  }
  return <dialog className="welcome" ref={dialog} onCancel={finish} aria-labelledby="welcome-title">
    <div>
      <img src={'/astera/'+art+'.webp'} alt=""/>
      <div className="welcome-dots">{slides.map(([key],i) => <span key={key} aria-current={step === i}/>)}</div>
      <h2 id="welcome-title" aria-live="polite">{title}</h2>
      <p>{body}</p>
      <button className="btn" onClick={() => step < 2 ? setStep(step+1) : finish()}>{step < 2 ? 'Далі' : 'Продовжити'}</button>
      {step < 2 && <button className="welcome-skip" onClick={finish}>Пропустити</button>}
    </div>
  </dialog>
}
