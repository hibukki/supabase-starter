// https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../database.types'

// From `supabase status --env` (ports differ per worktree): https://supabase.com/docs/guides/local-development/running-multiple-local-projects#find-a-local-projects-endpoints-and-keys
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey)
