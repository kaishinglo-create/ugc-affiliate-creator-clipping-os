/**
 * Smart Setup — reiner Katalog (Daten + ableitende Logik, kein IO).
 *
 * Wahrheiten aus dem kanonischen 905-Tree (HEAD 905235e, Audit A/B/D/F):
 * - Keine Aussage in dieser Datei behauptet eine Live-Verifizierung.
 * - `deriveStatus` gibt NIEMALS VERIFIED_SMOKE, VERIFIED_RUNTIME oder
 *   PRODUCTION_APPROVED zurueck: diese Status duerfen nur durch echte,
 *   reproduzierbare Laufzeit-/Smoke-Nachweise ausserhalb dieser Ableitung
 *   entstehen (Defense-in-depth gegen falsch-positive Setup-Anzeigen).
 * - Unbekannte Kosten blockieren (OD-005): 'paid' und 'unknown-cost' fallen
 *   in der Status-Ableitung immer zuerst auf FREE_ONLY_BLOCKED.
 */

export const SMART_SETUP_VIEWS = [
  'welcome',
  'system-hardware',
  'owner-profile',
  'business-areas',
  'accounts-apis',
  'production-tools',
  'browser-mcp',
  'agents-skills',
  'security-check',
  'setup-center',
  'assistant',
] as const;

export type SmartSetupView = (typeof SMART_SETUP_VIEWS)[number];

export type BusinessAreaId = 'affiliate' | 'creator' | 'clipping' | 'kdp';

export const BUSINESS_AREAS: readonly { id: BusinessAreaId; label: string }[] = [
  { id: 'affiliate', label: 'Affiliate' },
  { id: 'creator', label: 'Creator' },
  { id: 'clipping', label: 'Clipping' },
  { id: 'kdp', label: 'KDP' },
];

export type HardwareProfileId = 'chromebook' | 'mini-pc' | 'production-pc' | 'mac-studio' | 'hybrid';

export const HARDWARE_PROFILES: readonly { id: HardwareProfileId; label: string; description: string }[] = [
  {
    id: 'chromebook',
    label: 'Chromebook / ressourcenschonender Modus',
    description: 'Ressourcenschonender Modus fuer schwache Hardware; lokale Dienste bewusst reduziert, externe Dienste nur nach Freigabe.',
  },
  {
    id: 'mini-pc',
    label: 'Mini-PC',
    description: 'Kompakter Local-first-Rechner mit moderaten Ressourcen fuer den Regelbetrieb.',
  },
  {
    id: 'production-pc',
    label: 'Production-PC',
    description: 'Leistungsfaehiger Local-PC fuer Produktion (viele Kerne, genug RAM).',
  },
  {
    id: 'mac-studio',
    label: 'Mac Studio',
    description: 'Apple-Silicon-Workstation unter macOS mit hohen Ressourcen.',
  },
  {
    id: 'hybrid',
    label: 'Hybrid / Local-first mit bestätigten kostenlosen Diensten',
    description: 'Local-first mit bestaetigten kostenlosen Diensten; nur waehlen, wenn kostenlose Dienste ausdruecklich bestaetigt wurden.',
  },
];

export type ToolCategoryId =
  | 'videoproduktion'
  | 'medienverarbeitung'
  | 'ki-agenten'
  | 'browser-mcp'
  | 'infrastruktur'
  | 'publishing'
  | 'financial';

export const TOOL_CATEGORIES: readonly { id: ToolCategoryId; label: string }[] = [
  { id: 'videoproduktion', label: 'Videoproduktion' },
  { id: 'medienverarbeitung', label: 'Medienverarbeitung' },
  { id: 'ki-agenten', label: 'KI & Agenten' },
  { id: 'browser-mcp', label: 'Browser & MCP' },
  { id: 'infrastruktur', label: 'Infrastruktur' },
  { id: 'publishing', label: 'Publishing' },
  { id: 'financial', label: 'Finanzen' },
];

export type ToolStatus =
  | 'NOT_DETECTED'
  | 'NOT_INSTALLED'
  | 'DISCOVERED'
  | 'ADAPTER_MISSING'
  | 'CONFIGURATION_REQUIRED'
  | 'CONFIGURED_UNVERIFIED'
  | 'VERIFIED_SMOKE'
  | 'VERIFIED_RUNTIME'
  | 'EXTERNAL_BLOCKED'
  | 'FREE_ONLY_BLOCKED'
  | 'STOP_BLOCKED'
  | 'PRODUCTION_APPROVED';

export const TOOL_STATUSES: readonly ToolStatus[] = [
  'NOT_DETECTED',
  'NOT_INSTALLED',
  'DISCOVERED',
  'ADAPTER_MISSING',
  'CONFIGURATION_REQUIRED',
  'CONFIGURED_UNVERIFIED',
  'VERIFIED_SMOKE',
  'VERIFIED_RUNTIME',
  'EXTERNAL_BLOCKED',
  'FREE_ONLY_BLOCKED',
  'STOP_BLOCKED',
  'PRODUCTION_APPROVED',
];

export type ToolRuntimeKind = 'local-binary' | 'local-service' | 'external-service' | 'internal' | 'external-saas';
export type ToolFreeOnly = 'free' | 'paid' | 'unknown-cost' | 'mixed';

export interface ToolCatalogEntry {
  id: string;
  name: string;
  category: ToolCategoryId;
  description: string;
  businessAreas: string[];
  sourceInCanonical: boolean;
  adapterInCanonical: boolean;
  backendCommitted: boolean;
  frontendExisting: boolean;
  onboardingExisting: boolean;
  runtimeKind: ToolRuntimeKind;
  probeId: string | null;
  freeOnly: ToolFreeOnly;
  docsUrl: string | null;
  portalUrl: string | null;
  stopGated?: boolean;
  evidence: string;
  blocker: string | null;
  agentCapabilityHints: string[];
}

const ALL_AREAS: string[] = ['affiliate', 'creator', 'clipping', 'kdp'];

/**
 * Tool-Katalog (37 Eintraege). Flags belegen den committeten 905-Stand:
 * S=sourceInCanonical, Ad=adapterInCanonical, BE=backendCommitted,
 * FE=frontendExisting, OB=onboardingExisting (Smart Setup ist das neue
 * Onboarding, daher OB ueberall false).
 * docsUrl/portalUrl: nur bekannte offizielle Root-/Docs-URLs oder im
 * kanonischen Providerkatalog belegte URLs, sonst null.
 */
