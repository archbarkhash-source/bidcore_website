// Browser-only: the chosen picture, shrunk until it is small enough to send, as a data address (WebP keeps a logo's transparent background).
import { MAX_IMAGE_BYTES } from "@/lib/company-profile-core";

/** `sides`: the longest side to try, biggest first. A wide cover picture can be bigger than a logo. */
export async function shrinkImage(file: File, sides: number[] = [900, 700, 500, 350]): Promise<string> {
  const bitmap = await createImageBitmap(file);
  for (const side of sides) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/webp", 0.82);
    if (url.length * 0.75 < MAX_IMAGE_BYTES) return url;
  }
  throw new Error("too large");
}
