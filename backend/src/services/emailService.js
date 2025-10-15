const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'bakarydiassy28@gmail.com',
      port: process.env.SMTP_PORT || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  async sendBadgeEmail(employee, badgeData, company) {
    // Vérifier si l'envoi d'emails est désactivé
    if (process.env.DISABLE_EMAILS === 'true') {
      return { success: true, message: 'Email sending disabled' };
    }

    try {
      const { qrCode, badgeUrl } = badgeData;

      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: ${company.primaryColor || '#4F46E5'};">Votre badge d'accès - ${company.name}</h2>

          <p>Bonjour ${employee.name},</p>

          <p>Votre badge d'accès a été généré avec succès. Vous pouvez utiliser ce QR code pour pointer vos présences :</p>

          <div style="text-align: center; margin: 20px 0;">
            <img src="${qrCode}" alt="QR Code Badge" style="max-width: 200px; height: auto;" />
          </div>

          <p><strong>Informations importantes :</strong></p>
          <ul>
            <li><strong>Matricule :</strong> ${employee.matricule}</li>
            <li><strong>Entreprise :</strong> ${company.name}</li>
            <li><strong>Poste :</strong> ${employee.position}</li>
          </ul>

          <p>Vous pouvez également télécharger votre badge au format PDF :</p>
          <p><a href="${process.env.BASE_URL || 'http://localhost:3000'}${badgeUrl}" style="background-color: ${company.primaryColor || '#4F46E5'}; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Télécharger le badge PDF</a></p>

          <p>Cordialement,<br>L'équipe ${company.name}</p>
        </div>
      `;

      const mailOptions = {
        from: process.env.SMTP_USER,
        to: employee.email,
        subject: `Votre badge d'accès - ${company.name}`,
        html: htmlContent,
        attachments: [
          {
            filename: `badge_${employee.matricule}.pdf`,
            path: `${process.cwd()}/uploads/badges/badge_${employee.matricule}_${Date.now()}.pdf`,
            contentType: 'application/pdf'
          }
        ]
      };

      const info = await this.transporter.sendMail(mailOptions);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      throw new Error('Failed to send badge email: ' + error.message);
    }
  }

  async sendWelcomeEmail(employee, company) {
    // Vérifier si l'envoi d'emails est désactivé
    if (process.env.DISABLE_EMAILS === 'true') {
      return { success: true, message: 'Email sending disabled' };
    }

    try {
      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: ${company.primaryColor || '#4F46E5'};">Bienvenue chez ${company.name}</h2>

          <p>Bonjour ${employee.name},</p>

          <p>Bienvenue dans l'équipe ${company.name} ! Votre compte employé a été créé avec succès.</p>

          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>🔐 Vos identifiants de connexion :</h3>
            <ul>
              <li><strong>Email :</strong> ${employee.email}</li>
              <li><strong>Mot de passe temporaire :</strong> <code style="background: #e9ecef; padding: 2px 6px; border-radius: 3px;">Employer123!</code></li>
            </ul>
          </div>

          <p><strong>Informations professionnelles :</strong></p>
          <ul>
            <li><strong>Matricule :</strong> ${employee.matricule}</li>
            <li><strong>Poste :</strong> ${employee.position}</li>
          </ul>

          <p><strong>Actions importantes :</strong></p>
          <ol>
            <li>Connectez-vous à votre compte avec les identifiants ci-dessus</li>
            <li>Changez votre mot de passe immédiatement pour des raisons de sécurité</li>
            <li>Mettez à jour vos informations personnelles si nécessaire</li>
          </ol>

          <p><a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/login" style="background: ${company.primaryColor || '#4F46E5'}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 20px 0;">Se connecter maintenant</a></p>

          <p>Vous recevrez bientôt votre badge d'accès par email séparé.</p>

          <p>Cordialement,<br>L'équipe ${company.name}</p>
        </div>
      `;

      const mailOptions = {
        from: process.env.SMTP_USER,
        to: employee.email,
        subject: `Bienvenue chez ${company.name} - Vos identifiants de connexion`,
        html: htmlContent
      };

      const info = await this.transporter.sendMail(mailOptions);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      throw new Error('Failed to send welcome email: ' + error.message);
    }
  }

  async sendPayslipEmail(employeeEmail, payslipData) {
    // Vérifier si l'envoi d'emails est désactivé
    if (process.env.DISABLE_EMAILS === 'true') {
      return { success: true, message: 'Email sending disabled' };
    }

    try {
      const { employeeName, month, netSalary, pdfUrl } = payslipData;

      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4F46E5;">Votre bulletin de salaire - ${month}</h2>

          <p>Bonjour ${employeeName},</p>

          <p>Votre bulletin de salaire pour la période ${month} est maintenant disponible.</p>

          <p><strong>Résumé :</strong></p>
          <ul>
            <li><strong>Période :</strong> ${month}</li>
            <li><strong>Salaire net :</strong> ${netSalary.toFixed(2)} €</li>
          </ul>

          <p>Vous pouvez consulter et télécharger votre bulletin en cliquant sur le lien ci-dessous :</p>
          <p><a href="${process.env.BASE_URL || 'http://localhost:3000'}${pdfUrl}" style="background-color: #4F46E5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Voir mon bulletin de salaire</a></p>

          <p>Si vous avez des questions concernant votre bulletin, n'hésitez pas à contacter votre service RH.</p>

          <p>Cordialement,<br>Votre équipe RH</p>
        </div>
      `;

      const mailOptions = {
        from: process.env.SMTP_USER,
        to: employeeEmail,
        subject: `Votre bulletin de salaire - ${month}`,
        html: htmlContent,
        attachments: pdfUrl ? [
          {
            filename: `bulletin_${month}.pdf`,
            path: `${process.cwd()}${pdfUrl}`,
            contentType: 'application/pdf'
          }
        ] : []
      };

      const info = await this.transporter.sendMail(mailOptions);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      throw new Error('Failed to send payslip email: ' + error.message);
    }
  }

  async sendPaymentNotificationEmail(employee, paymentData, company) {
    // Vérifier si l'envoi d'emails est désactivé
    if (process.env.DISABLE_EMAILS === 'true') {
      return { success: true, message: 'Email sending disabled' };
    }

    // Vérifier si l'employé a un email
    if (!employee.email) {
      return { success: false, message: 'No email address for employee' };
    }

    try {
      const { amount, paymentDate, cashierEmail, method } = paymentData;

      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: ${company.primaryColor || '#4F46E5'};">Notification de paiement - ${company.name}</h2>

          <p>Bonjour ${employee.name},</p>

          <p>Nous vous informons que votre paiement a été effectué avec succès.</p>

          <p><strong>Détails du paiement :</strong></p>
          <ul>
            <li><strong>Montant :</strong> ${amount.toFixed(2)} €</li>
            <li><strong>Date :</strong> ${paymentDate}</li>
            <li><strong>Méthode :</strong> ${method}</li>
            <li><strong>Caissier :</strong> ${cashierEmail}</li>
          </ul>

          <p>Si vous avez des questions concernant ce paiement, n'hésitez pas à contacter votre service comptable.</p>

          <p>Cordialement,<br>L'équipe ${company.name}</p>
        </div>
      `;

      const mailOptions = {
        from: process.env.SMTP_USER,
        to: employee.email,
        subject: `Notification de paiement - ${company.name}`,
        html: htmlContent
      };

      const info = await this.transporter.sendMail(mailOptions);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      throw new Error('Failed to send payment notification email: ' + error.message);
    }
  }
}

module.exports = new EmailService();