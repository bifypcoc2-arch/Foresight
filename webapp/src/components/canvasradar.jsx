import { useRef, useEffect, memo, useCallback } from "react";
import { getRadarPosition, playerColors, teamEnum, colorSchemePallette } from "../utilities/utilities";

const CanvasRadar = memo(({
  playerArray,
  radarImage,
  mapData,
  localTeam,
  averageLatency,
  bombData,
  settings,
  grenadeData,
  droppedWeaponsData,
  tempPlayer,
  radarScale,
}) => {
  const canvasRef = useRef(null);
  const radarImgRef = useRef(null);
  const animationFrameRef = useRef(null);
  const imagesCache = useRef({});

  // Preload images
  useEffect(() => {
    const loadImage = (src) => {
      return new Promise((resolve, reject) => {
        if (imagesCache.current[src]) {
          resolve(imagesCache.current[src]);
          return;
        }
        const img = new Image();
        img.onload = () => {
          imagesCache.current[src] = img;
          resolve(img);
        };
        img.onerror = reject;
        img.src = src;
      });
    };

    // Preload common icons
    const iconsToLoad = [
      './assets/icons/c4_sml.png',
      './assets/icons/scope.png',
      './assets/icons/up.png',
      './assets/icons/down.png',
    ];

    Promise.all(iconsToLoad.map(loadImage)).catch(console.error);
  }, []);

  // Load radar image
  useEffect(() => {
    if (!radarImage) return;

    const img = new Image();
    img.onload = () => {
      radarImgRef.current = img;
    };
    img.src = radarImage;
  }, [radarImage]);

  const drawPlayer = useCallback((ctx, player, canvas) => {
    if (!mapData) return;

    const radarPos = getRadarPosition(mapData, player.m_position);
    if (!radarPos || (radarPos.x <= 0 && radarPos.y <= 0)) return;

    // Calculate position on canvas
    const x = (radarPos.x / 1024) * canvas.width;
    const y = (radarPos.y / 1024) * canvas.height;

    const dotSize = settings.dotSize * 10 * radarScale;

    // Draw player dot
    ctx.save();
    ctx.translate(x, y);

    // Rotate for view direction
    const playerViewAngle = (270 - player.m_eye_angle) * (Math.PI / 180);
    ctx.rotate(playerViewAngle);

    // Draw teardrop shape
    ctx.beginPath();
    ctx.arc(0, 0, dotSize, 0, Math.PI * 2);

    const color = player.m_team === localTeam
      ? playerColors[player.m_color] || 'blue'
      : 'red';

    ctx.fillStyle = color;
    ctx.fill();

    if (player.m_team !== localTeam) {
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Draw view cone if enabled
    if (settings.showViewCones && !player.m_is_dead) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-dotSize * 1.5, dotSize * 3);
      ctx.lineTo(dotSize * 1.5, dotSize * 3);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fill();
    }

    ctx.restore();

    // Draw name if enabled
    if ((settings.showAllNames && player.m_team === localTeam) ||
        (settings.showEnemyNames && player.m_team !== localTeam)) {
      ctx.fillStyle = 'white';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(player.m_name, x, y - dotSize - 5);
    }
  }, [mapData, settings, localTeam, radarScale]);

  const drawBomb = useCallback((ctx, canvas) => {
    if (!bombData || !mapData) return;

    const radarPos = getRadarPosition(mapData, bombData);
    if (!radarPos) return;

    const x = (radarPos.x / 1024) * canvas.width;
    const y = (radarPos.y / 1024) * canvas.height;
    const size = settings.bombSize * 15 * radarScale;

    ctx.save();
    ctx.translate(x, y);

    // Draw bomb icon
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);

    let bombColor = '#c90b0b';
    if (bombData.m_is_defused) bombColor = '#50904c';
    else if (localTeam === teamEnum.counterTerrorist) bombColor = '#6492b4';

    ctx.fillStyle = bombColor;
    ctx.fill();

    ctx.restore();
  }, [bombData, mapData, settings, localTeam, radarScale]);

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !radarImgRef.current) return;

    const ctx = canvas.getContext('2d', {
      alpha: true,
      desynchronized: true, // For better performance
      willReadFrequently: false
    });

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw radar background
    ctx.save();
    ctx.scale(radarScale, radarScale);

    // Apply brightness and contrast filters
    ctx.filter = `contrast(${200 - settings.mapBrightness}%) brightness(${settings.mapBrightness}%)`;
    ctx.drawImage(radarImgRef.current, 0, 0, canvas.width / radarScale, canvas.height / radarScale);
    ctx.filter = 'none';

    ctx.restore();

    // Draw players
    if (playerArray && playerArray.length > 0) {
      playerArray.forEach(player => {
        if (settings.showOnlyEnemies && player.m_team === localTeam) {
          if (!settings.followYourself || player.m_steam_id !== settings.whichPlayerAreYou) {
            return;
          }
        }
        drawPlayer(ctx, player, canvas);
      });
    }

    // Draw bomb
    if (bombData) {
      drawBomb(ctx, canvas);
    }

    // Request next frame
    animationFrameRef.current = requestAnimationFrame(render);
  }, [playerArray, bombData, settings, radarScale, drawPlayer, drawBomb]);

  useEffect(() => {
    animationFrameRef.current = requestAnimationFrame(render);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [render]);

  return (
    <canvas
      ref={canvasRef}
      width={1024}
      height={1024}
      className="w-full h-auto rounded-[20px]"
      style={{
        imageRendering: 'pixelated',
        transform: `scale(${radarScale})`,
        transformOrigin: 'center',
      }}
    />
  );
});

export default CanvasRadar;
