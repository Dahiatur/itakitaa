"use client";

import type { VideoHTMLAttributes } from "react";

/**
 * Every video on the site plays without download, cast, speed or
 * picture-in-picture options and without the right-click "Save video" menu.
 * This hides the ways to save it; it can't stop screen recording or someone
 * reading the file's address in developer tools.
 */
export function ProtectedVideo(props: VideoHTMLAttributes<HTMLVideoElement>) {
  return (
    <video
      {...props}
      controls
      controlsList="nodownload noremoteplayback noplaybackrate"
      disablePictureInPicture
      disableRemotePlayback
      onContextMenu={(event) => event.preventDefault()}
      style={{ WebkitTouchCallout: "none" }}
    />
  );
}
