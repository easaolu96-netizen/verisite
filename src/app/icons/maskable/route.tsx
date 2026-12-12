import { appIcon } from "@/lib/app-icon";

/** GET /icons/maskable: Android icon with a safe margin for round or squircle masks. */
export function GET() {
  return appIcon(512, true);
}
