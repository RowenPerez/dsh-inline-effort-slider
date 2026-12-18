/**
 * Host half of dsh-inline-effort-slider.
 *
 * All behaviour lives in the Client module: the slider reads the official
 * per-session model directory and writes through its select() method. No Host
 * service, storage, or network endpoint is added by this bundle.
 */
export function apply() {}
