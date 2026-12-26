// Every number we might tune by playing. The rules that use them are in round.ts.

/** How often the rules run, per second. Each run is a tick. */
export const TICKS_PER_SECOND = 5;

/** How long an average round lasts for one person, and for a crowd. */
export const ROUND_SECONDS_SOLO = 60;
export const ROUND_SECONDS_CROWD = 180;
/** From this many people on, a round is as long as it gets. */
export const CROWD_PEOPLE = 10;
/** Someone counts as playing for this many seconds after their last tap. */
export const ACTIVE_SECONDS = 10;

/** Taps a second, from everyone together, that run time at full speed. */
export const FULL_SPEED_TAPS = 5;
/** Taps a second are averaged over this many seconds. Live taps arrive in batches, so it's longer. */
export const RATE_WINDOW_SOLO = 1;
export const RATE_WINDOW_LIVE = 2;
/** The most taps one call or message can add. */
export const MAX_TAPS_AT_ONCE = 10;

/** Pause between photons. Live version only. */
export const BREAK_SECONDS = 45;
/** EXPERIMENT: planting a flag. ?flag=1 or ?flag=0 in the address overrides this. */
export const FLAG_ENABLED = false;
/** The flag locks once the photon has been this far out. */
export const FLAG_LOCK = 0.7;
/** Real-pace taps before the opening offers to speed up time. */
export const INTRO_TAPS = 10;
