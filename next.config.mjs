import { validateEnvironment } from "./src/server/config.mjs";

validateEnvironment(process.env);

/** @type {import('next').NextConfig} */
const config = { poweredByHeader: false };
export default config;
