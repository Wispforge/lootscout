// The site owner's own settings. Empty = that feature stays hidden on the live site (on localhost it shows, in test mode).
/** Web3Forms access key (web3forms.com). Public by design: it can only send mail to the address it was made for. */
export const WEB3FORMS_KEY = "ad00a695-b920-44f4-a993-1f5ea5dd7d21";
/** Support page, e.g. "https://ko-fi.com/wispforge". */
export const KOFI_URL = "https://ko-fi.com/wispforge";
export const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
