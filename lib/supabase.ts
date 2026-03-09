// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = '你的项目URL' // 在 Supabase Settings -> API 里找
const supabaseAnonKey = 'sb_publishable_DMdLwy0AZApzunGnTAO92Q_nIuGyL7c'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)