import { useRef, memo, useMemo } from "react";
import Draggable from "./Draggable"
import Player from "./player";
import Bomb from "./bomb";
import Grenade from "./grenade";
import DroppedWeapon from "./droppedweapons";

const Radar = memo(({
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
  radarZoom,
  radarScale,
}) => {
  const radarImageRef = useRef();
  const radarContentRef = useRef();

  // Memoize player list to avoid re-filtering on every render
  const players = useMemo(() => {
    return playerArray && playerArray != null ? playerArray : [];
  }, [playerArray]);

  // Memoize grenades lists
  const landedGrenades = useMemo(() => {
    return grenadeData && grenadeData["landed"] != null && settings.showGrenades ? grenadeData["landed"] : [];
  }, [grenadeData, settings.showGrenades]);

  const thrownGrenades = useMemo(() => {
    return grenadeData && grenadeData["thrown"] != null && settings.showGrenades ? grenadeData["thrown"] : [];
  }, [grenadeData, settings.showGrenades]);

  // Memoize dropped weapons list
  const droppedWeapons = useMemo(() => {
    return settings.showDroppedWeapons && droppedWeaponsData && droppedWeaponsData != null ? droppedWeaponsData : [];
  }, [droppedWeaponsData, settings.showDroppedWeapons]);

  // Memoize alert animation class
  const alertClass = useMemo(() => {
    return bombData && bombData.m_blow_time <= 10 && tempPlayer && !tempPlayer.m_is_dead && tempPlayer.m_bomb_damage >= tempPlayer.m_health ? "alertAnim" : "";
  }, [bombData, tempPlayer]);

  // Memoize filter style
  const filterStyle = useMemo(() => {
    return `contrast(${200 - settings.mapBrightness || 100}%) brightness(${settings.mapBrightness || 100}%)`;
  }, [settings.mapBrightness]);

  return (
    <div id="radar" className={`relative overflow-hidden origin-center`} ref={radarContentRef}>

      <Draggable
      imgref={radarImageRef.current}
      avrPing={averageLatency}
      radarContentRef={radarContentRef.current}
      >
        <img onWheelCapture={radarZoom} ref={radarImageRef} className={`w-full h-auto rounded-[20px] ${alertClass}`} src={radarImage} draggable={false} style={{scale: `${radarScale}`, transition: "scale 150ms linear", filter: filterStyle}}/>
      </Draggable>

      {players.map((player) => (
        <Player
          key={player.m_idx}
          playerData={player}
          mapData={mapData}
          radarImage={radarImageRef.current}
          radarScale={radarScale}
          localTeam={localTeam}
          averageLatency={averageLatency}
          settings={settings}
          tempPlayer={tempPlayer}
        />
      ))}

      {bombData && (
        <Bomb
          bombData={bombData}
          mapData={mapData}
          radarImage={radarImageRef.current}
          localTeam={localTeam}
          averageLatency={averageLatency}
          settings={settings}
        />
      )}

      {landedGrenades.map((grenade) => (
        <Grenade
          key={grenade.m_idx}
          grenadeData={grenade}
          mapData={mapData}
          settings={settings}
          averageLatency={averageLatency}
          radarImage={radarImageRef.current}
          type={"landed"}
        />
      ))}

      {thrownGrenades.map((grenade) => (
        <Grenade
          key={grenade.m_idx}
          grenadeData={grenade}
          mapData={mapData}
          settings={settings}
          averageLatency={averageLatency}
          radarImage={radarImageRef.current}
          type={"thrown"}
        />
      ))}

      {droppedWeapons.map((droppedWeapon) => (
        <DroppedWeapon
          key={droppedWeapon.m_idx}
          droppedWeaponData={droppedWeapon}
          mapData={mapData}
          settings={settings}
          averageLatency={averageLatency}
          radarImage={radarImageRef.current}
        />
      ))}

    </div>
  );
});

export default Radar;