import * as Crypto from "expo-crypto";
import { DRIVE_PHOTO_BUCKET, photoBytes } from "./drive-image";
import { persistDrive, type DriveDraft } from "./drive-persistence";
import { supabase } from "./supabase";

export async function saveDrive(draft: DriveDraft): Promise<string> {
  return persistDrive(draft, {
    photoBytes,
    upload: async (path, bytes) => {
      // Each attempt gets a new object. A retry must never overwrite a photo
      // that a previous request may already have committed to a drive.
      const uniquePath = path.replace(/\.jpg$/, `-${Crypto.randomUUID()}.jpg`);
      const result = await supabase.storage.from(DRIVE_PHOTO_BUCKET).upload(uniquePath, bytes, {
        contentType: "image/jpeg", cacheControl: '0', upsert: false,
      });
      if (result.error) throw result.error;
      return result.data.path;
    },
    insert: async row => {
      const result = await supabase.from("drives").insert(row).select("id").single();
      if (result.error) throw result.error;
      return result.data.id;
    },
    find: async id => {
      const result = await supabase.from("drives").select("id").eq("id", id).eq("user_id", draft.userId).maybeSingle();
      if (result.error) throw result.error;
      return result.data?.id ?? null;
    },
    remove: async path => {
      const result = await supabase.storage.from(DRIVE_PHOTO_BUCKET).remove([path]);
      if (result.error) throw result.error;
    },
  });
}
