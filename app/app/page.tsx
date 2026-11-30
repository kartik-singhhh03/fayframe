import { redirect } from "next/navigation";

/** Legacy Text Behind route — keep URL compatibility. */
export default function LegacyAppRedirect() {
  redirect("/studio");
}
