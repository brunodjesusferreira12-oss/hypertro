export type ExerciseMedia =
  | { type: "youtube"; url: string; embedUrl: string; thumbnailUrl: string; externalUrl: string }
  | { type: "video"; url: string }
  | { type: "image"; url: string }
  | { type: "external"; url: string; fallbackImageUrl: string | null }
  | null;

export function exerciseArtUrl(url?: string | null) {
  if (!url) return null;
  if (!url.startsWith("/exercise-art/")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}label=0`;
}

export function youtubeVideoId(url?: string | null) {
  if (!url) return null;

  try {
    const parsed = new URL(url);

    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (parsed.hostname.includes("youtube.com")) {
      if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
      if (parsed.pathname.startsWith("/embed/")) return parsed.pathname.split("/").filter(Boolean)[1] || null;
      if (parsed.pathname.startsWith("/shorts/")) return parsed.pathname.split("/").filter(Boolean)[1] || null;
    }
  } catch {
    return null;
  }

  return null;
}

export function youtubeEmbedUrl(id: string) {
  const params = new URLSearchParams({
    autoplay: "0",
    controls: "1",
    modestbranding: "1",
    playsinline: "1",
    rel: "0"
  });

  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}

export function youtubeThumbnailUrl(id: string) {
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

export function resolveExerciseMedia(videoUrl?: string | null, imageUrl?: string | null): ExerciseMedia {
  const image = exerciseArtUrl(imageUrl);
  const youtubeId = youtubeVideoId(videoUrl);

  if (videoUrl && youtubeId) {
    return {
      type: "youtube",
      url: videoUrl,
      embedUrl: youtubeEmbedUrl(youtubeId),
      thumbnailUrl: youtubeThumbnailUrl(youtubeId),
      externalUrl: videoUrl
    };
  }

  if (videoUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(videoUrl)) {
    return { type: "video", url: videoUrl };
  }

  if (videoUrl) {
    return { type: "external", url: videoUrl, fallbackImageUrl: image };
  }

  if (image) {
    return { type: "image", url: image };
  }

  return null;
}

export function exerciseThumbnail(videoUrl?: string | null, imageUrl?: string | null) {
  const youtubeId = youtubeVideoId(videoUrl);
  if (youtubeId) return youtubeThumbnailUrl(youtubeId);
  return exerciseArtUrl(imageUrl);
}
