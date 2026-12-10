import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import "../../styles/index.css";
import { KoreaYonseiGamesCPage } from "../korea-yonsei-games-2026-c/KoreaYonseiGamesCPage";
import { RivalryStory } from "./RivalryStory";
import { BaseballStory } from "./BaseballStory";
import { RivalryHero } from "./RivalryHero";
import { RivalrySwitch } from "./RivalrySwitch";
import { SongSections } from "./SongSections";
import { Finale } from "./Finale";
import { DPlaybackProvider, useDPlayback } from "./playback";
import "../korea-yonsei-games-2026-c/styles.css";
import "./hero.css";
import "./rivalry.css";
import "./baseball.css";
import "./styles.css";
import "./switch.css";
import "./listening.css";
import "./finale.css";
import "./schedule.css";
import "./baseball-layout.css";
import "./light-band.css";

function ListenDeepLink() {
  useEffect(() => {
    if (window.location.hash !== "#match-songs") return;
    requestAnimationFrame(() => document.getElementById("match-songs")?.scrollIntoView({ block: "start" }));
  }, []);
  return null;
}

type SideChangeProps = Parameters<typeof RivalrySwitch>[0];

// Changing schools swaps every song list, so any open player must close first.
function usePlaybackAwareChange(onChange: SideChangeProps["onChange"]): SideChangeProps["onChange"] {
  const { close } = useDPlayback();
  return (nextSide) => { close(); onChange(nextSide); };
}

function PlaybackAwareSwitch({ side, onChange }: SideChangeProps) {
  return <RivalrySwitch side={side} onChange={usePlaybackAwareChange(onChange)} />;
}

function PlaybackAwareHero({ side, onChange }: SideChangeProps) {
  return <RivalryHero side={side} onChange={usePlaybackAwareChange(onChange)} />;
}

function ConceptDPage() {
  return <DPlaybackProvider>
    <ListenDeepLink />
    <KoreaYonseiGamesCPage
      concept="D"
      renderSchoolPicker={(props) => <PlaybackAwareSwitch {...props} />}
      renderHero={(props) => <PlaybackAwareHero {...props} />}
      renderSongs={({ side, content }) => <SongSections key={`songs-${side}`} side={side} content={content} />}
      renderFooter={({ side }) => <Finale side={side} />}
      renderRivalry={({ side, contents }) => <RivalryStory key={`rivalry-${side}`} side={side} contents={contents} />}
      renderBaseball={({ side, contents }) => <BaseballStory key={`baseball-${side}`} side={side} contents={contents} />}
    />
  </DPlaybackProvider>;
}

createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <ConceptDPage />
  </MotionConfig>,
);
