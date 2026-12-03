<p align="center">
  <img src="public/assets/icons/android-chrome-192x192.png" alt="ПИДР (Правильный и достоверный рейтинг) Logo" width="96" height="96">
</p>

<h1 align="center">ПИДР (Правильный и достоверный рейтинг)</h1>

<p align="center">
  Веб-приложение для киноклуба: каталог просмотренных фильмов, список «К просмотру», оценки участников и интеграция с TMDB.
</p>

<div align="center">

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?logo=firebase&logoColor=black)
![TMDB](https://img.shields.io/badge/TMDB-01D277?logo=themoviedatabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white)

</div>

---

## Скриншоты

| Главная | Страница фильма |
| :---: | :---: |
| ![Главная](docs/screenshots/home.jpg) | ![Страница фильма](docs/screenshots/movie-page.jpg) |

<details>
<summary>Смотреть ещё скриншоты (9)</summary>

| Просмотренные (список) | Просмотренные (сетка) |
| :---: | :---: |
| ![Просмотренные — список](docs/screenshots/watched-list.jpg) | ![Просмотренные — сетка](docs/screenshots/watched-grid.jpg) |

| К просмотру | Поиск (`Ctrl+K`) |
| :---: | :---: |
| ![К просмотру](docs/screenshots/planned-list.jpg) | ![Spotlight-поиск](docs/screenshots/spotlight-search.jpg) |

| Профиль участника | Страница актёра |
| :---: | :---: |
| ![Профиль участника](docs/screenshots/profile-page.jpg) | ![Страница актёра](docs/screenshots/person-page.jpg) |

| Оценка фильма | Вход в аккаунт | Прелоадер |
| :---: | :---: | :---: |
| ![Оценка фильма](docs/screenshots/rating-dialog.jpg) | ![Вход в аккаунт](docs/screenshots/auth.jpg) | ![Прелоадер](docs/screenshots/preloader.jpg) |

</details>

---

## Возможности

- **Главная и каталог**
  - Полноэкранный слайдер фильмов «К просмотру» с трейлерами, описанием и отметкой просмотра.
  - Лента последних просмотренных фильмов и каталоги «Просмотренные» / «К просмотру» с гибкими фильтрами, сортировкой и пагинацией.
  - Цветовая градация рейтингов (`< 5` красный, `5–6.9` серый, `7–8.9` зелёный, `9+` золотой).
- **Карточки фильмов и персон**
  - Страница фильма с постером, фоном, трейлером (YouTube + прямая ссылка), режиссёрами и актёрским составом.
  - Страницы актёров и режиссёров с биографией и перекрёстными ссылками на фильмы из коллекции клуба.
  - Инлайн-редактирование данных и обновление метаданных из TMDB для администраторов.
- **Поиск и навигация**
  - Быстрый Spotlight-поиск (`Ctrl+K`) по коллекции клуба, участникам и базе TMDB (фильмы и персоны).
  - Тёмная, светлая и системная темы оформления; адаптивный интерфейс для ПК и мобильных устройств.
- **Участники, роли и приватность**
  - Авторизация через Firebase Authentication и хранение данных в Cloud Firestore.
  - Профили участников со статистикой, фильтрацией оценок и загрузкой аватара.
  - Маскирование имён, почт и профилей участников для неавторизованных гостей.

---

## Стек технологий

| Слой | Технологии |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, Lucide Icons |
| **Backend / DB** | Firebase Authentication, Cloud Firestore |
| **Внешние данные** | TMDB API (поиск, детали, постеры, персоны, поддержка прокси) |
| **Качество кода** | ESLint 9, Vitest 5 |

---

## Быстрый старт

### Требования
- **Node.js** 18+ и `npm`

### Установка и запуск

```bash
git clone https://github.com/rashid-yusubov/hivepub.git
cd hivepub
npm install
npm run dev
```

### Доступные команды

| Команда | Назначение |
| :--- | :--- |
| `npm run dev` | Запуск локального dev-сервера Vite |
| `npm run build` | Сборка production-бандла в `dist/` |
| `npm run preview` | Локальный предпросмотр собранного `dist/` |
| `npm run lint` | Проверка исходников в `src/` через ESLint |
| `npm test` | Запуск unit-тестов (Vitest) |

> [!NOTE]
> Для загрузки постеров, актёров и трейлеров из TMDB авторизованный администратор может указать Read Access Token и настройки прокси в разделе **Настройки → TMDB**.

---

## Структура проекта

```text
hivepub/
├── docs/screenshots/        # Скриншоты интерфейса для README
├── public/assets/           # Иконки, манифест и SVG-логотип
├── src/
│   ├── components/          # UI-компоненты, страницы и модальные окна
│   │   └── movie/           # Подкомпоненты страницы фильма (CastCard, MovieRatingsSection)
│   ├── context/             # AppContext — единое состояние и экшены приложения
│   ├── hooks/               # Пользовательские хуки (тема, тосты, горячие клавиши)
│   ├── lib/                 # Утилиты, Firebase, TMDB API, кэш и unit-тесты
│   ├── App.jsx              # Корневой компонент и переключение экранов
│   └── main.jsx             # Точка входа React
├── styles/
│   └── styles.css           # Таблица стилей и темы оформления
├── AGENTS.md                # Правила для AI-агентов (Conventional Commits, сборка)
├── eslint.config.js         # Конфигурация ESLint
├── index.html               # HTML-шаблон с мгновенным стартовым прелоадером
└── vite.config.js           # Конфигурация Vite (base: "./")
```

---

## Сборка, деплой и правила

- Сборка настроена с `base: "./"` в [vite.config.js](vite.config.js) для публикации статического бандла (например, на GitHub Pages).
- Перед коммитом в `main` обязательно проверять `npm run build`, `npm run lint` и `npm test`.
- Сообщения коммитов оформляются в формате **Conventional Commits** (`feat:`, `fix:`, `style:`, `refactor:`, `chore:`, `docs:`, `revert:`), подробнее в [AGENTS.md](AGENTS.md).

---

## Разработчики

<a href="https://github.com/rashid-yusubov/hivepub/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=rashid-yusubov/hivepub" alt="Contributors" />
</a>

## Лицензия

Проект распространяется под лицензией MIT — подробнее в файле [LICENSE](LICENSE).
