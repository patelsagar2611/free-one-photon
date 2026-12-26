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
/** The flag first appears for this photon. Newcomers have enough to learn. */
export const FLAG_FROM = 4;
/** The flag locks once the photon has been this far out. */
export const FLAG_LOCK = 0.7;
/** Real-pace taps before the opening offers to speed up time. */
export const INTRO_TAPS = 10;

/* ---------- the shared photon ---------- */
/** Years in one push: 7 months. The same for everyone, always. */
export const PUSH_YEARS = 7 / 12;
/** The boost fills by this many years for each hour nobody pushes, until it's full. */
export const BOOST_AN_HOUR = 1000;
export const BOOST_FULL = 24_000;
/** A smaller boost can't be used yet. This much is worth about a minute of holding. */
export const BOOST_LEAST = 170;
/** A pause this long, in seconds, counts as nobody pushing. */
export const QUIET_SECONDS = 10;
/** Each badge makes a boost this much stronger, up to this many badges. */
export const BADGE_BONUS = 0.05;
export const BONUS_BADGES = 10;
/** Even a small boost is shown for this many seconds. */
export const BOOST_SECONDS_LEAST = 3;
/** Five minutes of holding, for each person. */
export const PUSHES_A_DAY = 1500;
