import { useRef, useState, useEffect, memo } from "react";
import { getRadarPosition, playerColors, calculatePositionWithScale, calculateMapOffsetForCentering, teamEnum } from "../utilities/utilities";

let playerRotations = [];
const calculatePlayerRotation = (playerData, radarImage) => {
  let mapAngleDeg = 0;

  if (radarImage) {
    const style = radarImage.style;
    let rotStr = style.rotate;
    const transformString = style.transform || "";

    if (!rotStr && transformString.includes("rotate")) {
      const rotMatch = transformString.match(/rotate\((.*?)\)/);
      if (rotMatch) rotStr = rotMatch[1];
    }

    if (rotStr) {
      const s = rotStr.trim();
      mapAngleDeg = Number(s.slice(0, -3));
      if (!isFinite(mapAngleDeg)) mapAngleDeg = 0;
    }
  }

  const playerViewAngle = 270 - playerData.m_eye_angle;
  const idx = playerData.m_idx;

  playerRotations[idx] = (playerRotations[idx] || 0) % 360;
  playerRotations[idx] += ((playerViewAngle - playerRotations[idx] + 540) % 360) - 180;

  return playerRotations[idx] + mapAngleDeg;
};

const Player = memo(({ playerData, mapData, radarImage, localTeam, averageLatency, settings, tempPlayer }) => {
  const [lastKnownPosition, setLastKnownPosition] = useState(null);
  const radarPosition = getRadarPosition(mapData, playerData.m_position) || { x: 0, y: 0 };
  const invalidPosition = radarPosition.x <= 0 && radarPosition.y <= 0;
  const playerRef = useRef();
  const playerBounding = (playerRef.current &&
    playerRef.current.getBoundingClientRect()) || { width: 0, height: 0 };
  const playerRotation = calculatePlayerRotation(playerData, radarImage);
  const prevPlayerRotation = useRef(playerRotation);
  const cumulativePlayerRotation = useRef(playerRotation);
  const [scaledSize, setScaledSize] = useState(settings.showOnlyEnemies? 0 : (0.7 * settings.dotSize));

  useEffect(() => {
    if (window.innerHeight<=600||window.innerWidth<=600) 
      setScaledSize(playerData.m_steam_id==settings.whichPlayerAreYou&&settings.followYourself ? (0.7 * settings.dotSize+1.5) : (settings.showOnlyEnemies&&playerData.m_team === localTeam? 0 : (0.7 * settings.dotSize+1.5))); 
    else 
      setScaledSize(playerData.m_steam_id==settings.whichPlayerAreYou&&settings.followYourself ? (0.7 * settings.dotSize) : (settings.showOnlyEnemies&&playerData.m_team === localTeam? 0 : (0.7 * settings.dotSize)));
  }, [window.innerHeight, settings.dotSize])

  useEffect(() => {
    if (settings.showOnlyEnemies && playerData.m_team === localTeam) { 
      if (!settings.followYourself) {
        setScaledSize(0.0);
      } else if (settings.followYourself && playerData.m_steam_id!=settings.whichPlayerAreYou) {
        setScaledSize(0.0);
      } else {
        setScaledSize(0.7 * settings.dotSize);
      }
    if (settings.showAllNames) {settings.showAllNames = false;} } else { setScaledSize(0.7 * settings.dotSize) }
  }, [settings.showOnlyEnemies, settings.followYourself, radarImage])
  
  useEffect(() => {
    if (playerData.m_is_dead) {
      if (!lastKnownPosition) {
        setLastKnownPosition(radarPosition);
      }
    } else {
      setLastKnownPosition(null);
    }
  }, [playerData.m_is_dead, radarPosition]);

  const effectivePosition = playerData.m_is_dead ? lastKnownPosition || { x: 0, y: 0 } : radarPosition;

  const scaledPos = calculatePositionWithScale(radarImage, effectivePosition);
  const radarImageTranslation = {
    x: (scaledPos[0] - playerBounding.width * 0.5),
    y: (scaledPos[1] - playerBounding.height * 0.5),
  };

  if (playerData.m_steam_id == settings.whichPlayerAreYou) {
    if (settings.followYourself && radarImage && mapData && playerData.m_position && !playerData.m_is_dead) {
      const radarOffset = calculateMapOffsetForCentering(playerData.m_position, radarImage, mapData);
      if (radarImage.getAttribute("isbeingdragged") == "false") {

        const currentRawRotation = 270 - playerData.m_eye_angle - 180;
        let delta = currentRawRotation - prevPlayerRotation.current 
        if (delta > 180) delta -= 360;
        else if (delta < -180) delta += 360
        cumulativePlayerRotation.current += delta;
        prevPlayerRotation.current = currentRawRotation;

        radarImage.setAttribute("moveoverride", "true")
        radarImage.setAttribute("newtransx", `${radarOffset.x}`)
        radarImage.setAttribute("newtransy", `${radarOffset.y}`)

        if (settings.followYourselfRotation) {
          radarImage.setAttribute("newrotation", `${-cumulativePlayerRotation.current.toFixed(2)}`)
        } else {
          radarImage.setAttribute("newrotation", "0")
        }
      }
    } else if (radarImage) {
      radarImage.setAttribute("moveoverride", "false")
    }
  }

  return (
    <div
      className={`absolute origin-center rounded-[100%] left-0 top-0`}
      ref={playerRef}
      style={{
        width: `${scaledSize}vw`,
        height: `${scaledSize}vw`,
        transform: `translate(${radarImageTranslation.x}px, ${radarImageTranslation.y}px)`,
        transition: `transform ${Math.max(averageLatency, 50)}ms linear`,
        willChange: 'transform',
        opacity: `${mapData.leveling && !playerData.m_is_dead && (playerData.m_position.z > mapData.level_change && tempPlayer.m_position.z < mapData.level_change && `0.5` || playerData.m_position.z < mapData.level_change && tempPlayer.m_position.z > mapData.level_change && `0.5` || `1`) || `1`}`,
        zIndex: `${(playerData.m_is_dead && `0`) || `1`}`,
        WebkitMask: `${(playerData.m_is_dead && `url('./assets/icons/icon-enemy-death_png.png') no-repeat center / contain`) || `none`}`,
      }}
    >
      {/* Name above the dot - outside rotation container */}
      {(settings.showAllNames && playerData.m_team === localTeam) ||
        (settings.showEnemyNames && playerData.m_team !== localTeam) ? (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 -translate-y-1 text-center">
          <span className="text-xs text-white whitespace-nowrap max-w-[80px] inline-block overflow-hidden text-ellipsis">
            {playerData.m_name}
          </span>
        </div>
      ) : null}

      {/* Rotating container for player elements */}
      <div
        style={{
          transform: `rotate(${(playerData.m_is_dead && `0`) || playerRotation}deg)`,
          transition: `transform ${Math.max(averageLatency, 50)}ms linear`,
          willChange: 'transform',
          width: `${scaledSize}vw`,
          height: `${scaledSize}vw`,
          opacity: `${(playerData.m_is_dead && `0.8`) || (invalidPosition && `0`) || `1`}`,
        }}
      >
        {/* Player dot */}
        <div
          className={`w-full h-full rounded-[50%_50%_50%_0%] rotate-[315deg]`}
          style={{
            backgroundColor: `${playerData.m_color==5?(playerData.m_team==teamEnum.counterTerrorist?(playerColors[0]):(playerColors[2])):((playerData.m_team == localTeam && playerColors[playerData.m_color]) || (settings.showOnlyEnemies && playerData.m_team != localTeam && playerColors[playerData.m_color]) || `red`)}`,
            opacity: `${(playerData.m_is_dead && `0.8`) || (invalidPosition && `0`) || `1`}`,
            border: `${(playerData.m_team != localTeam && `1.5px solid white`) || `none`}`,
            boxShadow: `${(scaledSize!=0 && settings.increaseContrast && `0 0 0.5vh 0.5vh rgba(0,0,0, 0.5)`) || `none`}`,
          }}
        />

        {/* View cone (kept exactly as it was) */}
        {(settings.showOnlyEnemies && playerData.m_team === localTeam && settings.showViewCones && !playerData.m_is_dead) || (settings.showViewCones && !playerData.m_is_dead) && (
          <div
            className="absolute left-1/2 top-1/2 w-[1.5vw] h-[3vw] bg-white opacity-30"
            style={{
              transform: `translate(-50%, 5%) rotate(0deg)`,
              clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)",
            }}
          />
        )}
      </div>
      {/* Level indicator */}
      {(mapData.leveling && !playerData.m_is_dead) && (
        <img className="level_indicator"
          src={playerData.m_position.z < mapData.level_change ? `./assets/icons/down.png` : `./assets/icons/up.png`}
        />
      )}

      {/* Scope indicator */}
      {(!playerData.m_is_dead && playerData.m_is_scoped) && (
        <img className="scope_indicator"
          src={`./assets/icons/scope.png`}
        />
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for memo - only re-render if these props actually changed
  return (
    prevProps.playerData.m_idx === nextProps.playerData.m_idx &&
    prevProps.playerData.m_position.x === nextProps.playerData.m_position.x &&
    prevProps.playerData.m_position.y === nextProps.playerData.m_position.y &&
    prevProps.playerData.m_position.z === nextProps.playerData.m_position.z &&
    prevProps.playerData.m_eye_angle === nextProps.playerData.m_eye_angle &&
    prevProps.playerData.m_is_dead === nextProps.playerData.m_is_dead &&
    prevProps.playerData.m_is_scoped === nextProps.playerData.m_is_scoped &&
    prevProps.playerData.m_team === nextProps.playerData.m_team &&
    prevProps.playerData.m_color === nextProps.playerData.m_color &&
    prevProps.playerData.m_name === nextProps.playerData.m_name &&
    prevProps.playerData.m_steam_id === nextProps.playerData.m_steam_id &&
    prevProps.settings.dotSize === nextProps.settings.dotSize &&
    prevProps.settings.showOnlyEnemies === nextProps.settings.showOnlyEnemies &&
    prevProps.settings.followYourself === nextProps.settings.followYourself &&
    prevProps.settings.followYourselfRotation === nextProps.settings.followYourselfRotation &&
    prevProps.settings.showViewCones === nextProps.settings.showViewCones &&
    prevProps.settings.showAllNames === nextProps.settings.showAllNames &&
    prevProps.settings.showEnemyNames === nextProps.settings.showEnemyNames &&
    prevProps.settings.increaseContrast === nextProps.settings.increaseContrast &&
    prevProps.settings.whichPlayerAreYou === nextProps.settings.whichPlayerAreYou &&
    prevProps.localTeam === nextProps.localTeam &&
    prevProps.averageLatency === nextProps.averageLatency &&
    prevProps.mapData === nextProps.mapData &&
    prevProps.radarImage === nextProps.radarImage &&
    prevProps.tempPlayer?.m_position.z === nextProps.tempPlayer?.m_position.z
  );
});

export default Player;