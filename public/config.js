// Quest Academy settings. The Supabase URL and publishable (anon) key are safe to publish:
// the database's row level security decides what each login can see.
// NEVER put the service_role key here.
window.QA_CONFIG = {
  supabaseUrl: 'PASTE_SUPABASE_PROJECT_URL',
  supabaseAnonKey: 'sb_publishable_uJvGyHgRCAPgICTfivKh1A_hEu8JVTy',
  // Children log in with a username; behind the scenes it becomes
  // <username>@<this domain>. No email is ever sent to it.
  childEmailDomain: 'kids.quest-academy.app'
};
