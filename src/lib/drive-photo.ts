// Until the upload flow is implemented, accept a public HTTPS URL or bucket/object reference.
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
