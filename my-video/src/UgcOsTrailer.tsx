import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * UGC OS – Produkttrailer (POC)
 * Spec: 1920x1080, 30fps, 900 frames (30s), MP4/H.264, local render.
 * Design tokens (Owner Cockpit): #060813 #15182A #9164FA #A855F7 #C084FC #34D399 #FFFFFF
 * Typography target: Inter (fallback to system sans-serif when not installed locally).
 *
 * NOTE: Dashboard images are approved design references (docs/design/*).
 * Metric/example values shown are explicitly labeled as example/visionary where used.
 */

const TOKENS = {
  bg: "#060813",
  card: "#15182A",
  primary: "#9164FA",
  accent: "#A855F7",
  light: "#C084FC",
  success: "#34D399",
  text: "#FFFFFF",
  muted: "rgba(255,255,255,0.72)",
  subtle: "rgba(255,255,255,0.48)",
} as const;

const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";


const Badge: React.FC<{ children: React.ReactNode; tone?: "ref" | "vision" }> = ({
  children,
  tone = "ref",
}) => {
  const color = tone === "vision" ? TOKENS.accent : TOKENS.success;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 18px",
        borderRadius: 10,
        background: "rgba(6,8,19,0.78)",
        border: `1px solid ${color}88`,
        color,
        fontSize: 20,
        fontWeight: 600,
        letterSpacing: 0.4,
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: 99, background: color }} />
      {children}
    </div>
  );
};

