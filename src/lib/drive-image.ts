import * as ImageManipulator from "expo-image-manipulator";
import type { ImagePickerAsset } from "expo-image-picker";

export type DrivePhoto = { uri: string };
export const DRIVE_PHOTO_BUCKET = "drive-photos";
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export async function squareDrivePhoto(asset: ImagePickerAsset): Promise<DrivePhoto> {
  if (!asset.uri || !Number.isFinite(asset.width) || !Number.isFinite(asset.height) ||
    asset.width <= 0 || asset.height <= 0) throw new Error("This photo could not be processed. Choose another one.");
  const side = Math.min(asset.width, asset.height);
  const context = ImageManipulator.ImageManipulator.manipulate(asset.uri);
  context.crop({ originX: Math.floor((asset.width - side) / 2), originY: Math.floor((asset.height - side) / 2), width: side, height: side });
  if (side > 1024) context.resize({ width: 1024, height: 1024 });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri };
}

export async function photoBytes(photo: DrivePhoto): Promise<ArrayBuffer> {
  const response = await fetch(photo.uri);
  if (!response.ok) throw new Error("This photo could not be read. Choose it again.");
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_PHOTO_BYTES) {
    throw new Error("The photo must be smaller than 5 MB. Choose another photo.");
  }
  return bytes;
}
