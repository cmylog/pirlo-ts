import { renderWelcome } from "@pirlo/emails";
import { config } from "../../config.js";
console.log(await renderWelcome("John", config.WEB_ORIGIN));
