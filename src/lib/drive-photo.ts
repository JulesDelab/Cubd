// All journal photos use authenticated requests. Only canonical references or
// same-project legacy public URLs are accepted; there is no public fallback.
export function drivePhotoUrl(reference: string | null, supabaseUrl: string | undefined): string | null {
  if (!reference || !supabaseUrl) return null;
  try {
    const base = new URL(supabaseUrl);
    if (base.protocol !== 'https:' && !(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname))) return null;
    let path = reference;
    if (reference.includes('://')) {
      const legacy = new URL(reference);
      if (legacy.origin !== base.origin || legacy.username || legacy.password || legacy.search || legacy.hash ||
        !legacy.pathname.startsWith('/storage/v1/object/public/drive-photos/')) return null;
      path = decodeURIComponent(legacy.pathname.slice('/storage/v1/object/public/'.length));
    }
    if (!/^drive-photos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9][A-Za-z0-9._-]*$/i.test(path)) return null;
    return `${base.origin}/storage/v1/object/authenticated/${path.split('/').map(encodeURIComponent).join('/')}`;
  } catch { return null; }
}
export function drivePhotoSource(reference: string | null, supabaseUrl: string | undefined, token: string | undefined, publicKey?: string) {
  const uri = drivePhotoUrl(reference, supabaseUrl);
  return uri && token ? { uri, headers: { Authorization: `Bearer ${token}`, ...(publicKey ? { apikey: publicKey } : {}) } } : null;
}
