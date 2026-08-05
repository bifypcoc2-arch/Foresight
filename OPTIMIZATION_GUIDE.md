# Foresight - Optimization Guide for Minimal Latency (1-10 ms)

## Виконані оптимізації

### 1. WebSocket оптимізації ✅
- **TCP_NODELAY**: Вимкнено алгоритм Nagle для мінімальної затримки
- **Keep-Alive**: Підтримка з'єднання живим
- **Без компресії**: perMessageDeflate: false для зниження CPU overhead
- **Бінарний протокол**: ArrayBuffer замість JSON text для швидшого парсингу
- **Автоматичне перепідключення**: Exponential backoff для стабільності

### 2. React оптимізації ✅
- **React.memo**: Усі компоненти (Player, Bomb, Grenade, DroppedWeapon, Radar)
- **useMemo**: Кешування обчислень у Radar компоненті
- **Custom comparison**: Точне порівняння props для Player
- **requestAnimationFrame**: Синхронізація з refresh rate браузера

### 3. Vite Build оптимізації ✅
- **Terser minification**: Агресивне стиснення з 2 проходами
- **Code splitting**: React vendor chunk окремо
- **Tree shaking**: Автоматичне видалення невикористаного коду
- **CSS code split**: Оптимізація CSS завантаження
- **Asset inlining**: Файли < 4KB вбудовуються як base64

### 4. Canvas рендеринг (опційно) ✅
- Створено `canvasradar.jsx` з рендерингом через Canvas API
- **desynchronized context**: Для незалежного рендерингу
- **requestAnimationFrame**: 60+ FPS
- **Image caching**: Попереднє завантаження іконок

## Як використовувати Canvas версію

1. Відкрити `./radarhack demo study/webapp/src/app.jsx`
2. Замінити імпорт:
```jsx
// Замість
import Radar from "./components/radar";
// Використовувати
import Radar from "./components/canvasradar";
```

## Додаткові рекомендації для досягнення 1-10 мс

### Мережеві оптимізації
1. **Локальна мережа**: Використовуйте Gigabit Ethernet (не WiFi)
2. **QoS налаштування**: Пріоритет для порту 22006
3. **Відключити фаєрвол**: Для локального тестування

### Серверні оптимізації
1. **Node.js flags**:
```bash
node --max-old-space-size=4096 --expose-gc ws/app.js
```

2. **PM2 для production**:
```bash
npm install -g pm2
pm2 start ws/app.js --name cs2-radar --node-args="--max-old-space-size=4096"
```

### Браузерні оптимізації
1. **Hardware acceleration**: Увімкнено в Chrome://gpu
2. **Відключити розширення**: Для тестування
3. **Закрити інші вкладки**: Зменшити CPU/RAM використання
4. **Повноекранний режим**: F11 для максимальної продуктивності

### System оптимізації (Windows)
1. **High Performance mode**: Панель управління → Живлення
2. **Відключити Xbox Game Bar**: Settings → Gaming
3. **Process priority**: Task Manager → Details → node.exe → High priority
4. **Disable Windows animations**: Settings → Ease of Access → Display

### Build для production
```bash
cd "radarhack demo study/webapp"
npm run build
```

### Вимірювання латентності
Латентність відображається в лівому верхньому куті. Компоненти:
- **Network latency**: WebSocket round-trip time
- **Render latency**: React render cycle time
- **Total latency**: averageLatency в мілісекундах

## Очікувані результати

| Конфігурація | Очікувана латентність |
|--------------|----------------------|
| Localhost + Gigabit LAN | 5-15 мс |
| Local network (WiFi) | 15-30 мс |
| Remote (same city) | 30-50 мс |
| Remote (different region) | 50-100+ мс |

## Troubleshooting

### Якщо латентність > 50 мс:
1. Перевірте використання CPU/RAM
2. Перевірте мережеве підключення
3. Відключіть інші програми
4. Використайте Canvas версію радару
5. Зменшіть settings.dotSize та інші розміри

### Якщо Canvas не працює:
- Перевірте Browser Console (F12)
- Переконайтеся що WebGL увімкнено
- Спробуйте інший браузер (Chrome рекомендується)

## Файли змінені
- ✅ `webapp/src/app.jsx` - WebSocket оптимізації, reconnection, memoization
- ✅ `webapp/src/components/player.jsx` - React.memo з custom comparison
- ✅ `webapp/src/components/radar.jsx` - useMemo для lists
- ✅ `webapp/src/components/bomb.jsx` - React.memo
- ✅ `webapp/src/components/grenade.jsx` - React.memo
- ✅ `webapp/src/components/droppedweapons.jsx` - React.memo
- ✅ `webapp/ws/app.js` - TCP_NODELAY, keep-alive, оптимізований broadcast
- ✅ `webapp/vite.config.js` - Production build оптимізації
- ✅ `webapp/src/components/canvasradar.jsx` - Canvas рендерер (NEW)

## Наступні кроки (опційно)

1. **WebAssembly**: Перенести position calculations в WASM
2. **Web Workers**: Паралельні обчислення у background threads
3. **IndexedDB**: Кешування map data локально
4. **Service Worker**: Offline support та prefetching
5. **WebRTC Data Channel**: Замість WebSocket для lower latency
6. **Binary protocol**: Protocol Buffers замість JSON

Успіхів! 🚀
