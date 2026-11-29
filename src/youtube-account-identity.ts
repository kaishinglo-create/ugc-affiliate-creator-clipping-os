/** Resolve only the explicitly selected channel using the authorized token. */
export async function verifyYouTubeAccountIdentity(accessToken: string, expectedChannelId: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  if (!/^UC[A-Za-z0-9_-]{22}$/.test(expectedChannelId) || !accessToken || /[\r\n]/.test(accessToken)) throw new Error('INVALID_ACCOUNT_IDENTITY');
  const url = new URL('https://www.googleapis.com/youtube/v3/channels');
  url.searchParams.set('part','id');
  url.searchParams.set('mine','true');
  url.searchParams.set('maxResults','50');
  try {
    const response = await fetchImpl(url, {headers:{Authorization:'Bearer '+accessToken},redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('IDENTITY_LOOKUP_FAILED');
    const data = await response.json() as {items?: Array<{id?:string}>; nextPageToken?:string};
    if (!Array.isArray(data.items) || !data.items.some(item=>item.id===expectedChannelId)) throw new Error('ACCOUNT_IDENTITY_MISMATCH');
    return expectedChannelId;
  } catch {
    throw new Error('YOUTUBE_IDENTITY_NOT_VERIFIED');
  }
}
