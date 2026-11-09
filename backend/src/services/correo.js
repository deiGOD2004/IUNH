const nodemailer = require('nodemailer');

// ServicioNotificacion: SMTP si hay configuración; si no, escribe el correo en consola.
const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  : nodemailer.createTransport({ jsonTransport: true });

const enviados = []; // útil para pruebas

async function enviarCorreo(destino, asunto, cuerpo) {
  try {
    const info = await transport.sendMail({
      from: process.env.MAIL_FROM || 'IUHN <no-responder@iuhn.mx>',
      to: destino, subject: asunto, text: cuerpo,
    });
    enviados.push({ destino, asunto });
    if (!process.env.SMTP_HOST && process.env.NODE_ENV !== 'test') {
      console.log(`[correo] ${destino} · ${asunto}`);
    }
    return Boolean(info);
  } catch (err) {
    // El aviso no debe deshacer la reserva: se registra y se continúa.
    console.error('[correo] no se pudo enviar:', err.message);
    return false;
  }
}

module.exports = { enviarCorreo, enviados };
