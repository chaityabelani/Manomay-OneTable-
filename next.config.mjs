/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["pg", "xlsx"],
  typescript: {
    // Run typechecking separately in CI/IDE to keep 8GB Vercel build containers fast
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
