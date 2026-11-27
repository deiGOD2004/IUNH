-- Autenticación con Supabase Auth: la contraseña la guarda Supabase y la tabla
-- usuario se vincula con auth.users por auth_user_id. contrasena_hash queda solo
-- para el modo local (pruebas/CI).
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS auth_user_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS usuario_auth_user_id_key ON usuario(auth_user_id);
ALTER TABLE usuario ALTER COLUMN contrasena_hash DROP NOT NULL;
