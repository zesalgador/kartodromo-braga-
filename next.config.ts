import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/admin/vouchers": [
      "./public/images/voucher-background.jpg",
      "./public/images/voucher-background.png",
      "./public/fonts/vouchers/*.ttf",
    ],
  },
  images: {
    remotePatterns: [],
  },
};

export default nextConfig;
