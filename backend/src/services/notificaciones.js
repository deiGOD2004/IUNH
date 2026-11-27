// Notificaciones dentro de la aplicación (mejora 2).
// notificar() se llama DENTRO de la transacción del evento (reserva, confirmación,
// cancelación, verificación…), así la notificación existe solo si el evento se guardó.
// El correo correspondiente se manda después del COMMIT con enviarCorreo().
async function notificar(client, {
  usuarioId, citaId = null, tipo, titulo, mensaje,
}) {
  const { rows } = await client.query(
    `INSERT INTO notificacion (usuario_id, cita_id, tipo, titulo, mensaje, leida, fecha)
     VALUES ($1, $2, $3, $4, $5, false, now()) RETURNING *`,
    [usuarioId, citaId, tipo, titulo, mensaje],
  );
  return rows[0];
}

module.exports = { notificar };
