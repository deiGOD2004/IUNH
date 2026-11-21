// Clientes de Supabase Auth.
// El cliente admin usa la service role key: nunca debe exponerse al frontend
// ni commitearse. El cliente de auth usa la anon/publishable key.
const { createClient } = require('@supabase/supabase-js');

function config() {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !anon) {
    throw new Error('Faltan SUPABASE_URL y SUPABASE_ANON_KEY en el entorno');
  }
  return { url, anon, service };
}

let authClient = null;
let adminClient = null;

function getAuthClient() {
  if (!authClient) {
    const { url, anon } = config();
    authClient = createClient(url, anon, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
  }
  return authClient;
}

function getAdminClient() {
  if (!adminClient) {
    const { url, service } = config();
    if (!service) throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY en el entorno');
    adminClient = createClient(url, service, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
  }
  return adminClient;
}

module.exports = { getAuthClient, getAdminClient };
