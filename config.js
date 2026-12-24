// Settings for the site. This is the only file you edit to connect the database.
//
// 1. In Supabase, open your project > Settings > API.
// 2. Copy the "Project URL" and the "anon public" key into the two lines below.
//    (The anon key is meant to be public. The database rules, not the key, protect your data.)
//
// While both lines are empty, the site runs in demo mode with sample events.

window.DESERT_PACE_CONFIG = {
  supabaseUrl: 'https://wuxcxlbiysdsqprrnylc.supabase.co',
  supabaseAnonKey: 'sb_publishable_nEVKYfJKPA4S6q0gMDElEQ_i-Swj1fJ',

  // Shown to people who sign in but are not on the approved list yet.
  ownerName: 'Marc',

  // Set to true only after you switch on Google sign-in in Supabase (see SETUP.md, optional).
  enableGoogle: false
};
