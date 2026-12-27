import { t } from "./lang.js";
import { PARTS as EN } from "./parts.en.js";
import { PARTS as ZH } from "./parts.zh.js";

/** What the page says about a kind of part. */
export const about = (kind) => t(EN, ZH)[kind];
