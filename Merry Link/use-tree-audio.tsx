import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, Music, VolumeX } from "lucide-react";

type Channel = "music" | "effects";

function soundEnabled(channel: Channel) {
  try { return localStorage.getItem("merry-linkmas:" + channel) !== "off"; }
  catch { return true; }
}

function play(audio: HTMLAudioElement) {
  // A browser or embedded player can decline playback. The link still opens.
  void audio.play().catch(() => {});
}

export function useTreeAudio(viewing: boolean, blocked: boolean) {
  const [music, setMusic] = useState(() => soundEnabled("music"));
  const [effects, setEffects] = useState(() => soundEnabled("effects"));
  const song = useRef<HTMLAudioElement>(null);
  const paper = useRef<HTMLAudioElement>(null);
  const chime = useRef<HTMLAudioElement>(null);
  const resumeMusic = useRef(false);

  useEffect(() => {
    if (!viewing) {
      resumeMusic.current = false;
      return;
    }
    const track = song.current;
    const sounds = [track, paper.current, chime.current];
    function pause() {
      sounds.forEach(sound => sound?.pause());
    }
    function sync() {
      if (blocked || document.hidden) pause();
      else if (track && resumeMusic.current) play(track);
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", sync);
      pause();
    };
  }, [viewing, blocked]);

  function toggle(channel: Channel) {
    const enabled = channel === "music" ? !music : !effects;
    try { localStorage.setItem("merry-linkmas:" + channel, enabled ? "on" : "off"); }
    catch { /* Keep the preference for this session. */ }
    if (channel === "music") {
      setMusic(enabled);
      resumeMusic.current = enabled;
      if (enabled && song.current) play(song.current);
      else song.current?.pause();
    } else {
      setEffects(enabled);
      if (!enabled) {
        paper.current?.pause();
        chime.current?.pause();
      }
    }
  }

  function reveal(gift: boolean) {
    if (!viewing || blocked || document.hidden) return;
    const sound = gift ? paper.current : chime.current;
    if (sound && effects) {
      sound.currentTime = 0;
      play(sound);
    }
    if (song.current && music && song.current.paused) {
      resumeMusic.current = true;
      play(song.current);
    }
  }

  return {
    reveal,
    controls: viewing && <>
      <audio ref={song} src="/christmas/jingle-bells.mp3" loop preload="metadata" />
      <audio ref={paper} src="/christmas/unwrap.mp3" preload="auto" />
      <audio ref={chime} src="/christmas/chime.mp3" preload="auto" />
      <div role="group" aria-label="Tree audio" className="tree-audio">
        <button type="button" aria-label="Christmas music" aria-pressed={music}
          title={music ? "Turn off Jingle Bells" : "Play Jingle Bells"} onClick={() => toggle("music")}>
          {music ? <Music size={16} /> : <VolumeX size={16} />}
          <span>Music</span>
        </button>
        <button type="button" aria-label="Sound effects" aria-pressed={effects}
          title={effects ? "Mute sound effects" : "Enable sound effects"} onClick={() => toggle("effects")}>
          {effects ? <Bell size={16} /> : <BellOff size={16} />}
        </button>
      </div>
    </>,
  };
}
