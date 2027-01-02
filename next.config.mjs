// JWT_SECRET signs the login tokens: anyone who knows it can sign in as any user.
// Everything named NEXT_PUBLIC_* is copied into the files sent to every browser.
function checkJwtSecret(phase) {
    const secret = process.env.JWT_SECRET ?? '';
    const publicCopy = Object.keys(process.env).find(
        (name) => name.startsWith('NEXT_PUBLIC_') && secret && process.env[name].includes(secret)
    );
    let problem;
    if (secret.length < 32) problem = 'JWT_SECRET is missing or shorter than 32 characters.';
    else if (publicCopy) problem = `JWT_SECRET is also in ${publicCopy}, which every visitor's browser receives.`;
    if (!problem) return;

    const message = `${problem} Give JWT_SECRET a new random value in .env, for example from: node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`;
    // A site that is already running stays up; a new build or a dev server stops here
    if (phase === 'phase-production-build' || phase === 'phase-development-server') throw new Error(message);
    console.error(message);
}

/** @type {import('next').NextConfig} */
const nextConfig = {
    productionBrowserSourceMaps: true,
    poweredByHeader: false,
    experimental: {
        // Only bundle the components a page really uses
        optimizePackageImports: ['react-bootstrap', 'recharts', 'react-date-range'],
    },
    async redirects() {
        // Older emails link to /lead/123/edit
        return [{ source: '/lead/:id/edit', destination: '/leads/:id/edit', permanent: true }];
    },
    async headers() {
        // Let browsers keep images and icon fonts instead of re-checking each one
        // on every page. (style.css is bundled and versioned by Next itself.)
        return ['/assets/images/:path*', '/assets/webfonts/:path*'].map((source) => ({
            source,
            headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
        }));
    },
};

export default function config(phase) {
    checkJwtSecret(phase);
    return nextConfig;
}
