import { redirect } from "next/navigation";

// Middleware handles locale redirect; this is a safety net.
export default function RootPage() {
  redirect("/ar");
}
