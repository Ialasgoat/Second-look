import { networkInterfaces } from "node:os";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Lets a phone on the same Wi-Fi open the app during "npm run dev". Only this laptop's own addresses are allowed.
const ownAddresses = Object.values(networkInterfaces()).flat().filter((a) => a && a.family === "IPv4" && !a.internal).map((a) => a.address);

export default {
  allowedDevOrigins: ownAddresses,
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
};
