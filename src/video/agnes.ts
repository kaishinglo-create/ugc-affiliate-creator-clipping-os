import { assertStopClear } from '../stop-gate.js';

export const AGNES_FREE_MODEL = 'agnes-video-2.5-flash';
export function agnesStatus() {
  return { provider: 'agnes', enabled: process.env.AGNES_ENABLED === 'true',
    configured: Boolean(process.env.AGNES_WORKER_URL), freeOnly: true, model: AGNES_FREE_MODEL,
    liveVerified: false };
}
export function agnesForm(prompt: string, duration = 5): FormData {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 5000) throw new Error('INVALID_PROMPT');
  if (![4,5,6,8,10,12].includes(duration)) throw new Error('INVALID_DURATION');
  const form = new FormData();
  for (const [key,value] of Object.entries({prompt, mode:'t2v', duration:String(duration),
    video_width:'720', video_height:'1280', video_size:'720P'})) form.set(key,value);
  return form;
}
function workerUrl(path: string): URL {
  if (!agnesStatus().enabled) throw new Error('AGNES_DISABLED');
  const base = new URL(process.env.AGNES_WORKER_URL ?? '');
  if (!['http:','https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash || base.pathname !== '/') throw new Error('INVALID_AGNES_WORKER_URL');
  return new URL(path,base);
}
/** Internal worker only. Caller must enforce workspace ownership and approval.
 * No arbitrary model, provider, URL, or fallback may be supplied by a user.
 * Worker must be dedicated and pinned to the upstream free preset.
 */
export async function submitAgnesClip(prompt: string, duration = 5): Promise<unknown> {
  const form = agnesForm(prompt,duration);
  const url = workerUrl('/api/tasks/simple');
  assertStopClear('agnes.submit');
  const response = await fetch(url,{method:'POST',body:form,redirect:'error',signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error('AGNES_HTTP_'+response.status);
  return response.json();
}
export async function agnesTask(taskId: string, stop = false): Promise<unknown> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(taskId)) throw new Error('INVALID_TASK_ID');
  const url = workerUrl('/api/tasks/'+taskId+(stop?'/stop':''));
  const response = await fetch(url,{method:stop?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error('AGNES_HTTP_'+response.status);
  return response.json();
}
