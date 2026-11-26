// Sends emails with Nodemailer (SMTP).
// If SMTP_HOST is empty, the email is printed in the console, so development works without any setup.
// Email problems never break the request: errors are only logged.

let transporter;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    const nodemailer = require("nodemailer");
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

// Plain text -> simple safe HTML (escape, make links clickable, keep line breaks).
function makeHtml(text) {
  const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const withLinks = safe.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1">$1</a>');
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${withLinks.replace(/\n/g, "<br>")}</div>`;
}

async function sendEmail(to, subject, text) {
  try {
    const mailer = getTransporter();
    if (!mailer) {
      console.log(`\n[EMAIL - not configured, printing instead]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
      return;
    }
    await mailer.sendMail({
      from: process.env.EMAIL_FROM || "CityPulse <no-reply@citypulse.test>",
      to,
      subject,
      text,
      html: makeHtml(text),
    });
  } catch (error) {
    console.error("Email failed:", error.message);
  }
}

const clientUrl = () => process.env.CLIENT_URL || "http://localhost:5173";

// Link that opens the incident location on a map.
function makeMapLink(incident) {
  const [longitude, latitude] = incident.location.coordinates;
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

exports.sendEmail = sendEmail;

exports.sendWelcomeEmail = (user) =>
  sendEmail(user.email, "Welcome to CityPulse",
    `Hi ${user.name},\n\nYour CityPulse account is ready. You can now report problems in your city and follow them live.\n\nOpen CityPulse: ${clientUrl()}\n\nReport. Respond. Resolve.`);

exports.sendResetPasswordEmail = (user, resetLink) =>
  sendEmail(user.email, "Reset your CityPulse password",
    `Hi ${user.name},\n\nWe received a request to reset your password. Use this link (valid for 30 minutes):\n${resetLink}\n\nIf you did not ask for this, you can ignore this email. Your password stays the same.`);

exports.sendPasswordChangedEmail = (user) =>
  sendEmail(user.email, "Your CityPulse password was changed",
    `Hi ${user.name},\n\nYour password was just changed. If this was not you, reset your password now: ${clientUrl()}/forgot-password`);

// Email for an incident event, with the place and a map link.
exports.sendIncidentEmail = (user, message, incident) => {
  let text = `Hi ${user.name},\n\n${message}\n`;
  if (incident) {
    if (incident.address) text += `\nPlace: ${incident.address}`;
    if (incident.location) text += `\nMap: ${makeMapLink(incident)}`;
    text += `\nDetails: ${clientUrl()}/incident/${incident._id}\n`;
  }
  return sendEmail(user.email, `CityPulse: ${message}`.slice(0, 120), text);
};
