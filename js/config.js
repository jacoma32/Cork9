// Google sign-in
// To turn on "Continue with Google", create a free OAuth Client ID in Google Cloud Console
// (APIs & Services → Credentials → Create credentials → OAuth client ID → Web application)
// and add your site (for example https://jacoma32.github.io) under "Authorized JavaScript origins".
// Then paste the Client ID between the quotes below.
export const GOOGLE_CLIENT_ID = '';

// Online play (multiplayer, ranked, leaderboards) runs on Supabase.
// The publishable key is meant to be public: the database only allows reads and the
// game's own functions, and every write checks a secret kept on the player's device.
export const SUPABASE_URL = 'https://jrlqbkromqyigsekhemg.supabase.co';
export const SUPABASE_KEY = 'sb_publishable__4qDG5G_bxNNE3JhHD0njg_G1oxg02I';