const SceneShell: React.FC<{
  children: React.ReactNode;
  accentGlow?: string;
}> = ({ children, accentGlow = TOKENS.primary }) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: TOKENS.bg,
        color: TOKENS.text,
        fontFamily: FONT,
        overflow: "hidden",
      }}
    >
      {/* subtle grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(145,100,250,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(145,100,250,0.06) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />
      {/* glow */}
      <div
        style={{
          position: "absolute",
          top: -220,
          right: -120,
          width: 700,
          height: 700,
          borderRadius: 999,
          background: accentGlow,
          filter: "blur(160px)",
          opacity: 0.28,
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -260,
          left: -120,
          width: 620,
          height: 620,
          borderRadius: 999,
          background: TOKENS.accent,
          filter: "blur(160px)",
          opacity: 0.18,
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

const FadeUp: React.FC<{
  children: React.ReactNode;
  delay?: number;
  y?: number;
}> = ({ children, delay = 0, y = 36 }) => {
  const frame = useCurrentFrame();
  const local = frame - delay;
  const opacity = interpolate(local, [0, 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const translateY = interpolate(local, [0, 22], [y, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return (
    <div style={{ opacity, transform: `translateY(${translateY}px)` }}>{children}</div>
  );
};

const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const scale = spring({ frame, fps, config: { damping: 200 } });
  const lineWidth = interpolate(frame, [10, 50], [0, 420], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return (
    <SceneShell>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ textAlign: "center", transform: `scale(${scale})` }}>
          <FadeUp delay={0} y={20}>
            <div
              style={{
                fontSize: 30,
                color: TOKENS.light,
                letterSpacing: 8,
                fontWeight: 600,
                marginBottom: 28,
                textTransform: "uppercase",
              }}
            >
              Local-first · Free-only · Owner-controlled
            </div>
          </FadeUp>
          <FadeUp delay={8} y={24}>
            <div style={{ fontSize: 112, fontWeight: 800, lineHeight: 1.0, letterSpacing: -2 }}>
              UGC <span style={{ color: TOKENS.primary }}>OS</span>
            </div>
          </FadeUp>
          <div style={{ display: "flex", justifyContent: "center", marginTop: 26 }}>
            <div
              style={{
                width: lineWidth,
                height: 4,
                borderRadius: 4,
                background: `linear-gradient(90deg, ${TOKENS.primary}, ${TOKENS.accent}, ${TOKENS.light})`,
              }}
            />
          </div>
          <FadeUp delay={20} y={20}>
            <div style={{ marginTop: 30, fontSize: 42, color: TOKENS.muted, fontWeight: 500 }}>
              Dein Betriebssystem für Affiliate, Creator & Clipping.
            </div>
          </FadeUp>
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
};

const PillarsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const cards = [
    { title: "Affiliate", desc: "Produkte, Links, Attribution", color: TOKENS.primary },
    { title: "Creator", desc: "Content, Kanäle, Workflows", color: TOKENS.accent },
    { title: "Clipping", desc: "Schnitte, Formate, Export", color: TOKENS.light },
    { title: "KI-Workforce", desc: "Aufgaben mit Freigabe & STOP", color: TOKENS.success },
  ];
  return (
    <SceneShell accentGlow={TOKENS.accent}>
      <AbsoluteFill style={{ padding: "96px 120px" }}>
        <FadeUp delay={0}>
          <div style={{ fontSize: 26, color: TOKENS.light, letterSpacing: 6, fontWeight: 600, marginBottom: 18 }}>
            EIN SYSTEM. VIER GESCHÄFTSBEREICHE.
          </div>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.1, maxWidth: 1100 }}>
            Alles zusammen. <span style={{ color: TOKENS.primary }}>Kontrolliert.</span>
          </div>
        </FadeUp>
        <div style={{ display: "flex", gap: 28, marginTop: 72 }}>
          {cards.map((c, i) => {
            const delay = 10 + i * 8;
            const local = frame - delay;
            const opacity = interpolate(local, [0, 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const y = interpolate(local, [0, 18], [40, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
            return (
              <div
                key={c.title}
                style={{
                  flex: 1,
                  background: TOKENS.card,
                  border: `1px solid ${c.color}55`,
                  borderRadius: 24,
                  padding: "34px 30px",
                  opacity,
                  transform: `translateY(${y}px)`,
                  boxShadow: `0 0 0 1px ${c.color}11, 0 24px 60px rgba(0,0,0,0.35)`,
                }}
              >
                <div style={{ width: 46, height: 6, borderRadius: 6, background: c.color, marginBottom: 24 }} />
                <div style={{ fontSize: 38, fontWeight: 700, marginBottom: 14, color: TOKENS.text }}>{c.title}</div>
                <div style={{ fontSize: 24, lineHeight: 1.45, color: TOKENS.muted }}>{c.desc}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
};

const DashboardScene: React.FC = () => {
  const frame = useCurrentFrame();
  const slide = interpolate(frame, [0, 28], [60, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pan = interpolate(frame, [0, 180], [0, -40], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <SceneShell accentGlow={TOKENS.primary}>
      <AbsoluteFill style={{ padding: "72px 90px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
          <FadeUp delay={0}>
            <div>
              <div style={{ fontSize: 24, color: TOKENS.light, letterSpacing: 5, fontWeight: 600, marginBottom: 14 }}>OWNER COCKPIT</div>
              <div style={{ fontSize: 62, fontWeight: 800, lineHeight: 1.1 }}>
                Eine <span style={{ color: TOKENS.primary }}>Kommandozentrale.</span>
              </div>
            </div>
          </FadeUp>
          <FadeUp delay={10}>
            <Badge tone="ref">Freigegebene Design-Referenz</Badge>
          </FadeUp>
        </div>
        <div
          style={{
            marginTop: 18,
            borderRadius: 28,
            border: `1px solid ${TOKENS.primary}55`,
            background: TOKENS.card,
            padding: 18,
            opacity,
            transform: `translateY(${slide}px)`,
            boxShadow: "0 30px 90px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ borderRadius: 18, overflow: "hidden", height: 640, position: "relative" }}>
            <Img
              src={staticFile("owner-cockpit-command-center.png")}
              style={{
                width: "100%",
                height: "auto",
                transform: `translateY(${pan}px) scale(1.02)`,
                display: "block",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(180deg, rgba(6,8,19,0.0) 55%, rgba(6,8,19,0.55) 100%)",
              }}
            />
          </div>
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
};

const ControlScene: React.FC = () => {
  const frame = useCurrentFrame();
  const items = [
    { t: "STOP / Kill-Switch", d: "Sofortiger Halt bei Risiko.", c: TOKENS.success },
    { t: "Approval-Gates", d: "Keine kritische Aktion ohne Freigabe.", c: TOKENS.primary },
    { t: "Lokale Kontrolle", d: "Free-only, nachvollziehbar, dein System.", c: TOKENS.light },
  ];
  return (
    <SceneShell accentGlow={TOKENS.success}>
      <AbsoluteFill style={{ padding: "96px 120px", flexDirection: "row", display: "flex", gap: 70 }}>
        <div style={{ flex: 1, paddingTop: 30 }}>
          <FadeUp delay={0}>
            <div style={{ fontSize: 24, color: TOKENS.light, letterSpacing: 5, fontWeight: 600, marginBottom: 18 }}>KI-WORKFORCE & KONTROLLE</div>
            <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.1, marginBottom: 28 }}>
              Du bestimmst die <span style={{ color: TOKENS.success }}>Strategie.</span>
            </div>
            <div style={{ fontSize: 30, lineHeight: 1.55, color: TOKENS.muted, maxWidth: 760 }}>
              Die KI-Workforce übernimmt Aufgaben, bereitet Entscheidungen vor und arbeitet innerhalb klarer Grenzen.
            </div>
          </FadeUp>
          <div style={{ marginTop: 44, display: "flex", flexDirection: "column", gap: 18 }}>
            {items.map((it, i) => {
              const delay = 14 + i * 10;
              const local = frame - delay;
              const opacity = interpolate(local, [0, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
              const x = interpolate(local, [0, 16], [30, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
              return (
                <div key={it.t} style={{ display: "flex", gap: 18, alignItems: "flex-start", opacity, transform: `translateX(${x}px)` }}>
                  <div style={{ width: 14, height: 14, borderRadius: 99, background: it.c, marginTop: 10, boxShadow: `0 0 0 6px ${it.c}22` }} />
                  <div>
                    <div style={{ fontSize: 30, fontWeight: 700, color: TOKENS.text }}>{it.t}</div>
                    <div style={{ fontSize: 24, color: TOKENS.muted, marginTop: 4 }}>{it.d}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ width: 700, position: "relative" }}>
          <FadeUp delay={8} y={30}>
            <div
              style={{
                borderRadius: 28,
                border: `1px solid ${TOKENS.accent}55`,
                background: TOKENS.card,
                padding: 16,
                boxShadow: "0 30px 90px rgba(0,0,0,0.45)",
              }}
            >
              <div style={{ borderRadius: 18, overflow: "hidden", height: 620 }}>
                <Img
                  src={staticFile("owner-cockpit-detail-views.png")}
                  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top left" }}
                />
              </div>
            </div>
          </FadeUp>
          <div style={{ position: "absolute", right: 18, bottom: 18 }}>
            <Badge tone="ref">Freigegebene Design-Referenz</Badge>
          </div>
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
};

const MetricsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const metrics = [
    { label: "Kanäle", value: "4", note: "Affiliate · Creator · Clipping · KDP" },
    { label: "Kontrolle", value: "100%", note: "Owner-Approval für kritische Schritte" },
    { label: "Betrieb", value: "Lokal", note: "Free-only / nachvollziehbar" },
  ];
  return (
    <SceneShell accentGlow={TOKENS.primary}>
      <AbsoluteFill style={{ padding: "96px 120px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <FadeUp delay={0}>
            <div>
              <div style={{ fontSize: 24, color: TOKENS.light, letterSpacing: 5, fontWeight: 600, marginBottom: 18 }}>KENNZAHLEN & OWNER CONTROL</div>
              <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.1, maxWidth: 1100 }}>
                Alle Bereiche. <span style={{ color: TOKENS.primary }}>Eine Sicht.</span>
              </div>
            </div>
          </FadeUp>
          <FadeUp delay={8}>
            <Badge tone="vision">Visionäre Darstellung / Beispielwerte</Badge>
          </FadeUp>
        </div>
        <div style={{ display: "flex", gap: 28, marginTop: 64 }}>
          {metrics.map((m, i) => {
            const delay = 10 + i * 8;
            const local = frame - delay;
            const opacity = interpolate(local, [0, 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const y = interpolate(local, [0, 18], [30, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
            return (
              <div
                key={m.label}
                style={{
                  flex: 1,
                  background: TOKENS.card,
                  border: `1px solid ${TOKENS.primary}44`,
                  borderRadius: 24,
                  padding: "36px 34px",
                  opacity,
                  transform: `translateY(${y}px)`,
                }}
              >
                <div style={{ fontSize: 24, color: TOKENS.subtle, fontWeight: 600, letterSpacing: 2, textTransform: "uppercase" }}>{m.label}</div>
                <div style={{ fontSize: 84, fontWeight: 800, color: TOKENS.text, marginTop: 16, lineHeight: 1 }}>{m.value}</div>
                <div style={{ marginTop: 18, fontSize: 24, color: TOKENS.muted, lineHeight: 1.45 }}>{m.note}</div>
              </div>
            );
          })}
        </div>
        <FadeUp delay={42}>
          <div style={{ marginTop: 34, fontSize: 22, color: TOKENS.subtle }}>
            Hinweis: Kennzahlen im Trailer sind illustrative Beispielwerte / Konzeptdarstellung (keine Live-Systemdaten).
          </div>
        </FadeUp>
      </AbsoluteFill>
    </SceneShell>
  );
};

const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const pulse = 1 + Math.sin(frame / 10) * 0.015;
  const glow = interpolate(Math.sin(frame / 12), [-1, 1], [0.25, 0.55]);
  return (
    <SceneShell accentGlow={TOKENS.primary}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ textAlign: "center", transform: `scale(${pulse})` }}>
          <FadeUp delay={0}>
            <div style={{ fontSize: 28, color: TOKENS.light, letterSpacing: 7, fontWeight: 600, marginBottom: 24 }}>UGC AFFILIATE CREATOR CLIPPING OS</div>
          </FadeUp>
          <FadeUp delay={8}>
            <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>
              Baue. Automatisiere. <span style={{ color: TOKENS.primary }}>Kontrolliere.</span>
            </div>
          </FadeUp>
          <FadeUp delay={20}>
            <div style={{ marginTop: 34, fontSize: 34, color: TOKENS.muted }}>
              Local-first. Free-only. Mit STOP & Approval.
            </div>
          </FadeUp>
          <FadeUp delay={32}>
            <div style={{ marginTop: 44, display: "inline-flex", padding: "20px 44px", borderRadius: 18, background: TOKENS.primary, color: "#FFFFFF", fontSize: 30, fontWeight: 700, boxShadow: `0 0 60px rgba(145,100,250,${glow})` }}>
              UGC OS – Owner Cockpit
            </div>
          </FadeUp>
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", bottom: 36, left: 0, right: 0, textAlign: "center", fontSize: 20, color: TOKENS.subtle }}>
        Konzept-Trailer · gerendert lokal mit Remotion · Dashboard-Referenzen freigegeben
      </div>
    </SceneShell>
  );
};

export const UgcOsTrailer: React.FC = () => {
  // Total: 120 + 150 + 180 + 150 + 150 + 150 = 900 frames @ 30fps = 30s
  return (
    <AbsoluteFill style={{ backgroundColor: TOKENS.bg }}>
      <Sequence from={0} durationInFrames={120}>
        <IntroScene />
      </Sequence>
      <Sequence from={120} durationInFrames={150}>
        <PillarsScene />
      </Sequence>
      <Sequence from={270} durationInFrames={180}>
        <DashboardScene />
      </Sequence>
      <Sequence from={450} durationInFrames={150}>
        <ControlScene />
      </Sequence>
      <Sequence from={600} durationInFrames={150}>
        <MetricsScene />
      </Sequence>
      <Sequence from={750} durationInFrames={150}>
        <CtaScene />
      </Sequence>
    </AbsoluteFill>
  );
};

export const UGC_OS_TRAILER = {
  id: "UgcOsTrailer",
  width: 1920,
  height: 1080,
  fps: 30,
  durationInFrames: 900,
} as const;
