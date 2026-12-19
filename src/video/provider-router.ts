import { clipforgeStatus } from './clipforge-adapter.js';

function agnesStatus(env: NodeJS.ProcessEnv = process.env) {
  return {
    provider: 'agnes' as const,
    enabled: env.AGNES_ENABLED === 'true',
    configured: Boolean(String(env.AGNES_BASE_URL ?? env.AGNES_WORKER_URL ?? '').trim()),
    freeOnly: true,
    model: 'agnes-video-2.5-flash',
    liveVerified: false,
  };
}

export type VideoProviderId = 'agnes' | 'clipforge';

export type VideoProviderSelection = VideoProviderId | 'auto';

export type VideoGenerationRequest = {
  kind: 'product_video' | 'ugc_clip' | 'scene_clip' | 'script_only' | 'compose_only';
  hasProductAssets?: boolean;
  needsStoryboard?: boolean;
  needsEditing?: boolean;
  needsQc?: boolean;
  needsVariants?: boolean;
  preferred?: VideoProviderSelection;
};

export type ProviderCapability = {
  id: VideoProviderId;
  label: string;
  configured: boolean;
  enabled: boolean;
  freeOnly: boolean;
  productionEnabled: boolean;
  capabilities: string[];
  limitations: string[];
};

export function listVideoProviders(env: NodeJS.ProcessEnv = process.env): ProviderCapability[] {
  const agnes = agnesStatus(env);
  const clip = clipforgeStatus(env);
  return [
    {
      id: 'agnes',
      label: 'Agnes Video Generator',
      configured: agnes.configured,
      enabled: agnes.enabled,
      freeOnly: agnes.freeOnly,
      productionEnabled: agnes.enabled && agnes.configured,
      capabilities: ['scene_clip_generation', 'simple_task_api', 'free_worker_mode'],
      limitations: ['no_native_storyboard', 'no_native_editor', 'no_variant_matrix', 'requires_dedicated_worker'],
    },
    {
      id: 'clipforge',
      label: 'ClipForge Production Engine',
      configured: clip.configured,
      enabled: clip.enabled,
      freeOnly: clip.freeOnly,
      productionEnabled: clip.productionEnabled,
      capabilities: ['product_to_video', 'script', 'storyboard', 'templates', 'overlays', 'captions', 'tts', 'editing', 'qc', 'export', 'variant_matrix', 'mcp_tools'],
      limitations: ['separate_service_required', 'agpl_upstream_separate_deployment', 'no_live_paid_publish_without_approval'],
    },
  ];
}

export function selectVideoProvider(req: VideoGenerationRequest, env: NodeJS.ProcessEnv = process.env): { provider: VideoProviderId; reason: string; candidates: ProviderCapability[] } {
  const providers = listVideoProviders(env);
  const byId = new Map(providers.map((p) => [p.id, p]));
  const preferred = req.preferred ?? 'auto';

  if (preferred === 'agnes' || preferred === 'clipforge') {
    const p = byId.get(preferred);
    if (!p) return { provider: 'clipforge', reason: 'unknown_preference_fallback', candidates: providers };
    return { provider: preferred, reason: p.configured ? 'user_selected_configured' : 'user_selected_but_not_configured', candidates: providers };
  }

  // Auto rules (explicit/inspectable):
  // - Product/storyboard/editing/QC/variants/templates => ClipForge
  // - Simple scene clip generation when Agnes is configured => Agnes
  // - Otherwise ClipForge if configured, else Agnes.
  const needsClipforge = Boolean(req.needsStoryboard || req.needsEditing || req.needsQc || req.needsVariants || req.hasProductAssets || req.kind === 'product_video' || req.kind === 'compose_only' || req.kind === 'script_only');
  const agnes = byId.get('agnes')!;
  const clip = byId.get('clipforge')!;

  if (needsClipforge) {
    return { provider: 'clipforge', reason: 'auto:workflow_requires_clipforge_capabilities', candidates: providers };
  }
  if (req.kind === 'scene_clip' && agnes.configured) {
    return { provider: 'agnes', reason: 'auto:scene_clip_and_agnes_configured', candidates: providers };
  }
  if (clip.configured) return { provider: 'clipforge', reason: 'auto:clipforge_configured_fallback', candidates: providers };
  if (agnes.configured) return { provider: 'agnes', reason: 'auto:agnes_configured_fallback', candidates: providers };
  return { provider: 'clipforge', reason: 'auto:no_provider_configured_default_clipforge', candidates: providers };
}
