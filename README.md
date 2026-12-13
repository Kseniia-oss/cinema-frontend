# Astera

Фронтенд React + Vite для [cinema-frontend-black.vercel.app](https://cinema-frontend-black.vercel.app). Збірка працює з [CinemaProject на Azure](https://cinemaproject-bcg8hrafhhcjbwad.norwayeast-01.azurewebsites.net/index.html). Окремий сервер на ноутбуці не потрібен.

## Публікація

У Vercel: проєкт cinema-frontend, Production Branch — main, Root Directory — корінь репозиторію, Node.js 24, Build Command — npm run build, Output Directory — dist. Маршрути SPA обробляє vercel.json.

Для Production значення VITE_API_BASE_URL можна залишити порожнім або вказати https://cinemaproject-bcg8hrafhhcjbwad.norwayeast-01.azurewebsites.net. Якщо змінили значення у Vercel, потрібна нова збірка. Не вказуйте адресу Swagger з /index.html. Домен Preview може мати інші дозволи CORS та Google, ніж Production.

VITE_GOOGLE_CLIENT_ID — публічний ідентифікатор вебклієнта Google. Без змін використовується ідентифікатор із попередньої версії. Адреса https://cinema-frontend-black.vercel.app має бути дозволена для клієнта, а сервер має перевіряти його ID-токен. Секретні ключі Stripe та Google на фронтенд не передаються.

## Що перевіряти після публікації

1. Відкрити /catalog, ввести назву та рік з Azure, змінити рік і скинути фільтри. Жанри застосовуються до всіх отриманих результатів перед показом сторінки. Сервер поки не повертає окремого поля жанрів, тому збережено сумісність із префіксом «Жанри: ...» в описі.
2. Додати фільм в обране, увійти, оновити сторінку. Видалити, вийти й увійти знову. Без входу обране зберігається у браузері. Прогрес перегляду зберігається для користувача на цьому пристрої.
3. Перевірити доступ для Free, Standard і Pro. Плеєр отримує тимчасове посилання через /api/Video/GetTempUrl. Авторизацію перевіряє сервер.
4. Після публікації платіжного API перевірити тестовий Checkout, скасування, доплату, профіль та портал. Параметри VITE_*_PATH в .env.example — очікувані маршрути, які треба звірити з бекендом. VITE_PRICE_STANDARD і VITE_PRICE_PRO — підписи ціни для інтерфейсу; саму суму рахує сервер.
5. Перевірити створення звернення і відповідь оператора. VITE_SUPPORT_TEXT_CONVERSATION_TYPE задавати тільки після уточнення значення на сервері.
6. Кнопки спільного перегляду працюють як запрошення за посиланням на фільм. Синхронізація кімнат потребує окремого API.

Перевірки збірки: npm ci, npm run lint, npm run build. Команда npm run check:azure читає Swagger і відкриті дані Azure без запису, входу чи платежів.
