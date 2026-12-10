import { useEffect, useRef, useState } from "react";
import { DEFAULT_CAMERA, FIGURE_VIEWBOX, pairFrame, samplePose, type Pose, type Primitive, type TimelineKey } from "./engine";
import "./moves.css";

/** 어깨동무 상대는 따라 할 대상이 아니므로 흐리게 그립니다. */
const PARTNER_OPACITY = 0.34;

/** 겹친 부위가 한 덩어리로 보이지 않게 부위마다 외곽선을 먼저 깝니다. */
const EDGE = 0.05;

function Shape({ item }: { item: Primitive }) {
  const className = `figure__${item.part}`;
  switch (item.kind) {
    case "line":
      return (
        <>
          {item.edge && <line className="figure__edge" x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2} strokeWidth={item.width + EDGE} />}
          <line className={className} x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2} strokeWidth={item.width} />
        </>
      );
    case "circle":
      return (
        <>
          {item.edge && <circle className="figure__edge" cx={item.cx} cy={item.cy} r={item.r + EDGE / 2} />}
          <circle className={className} cx={item.cx} cy={item.cy} r={item.r} />
        </>
      );
    case "ellipse":
      return <ellipse className={className} cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} />;
    case "path":
      return <path className={className} d={item.d} strokeWidth={item.fill ? undefined : item.width} />;
  }
}

/** 자세 하나를 그립니다. 어깨동무 상대나 양옆 사람은 흐리게 함께 그립니다. */
export function CheerFigure({ pose, beat, mirror = true, className = "" }: {
  pose: Pose;
  beat: number;
  mirror?: boolean;
  className?: string;
}) {
  const frame = pairFrame(pose, beat, { ...DEFAULT_CAMERA, mirror });
  return (
    <svg className={`figure ${className}`} viewBox={FIGURE_VIEWBOX} aria-hidden="true" focusable="false">
      {frame.partner.length > 0 && (
        <g className="figure__partner" opacity={PARTNER_OPACITY * frame.partnerOpacity}>
          {frame.partner.map((item, index) => <Shape key={index} item={item} />)}
        </g>
      )}
      <g>
        {frame.main.map((item, index) => <Shape key={index} item={item} />)}
      </g>
      {frame.front.length > 0 && (
        <g className="figure__partner" opacity={PARTNER_OPACITY * frame.partnerOpacity}>
          {frame.front.map((item, index) => <Shape key={index} item={item} />)}
        </g>
      )}
    </svg>
  );
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * 매 프레임 getBeat()로 박자를 읽어 캐릭터를 움직입니다.
 * 캐릭터만 다시 그리도록 상태를 이 컴포넌트 안에 둡니다.
 */
export function LiveFigure({ timeline, getBeat, onFrame, mirror, active = true, className }: {
  timeline: TimelineKey[];
  getBeat: () => number;
  onFrame?: (beat: number) => void;
  mirror?: boolean;
  active?: boolean;
  className?: string;
}) {
  const [beat, setBeat] = useState(() => getBeat());
  const getBeatRef = useRef(getBeat);
  const onFrameRef = useRef(onFrame);
  getBeatRef.current = getBeat;
  onFrameRef.current = onFrame;

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const tick = () => {
      const next = getBeatRef.current();
      setBeat(next);
      onFrameRef.current?.(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);

  return <CheerFigure pose={samplePose(timeline, beat)} beat={beat} mirror={mirror} className={className} />;
}

/** 화면에 보일 때만 true. 곡 페이지 카드가 스크롤 밖에서 계속 움직이지 않게 합니다. */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "80px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, inView] as const;
}
