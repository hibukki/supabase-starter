// https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
// https://supabase.com/docs/guides/api/rest/generating-types
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../database.types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey)
