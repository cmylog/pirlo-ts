import { render } from "@react-email/render";
import Welcome from "./templates/welcome.js";

export function renderWelcome(userFirstName: string, origin: string) {
  return render(Welcome({ userFirstName, origin }));
}
