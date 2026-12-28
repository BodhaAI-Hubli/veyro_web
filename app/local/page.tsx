import { permanentRedirect } from "next/navigation";

export default function LocalPage() {
  permanentRedirect("/explore");
}
