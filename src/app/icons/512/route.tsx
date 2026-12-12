import { appIcon } from "@/lib/app-icon";

/** GET /icons/512: home-screen icon (see manifest.ts). Built once at deploy. */
export function GET() {
  return appIcon(512);
}
