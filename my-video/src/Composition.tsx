import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Composition,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

type Props = Record<string, unknown>;

const calculateMetadata: CalculateMetadataFunction<Props> = () => {
  return {};
};

const FadeSlideIn: React.FC<{
  children: React.ReactNode;
  durationInFrames?: number;
}> = ({ children, durationInFrames = 30 }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, Math.min(21, durationInFrames)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const translateY = interpolate(frame, [0, durationInFrames], [30, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div style={{ opacity, transform: `translateY(${translateY}px)`, textAlign: "center", padding: "0 80px" }}>
      {children}
    </div>
  );
};

const DigitalOSVideo: React.FC<Props> = () => {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0F172A",
        justifyContent: "center",
        alignItems: "center",
        color: "#E5E7EB",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
      }}
    >
      <Sequence from={0} durationInFrames={Math.round(fps * 4)}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <FadeSlideIn durationInFrames={Math.round(fps * 0.8)}>
            <div style={{ fontSize: 44, lineHeight: 1.35, fontWeight: 500 }}>
              Stell dir vor, dein gesamtes digitales Business vereint sich in einem einzigen
              intelligenten Betriebssystem.
            </div>
          </FadeSlideIn>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={Math.round(fps * 4)} durationInFrames={Math.round(fps * 3)}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <FadeSlideIn durationInFrames={Math.round(fps * 0.8)}>
            <div style={{ fontSize: 56, lineHeight: 1.3, fontWeight: 700, letterSpacing: 1 }}>
              <span style={{ color: "#34D399" }}>Affiliate</span>
              <span style={{ color: "#9CA3AF" }}> · </span>
              <span style={{ color: "#60A5FA" }}>Creator</span>
              <span style={{ color: "#9CA3AF" }}> · </span>
              <span style={{ color: "#F59E0B" }}>Clipping</span>
              <span style={{ color: "#9CA3AF" }}> · </span>
              <span style={{ color: "#A78BFA" }}>KDP</span>
            </div>
          </FadeSlideIn>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={Math.round(fps * 7)} durationInFrames={Math.round(fps * 4)}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <FadeSlideIn durationInFrames={Math.round(fps * 0.8)}>
            <div style={{ fontSize: 40, lineHeight: 1.4, fontWeight: 500 }}>
              Eine KI-Workforce, die Aufgaben übernimmt, Prozesse automatisiert und Entscheidungen
              vorbereitet.
            </div>
          </FadeSlideIn>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={Math.round(fps * 11)} durationInFrames={Math.round(fps * 3)}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <FadeSlideIn durationInFrames={Math.round(fps * 0.8)}>
            <div style={{ fontSize: 40, lineHeight: 1.4, fontWeight: 500 }}>
              Ein intelligenter Assistent, der dein Unternehmen versteht.
            </div>
          </FadeSlideIn>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={Math.round(fps * 14)} durationInFrames={Math.round(fps * 3)}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <FadeSlideIn durationInFrames={Math.round(fps * 0.8)}>
            <div style={{ fontSize: 40, lineHeight: 1.4, fontWeight: 500 }}>
              Alle Kennzahlen. Alle Geschäftsbereiche. Eine Kommandozentrale.
            </div>
          </FadeSlideIn>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={Math.round(fps * 17)} durationInFrames={Math.round(fps * 3)}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <FadeSlideIn durationInFrames={Math.round(fps * 0.8)}>
            <div style={{ fontSize: 52, lineHeight: 1.3, fontWeight: 700, color: "#F9FAFB" }}>
              Du bestimmst die Strategie.
            </div>
          </FadeSlideIn>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};

export const MyComposition = () => {
  return (
    <Composition
      id="MorningPress"
      component={DigitalOSVideo}
      durationInFrames={600}
      fps={30}
      width={1280}
      height={720}
      calculateMetadata={calculateMetadata}
    />
  );
};
