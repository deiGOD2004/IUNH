import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Si faltan las variables, la app sigue compilando y el login muestra un error claro.
export const supabase = url && anon ? createClient(url, anon) : null;
export const supabaseConfigurado = Boolean(url && anon);
