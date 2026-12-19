import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Along has no next/image pictures, so keep Next's image-resizing endpoint switched off.
  images: { unoptimized: true },
}

export default nextConfig
