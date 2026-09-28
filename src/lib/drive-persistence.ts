import { prepareDrive, type DriveFields } from "./drive-draft";
import type { DrivePhoto } from "./drive-image";

export type DriveDraft = DriveFields & { photo: DrivePhoto | null };
export type DriveInsert = ReturnType<typeof prepareDrive> & { photo_path: string | null };
export type DriveOperations = {
  photoBytes: (photo: DrivePhoto) => Promise<ArrayBuffer>;
  upload: (path: string, bytes: ArrayBuffer) => Promise<string>;
  insert: (row: DriveInsert) => Promise<string>;
  find: (id: string) => Promise<string | null>;
  remove: (path: string) => Promise<void>;
};

export async function persistDrive(draft: DriveDraft, operations: DriveOperations): Promise<string> {
  const drive = prepareDrive(draft);
  const existing = await operations.find(drive.id);
  if (existing) return existing;
  let objectPath: string | null = null;
  if (draft.photo) {
    const bytes = await operations.photoBytes(draft.photo);
    objectPath = await operations.upload(`${drive.user_id}/${drive.id}.jpg`, bytes);
  }
  try {
    return await operations.insert({ ...drive, photo_path: objectPath ? `drive-photos/${objectPath}` : null });
  } catch (error) {
    // An insert can commit even when its response is lost. Keep its referenced photo.
    try {
      const saved = await operations.find(drive.id);
      if (saved) return saved;
    } catch { throw error; }
    if (objectPath) {
      try { await operations.remove(objectPath); } catch { /* Preserve the insert failure for retry. */ }
    }
    throw error;
  }
}
