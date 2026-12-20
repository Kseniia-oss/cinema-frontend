import { Link } from 'react-router'

export default function InfoPage({ partners = false }: { partners?: boolean }) {
  const links = partners ? [
    ['/catalog', 'Каталог фільмів', 'Переглянь, як на сайті представлено фільми, трейлери та інформацію про авторів.'],
    ['/actors', 'Актори', 'Знайди сторінки учасників і фільми з їхньою участю.'],
    ['/support', 'Зв’язатися з командою', 'Надішли пропозицію та посилання на матеріали через підтримку.'],
  ] : [
    ['/catalog', 'Контент без зайвих пошуків', 'Обирай кіно за жанром, роком виходу, рейтингом і тарифом.'],
    ['/favorites', 'Усе улюблене під рукою', 'Додавай фільми в обране, щоб повернутися до них пізніше.'],
    ['/together', 'Поділися фільмом', 'Надішли друзям посилання на фільм, який хочеш обговорити.'],
  ]
  return <section className="info-page">
    <div className={'info-banner' + (partners ? ' partners' : '')}>
      <h1>{partners ? 'Маєш власне шоу чи подкаст?' : 'Про ASTERA'}</h1>
      <p>{partners ? 'Приєднуйся до стримінгової платформи ASTERA, щоб знайти нових глядачів та слухачів!' : 'ASTERA — онлайн-кінотеатр, де ти можеш знайти фільм на вечір, зібрати свою добірку й продовжити перегляд із місця зупинки.'}</p>
      <Link className="btn" to={partners ? '/support' : '/catalog'}>{partners ? 'Стати партнером' : 'До каталогу'}</Link>
    </div>
    <h2>{partners ? 'Співпраця з ASTERA' : 'Що доступно на ASTERA?'}</h2>
    <div className="info-tiles">{links.map(([path,title,body]) => <Link key={path} to={path}><h3>{title}</h3>{body}</Link>)}</div>
  </section>
}
