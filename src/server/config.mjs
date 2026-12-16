import { isIP } from "node:net";

// Executed by Next configuration only. Never expose the environment via next.config.env.
export function validateEnvironment({ APP_ENV, APP_ORIGIN, RAZORPAY_KEY_ID }) {
  if (!["local", "staging", "production"].includes(APP_ENV)) {
    throw new Error("Missing or invalid APP_ENV");
  }

  const url = URL.parse(APP_ORIGIN);
  if (!url || url.origin !== APP_ORIGIN) {
    throw new Error("Missing or incompatible APP_ORIGIN for APP_ENV");
  }
  const { hostname, protocol } = url;
  const localOrigin = protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  const hostedOrigin = protocol === "https:" && !isIP(hostname) &&
    hostname.includes(".") && !hostname.endsWith(".localhost") && !hostname.endsWith(".");
  if (!(APP_ENV === "local" ? localOrigin : hostedOrigin)) {
    throw new Error("Missing or incompatible APP_ORIGIN for APP_ENV");
  }

  // Optional until P6. Never accept a live identifier in a test environment.
  const pattern = APP_ENV === "production" ? /^rzp_live_.+$/ : /^rzp_test_.+$/;
  if (RAZORPAY_KEY_ID !== undefined && !pattern.test(RAZORPAY_KEY_ID)) {
    throw new Error("RAZORPAY_KEY_ID does not match APP_ENV");
  }
}
