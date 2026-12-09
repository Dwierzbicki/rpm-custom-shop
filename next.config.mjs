// Keep the shop under / and proxy Road Assistance under /autopomoc.
// The destination retains the prefix so FastAPI can generate correct links,
// CSS, cookies and API URLs without affecting its original onrender.com host.
const roadOrigin = 'https://rpm-custom-road-assistance.onrender.com';

// ITB Designer now runs natively in the shop.

/** @type {import('next').NextConfig} */
const deploymentId = process.env.NEXT_DEPLOYMENT_ID || process.env.RENDER_GIT_COMMIT;
const nextConfig = {
  ...(deploymentId ? { deploymentId } : {}),
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/autopomoc', destination: roadOrigin + '/autopomoc' },
        { source: '/autopomoc/:path*', destination: roadOrigin + '/autopomoc/:path*' },
      ],
    };
  },
};

export default nextConfig;
