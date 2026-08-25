/* ==========================================================================
   Public runtime configuration.
   Everything here ships to the browser — never put the service_role key or
   the DAILY_SALT in this file. Those live as Edge Function secrets.
   ========================================================================== */

window.TSUKIMI_CONFIG = {
  // From Supabase dashboard -> Project Settings -> API
  SUPABASE_URL:      "",   // e.g. "https://abcdefghijkl.supabase.co"
  SUPABASE_ANON_KEY: "",   // the "anon / public" key

  // Edge Function endpoint. Defaults to <SUPABASE_URL>/functions/v1/submit-message
  // when left blank.
  FUNCTION_URL: "",

  // How many notes to place on the moon at once.
  WALL_LIMIT_DESKTOP: 32,
  WALL_LIMIT_MOBILE: 8,
};
