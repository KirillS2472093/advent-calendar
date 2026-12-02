// Настройки публичного статического сайта. Сюда нельзя помещать секреты.
export const config = {
  adminModeEnabled: true,
  adminPin: '2612',
  timeApi: 'https://timeapi.io/api/Time/current/zone?timeZone=UTC',
  reminder: {
    hour: 9,
    minute: 0,
    advanceMinutes: 0,
    // Необязательный HTTPS endpoint с поддержкой CORS. Токен бота хранится на сервере.
    webhookUrl: '',
  },
  photos: {
    // Общее фото со смены, фото под скретч-слоем, фото в снежном шаре.
    ocean: './assets/img/ocean-group.jpg',
    scratch: './assets/img/scratch-photo.jpg',
    snowglobe: './assets/img/snowglobe-photo.jpg',
    // Обложка пластинки, аватар контакта и главное фото на 31 декабря.
    vinyl: './assets/img/vinyl-cover.jpg',
    chatAvatar: './assets/img/chat-avatar.jpg',
    newYear: './assets/img/new-year-hero.jpg',
  },
  audio: {
    ambient: './assets/audio/ambient.mp3',
    track: './assets/audio/track.mp3',
  },
  memories: [
    { x: 16, y: 71, title: 'Океан', date: '', photo: './assets/img/map-visited-1.jpg',
      description: 'Место, с которого началась наша история.' },
    { x: 47, y: 38, title: 'Прогулка у воды', date: '', photo: './assets/img/map-visited-2.jpg',
      description: 'Та самая прогулка, которую хочется повторить.' },
    { x: 81, y: 62, title: 'Наше любимое место', date: '', photo: './assets/img/map-visited-3.jpg',
      description: 'Здесь можно вписать, чем запомнилась эта встреча.' },
  ],
  plans: [
    { x: 17, y: 64, title: 'Каток', status: 'На ясный вечер',
      photo: './assets/img/map-planned-1.jpg', description: 'Прокатиться под огнями, а потом согреть руки.' },
    { x: 49, y: 42, title: 'Кофейня', status: 'Есть в списке',
      photo: './assets/img/map-planned-2.jpg', description: 'Найти столик у окна и попробовать зимнее меню.' },
    { x: 79, y: 67, title: 'Огни города', status: 'Когда выпадет снег',
      photo: './assets/img/map-planned-3.jpg', description: 'Взять термос и отправиться гулять без спешки.' },
  ],
  scratch: { title: 'Купон на тёплый вечер', text: 'Чай, любимый фильм и весь вечер в нашем распоряжении.' },
  wish: 'Пусть в новом году будет побольше моментов, которые захочется сохранить.',
  track: {
    title: 'Наша зимняя песня',
    notes: ['Включай, когда за окном падает снег.', 'Оставим эту песню для прогулки вдвоём.', 'А потом послушаем её ещё раз.'],
  },
  chat: {
    contact: 'Наш контакт',
    status: 'в сети',
    episodes: [
      {
        title: 'Первые сообщения',
        // Для показа добавьте файл по этому пути, для отключения оставьте ''.
        screenshot: './assets/img/chat-screen-1.jpg',
        messages: [
          { side: 'in', text: 'Привет! Ты уже скучаешь по «Океану»?', time: '19:42', typingMs: 900 },
          { side: 'out', text: 'Да. Особенно по нашим разговорам.', time: '19:43', typingMs: 1000 },
          { side: 'in', text: 'Тогда давай продолжим их здесь ❄', time: '19:44', typingMs: 1100 },
        ],
        transition: { text: 'А теперь то самое сообщение, к которому хочется возвращаться…', pauseMs: 2400 },
      },
      {
        title: 'То самое сообщение',
        screenshot: './assets/img/chat-screen-2.jpg',
        messages: [
          { side: 'in', text: 'Мне нравится, что с тобой даже самый обычный день становится особенным.', time: '22:10', typingMs: 1400 },
          { side: 'out', text: 'Давай таких дней будет ещё больше.', time: '22:11', typingMs: 950 },
        ],
      },
    ],
  },
  dateIdeas: [
    { title: 'Место', options: ['Каток под огнями', 'Кофейня у окна', 'Прогулка по набережной'] },
    { title: 'Напиток', options: ['Какао с маршмеллоу', 'Чай с мандарином', 'Горячий яблочный сидр'] },
    { title: 'Фишка вечера', options: ['Снимок на память', 'Обменяться письмами', 'Загадать одно желание на двоих'] },
  ],
  newYear: {
    greeting: 'С Новым годом! Пусть в нём будет больше встреч, любимых песен и новых воспоминаний на двоих.',
    parcelHint: 'Подсказка к посылке: начни с того места, где мы обычно оставляем подарки.',
    parcelUrl: '',
    holidayPlans: 'На каникулах найдём время для прогулки, горячего какао и нашего первого свидания в новом году.',
  },
  fun: {
    replies: ['Кнопка сделала вид, что ничего не произошло.', 'Ёлка заметила второе нажатие.',
      'Снеговики собрались на экстренное совещание.', 'Официально: лимит серьёзности исчерпан.'],
    overlayAt: 4,
    overlayTitle: 'Передоз новогоднего настроения',
    overlayText: 'Экспресс-проверка пройдена. Улыбка обнаружена.',
    locked: ['Эльфы ещё заворачивают этот сюрприз.', 'У этого окошка строгое расписание.',
      'Снеговик сказал, что пока рановато.'],
  },
};

export const days = [
  { date: '2026-12-18', number: 1, title: 'Старт', icon: '✦', kind: 'start', fragments: 1 },
  { date: '2026-12-19', title: 'Тихие выходные', icon: '☾', kind: 'rest' },
  { date: '2026-12-20', title: 'Тихие выходные', icon: '☾', kind: 'rest' },
  { date: '2026-12-21', number: 2, title: 'Точки притяжения', icon: '⌖', kind: 'memories', fragments: 1 },
  { date: '2026-12-22', number: 3, title: 'Скретч-карта', icon: '◇', kind: 'scratch', fragments: 1 },
  { date: '2026-12-23', number: 4, title: 'Снежный шар', icon: '❄', kind: 'snowglobe', fragments: 1 },
  { date: '2026-12-24', number: 5, title: 'Новогодний плеер', icon: '♫', kind: 'player', fragments: 1 },
  { date: '2026-12-25', number: 6, title: 'Чат в Telegram', icon: '✉', kind: 'chat', fragments: 1 },
  { date: '2026-12-26', title: 'Тихие выходные', icon: '☾', kind: 'rest' },
  { date: '2026-12-27', title: 'Тихие выходные', icon: '☾', kind: 'rest' },
  { date: '2026-12-28', number: 7, title: 'Места, куда заглянем', icon: '⌖', kind: 'plans', fragments: 1 },
  { date: '2026-12-29', number: 8, title: 'Генератор свидания', icon: '♡', kind: 'generator', fragments: 1 },
  { date: '2026-12-30', number: 9, title: 'Полное фото из «Океана»', icon: '▧', kind: 'ocean', fragments: 2 },
  { date: '2026-12-31', number: 10, title: 'Новый год', icon: '✺', kind: 'final' },
];
