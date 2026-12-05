import { mediaUrl } from "./ui";

/** A photo from private storage. The /media route checks permission on every request. */
export function PrivateImage({
  path,
  alt,
  className = "",
  bucket = "recipe-media",
  eager = false,
}: {
  path: string;
  alt: string;
  className?: string;
  bucket?: "recipe-media" | "avatars";
  eager?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private, permission-checked images
    <img src={mediaUrl(bucket, path)} alt={alt} loading={eager ? "eager" : "lazy"} className={className} />
  );
}
