import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Dev only. Next serves HMR for the host it was started on, so opening the
   *  app at 127.0.0.1 or over the LAN (phone testing) is treated as a
   *  cross-origin request and blocked. Has no effect on a production build. */
  allowedDevOrigins: ["127.0.0.1", "localhost", "192.168.19.203"],
};

export default nextConfig;