export const TOOL_CATALOG: readonly ToolCatalogEntry[] = [
  {
    id: 'remotion',
    name: 'Remotion',
    category: 'videoproduktion',
    description: 'React-basierte Videokomposition und Rendering ueber die bestehende Remotion-Render-Pipeline.',
    businessAreas: ['creator', 'clipping'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: 'https://remotion.dev/',
    portalUrl: null,
    evidence: 'S● Ad● BE● FE○ OB○: src/remotion-render.ts; src/remotion-templates.ts (905)',
    blocker: 'my-video/ fehlt committed; das Composition-Projekt ist nicht im kanonischen Tree vorhanden',
    agentCapabilityHints: ['video-render', 'composition-edit', 'thumbnail-render'],
  },
  {
    id: 'hyperframes',
    name: 'HyperFrames',
    category: 'videoproduktion',
    description: 'Code-basierte HyperFrames-Videokomposition mit eigener Runtime-/Render-Pipeline.',
    businessAreas: ['clipping', 'creator'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'hyperframes',
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S● Ad●(Code) BE○ FE○: src/hyperframes-contract.ts; src/hyperframes-manifest.ts; src/hyperframes-runtime.ts; src/hyperframes-render.ts (905)',
    blocker: 'HyperFrames-Binary im PATH nicht belegt (command -v Exit 1 im Audit); Manifest pinnt die Binary-Version',
    agentCapabilityHints: ['video-render', 'composition-edit', 'motion-graphics'],
  },
  {
    id: 'agnes',
    name: 'Agnes',
    category: 'videoproduktion',
    description: 'Externe Agnes-Video-/Media-Generierung ueber die konfigurierte Worker-API.',
    businessAreas: ['creator', 'clipping'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'external-service',
    probeId: null,
    freeOnly: 'unknown-cost',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S● Ad● BE● FE○: src/agnes-media.ts; src/agnes-video-service.ts; src/video/agnes.ts (905)',
    blocker: 'Kosten/Free-Only nicht verifiziert (unknown-cost; liveVerified false); keine Live-Aktivierung ohne Owner-Freigabe',
    agentCapabilityHints: ['video-generation', 'media-generation'],
  },
  {
    id: 'clipforge',
    name: 'ClipForge',
    category: 'videoproduktion',
    description: 'Interne Clipping-Pipeline (Health/Policy/Approval/Draft); die Generierung ist in 905 dispatch-seitig deaktiviert.',
    businessAreas: ['clipping'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S● Ad●(Health/Policy) BE○ FE○: src/video/clipforge.ts; src/video/clipforge-policy.ts; src/video/clipforge-approval.ts; src/video/clipforge-draft.ts (905); src/jobs.ts: CLIPFORGE_RENDER-Dispatch deaktiviert',
    blocker: 'ClipForge-Generation in 905 deaktiviert (CLIPFORGE_DISPATCH_DISABLED); nur Health/Policy/Approval committet',
    agentCapabilityHints: ['clipping', 'subtitle-policy', 'approval-policy'],
  },
  {
    id: 'opusclip',
    name: 'OpusClip',
    category: 'videoproduktion',
    description: 'Externer SaaS-Clipping-Dienst; im kanonischen Providerkatalog nur ohne Live-Adapter gefuehrt.',
    businessAreas: ['clipping', 'creator'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'mixed',
    docsUrl: 'https://producer.opus.pro/docs/mcp',
    portalUrl: 'https://producer.opus.pro/',
    evidence: 'S○ external-saas: src/api-integration-center/catalog.ts (opusclip liveAdapter:false); public/app.js Setup-Center-Gruppe Creator & Produktion (905)',
    blocker: 'Externer SaaS ohne Live-Adapter in 905 (liveAdapter:false); Credits/Kosten moeglich (mixed)',
    agentCapabilityHints: ['clipping', 'external-video'],
  },
  {
    id: 'klap',
    name: 'Klap',
    category: 'videoproduktion',
    description: 'Externer SaaS-Dienst fuer Short-Format-Clipping; im kanonischen Providerkatalog nur ohne Live-Adapter gefuehrt.',
    businessAreas: ['clipping', 'creator'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'mixed',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: src/api-integration-center/catalog.ts (klap liveAdapter:false); public/app.js Setup-Center-Gruppe (905)',
    blocker: 'Externer SaaS ohne Live-Adapter in 905 (liveAdapter:false); externe Kosten nicht verifiziert',
    agentCapabilityHints: ['clipping', 'short-video'],
  },
  {
    id: 'yaps',
    name: 'YAPS',
    category: 'videoproduktion',
    description: 'Externer Dienst fuer Short-Format-Video; im kanonischen Providerkatalog nur ohne Live-Adapter gefuehrt.',
    businessAreas: ['creator', 'clipping'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'unknown-cost',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: src/api-integration-center/catalog.ts (yaps liveAdapter:false); public/app.js Setup-Center-Gruppe (905)',
    blocker: 'Externer SaaS ohne Live-Adapter in 905 (liveAdapter:false); Kosten unknown-cost (Free-Only-Blocker, OD-005)',
    agentCapabilityHints: ['short-video', 'external-video'],
  },
  {
    id: 'clippingmini',
    name: 'ClippingMini',
    category: 'videoproduktion',
    description: 'Externer SaaS-Clipping-Dienst; im kanonischen Providerkatalog nur ohne Live-Adapter gefuehrt.',
    businessAreas: ['clipping'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'unknown-cost',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: src/api-integration-center/catalog.ts (clippingmini liveAdapter:false); public/app.js Setup-Center-Gruppe (905)',
    blocker: 'Externer SaaS ohne Live-Adapter in 905 (liveAdapter:false); Kosten unknown-cost (Free-Only-Blocker, OD-005)',
    agentCapabilityHints: ['clipping', 'external-video'],
  },
  {
    id: 'higgsfield',
    name: 'Higgsfield',
    category: 'videoproduktion',
    description: 'Externer KI-Video-Dienst; in der bestehenden UI namentlich genannt, aber ohne Provider-Definition mit Live-Adapter.',
    businessAreas: ['creator', 'clipping'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'mixed',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: public/app.js Setup-Center-Gruppe Creator & Produktion; keine Live-Provider-Definition in src/api-integration-center/catalog.ts (905)',
    blocker: 'Externer SaaS ohne Adapter und ohne Provider-Definition in 905; Credits/Kosten moeglich (mixed)',
    agentCapabilityHints: ['video-generation', 'external-video'],
  },
  {
    id: 'ffmpeg',
    name: 'FFmpeg',
    category: 'medienverarbeitung',
    description: 'Lokale Medienverarbeitung (Transcode, Trim, Analyse) in der bestehenden Pipeline.',
    businessAreas: ['clipping', 'creator'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'ffmpeg',
    freeOnly: 'free',
    docsUrl: 'https://ffmpeg.org/',
    portalUrl: null,
    evidence: 'S● Ad● BE● FE●: Media-Pipeline und src/hyperframes-ffprobe.ts nutzen FFmpeg lokal (905), Probe ffmpeg -version',
    blocker: null,
    agentCapabilityHints: ['transcode', 'trim', 'loudness', 'media-probe'],
  },
  {
    id: 'ffprobe',
    name: 'FFprobe',
    category: 'medienverarbeitung',
    description: 'Lokale Medienanalyse (Streams, Dauer, Metadaten) als FFmpeg-Begleittool.',
    businessAreas: ['clipping', 'creator'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'ffprobe',
    freeOnly: 'free',
    docsUrl: 'https://ffmpeg.org/',
    portalUrl: null,
    evidence: 'S● Ad● BE● FE●: src/hyperframes-ffprobe.ts; Media-Pipeline (905), Probe ffprobe -version',
    blocker: null,
    agentCapabilityHints: ['media-probe', 'stream-inspection'],
  },
  {
    id: 'whisper',
    name: 'Whisper',
    category: 'medienverarbeitung',
    description: 'Lokale Transkription ueber die whisper.cpp-CLI in der bestehenden Pipeline.',
    businessAreas: ['clipping', 'creator'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'whisper',
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S●(Pipeline) Ad● BE●: src/transcription.ts (whisper.cpp CLI, Default-Binary whisper) (905)',
    blocker: null,
    agentCapabilityHints: ['transcription', 'subtitles'],
  },
  {
    id: 'comfyui',
    name: 'ComfyUI',
    category: 'medienverarbeitung',
    description: 'Geplante lokale Bildgenerierung (Node-Graphs); in 905 nicht implementiert.',
    businessAreas: ['creator'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-service',
    probeId: null,
    freeOnly: 'free',
    docsUrl: 'https://www.comfy.org/',
    portalUrl: null,
    evidence: 'S○ geplant: keine ComfyUI-Dateien/kein Adapter im 905-Tree (src/lib/public)',
    blocker: 'kein Adapter/keine Installation in 905',
    agentCapabilityHints: ['image-generation'],
  },
  {
    id: 'voice-tts',
    name: 'Voice / TTS (Piper)',
    category: 'medienverarbeitung',
    description: 'Geplante lokale Text-to-Speech-Synthese (Piper); in 905 ist keine Synthese implementiert.',
    businessAreas: ['creator', 'clipping'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'piper',
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○: kein TTS/Piper-Code in 905 (grep src/lib/public leer); Voice nur als Feature-Tag in src/remotion-templates.ts',
    blocker: 'Kein TTS-Adapter in 905; Piper ist nur als kuenftige Probe vorgesehen',
    agentCapabilityHints: ['text-to-speech', 'voiceover'],
  },
  {
    id: 'kdp-layout-export',
    name: 'KDP Layout Export',
    category: 'medienverarbeitung',
    description: 'Geplanter Layout-/Export-Schritt fuer KDP; in 905 nur als Template-Kategorie vorhanden.',
    businessAreas: ['kdp'],
    sourceInCanonical: true,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S◐(Template-Kategorie) Ad○: src/remotion-templates.ts (905)',
    blocker: 'Kein eigener Layout-Export-Adapter in 905; nur Template-Kategorie vorhanden',
    agentCapabilityHints: ['kdp-layout', 'export'],
  },
  {
    id: 'ollama',
    name: 'Ollama',
    category: 'ki-agenten',
    description: 'Lokale LLM-Laufzeit; lokal kostenlos, die Cloud-Variante kann Kosten verursachen (mixed).',
    businessAreas: [...ALL_AREAS],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-service',
    probeId: 'ollama',
    freeOnly: 'mixed',
    docsUrl: 'https://docs.ollama.com/api',
    portalUrl: null,
    evidence: 'S● Ad● BE●: src/ollama.ts; src/api-integration-center/catalog.ts (ollama_local/ollama_cloud) (905)',
    blocker: 'Cloud-Nutzung kann Kosten verursachen (402 bei Credit-Erscheopfung in der Praxis); lokal kostenlos — daher mixed statt free',
    agentCapabilityHints: ['chat', 'embeddings', 'local-ai'],
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    category: 'ki-agenten',
    description: 'Dev-Tooling (Coding-Agent), getrennt von den UGC-Runtime-Agenten des Produkts.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'opencode',
    freeOnly: 'mixed',
    docsUrl: 'https://opencode.ai/',
    portalUrl: null,
    evidence: 'S○(Dev-Tooling): nur Chat-Provider-Definition opencode_free in src/api-integration-center/catalog.ts; kein UGC-Runtime-Agent (905)',
    blocker: 'OpenCode ist Dev-Tooling und kein UGC-Runtime-Adapter; Modellkosten je nach Anbieter mixed',
    agentCapabilityHints: ['coding-agent', 'dev-tooling'],
  },
  {
    id: 'chromium',
    name: 'Chromium',
    category: 'browser-mcp',
    description: 'Lokaler Chromium-Browser als Basis fuer Browser-Gateway/CDP (Probe chromium, Fallback google-chrome).',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'chromium',
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'browser-runtime-host/package.json (postinstall: playwright install chromium); src/browser-gateway.ts CDP (905)',
    blocker: 'Chromium-Binary ist nicht committet; die Laufzeit wird ueber die Probe chromium/google-chrome geprueft',
    agentCapabilityHints: ['browser-automation', 'cdp', 'web-research'],
  },
  {
    id: 'playwright',
    name: 'Playwright',
    category: 'browser-mcp',
    description: 'Browser-Automatisierung ueber den browser-runtime-host (CDP-Host); das Paket ist im 905-Tree nicht committet vorhanden.',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-service',
    probeId: null,
    freeOnly: 'free',
    docsUrl: 'https://playwright.dev/',
    portalUrl: null,
    evidence: 'S●(browser-runtime-host) Ad●: browser-runtime-host/package.json (playwright ^1.65.1 deklariert); browser-runtime-host/server.mjs; cdp-server.mjs (905)',
    blocker: 'Playwright-Paket fehlt im Tree (browser-runtime-host/node_modules nicht committet); eine Installation erfordert gesonderte Freigabe (Downloads)',
    agentCapabilityHints: ['browser-automation', 'cdp-host'],
  },
  {
    id: 'browser-gateway',
    name: 'Browser Gateway',
    category: 'browser-mcp',
    description: 'Bestehender Browser-Gateway mit Sessions, Tabs und Control-Flow; Side-Effects sind STOP-gated.',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    stopGated: true,
    evidence: 'S● Ad● BE● FE●: src/browser-gateway.ts; Routen /api/browser/* in src/index.ts (905)',
    blocker: null,
    agentCapabilityHints: ['browser-session', 'mcp-tools', 'web-research'],
  },
  {
    id: 'mcp-connectors',
    name: 'MCP Connectors',
    category: 'browser-mcp',
    description: 'Verwaltung von MCP-Connectoren (Konfiguration/Policy); Connectivity ist ohne Probe nicht verifiziert.',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: 'https://modelcontextprotocol.io/',
    portalUrl: null,
    stopGated: true,
    evidence: 'S● Ad● BE● FE●: src/mcp-management.ts; MCP-Panel in public/app.js; /api/mcp/connectors (905)',
    blocker: 'Connectivity ist nicht verifiziert; bestehende Anzeige bildet nur Konfiguration/Policy ab',
    agentCapabilityHints: ['mcp', 'connectors'],
  },
  {
    id: 'api-anything',
    name: 'API Anything (Pilot)',
    category: 'browser-mcp',
    description: 'Lokaler MCP-Pilotserver (pilots/api-anything) als Smoke-Pfad zu externen APIs.',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-service',
    probeId: null,
    freeOnly: 'free',
    docsUrl: 'https://modelcontextprotocol.io/',
    portalUrl: null,
    evidence: 'S●(pilots/api-anything) Ad◐(Pilot/Smoke) BE○: pilots/api-anything/server.mjs; smoke.mjs; package.json @modelcontextprotocol/sdk (905)',
    blocker: 'Nur Pilot/Smoke in 905; kein produktiver Backend-Adapter committet',
    agentCapabilityHints: ['mcp-pilot', 'api-access'],
  },
  {
    id: 'rea',
    name: 'REA',
    category: 'infrastruktur',
    description: 'Reverse-Engineering-MCP-Tooling ausserhalb des Repos (REA-Server); in 905 nicht auditiert.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'external-service',
    probeId: null,
    freeOnly: 'unknown-cost',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○: kein REA-Code im 905-Tree; Runtime ausserhalb Repo',
    blocker: 'Runtime außerhalb Repo, nicht auditiert',
    agentCapabilityHints: ['reverse-engineering', 'mcp-tools'],
  },
  {
    id: 'firecrawl',
    name: 'Firecrawl',
    category: 'infrastruktur',
    description: 'Externer SaaS-Dienst fuer Web-Scraping/Crawling zur Recherche.',
    businessAreas: ['affiliate', 'creator'],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'mixed',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: kein Firecrawl-Adapter im 905-Tree',
    blocker: 'Externer SaaS ohne Adapter in 905; Kosten/Quotas nicht verifiziert (mixed)',
    agentCapabilityHints: ['web-scraping', 'web-research'],
  },
  {
    id: 'fastify-app',
    name: 'Fastify App (UGC OS)',
    category: 'infrastruktur',
    description: 'Die bestehende Fastify/TypeScript-Anwendung selbst (Server-Runtime des Produkts).',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S● Ad● BE●: src/index.ts Fastify-App; package.json fastify ^5 (905)',
    blocker: null,
    agentCapabilityHints: ['api-server'],
  },
  {
    id: 'prisma-postgres',
    name: 'Prisma / PostgreSQL',
    category: 'infrastruktur',
    description: 'Persistenzschicht (Prisma 7 + PostgreSQL) der bestehenden App inklusive Workspace-Kontext.',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: 'psql',
    freeOnly: 'free',
    docsUrl: 'https://www.postgresql.org/',
    portalUrl: null,
    evidence: 'S● Ad● BE●: prisma/schema.prisma (u.a. OperationalPolicy); package.json prisma/@prisma/client (905)',
    blocker: null,
    agentCapabilityHints: ['database', 'persistence'],
  },
  {
    id: 'nodejs-runtime',
    name: 'Node.js Runtime',
    category: 'infrastruktur',
    description: 'Node-Laufzeitumgebung der App (engines >=22.23.4 <23).',
    businessAreas: [],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'node',
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S● Ad● BE●: package.json engines.node; src/index.ts Node/TypeScript-App (905)',
    blocker: null,
    agentCapabilityHints: ['runtime'],
  },
  {
    id: 'python-runtime',
    name: 'Python Runtime',
    category: 'infrastruktur',
    description: 'Lokale Python-3-Laufzeit fuer Hilfs-/Media-Skripte (Probe python3).',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'python3',
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'Probe python3 --version ueber die Discovery-Allowlist; kein committeter Python-Service-Adapter in 905 belegt',
    blocker: 'Kein committeter Python-Service-Adapter in 905; nur Laufzeit-Probe vorgesehen',
    agentCapabilityHints: ['runtime', 'helper-scripts'],
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'infrastruktur',
    description: 'Container-Laufzeit (Probe docker --version); in 905 nur als WT-Entwurf vorhanden.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'docker',
    freeOnly: 'free',
    docsUrl: 'https://www.docker.com/',
    portalUrl: null,
    evidence: 'S○(nur WT-Entwurf): kein committeter Docker-Adapter in 905',
    blocker: 'Nur WT-Entwurf, kein committeter Adapter in 905',
    agentCapabilityHints: ['container-runtime'],
  },
  {
    id: 'github',
    name: 'GitHub (gh / App)',
    category: 'infrastruktur',
    description: 'GitHub-CLI (gh) lokal pruefbar; eine GitHub-App/OAuth-Integration ist in 905 ohne Backend.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'gh',
    freeOnly: 'free',
    docsUrl: 'https://cli.github.com/',
    portalUrl: 'https://github.com/',
    evidence: 'BE○(App): kein GitHub-App-Backend in 905; Probe gh --version ueber die Discovery-Allowlist',
    blocker: 'GitHub-App-Integration in 905 ohne Backend (BE○); nur das lokale gh-Tool ist pruefbar',
    agentCapabilityHints: ['git-hosting', 'oauth-integration'],
  },
  {
    id: 'vercel',
    name: 'Vercel',
    category: 'infrastruktur',
    description: 'Externer Deployment-/Hosting-Dienst; die lokale vercel-CLI ist ueber eine Probe pruefbar.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: 'vercel',
    freeOnly: 'mixed',
    docsUrl: 'https://vercel.com/',
    portalUrl: 'https://vercel.com/',
    evidence: 'Kein Vercel-Deploy-Adapter in 905; nur lokale CLI-Probe vorgesehen',
    blocker: 'Externer SaaS; Deployment nur nach gesonderter Owner-Freigabe (OD-007), keine Live-Aktion in dieser Phase',
    agentCapabilityHints: ['deployment', 'hosting'],
  },
  {
    id: 'neon',
    name: 'Neon',
    category: 'infrastruktur',
    description: 'Externer PostgreSQL-Hosting-Dienst (serverless Postgres).',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'mixed',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: kein Neon-Adapter in 905; die App nutzt PostgreSQL ueber DATABASE_URL/Prisma',
    blocker: 'Externer SaaS ohne Adapter in 905; Kosten/Quotas nicht verifiziert (mixed)',
    agentCapabilityHints: ['database-hosting'],
  },
  {
    id: 'render',
    name: 'Render',
    category: 'infrastruktur',
    description: 'Externer Hosting-Dienst fuer Web-Anwendungen.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'mixed',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: kein Render-Adapter in 905',
    blocker: 'Externer SaaS ohne Adapter in 905; Deployment nur nach gesonderter Owner-Freigabe (OD-007)',
    agentCapabilityHints: ['deployment', 'hosting'],
  },
  {
    id: 'netlify',
    name: 'Netlify',
    category: 'infrastruktur',
    description: 'Externer Hosting-Dienst fuer Web-Anwendungen und statische Sites.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'external-saas',
    probeId: null,
    freeOnly: 'mixed',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S○ external-saas: kein Netlify-Adapter in 905',
    blocker: 'Externer SaaS ohne Adapter in 905; Deployment nur nach gesonderter Owner-Freigabe (OD-007)',
    agentCapabilityHints: ['deployment', 'hosting'],
  },
  {
    id: 'git',
    name: 'Git',
    category: 'infrastruktur',
    description: 'Lokales Versionskontroll-Tool (Probe git --version); kein App-Backend-Adapter.',
    businessAreas: [],
    sourceInCanonical: false,
    adapterInCanonical: false,
    backendCommitted: false,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'local-binary',
    probeId: 'git',
    freeOnly: 'free',
    docsUrl: 'https://git-scm.com/',
    portalUrl: null,
    evidence: 'Lokales Tool, BE○: Probe git --version; das 905-Repo selbst ist git-basiert',
    blocker: 'Kein Backend-Adapter in der App (BE○); rein lokales Tool',
    agentCapabilityHints: ['version-control'],
  },
  {
    id: 'publishing-engine',
    name: 'Publishing Engine',
    category: 'publishing',
    description: 'Bestehende Publishing-Engine mit Approval-Gates fuer Veroeffentlichungsjobs; STOP-gated, kein Bypass.',
    businessAreas: ['affiliate', 'creator', 'clipping'],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: true,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    stopGated: true,
    evidence: 'S● Ad●(gated) BE● FE◐: src/publishing.ts; src/publishing-adapters.ts; Publishing-Routen/Approval-Gates in src/index.ts (905)',
    blocker: 'Jeder Dispatch ist Approval-/STOP-gated; kein Bypass ueber Smart Setup',
    agentCapabilityHints: ['publishing', 'approval-gate', 'scheduling'],
  },
  {
    id: 'financial-runtime',
    name: 'Financial Runtime',
    category: 'financial',
    description: 'Bestehende Financial-Engine (Report, Adjustments, Worklogs) mit Audit-Events; Frontend in 905 noch nicht ausgebaut.',
    businessAreas: [...ALL_AREAS],
    sourceInCanonical: true,
    adapterInCanonical: true,
    backendCommitted: true,
    frontendExisting: false,
    onboardingExisting: false,
    runtimeKind: 'internal',
    probeId: null,
    freeOnly: 'free',
    docsUrl: null,
    portalUrl: null,
    evidence: 'S● BE◐ FE○: src/financial-engine.ts; Routen /api/financial/* in src/index.ts (905)',
    blocker: 'Backend teilweise vorhanden (BE◐); Frontend in 905 noch nicht ausgebaut (FE○)',
    agentCapabilityHints: ['financial-report', 'adjustments', 'worklogs'],
  },
];

/**
 * Leitet den ehrlichen Tool-Status ab. Verbindliche Praezedenz (Reihenfolge):
 * 1. freeOnly 'paid'|'unknown-cost' -> FREE_ONLY_BLOCKED
 * 2. stopGated && ctx.stopActive===true -> STOP_BLOCKED
 * 3. runtimeKind 'external-saas' -> EXTERNAL_BLOCKED
 * 4. !sourceInCanonical && !adapterInCanonical && probe?.installed!==true -> NOT_DETECTED
 * 5. sourceInCanonical && !adapterInCanonical -> ADAPTER_MISSING
 * 6. runtimeKind 'local-binary' && probe?.installed===false -> NOT_INSTALLED
 * 7. probe?.installed===true -> DISCOVERED
 * 8. adapterInCanonical && backendCommitted -> CONFIGURED_UNVERIFIED
 * 9. sonst -> CONFIGURATION_REQUIRED
 *
 * NIEMALS VERIFIED_SMOKE / VERIFIED_RUNTIME / PRODUCTION_APPROVED aus dieser
 * Ableitung zurueckgeben: verifizierte Status brauchen echte Nachweise.
 */
export function deriveStatus(
  entry: ToolCatalogEntry,
  probe: { installed: boolean | null; version: string | null } | null,
  ctx: { stopActive: boolean | null },
): ToolStatus {
  if (entry.freeOnly === 'paid' || entry.freeOnly === 'unknown-cost') return 'FREE_ONLY_BLOCKED';
  if (entry.stopGated && ctx.stopActive === true) return 'STOP_BLOCKED';
  if (entry.runtimeKind === 'external-saas') return 'EXTERNAL_BLOCKED';
  if (!entry.sourceInCanonical && !entry.adapterInCanonical && probe?.installed !== true) return 'NOT_DETECTED';
  if (entry.sourceInCanonical && !entry.adapterInCanonical) return 'ADAPTER_MISSING';
  if (entry.runtimeKind === 'local-binary' && probe?.installed === false) return 'NOT_INSTALLED';
  if (probe?.installed === true) return 'DISCOVERED';
  if (entry.adapterInCanonical && entry.backendCommitted) return 'CONFIGURED_UNVERIFIED';
  return 'CONFIGURATION_REQUIRED';
}

/**
 * Hardware-Profil-Empfehlung aus Plattform/Kernen/RAM.
 * Regeln: darwin&&>=16GB&&>=8 Kerne -> mac-studio; >=16GB&&>=8 Kerne ->
 * production-pc; >=8GB&&>=4 Kerne -> mini-pc; sonst chromebook.
 * 'hybrid' wird NUR zurueckgegeben, wenn opts.confirmedFreeServices===true
 * (bestaetigte kostenlose Dienste) — und ersetzt dann nur den
 * chromebook-Fallback (schwache lokale Hardware wird durch bestaetigte
 * kostenlose Dienste ergaenzt); staerkere Profile behalten ihre Regeln oben.
 */
export function recommendHardwareProfile(
  hw: { platform: string; cpuCount: number; totalMemMb: number },
  opts?: { confirmedFreeServices?: boolean },
): string {
  if (hw.platform === 'darwin' && hw.totalMemMb >= 16384 && hw.cpuCount >= 8) return 'mac-studio';
  if (hw.totalMemMb >= 16384 && hw.cpuCount >= 8) return 'production-pc';
  if (hw.totalMemMb >= 8192 && hw.cpuCount >= 4) return 'mini-pc';
  if (opts?.confirmedFreeServices === true) return 'hybrid';
  return 'chromebook';
}

export interface OwnerDecision {
  id: string;
  title: string;
  problem: string;
  evidence: string;
  recommended: string;
  alternatives: string[];
  dependencies: string[];
  impacts: string[];
  status: 'OPEN';
  approvalEffect: 'none';
}

/**
 * Owner-Entscheidungen O1..O9. Alle Status 'OPEN'; approvalEffect ist je
 * Eintrag 'none' — eine Vormerkung/Notiz loest keine Freigabe aus.
 */
export const OWNER_DECISIONS: readonly OwnerDecision[] = [
  {
    id: 'O1',
    title: 'Kanonischer Branch',
    problem: 'Welcher Branch ist der kanonische Stand fuer Smart Setup?',
    evidence: '905235e ist dreifach belegt (integration/ugc-canonical, integration/orchestrator-v32-20261216T2105Z, integration/full-system-reconciliation-20261216) ohne eigenen Smart-Setup-Worktree-Branch als Kanon.',
    recommended: '905235e als kanonischen Stand best\u00e4tigen; keinen eigenen Kanon-Worktree/Branch einf\u00fchren.',
    alternatives: ['Eigenen Smart-Setup-Branch als Kanon erkl\u00e4ren', 'Kanon erst nach Merge aller Overlays festlegen'],
    dependencies: [],
    impacts: ['TRM-01 Canonical Freeze', 'Jede Tool-Feststellung im Katalog bezieht sich auf 905'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O2',
    title: 'Dirty-Overlays',
    problem: 'Haupt-Worktree (306) und Orchestrator-Worktree (190) sind dirty und ungekl\u00e4rt; \u00dcbernahme oder Verwerfung ist offen.',
    evidence: 'Baseline \u00a71: Haupt-WT HEAD 5e8f8a40 dirty=306; Orchestrator-WT HEAD 905235e dirty=190 (Z\u00e4hlung am 2026-12-18).',
    recommended: 'Overlays getrennt sichten und je Datei entscheiden; bis dahin nur den committeten 905-Stand als Katalogwahrheit verwenden.',
    alternatives: ['Overlays pauschal verwerfen', 'Overlays pauschal in den Kanon \u00fcbernehmen'],
    dependencies: ['O1'],
    impacts: ['TRM-02 Runtime Consolidation', 'Keine Tool-Aussage darf sich auf uncommittete Overlay-Dateien st\u00fctzen'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O3',
    title: 'Remotion my-video/',
    problem: 'Das Remotion-Composition-Projekt my-video/ fehlt committet; Remotion-Rendering ist ohne Composition-Projekt nicht lauff\u00e4hig belegt.',
    evidence: 'my-video/ existiert im 905-Tree nicht (ls: No such file or directory); src/remotion-render.ts und src/remotion-templates.ts sind vorhanden.',
    recommended: 'my-video/ als committete Composition-Quelle bereitstellen oder Remotion als blockiert f\u00fchren, bis das Projekt committet ist.',
    alternatives: ['Composition-Projekt erst in TRM-03 provisionieren', 'Remotion durch HyperFrames ersetzen (O5)'],
    dependencies: ['O1'],
    impacts: ['TRM-03 Local Runtime Provisioning', 'Katalog-Eintrag remotion bleibt bis dahin mit Blocker gef\u00fchrt'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O4',
    title: 'ClipForge-Generation',
    problem: 'Die ClipForge-Generation ist in 905 deaktiviert; offen ist, ob/wann der Dispatch aktiviert wird.',
    evidence: 'src/jobs.ts: CLIPFORGE_RENDER-Dispatch wirft CLIPFORGE_DISPATCH_DISABLED; Health/Policy/Approval/Draft sind in src/video/clipforge*.ts committet.',
    recommended: 'ClipForge vorerst nur als Health/Policy/Approval fuehren; Aktivierung der Generation als eigenen, freigabepflichtigen Schritt entscheiden.',
    alternatives: ['Dispatch sofort aktivieren', 'ClipForge durch andere Clipping-Tools ersetzen'],
    dependencies: ['O1'],
    impacts: ['TRM-02 Runtime Consolidation', 'Clipping-Produktion bleibt bis zur Entscheidung ueber andere Wege beschraenkt'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O5',
    title: 'HyperFrames-Binary',
    problem: 'Das HyperFrames-Binary ist im PATH nicht belegt; das Manifest pinnt eine Version, die Installation ist offen.',
    evidence: 'command -v hyperframes Exit 1 im Audit; src/hyperframes-manifest.ts pinnt die Binary-Version; Code in src/hyperframes-*.ts committet.',
    recommended: 'Binary in TRM-03 aus dem Manifest reproduzierbar provisionieren (freigabepflichtig) oder HyperFrames als nicht installiert (NOT_INSTALLED) fuehren.',
    alternatives: ['HyperFrames fallen lassen und nur Remotion nutzen (O3)', 'Binary vom Manifest abweichend per Hand installieren'],
    dependencies: ['O3'],
    impacts: ['TRM-03 Local Runtime Provisioning', 'Probe hyperframes entscheidet DISCOVERED/NOT_INSTALLED ehrlich per Laufzeit'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O6',
    title: 'Skills-Inhalte',
    problem: 'Skill-Inhalte liegen doppelt vor (WT-simulierte Inhalte vs. HyperFrames-Lib unter skills/); massgebliche Quelle ist zu entscheiden.',
    evidence: 'skills/hyperframes/** (SKILL.md + manifest.json je Sub-Skill) und skills/registry.json sind committet; abweichende WT-Inhalte sind nicht kanonisch.',
    recommended: 'Die committete skills/-Bibliothek als kanonische Quelle festlegen und WT-simulierte Inhalte nicht als Kanon uebernehmen.',
    alternatives: ['WT-Inhalte zusaetzlich mergen', 'Skills erst nach Evaluation/Review in TRM-05 akzeptieren'],
    dependencies: ['O1', 'O2'],
    impacts: ['TRM-02 Runtime Consolidation', 'Agents-Skills-Ansicht darf nur evaluiert-aktive Skills als aktiv zeigen'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O7',
    title: 'Ollama-Kosten / Free-Only',
    problem: 'Ollama ist lokal kostenlos, die Cloud-Variante kostet; der Chat-Provider big-pickle und Cloud-402 sind in beiden Trees belegt.',
    evidence: 'src/chat-providers.ts:27 model big-pickle (905 und Haupt-Tree); Ollama Cloud liefert bei Credit-Erscheopfung 402; Katalog-Eintrag ollama ist mixed.',
    recommended: 'Ollama strikt local-first betreiben; Cloud nur mit ausdruecklicher Owner-Freigabe und Kostenbestaetigung, sonst unknown-cost/paid blockieren.',
    alternatives: ['Ollama Cloud als Standard freigeben', 'Ollama komplett streichen'],
    dependencies: [],
    impacts: ['TRM-01/03', 'Free-Only-Regel OD-005 ist in deriveStatus Stufe 1 hart verdrahtet'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O8',
    title: 'Varianten-Sichtung',
    problem: 'Mehrere Varianten/Worktrees sind zu sichten und zu entscheiden (db-recovery-Duo, phase-l, frontend-design, second-production).',
    evidence: 'Audit F \u00a75: db-recovery Duo, phase-l, frontend-design und second-production als zu sichtende Varianten benannt.',
    recommended: 'Jede Variante einzeln gegen 905 difffen und entscheiden (uebernehmen/verwerfen/behalten); keine pauschale \u00dcbernahme.',
    alternatives: ['Varianten alle verwerfen', 'Varianten ohne Sichtung uebernehmen'],
    dependencies: ['O1', 'O2'],
    impacts: ['TRM-02 Runtime Consolidation', 'Unentschiedene Varianten duerfen keine Tool-Status im Katalog veraendern'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
  {
    id: 'O9',
    title: 'Optionale Integrationen',
    problem: 'Optionale Integrationen sind zu entscheiden: GitHub-App, Vercel, Docker und REA-Server — gewuenscht oder nicht?',
    evidence: '905: GitHub-App ohne Backend (BE\u25cb), Vercel nur CLI-Probe, Docker nur WT-Entwurf, REA Runtime ausserhalb Repo und nicht auditiert.',
    recommended: 'Je Integration einzeln entscheiden; bis dahin ehrlich als nicht vorhanden/extern blockiert fuehren und keine Live-Calls ausf\u00fchren.',
    alternatives: ['Alle vier sofort integrieren', 'Alle vier endgueltig streichen'],
    dependencies: ['O1', 'O7'],
    impacts: ['TRM-04 Backend Integration', 'Deployment-/Hosting-Katalogeintraege bleiben EXTERNAL_BLOCKED bis zur Freigabe (OD-007)'],
    status: 'OPEN',
    approvalEffect: 'none',
  },
];

export interface SetupPhase {
  id: string;
  title: string;
  dependsOn: string[];
  description: string;
  gate: string;
}

export const SETUP_PHASES: readonly SetupPhase[] = [
  {
    id: 'TRM-01',
    title: 'Canonical Freeze & Owner Decision Packet',
    dependsOn: [],
    description: 'Kanonischen Stand (905235e) einfrieren und das Owner-Entscheidungspaket O1..O9 als offene Vormerkungen festhalten.',
    gate: 'Kanon-Ref 905235e bestaetigt; O1..O9 dokumentiert (approvalEffect none), keine Freigabe aus Vormerkungen.',
  },
  {
    id: 'TRM-02',
    title: 'Runtime Consolidation',
    dependsOn: ['TRM-01'],
    description: 'Runtime-Quellen konsolidieren: committeten Stand von Dirty-Overlays trennen und Varianten sichtbar entscheiden.',
    gate: 'Keine Tool-Aussage beruht auf uncommitteten Overlay-Dateien; Konsolidierung ist nachvollziehbar dokumentiert.',
  },
  {
    id: 'TRM-03',
    title: 'Local Runtime Provisioning',
    dependsOn: ['TRM-02'],
    description: 'Lokale Runtimes/Binaries (z.B. HyperFrames, Chromium, my-video/) nur mit Freigabe bereitstellen; Free-Only pruefen.',
    gate: 'Installationen reproduzierbar und freigegeben; unbekannte Kosten blockieren (OD-005); STOP wird respektiert.',
  },
  {
    id: 'TRM-04',
    title: 'Backend Integration',
    dependsOn: ['TRM-02'],
    description: 'Backend-Routen und Adapter mit AuthZ/Workspace-Trennung verdrahten; keine externen Live-Calls ohne Approval.',
    gate: 'Routen laufen unter requireAuthWorkspace/withWorkspaceTransaction; keine Secrets in Antworten; keine Live-Aktion ohne Freigabe.',
  },
  {
    id: 'TRM-05',
    title: 'Real Runtime Acceptance',
    dependsOn: ['TRM-03', 'TRM-04'],
    description: 'Echte Laufzeit-/Smoke-Nachweise je Tool erbringen; simulierte Verifizierungen sind verboten.',
    gate: 'VERIFIED-Status nur aus reproduzierbaren Nachweisen (Probe + Smoke), nie aus deriveStatus allein.',
  },
  {
    id: 'TRM-06',
    title: 'Tool & Runtime Manager',
    dependsOn: ['TRM-05'],
    description: 'Tool- und Runtime-Manager zeigt ehrliche Status nach der deriveStatus-Praezedenz inklusive STOP/Kosten-Blockern.',
    gate: 'Statusmodell wird transparent angezeigt; FREE_ONLY_BLOCKED/STOP_BLOCKED/EXTERNAL_BLOCKED sind sichtbar statt versteckt.',
  },
  {
    id: 'TRM-07',
    title: 'Smart Onboarding Integration',
    dependsOn: ['TRM-06'],
    description: 'Smart Setup in die Oberflaeche verdrahten: Views, Fortschritt (workspace-isoliert persistiert) und Plan aus dem Katalog.',
    gate: 'Fortschritt wird validiert (keine Secret-Felder) und workspace-isoliert gespeichert; keine Installation/Aktivierung durch blosses Anzeigen.',
  },
  {
    id: 'TRM-08',
    title: 'Gesamt-Abnahme',
    dependsOn: ['TRM-07'],
    description: 'Gesamt-Abnahme mit Evidence ueber alle Phasen; Produktionsfreigabe bleibt ein getrennter Owner-Schritt.',
    gate: 'Evidence vollstaendig; Gesamt-Abnahme dokumentiert. Produktionsaktivierung nur nach separater Owner-Freigabe (OD-007).',
  },
];

export interface SetupPlanToolRef {
  id: string;
  name: string;
}

export interface SetupPlanPhase extends SetupPhase {
  matchedTools: SetupPlanToolRef[];
}

const BUSINESS_AREA_IDS = new Set<string>(BUSINESS_AREAS.map((area) => area.id));
const HARDWARE_PROFILE_IDS = new Set<string>(HARDWARE_PROFILES.map((profile) => profile.id));
const OWNER_DECISION_IDS = new Set<string>(OWNER_DECISIONS.map((decision) => decision.id));
const SMART_SETUP_VIEW_IDS = new Set<string>(SMART_SETUP_VIEWS);

/**
 * Baut einen deterministischen Setup-Plan. Unbekannte businessAreas/Tools
 * werden verworfen (gefiltert); hardwareProfileId faellt ohne gueltige
 * Angabe auf den ressourcenschonenden Default 'chromebook' zurueck.
 * matchedTools ist je Phase dieselbe Liste (IDs+Namen) der Katalogeintraege,
 * die zu den gewaehlten Bereichen oder explizit gewaehlten Tools passen.
 */
export function buildSetupPlan(input: {
  businessAreas?: string[];
  selectedToolIds?: string[];
  hardwareProfileId?: string;
}): {
  hardwareProfileId: string;
  businessAreas: string[];
  phases: SetupPlanPhase[];
  note: string;
} {
  const seenAreas = new Set<string>();
  const businessAreas: string[] = [];
  for (const area of input.businessAreas ?? []) {
    if (typeof area === 'string' && BUSINESS_AREA_IDS.has(area) && !seenAreas.has(area)) {
      seenAreas.add(area);
      businessAreas.push(area);
    }
  }

  const catalogIds = new Set<string>(TOOL_CATALOG.map((entry) => entry.id));
  const selectedToolIdSet = new Set<string>();
  for (const id of input.selectedToolIds ?? []) {
    if (typeof id === 'string' && catalogIds.has(id)) selectedToolIdSet.add(id);
  }

  const matchedTools: SetupPlanToolRef[] = TOOL_CATALOG.filter(
    (entry) =>
      selectedToolIdSet.has(entry.id) ||
      entry.businessAreas.some((area) => seenAreas.has(area)),
  ).map((entry) => ({ id: entry.id, name: entry.name }));

  const hardwareProfileId =
    typeof input.hardwareProfileId === 'string' && HARDWARE_PROFILE_IDS.has(input.hardwareProfileId)
      ? input.hardwareProfileId
      : 'chromebook';

  const phases: SetupPlanPhase[] = SETUP_PHASES.map((phase) => ({
    ...phase,
    dependsOn: [...phase.dependsOn],
    matchedTools: matchedTools.map((tool) => ({ ...tool })),
  }));

  return {
    hardwareProfileId,
    businessAreas,
    phases,
    note: 'Keine Installation/Aktivierung/Freigabe in dieser Phase',
  };
}

export const PROGRESS_KEY = 'smart_setup_v2';

export interface SmartSetupProgress {
  version: 2;
  currentStep?: string;
  businessAreas?: string[];
  selectedToolIds?: string[];
  hardwareProfileId?: string;
  ownerProfile?: { displayName?: string; goals?: string };
  decisionNotes?: Record<string, string>;
}

const SECRET_KEY_RE = /pass|secret|token|api[-_]?key|credential|authorization/i;
const PROGRESS_ALLOWED_KEYS = new Set([
  'version',
  'currentStep',
  'businessAreas',
  'selectedToolIds',
  'hardwareProfileId',
  'ownerProfile',
  'decisionNotes',
]);
const OWNER_PROFILE_ALLOWED_KEYS = new Set(['displayName', 'goals']);

function progressError(code: 'SECRET_FIELD_REJECTED' | 'UNKNOWN_FIELD_REJECTED' | 'INVALID_PROGRESS'): Error {
  return Object.assign(new Error(code), { code });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Tiefe Secret-Pruefung: Jede unbekannte Key (tief, auch in Arrays) mit
 * /pass|secret|token|api[-_]?key|credential|authorization/i im Namen wird
 * mit 'SECRET_FIELD_REJECTED' abgelehnt — vor jeder anderen Pruefung.
 */
function assertNoSecretKeys(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) assertNoSecretKeys(item);
    return;
  }
  if (isRecord(value)) {
    for (const key of Object.keys(value)) {
      if (SECRET_KEY_RE.test(key)) throw progressError('SECRET_FIELD_REJECTED');
      assertNoSecretKeys(value[key]);
    }
  }
}

/**
 * Validiert einen Smart-Setup-Fortschritt gegen die Allowlist und gibt ein
 * typisiertes Objekt zurueck (version wird auf 2 normalisiert).
 * Fehler (Error mit code-Text und .code):
 * - 'SECRET_FIELD_REJECTED': tiefe Key mit Secret-Muster im Namen
 * - 'UNKNOWN_FIELD_REJECTED': unbekannte sonstige Keys (tief; bei
 *   decisionNotes zaehlen nur O1..O9 als bekannte Keys)
 * - 'INVALID_PROGRESS': Typ-/Laengen-/Wertefehler
 */
export function sanitizeProgress(input: unknown): SmartSetupProgress {
  assertNoSecretKeys(input);
  if (!isRecord(input)) throw progressError('INVALID_PROGRESS');

  for (const key of Object.keys(input)) {
    if (!PROGRESS_ALLOWED_KEYS.has(key)) throw progressError('UNKNOWN_FIELD_REJECTED');
  }

  if ('version' in input && input.version !== 2) throw progressError('INVALID_PROGRESS');

  const out: SmartSetupProgress = { version: 2 };

  if ('currentStep' in input) {
    const currentStep = input.currentStep;
    if (typeof currentStep !== 'string' || !SMART_SETUP_VIEW_IDS.has(currentStep)) {
      throw progressError('INVALID_PROGRESS');
    }
    out.currentStep = currentStep;
  }

  if ('businessAreas' in input) {
    const businessAreas = input.businessAreas;
    if (
      !Array.isArray(businessAreas) ||
      businessAreas.some((area) => typeof area !== 'string' || !BUSINESS_AREA_IDS.has(area))
    ) {
      throw progressError('INVALID_PROGRESS');
    }
    out.businessAreas = [...(businessAreas as string[])];
  }

  if ('selectedToolIds' in input) {
    const selectedToolIds = input.selectedToolIds;
    if (
      !Array.isArray(selectedToolIds) ||
      selectedToolIds.length > 100 ||
      selectedToolIds.some((id) => typeof id !== 'string' || id.length > 64)
    ) {
      throw progressError('INVALID_PROGRESS');
    }
    out.selectedToolIds = [...(selectedToolIds as string[])];
  }

  if ('hardwareProfileId' in input) {
    const hardwareProfileId = input.hardwareProfileId;
    if (typeof hardwareProfileId !== 'string' || !HARDWARE_PROFILE_IDS.has(hardwareProfileId)) {
      throw progressError('INVALID_PROGRESS');
    }
    out.hardwareProfileId = hardwareProfileId;
  }

  if ('ownerProfile' in input) {
    const ownerProfile = input.ownerProfile;
    if (!isRecord(ownerProfile)) throw progressError('INVALID_PROGRESS');
    for (const key of Object.keys(ownerProfile)) {
      if (!OWNER_PROFILE_ALLOWED_KEYS.has(key)) throw progressError('UNKNOWN_FIELD_REJECTED');
    }
    const clean: { displayName?: string; goals?: string } = {};
    if ('displayName' in ownerProfile) {
      const displayName = ownerProfile.displayName;
      if (typeof displayName !== 'string' || displayName.length > 80) throw progressError('INVALID_PROGRESS');
      clean.displayName = displayName;
    }
    if ('goals' in ownerProfile) {
      const goals = ownerProfile.goals;
      if (typeof goals !== 'string' || goals.length > 280) throw progressError('INVALID_PROGRESS');
      clean.goals = goals;
    }
    out.ownerProfile = clean;
  }

  if ('decisionNotes' in input) {
    const decisionNotes = input.decisionNotes;
    if (!isRecord(decisionNotes)) throw progressError('INVALID_PROGRESS');
    const clean: Record<string, string> = {};
    for (const key of Object.keys(decisionNotes)) {
      if (!OWNER_DECISION_IDS.has(key)) throw progressError('UNKNOWN_FIELD_REJECTED');
      const note = decisionNotes[key];
      if (typeof note !== 'string' || note.length > 280) throw progressError('INVALID_PROGRESS');
      clean[key] = note;
    }
    out.decisionNotes = clean;
  }

  return out;
}
