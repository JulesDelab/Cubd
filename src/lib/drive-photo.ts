// New uploads store a bucket/object reference; older public HTTPS references remain readable.
export function drivePhotoUrl(reference: string | null, supabaseUrl: string | undefined): string | null {
  if (!reference) return null;
  try {
    const url = new URL(reference);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    const segments = reference.split("/");
    if (!supabaseUrl || segments.length < 2 || segments.some(segment => !segment || segment === "." || segment === "..") || reference.includes(":")) return null;
    return `${supabaseUrl}/storage/v1/object/public/${segments.map(encodeURIComponent).join("/")}`;
  }
}
