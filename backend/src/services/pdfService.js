const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');

class PDFService {
  // Générer un bulletin de paie PDF
  async generatePayslipPDF(payslipId) {

    const parsedId = parseInt(payslipId);
    if (isNaN(parsedId)) {
      throw new Error(`Invalid payslipId: ${payslipId}`);
    }


    const payslip = await prisma.payslip.findUnique({
      where: { id: parsedId },
      include: {
        employee: {
          include: {
            company: true,
            department: true,
            contract: true
          }
        },
        payrun: true,
        payments: {
          orderBy: { date: 'desc' },
          take: 1
        }
      }
    });

    if (!payslip) {
      throw new Error('Payslip not found');
    }

    // Créer le dossier uploads/payslips s'il n'existe pas
    const payslipsDir = path.join(process.cwd(), 'uploads', 'payslips');
    if (!fs.existsSync(payslipsDir)) {
      fs.mkdirSync(payslipsDir, { recursive: true });
    }

    const filename = `payslip_${payslipId}_${Date.now()}.pdf`;
    const filepath = path.join(payslipsDir, filename);

    // Créer le document PDF avec couleurs de l'entreprise
    const primaryColor = payslip.employee.company.primaryColor || '#3B82F6';
    const secondaryColor = payslip.employee.company.secondaryColor || '#1E40AF';

    const doc = new PDFDocument({
      size: 'A4',
      margin: 50
    });

    // Pipe vers le fichier
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    // En-tête avec logo et informations entreprise (comme dans le modal)
    this.addCompanyHeaderForPayslipModal(doc, payslip.employee.company);

    // Titre du bulletin
    doc.moveDown(2);
    doc.fontSize(24).font('Helvetica-Bold').fillColor('#000000').text('BULLETIN DE PAIE', { align: 'center' });
    doc.moveDown(0.5);

    // Ligne décorative
    doc.strokeColor(primaryColor).lineWidth(2).moveTo(150, doc.y).lineTo(450, doc.y).stroke();
    doc.moveDown(1.5);

    // Position pour aligner les titres
    const titleY = doc.y;

    // Grille avec informations employé et détails de paie
    this.addPayslipGridAligned(doc, payslip, primaryColor, secondaryColor, titleY);

    // Signatures
    this.addPayslipSignatures(doc, payslip, primaryColor, secondaryColor);

    // Finaliser le PDF
    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', () => {
        const pdfUrl = `/uploads/payslips/${filename}`;
        resolve({
          filepath,
          filename,
          pdfUrl,
          generatedAt: new Date()
        });
      });
      stream.on('error', reject);
    });
  }

  // Générer un reçu de paiement PDF
  async generatePaymentReceiptPDF(paymentId) {
    const payment = await prisma.payment.findUnique({
      where: { id: parseInt(paymentId) },
      include: {
        payslip: {
          include: {
            employee: {
              include: {
                company: true
              }
            },
            payrun: true
          }
        }
      }
    });

    if (!payment) {
      throw new Error('Payment not found');
    }

    // Créer le dossier uploads/receipts s'il n'existe pas
    const receiptsDir = path.join(process.cwd(), 'uploads', 'receipts');
    if (!fs.existsSync(receiptsDir)) {
      fs.mkdirSync(receiptsDir, { recursive: true });
    }

    const filename = `receipt_${paymentId}_${Date.now()}.pdf`;
    const filepath = path.join(receiptsDir, filename);

    // Créer le document PDF
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50
    });

    // Pipe vers le fichier
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    // En-tête avec logo et informations entreprise
    this.addCompanyHeader(doc, payment.payslip.employee.company);

    // Titre du reçu
    doc.moveDown(2);
    doc.fontSize(20).font('Helvetica-Bold').text('REÇU DE PAIEMENT', { align: 'center' });
    doc.moveDown(1);

    // Informations du paiement
    this.addPaymentInfo(doc, payment);

    // Signature
    this.addReceiptSignature(doc);

    // Finaliser le PDF
    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', () => {
        const pdfUrl = `/uploads/receipts/${filename}`;
        resolve({
          filepath,
          filename,
          pdfUrl,
          generatedAt: new Date()
        });
      });
      stream.on('error', reject);
    });
  }

  addCompanyHeader(doc, company) {
    doc.fontSize(16).font('Helvetica-Bold').text(company.name, { align: 'center' });
    doc.moveDown(0.5);

    if (company.logo) {
      // TODO: Ajouter le logo si disponible
      // const logoPath = path.join(process.cwd(), 'uploads', 'logos', company.logo);
      // if (fs.existsSync(logoPath)) {
      //   doc.image(logoPath, 50, 50, { width: 100 });
      // }
    }

    doc.fontSize(10).font('Helvetica').text(`Adresse: ${company.settings?.address || 'N/A'}`, { align: 'center' });
    doc.text(`Téléphone: ${company.settings?.phone || 'N/A'}`, { align: 'center' });
    doc.text(`Email: ${company.settings?.email || 'N/A'}`, { align: 'center' });
    doc.moveDown(1);
  }

  addEmployeeInfo(doc, payslip) {
    doc.fontSize(12).font('Helvetica-Bold').text('INFORMATIONS EMPLOYÉ');
    doc.moveDown(0.5);

    const employee = payslip.employee;
    const leftColumnX = 50;
    const rightColumnX = 300;

    doc.fontSize(10).font('Helvetica');

    // Colonne gauche
    doc.text(`Nom: ${employee.name}`, leftColumnX, doc.y);
    doc.text(`Matricule: ${employee.matricule || 'N/A'}`, leftColumnX, doc.y);
    doc.text(`Poste: ${employee.position}`, leftColumnX, doc.y);
    doc.text(`Département: ${employee.department?.name || 'N/A'}`, leftColumnX, doc.y);

    // Colonne droite
    doc.text(`Période: ${payslip.payrun.month}`, rightColumnX, doc.y - 40);
    doc.text(`Date d'émission: ${new Date().toLocaleDateString('fr-FR')}`, rightColumnX, doc.y);
    doc.text(`Statut: ${payslip.payments.length > 0 ? 'Payé' : 'En attente'}`, rightColumnX, doc.y);

    doc.moveDown(2);
  }

  addEmployeeInfoWithColors(doc, payslip, primaryColor, secondaryColor) {
    const employee = payslip.employee;

    // Section 1: INFORMATIONS DE L'EMPLOYE
    doc.fillColor(primaryColor)
       .fontSize(14)
       .font('Helvetica-Bold')
       .text('1. INFORMATIONS DE L\'EMPLOYE', 50, doc.y);

    doc.moveDown(0.5);

    // Cadre pour les informations employé
    doc.strokeColor(primaryColor).lineWidth(1).rect(45, doc.y - 5, 510, 80).stroke();

    doc.fillColor('#000000').fontSize(10).font('Helvetica');

    const leftColX = 60;
    const midColX = 250;
    const rightColX = 400;

    // Informations organisées en paragraphes
    doc.fontSize(10).font('Helvetica');

    // Bloc 1: Informations personnelles
    doc.text(`Nom complet: ${employee.name}`, leftColX, doc.y);
    doc.text(`Matricule: ${employee.matricule || 'A definir'}`, leftColX, doc.y);
    doc.text(`Poste: ${employee.position}`, leftColX, doc.y);
    doc.text(`Departement: ${employee.department?.name || 'Non assigne'}`, leftColX, doc.y);

    // Bloc 2: Coordonnées (colonne droite)
    doc.text(`Telephone: ${employee.phone || 'Non fourni'}`, midColX, doc.y - 40);
    doc.text(`Email: ${employee.email || 'Non fourni'}`, midColX, doc.y);
    doc.text(`Adresse: ${employee.address || 'Non fournie'}`, midColX, doc.y);

    // Bloc 3: Informations de paie (droite)
    doc.text(`Periode: ${payslip.payrun.month}`, rightColX, doc.y - 40);
    doc.text(`Date d'emission: ${new Date().toLocaleDateString('fr-FR')}`, rightColX, doc.y);
    doc.text(`Statut: ${payslip.payments.length > 0 ? 'Paye' : 'En attente'}`, rightColX, doc.y);

    doc.moveDown(2);
  }

  addPayDetails(doc, payslip) {
    doc.fontSize(12).font('Helvetica-Bold').text('DÉTAILS DE PAIE');
    doc.moveDown(0.5);

    // Calculs des éléments de paie
    const grossSalary = payslip.employee.salary;
    const hoursWorked = 160; // Hypothèse
    const hourlyRate = grossSalary / hoursWorked;
    const deductions = grossSalary * 0.2; // 20% déductions
    const netSalary = payslip.netSalary;

    doc.fontSize(10).font('Helvetica');

    const tableX = 50;
    const col1X = tableX;
    const col2X = tableX + 200;
    const col3X = tableX + 350;

    // En-têtes
    doc.font('Helvetica-Bold');
    doc.text('Description', col1X, doc.y);
    doc.text('Montant', col2X, doc.y);
    doc.text('Type', col3X, doc.y);
    doc.moveDown(0.5);

    // Ligne séparatrice
    doc.moveTo(col1X, doc.y).lineTo(col3X + 100, doc.y).stroke();
    doc.moveDown(0.5);

    // Détails
    doc.font('Helvetica');
    doc.text('Salaire brut', col1X, doc.y);
    doc.text(`${grossSalary.toFixed(2)} €`, col2X, doc.y);
    doc.text('Revenus', col3X, doc.y);
    doc.moveDown(0.5);

    doc.text('Déductions (20%)', col1X, doc.y);
    doc.text(`${deductions.toFixed(2)} €`, col2X, doc.y);
    doc.text('Retenues', col3X, doc.y);
    doc.moveDown(0.5);

    // Ligne séparatrice
    doc.moveTo(col1X, doc.y).lineTo(col3X + 100, doc.y).stroke();
    doc.moveDown(0.5);

    // Net à payer
    doc.font('Helvetica-Bold');
    doc.text('Salaire net', col1X, doc.y);
    doc.text(`${netSalary.toFixed(2)} €`, col2X, doc.y);
    doc.text('Net', col3X, doc.y);

    doc.moveDown(2);
  }

  addPayDetailsWithColors(doc, payslip, primaryColor, secondaryColor) {
    const employee = payslip.employee;
    const contractType = employee.contract?.type || employee.contractType || 'FIXE';

    // Titre de section avec couleur
    doc.fillColor(primaryColor)
       .fontSize(16)
       .font('Helvetica-Bold')
       .text('DÉTAILS DE PAIE', 50, doc.y);

    doc.moveDown(0.5);

    // Ligne décorative
    doc.strokeColor(secondaryColor).lineWidth(1).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.8);

    doc.fillColor('#000000').fontSize(11).font('Helvetica');

    if (contractType === 'HONORAIRE' || contractType === 'PRESTATAIRE') {
      // Pour honoraires et prestataires
      const daysWorked = 20; // Placeholder
      const hoursWorked = 160; // Placeholder
      const amountDue = payslip.employee.salary;
      const amountReceived = payslip.netSalary;

      const terms = [
        {
          title: 'JOURS TRAVAILLÉS',
          content: `${daysWorked} jours`
        },
        {
          title: 'HEURES TRAVAILLÉES',
          content: `${hoursWorked} heures`
        },
        {
          title: 'MONTANT DÛ',
          content: `${amountDue.toFixed(2)} €`
        },
        {
          title: 'MONTANT REÇU',
          content: `${amountReceived.toFixed(2)} €`
        }
      ];

      terms.forEach(term => {
        // Titre avec couleur secondaire
        doc.fillColor(secondaryColor).font('Helvetica-Bold').text(term.title, 50, doc.y);
        doc.moveDown(0.4);

        // Contenu
        doc.fillColor('#000000').font('Helvetica').text(term.content, 70, doc.y);
        doc.moveDown(1);
      });
    } else {
      // Pour salariés fixes - bulletin normal
      const grossSalary = payslip.employee.salary;
      const deductions = grossSalary * 0.2;
      const netSalary = payslip.netSalary;

      const terms = [
        {
          title: 'SALAIRE BRUT',
          content: `${grossSalary.toFixed(2)} €`
        },
        {
          title: 'DÉDUCTIONS (20%)',
          content: `${deductions.toFixed(2)} €`
        },
        {
          title: 'SALAIRE NET',
          content: `${netSalary.toFixed(2)} €`
        }
      ];

      terms.forEach(term => {
        // Titre avec couleur secondaire
        doc.fillColor(secondaryColor).font('Helvetica-Bold').text(term.title, 50, doc.y);
        doc.moveDown(0.4);

        // Contenu
        doc.fillColor('#000000').font('Helvetica').text(term.content, 70, doc.y);
        doc.moveDown(1);
      });
    }

    doc.moveDown(1);
  }

  addSignatureSection(doc, payslip) {
    doc.fontSize(10).font('Helvetica');

    const signatureY = doc.page.height - 150;

    // Signature entreprise
    doc.text('Signature de l\'employeur', 50, signatureY);
    doc.moveTo(50, signatureY + 20).lineTo(150, signatureY + 20).stroke();

    // Signature employé
    doc.text('Signature de l\'employé', 300, signatureY);
    doc.moveTo(300, signatureY + 20).lineTo(400, signatureY + 20).stroke();

    doc.moveDown(2);
    doc.fontSize(8).text(`Document généré le ${new Date().toLocaleString('fr-FR')}`, { align: 'center' });
  }

  addSignatureSectionWithColors(doc, payslip, primaryColor, secondaryColor) {
    doc.fillColor('#000000').fontSize(10).font('Helvetica');

    const signatureY = doc.page.height - 150;

    // Section signatures avec fond coloré léger
    doc.fillColor('#f8f9fa').rect(40, signatureY - 20, 520, 100).fill();
    doc.strokeColor(secondaryColor).lineWidth(1).rect(40, signatureY - 20, 520, 100).stroke();

    // Titre signatures
    doc.fillColor(primaryColor).fontSize(14).font('Helvetica-Bold');
    doc.text('SIGNATURES DES PARTIES', 50, signatureY - 10);

    doc.moveDown(0.5);

    // Signature entreprise (côté gauche)
    doc.fillColor(secondaryColor).fontSize(11).font('Helvetica-Bold');
    doc.text('L\'EMPLOYEUR', 80, signatureY + 10);

    // Ligne de signature pour l'employeur
    doc.strokeColor(secondaryColor).lineWidth(2).moveTo(80, signatureY + 40).lineTo(180, signatureY + 40).stroke();

    // Signature employé (côté droit)
    doc.fillColor(primaryColor).fontSize(11).font('Helvetica-Bold');
    doc.text('L\'EMPLOYÉ', 350, signatureY + 10);

    // Ligne de signature pour l'employé
    doc.strokeColor(primaryColor).lineWidth(2).moveTo(350, signatureY + 40).lineTo(450, signatureY + 40).stroke();

    doc.moveDown(3);

    // Lieu et date à la fin de la page
    doc.fillColor(secondaryColor).fontSize(12).font('Helvetica-Bold');
    doc.text(`Fait a Dakar, Sénégal, le ${new Date().toLocaleDateString('fr-FR')}`, { align: 'center' });
    doc.moveDown(2);
  }

  addPaymentInfo(doc, payment) {
    doc.fontSize(12).font('Helvetica-Bold').text('INFORMATIONS DE PAIEMENT');
    doc.moveDown(0.5);

    const payslip = payment.payslip;
    const employee = payslip.employee;

    doc.fontSize(10).font('Helvetica');

    const leftColumnX = 50;
    const rightColumnX = 300;

    // Informations de base
    doc.text(`Employé: ${employee.name}`, leftColumnX, doc.y);
    doc.text(`Matricule: ${employee.matricule || 'N/A'}`, leftColumnX, doc.y);
    doc.text(`Montant payé: ${payslip.netSalary.toFixed(2)} €`, leftColumnX, doc.y);
    doc.text(`Méthode: ${payment.method}`, leftColumnX, doc.y);

    // Informations de paiement
    doc.text(`Date de paiement: ${new Date(payment.date).toLocaleDateString('fr-FR')}`, rightColumnX, doc.y - 40);
    doc.text(`Période: ${payslip.payrun.month}`, rightColumnX, doc.y);
    doc.text(`Numéro de reçu: REC-${payment.id}`, rightColumnX, doc.y);

    doc.moveDown(2);
  }

  addReceiptSignature(doc) {
    doc.fontSize(10).font('Helvetica');

    const signatureY = doc.page.height - 120;

    doc.text('Reçu par:', 50, signatureY);
    doc.moveTo(50, signatureY + 20).lineTo(150, signatureY + 20).stroke();
    doc.text('Signature', 50, signatureY + 25);

    doc.text('Le caissier', 300, signatureY);
    doc.moveTo(300, signatureY + 20).lineTo(400, signatureY + 20).stroke();
    doc.text('Signature', 300, signatureY + 25);

    doc.moveDown(2);
    doc.fontSize(8).text(`Document généré le ${new Date().toLocaleString('fr-FR')}`, { align: 'center' });
  }

  // Générer un contrat PDF
  async generateContractPDF(contractId) {

    const parsedId = parseInt(contractId);
    if (isNaN(parsedId)) {
      throw new Error(`Invalid contractId: ${contractId}`);
    }


    const contract = await prisma.contract.findUnique({
      where: { id: parsedId },
      include: {
        employee: {
          include: {
            company: true,
            department: true
          }
        }
      }
    });

    if (!contract) {
      throw new Error('Contract not found');
    }

    // Créer le dossier uploads/contracts s'il n'existe pas
    const contractsDir = path.join(process.cwd(), 'uploads', 'contracts');
    if (!fs.existsSync(contractsDir)) {
      fs.mkdirSync(contractsDir, { recursive: true });
    }

    const filename = `contract_${contractId}_${Date.now()}.pdf`;
    const filepath = path.join(contractsDir, filename);

    // Créer le document PDF avec couleurs de l'entreprise
    const primaryColor = contract.employee.company.primaryColor || '#3B82F6';
    const secondaryColor = contract.employee.company.secondaryColor || '#1E40AF';

    const doc = new PDFDocument({
      size: 'A4',
      margin: 50
    });

    // Pipe vers le fichier
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    // En-tête avec logo et informations entreprise
    this.addCompanyHeaderWithLogo(doc, contract.employee.company);

    // Titre du contrat avec couleur et style amélioré
    doc.fillColor(primaryColor).fontSize(28).font('Helvetica-Bold').text('CONTRAT DE TRAVAIL', { align: 'center' });
    doc.moveDown(0.5);

    // Sous-titre
    doc.fillColor(secondaryColor).fontSize(14).font('Helvetica').text('Convention Collective - CDI', { align: 'center' });
    doc.moveDown(0.5);

    // Ligne décorative avec couleur secondaire
    doc.strokeColor(secondaryColor).lineWidth(3).moveTo(150, doc.y).lineTo(445, doc.y).stroke();
    doc.moveDown(1.5);

    // Informations du contrat
    this.addContractInfoWithColors(doc, contract, primaryColor, secondaryColor);

    // Conditions du contrat
    this.addContractTermsWithColors(doc, contract, primaryColor, secondaryColor);

    // Signatures
    this.addContractSignaturesWithColors(doc, contract, primaryColor, secondaryColor);

    // Finaliser le PDF
    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', () => {
        const pdfUrl = `/uploads/contracts/${filename}`;
        resolve({
          filepath,
          filename,
          pdfUrl,
          generatedAt: new Date()
        });
      });
      stream.on('error', reject);
    });
  }

  addContractInfo(doc, contract) {
    doc.fontSize(12).font('Helvetica-Bold').text('INFORMATIONS DU CONTRAT');
    doc.moveDown(0.5);

    const employee = contract.employee;
    const leftColumnX = 50;
    const rightColumnX = 300;

    doc.fontSize(10).font('Helvetica');

    // Colonne gauche
    doc.text(`Employé: ${employee.name}`, leftColumnX, doc.y);
    doc.text(`Matricule: ${employee.matricule || 'N/A'}`, leftColumnX, doc.y);
    doc.text(`Poste: ${employee.position}`, leftColumnX, doc.y);
    doc.text(`Département: ${employee.department?.name || 'N/A'}`, leftColumnX, doc.y);
    doc.text(`Email: ${employee.email || 'N/A'}`, leftColumnX, doc.y);
    doc.text(`Téléphone: ${employee.phone || 'N/A'}`, leftColumnX, doc.y);

    // Colonne droite
    doc.text(`Type de contrat: ${contract.type}`, rightColumnX, doc.y - 60);
    doc.text(`Date de début: ${new Date(contract.startDate).toLocaleDateString('fr-FR')}`, rightColumnX, doc.y);
    doc.text(`Date de fin: ${contract.endDate ? new Date(contract.endDate).toLocaleDateString('fr-FR') : 'Indéterminé'}`, rightColumnX, doc.y);
    doc.text(`Salaire: ${contract.salary} €`, rightColumnX, doc.y);
    doc.text(`Adresse: ${employee.address || 'N/A'}`, rightColumnX, doc.y);

    doc.moveDown(2);
  }

  addContractTerms(doc, contract) {
    doc.fontSize(12).font('Helvetica-Bold').text('CONDITIONS DU CONTRAT');
    doc.moveDown(0.5);

    doc.fontSize(10).font('Helvetica');

    const terms = [
      '1. OBJET DU CONTRAT',
      `Le présent contrat a pour objet de définir les conditions d'emploi de ${contract.employee.name} en qualité de ${contract.employee.position}.`,
      '',
      '2. DURÉE DU CONTRAT',
      `Le présent contrat ${contract.endDate ? 'est conclu pour une durée déterminée' : 'est conclu pour une durée indéterminée'} commençant le ${new Date(contract.startDate).toLocaleDateString('fr-FR')}${contract.endDate ? ` et se terminant le ${new Date(contract.endDate).toLocaleDateString('fr-FR')}` : ''}.`,
      '',
      '3. RÉMUNÉRATION',
      `L'employé percevra une rémunération mensuelle de ${contract.salary} €.`,
      '',
      '4. LIEU DE TRAVAIL',
      `Le lieu de travail est établi au siège de l'entreprise ${contract.employee.company.name}.`,
      '',
      '5. HORAIRES DE TRAVAIL',
      'Les horaires de travail sont ceux en vigueur dans l\'entreprise.',
      '',
      '6. CONGÉS',
      'L\'employé bénéficie des congés légaux selon la législation en vigueur.',
      '',
      '7. RÉSILIATION',
      'Le contrat peut être résilié selon les modalités légales en vigueur.'
    ];

    terms.forEach(term => {
      if (term === '') {
        doc.moveDown(0.5);
      } else {
        doc.text(term);
        doc.moveDown(0.3);
      }
    });

    doc.moveDown(2);
  }

  addContractSignatures(doc, contract) {
    doc.fontSize(10).font('Helvetica');

    const signatureY = doc.page.height - 150;

    // Signature entreprise
    doc.text(`Fait à ${contract.employee.company.settings?.address || 'N/A'}, le ${new Date().toLocaleDateString('fr-FR')}`, { align: 'center' });
    doc.moveDown(2);

    doc.text('L\'employeur', 50, signatureY);
    doc.moveTo(50, signatureY + 20).lineTo(150, signatureY + 20).stroke();

    // Signature employé
    doc.text('L\'employé', 300, signatureY);
    doc.moveTo(300, signatureY + 20).lineTo(400, signatureY + 20).stroke();

    doc.moveDown(2);
    doc.fontSize(8).text(`Document généré le ${new Date().toLocaleString('fr-FR')}`, { align: 'center' });
  }

  addCompanyHeaderWithLogo(doc, company) {
    const primaryColor = company.primaryColor || '#ebac24';
    const secondaryColor = company.secondaryColor || '#f47c0b';

    // Fond coloré pour l'en-tête
    doc.fillColor(primaryColor).rect(0, 0, 595, 120).fill();

    // Ajouter le logo si disponible
    if (company.logo) {
      let logoFilename = company.logo;
      if (company.logo.startsWith('http')) {
        logoFilename = company.logo.split('/uploads/logos/')[1];
      }
      const logoPath = path.join(process.cwd(), 'uploads', 'logos', logoFilename);
      if (fs.existsSync(logoPath)) {
        try {
          doc.image(logoPath, 50, 30, { width: 80, height: 80 });
        } catch (error) {
        }
      } else {
      }
    } else {
    }

    // Nom de l'entreprise avec couleur blanche sur fond coloré
    doc.fillColor('#FFFFFF')
       .fontSize(20)
       .font('Helvetica-Bold')
       .text(company.name.toUpperCase(), 150, 40);

    // Ligne décorative
    doc.strokeColor('#FFFFFF').lineWidth(2).moveTo(150, 65).lineTo(500, 65).stroke();

    // Informations de l'entreprise en blanc
    doc.fillColor('#FFFFFF')
       .fontSize(10)
       .font('Helvetica');

    const address = company.address || 'Adresse non spécifiée';
    const phone = company.phone || 'Téléphone non spécifié';
    const email = company.email || 'Email non spécifié';

    doc.text(`Adresse: ${address}`, 150, 75);
    doc.text(`Telephone: ${phone}`, 150, 90);
    doc.text(`Email: ${email}`, 150, 105);

    // Bordure inférieure de l'en-tête
    doc.strokeColor(secondaryColor).lineWidth(3).moveTo(0, 120).lineTo(595, 120).stroke();

    doc.moveDown(4);
  }

  addContractInfoWithColors(doc, contract, primaryColor, secondaryColor) {
    const employee = contract.employee;
    const salaryCFA = Math.round(contract.salary * 655.957);

    // Section 1: INFORMATIONS DE L'EMPLOYE
    doc.fillColor(primaryColor)
       .fontSize(14)
       .font('Helvetica-Bold')
       .text('1. INFORMATIONS DE L\'EMPLOYE', 50, doc.y);

    doc.moveDown(0.5);

    // Cadre pour les informations employé
    doc.strokeColor(primaryColor).lineWidth(1).rect(45, doc.y - 5, 510, 80).stroke();

    doc.fillColor('#000000').fontSize(10).font('Helvetica');

    const leftColX = 60;
    const midColX = 250;
    const rightColX = 400;

    // Informations organisées en paragraphes
    doc.fontSize(10).font('Helvetica');

    // Bloc 1: Informations personnelles
    doc.text(`Nom complet: ${employee.name}`, leftColX, doc.y);
    doc.text(`Matricule: ${employee.matricule || 'A definir'}`, leftColX, doc.y);
    doc.text(`Poste: ${employee.position}`, leftColX, doc.y);
    doc.text(`Departement: ${employee.department?.name || 'Non assigne'}`, leftColX, doc.y);

    // Bloc 2: Coordonnées (colonne droite)
    doc.text(`Telephone: ${employee.phone || 'Non fourni'}`, rightColX, doc.y - 40);
    doc.text(`Email: ${employee.email || 'Non fourni'}`, rightColX, doc.y);
    doc.text(`Adresse: ${employee.address || 'Non fournie'}`, rightColX, doc.y);

    doc.moveDown(4);

    // Section 2: DETAILS DU CONTRAT
    doc.fillColor(primaryColor)
       .fontSize(14)
       .font('Helvetica-Bold')
       .text('2. DETAILS DU CONTRAT', 50, doc.y);

    doc.moveDown(0.5);

    // Cadre pour les détails du contrat
    doc.strokeColor(primaryColor).lineWidth(1).rect(45, doc.y - 5, 510, 60).stroke();

    doc.fillColor('#000000').fontSize(10).font('Helvetica');

    // Informations du contrat organisées
    doc.fontSize(10).font('Helvetica');

    doc.text(`Type de contrat: ${contract.type.toUpperCase()}`, leftColX, doc.y);
    doc.text(`Date d'embauche: ${new Date(contract.startDate).toLocaleDateString('fr-FR')}`, leftColX, doc.y);

    if (contract.endDate) {
      doc.text(`Date de fin: ${new Date(contract.endDate).toLocaleDateString('fr-FR')}`, leftColX, doc.y);
      doc.text('Duree du contrat: Determinee', leftColX, doc.y);
    } else {
      doc.text('Duree du contrat: Indeterminee', leftColX, doc.y);
    }

    doc.moveDown(3);

    // Section salaire mise en évidence
    doc.fillColor(primaryColor).fontSize(12).font('Helvetica-Bold');
    doc.text('REMUNERATION', leftColX, doc.y);
    doc.moveDown(0.5);

    doc.fillColor('#000000').fontSize(11).font('Helvetica');
    doc.text(`Salaire mensuel: ${salaryCFA.toLocaleString('fr-FR')} XOF`, leftColX, doc.y);

    doc.fillColor('#666666').fontSize(9).font('Helvetica');
    doc.text(`Equivalent: ${contract.salary} EUR`, leftColX, doc.y);

    doc.moveDown(3);
  }

  addContractTermsWithColors(doc, contract, primaryColor, secondaryColor) {
    // Titre de section avec couleur
    doc.fillColor(primaryColor)
       .fontSize(16)
       .font('Helvetica-Bold')
       .text('CONDITIONS GENERALES DU CONTRAT', 50, doc.y);

    doc.moveDown(0.5);

    // Ligne décorative
    doc.strokeColor(secondaryColor).lineWidth(1).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.8);

    doc.fillColor('#000000').fontSize(11).font('Helvetica');

    const employee = contract.employee;
    const company = contract.employee.company;
    const salaryCFA = Math.round(contract.salary * 655.957);

    const terms = [
      {
        title: '3. OBJET DU CONTRAT',
        content: `Le present contrat de travail a pour objet de definir les conditions d'emploi de ${employee.name} (matricule: ${employee.matricule || 'A definir'}) en qualite de ${employee.position} au sein de ${company.name}.`
      },
      {
        title: '4. DUREE DU CONTRAT',
        content: `Le present contrat ${contract.endDate ? 'est conclu pour une duree determinee' : 'est conclu pour une duree indeterminee'} commencant le ${new Date(contract.startDate).toLocaleDateString('fr-FR')}${contract.endDate ? ` et se terminant le ${new Date(contract.endDate).toLocaleDateString('fr-FR')}` : ', sans limitation de duree'}.`
      },
      {
        title: '5. REMUNERATION',
        content: `L'employe percevra une remuneration mensuelle brute de ${salaryCFA.toLocaleString('fr-FR')} XOF (Francs CFA) correspondant a ${contract.salary} EUR (Euros). Cette remuneration sera versee selon les modalites definies par l'entreprise.`
      },
      {
        title: '6. LIEU DE TRAVAIL',
        content: `Le lieu de travail principal est etabli au siege de ${company.name}, situe ${company.settings?.address || 'a l\'adresse enregistree de l\'entreprise'}. L'employe pourra etre amene a effectuer des missions sur d'autres sites selon les besoins de l'entreprise.`
      },
      {
        title: '7. HORAIRES DE TRAVAIL',
        content: `Les horaires de travail sont ceux en vigueur dans l'entreprise, soit generalement 40 heures par semaine (8 heures par jour du lundi au vendredi). L'employe s'engage a respecter ces horaires et a signaler tout changement necessaire.`
      },
      {
        title: '8. CONGES ET ABSENCES',
        content: `L'employe beneficie de 2,5 jours de conge par mois travaille, soit 30 jours de conge annuel. Les conges sont a prendre selon les plannings etablis par l'entreprise. Tout conge doit etre demande et approuve prealablement.`
      },
      {
        title: '9. RESILIATION DU CONTRAT',
        content: `Le contrat peut etre resilie par l'une ou l'autre des parties selon les modalites legales en vigueur. Un preavis de ${contract.endDate ? '1 mois' : '3 mois'} sera respecte. L'employe s'engage a restituer tout materiel confie par l'entreprise.`
      },
      {
        title: '10. CONFIDENTIALITE',
        content: `L'employe s'engage a maintenir la confidentialite sur toutes les informations sensibles de l'entreprise, tant pendant la duree du contrat qu'apres son terme. Cette obligation est perpetuelle pour les informations strategiques.`
      }
    ];

    terms.forEach(term => {
      // Titre avec couleur secondaire
      doc.fillColor(secondaryColor).font('Helvetica-Bold').text(term.title, 50, doc.y);
      doc.moveDown(0.4);

      // Contenu avec justification
      doc.fillColor('#000000').font('Helvetica').text(term.content, 70, doc.y, {
        width: 430,
        align: 'justify',
        lineGap: 2
      });
      doc.moveDown(1);
    });

    doc.moveDown(1);

    // Ajouter les signatures après la confidentialité
    const signatureY = doc.y;

    // Section signatures avec fond coloré léger
    doc.fillColor('#f8f9fa').rect(40, signatureY - 20, 520, 100).fill();
    doc.strokeColor(secondaryColor).lineWidth(1).rect(40, signatureY - 20, 520, 100).stroke();

    // Titre signatures
    doc.fillColor(primaryColor).fontSize(14).font('Helvetica-Bold');
    doc.text('SIGNATURES DES PARTIES', 50, signatureY - 10);

    doc.moveDown(0.5);

    // Signature entreprise (côté gauche)
    doc.fillColor(secondaryColor).fontSize(11).font('Helvetica-Bold');
    doc.text('L\'EMPLOYEUR', 80, signatureY + 10);

    // Ligne de signature pour l'employeur avec signature factice
    doc.strokeColor(secondaryColor).lineWidth(2);
    // Dessiner une signature factice (lignes courbes)
    doc.moveTo(80, signatureY + 40)
       .lineTo(90, signatureY + 35)
       .lineTo(100, signatureY + 45)
       .lineTo(110, signatureY + 35)
       .lineTo(120, signatureY + 45)
       .lineTo(130, signatureY + 40)
       .lineTo(140, signatureY + 45)
       .lineTo(150, signatureY + 40)
       .lineTo(160, signatureY + 45)
       .lineTo(170, signatureY + 40)
       .lineTo(180, signatureY + 40)
       .stroke();

    // Texte de signature factice pour l'admin
    doc.fillColor('#000000').fontSize(9).font('Helvetica');
    doc.text('Administrateur', 80, signatureY + 50);

    // Signature employé (côté droit)
    doc.fillColor(primaryColor).fontSize(11).font('Helvetica-Bold');
    doc.text('L\'EMPLOYÉ', 350, signatureY + 10);

    // Ligne de signature pour l'employé
    doc.strokeColor(primaryColor).lineWidth(2).moveTo(350, signatureY + 40).lineTo(450, signatureY + 40).stroke();

    doc.moveDown(8);

    // Ajouter le lieu et date après les signatures
    doc.fillColor(secondaryColor).fontSize(12).font('Helvetica-Bold');
    doc.text(`Fait a Dakar, Sénégal, le ${new Date().toLocaleDateString('fr-FR')}`, { align: 'center' });
    doc.moveDown(2);
  }

  addContractSignaturesWithColors(doc, contract, primaryColor, secondaryColor) {
    // Méthode vide maintenant
  }

  addCompanyHeaderForPayslipModal(doc, company) {
    // Header with company info and logo (like in the modal)
    doc.fillColor('#000000').fontSize(16).font('Helvetica-Bold').text(company.name, 50, 50);
    doc.moveDown(0.5);

    // Logo if available
    if (company.logo) {
      let logoFilename = company.logo;
      if (company.logo.startsWith('http')) {
        logoFilename = company.logo.split('/uploads/logos/')[1];
      }
      const logoPath = path.join(process.cwd(), 'uploads', 'logos', logoFilename);
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, 450, 30, { width: 80, height: 80 });
      }
    }

    // Company info
    doc.fontSize(10).font('Helvetica');
    const address = company.address || 'Adresse non spécifiée';
    const phone = company.phone || 'Téléphone non spécifié';
    const email = company.email || 'Email non spécifié';
    doc.text(`Adresse: ${address}`, 50, 80);
    doc.text(`Téléphone: ${phone}`, 50, 95);
    doc.text(`Email: ${email}`, 50, 110);

    doc.moveDown(2);
  }

  addPayslipGrid(doc, payslip, primaryColor, secondaryColor) {
    const employee = payslip.employee;
    const contractType = employee.contract?.type || employee.contractType || 'FIXE';

    // Left column: Employee Information
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#000000').text('INFORMATIONS EMPLOYÉ', 50, doc.y);
    doc.moveDown(0.5);

    // Background for employee info
    doc.fillColor('#f9f9f9').rect(40, doc.y - 10, 250, 120).fill();
    doc.strokeColor('#ddd').rect(40, doc.y - 10, 250, 120).stroke();

    doc.fillColor('#000000').fontSize(10).font('Helvetica');
    let yPos = doc.y;

    doc.text(`Nom: ${employee.name}`, 60, yPos);
    doc.text(`Matricule: ${employee.matricule || 'N/A'}`, 60, yPos + 15);
    doc.text(`Poste: ${employee.position}`, 60, yPos + 30);
    doc.text(`Département: ${employee.department?.name || 'N/A'}`, 60, yPos + 45);
    doc.text(`Période: ${payslip.payrun?.month}`, 60, yPos + 60);
    doc.text(`Date d'émission: ${new Date().toLocaleDateString('fr-FR')}`, 60, yPos + 75);

    // Right column: Pay Details
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#000000').text('DÉTAILS DE PAIE', 320, doc.y - 130);
    doc.moveDown(0.5);

    // Background for pay details
    doc.fillColor('#f9f9f9').rect(310, doc.y - 10, 250, 120).fill();
    doc.strokeColor('#ddd').rect(310, doc.y - 10, 250, 120).stroke();

    doc.fillColor('#000000').fontSize(10).font('Helvetica');
    yPos = doc.y;

    if (contractType === 'HONORAIRE' || contractType === 'PRESTATAIRE') {
      // For honoraires and prestataires
      const daysWorked = 20;
      const hoursWorked = 160;
      const amountDue = payslip.employee.salary;
      const amountReceived = payslip.netSalary;

      doc.text(`Jours travaillés: ${daysWorked}`, 330, yPos);
      doc.text(`Heures travaillées: ${hoursWorked}`, 330, yPos + 15);
      doc.text(`Montant dû: ${amountDue.toFixed(2)} €`, 330, yPos + 30);
      doc.text(`Montant reçu: ${amountReceived.toFixed(2)} €`, 330, yPos + 45);
    } else {
      // For fixed employees
      const grossSalary = payslip.employee.salary;
      const deductions = grossSalary * 0.2;
      const netSalary = payslip.netSalary;
      const grossSalaryCFA = Math.round(grossSalary * 655.957);
      const deductionsCFA = Math.round(deductions * 655.957);
      const netSalaryCFA = Math.round(netSalary * 655.957);

      doc.text(`Salaire brut: ${grossSalaryCFA.toLocaleString('fr-FR')} XOF`, 350, yPos);
      doc.text(`Déductions (20%): -${deductionsCFA.toLocaleString('fr-FR')} XOF`, 350, yPos + 15);
      doc.fillColor(primaryColor).font('Helvetica-Bold');
      doc.text(`Salaire net: ${netSalaryCFA.toLocaleString('fr-FR')} XOF`, 350, yPos + 45);
    }

    doc.moveDown(6);
  }

  addPayslipGridAligned(doc, payslip, primaryColor, secondaryColor, titleY) {
    const employee = payslip.employee;
    const contractType = employee.contract?.type || employee.contractType || 'FIXE';

    // Left column: Employee Information
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#000000').text('INFORMATIONS EMPLOYÉ', 50, titleY);

    // Background for employee info
    doc.fillColor('#f9f9f9').rect(40, titleY + 20, 250, 120).fill();
    doc.strokeColor('#ddd').rect(40, titleY + 20, 250, 120).stroke();

    doc.fillColor('#000000').fontSize(10).font('Helvetica');
    let yPos = titleY + 30;

    doc.text(`Nom: ${employee.name}`, 60, yPos);
    doc.text(`Matricule: ${employee.matricule || 'N/A'}`, 60, yPos + 15);
    doc.text(`Poste: ${employee.position}`, 60, yPos + 30);
    doc.text(`Département: ${employee.department?.name || 'N/A'}`, 60, yPos + 45);
    doc.text(`Période: ${payslip.payrun?.month}`, 60, yPos + 60);
    doc.text(`Date d'émission: ${new Date().toLocaleDateString('fr-FR')}`, 60, yPos + 75);

    // Right column: Pay Details
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#000000').text('DÉTAILS DE PAIE', 320, titleY);

    // Background for pay details
    doc.fillColor('#f9f9f9').rect(310, titleY + 20, 250, 120).fill();
    doc.strokeColor('#ddd').rect(310, titleY + 20, 250, 120).stroke();

    doc.fillColor('#000000').fontSize(10).font('Helvetica');
    yPos = titleY + 30;

    if (contractType === 'HONORAIRE' || contractType === 'PRESTATAIRE') {
      // For honoraires and prestataires
      const daysWorked = 20;
      const hoursWorked = 160;
      const amountDue = payslip.employee.salary;
      const amountReceived = payslip.netSalary;

      doc.text(`Jours travaillés: ${daysWorked}`, 330, yPos);
      doc.text(`Heures travaillées: ${hoursWorked}`, 330, yPos + 15);
      doc.text(`Montant dû: ${amountDue.toFixed(2)} €`, 330, yPos + 30);
      doc.text(`Montant reçu: ${amountReceived.toFixed(2)} €`, 330, yPos + 45);
    } else {
      // For fixed employees
      const grossSalary = payslip.employee.salary;
      const deductions = grossSalary * 0.2;
      const netSalary = payslip.netSalary;
      const grossSalaryCFA = Math.round(grossSalary * 655.957);
      const deductionsCFA = Math.round(deductions * 655.957);
      const netSalaryCFA = Math.round(netSalary * 655.957);

      const formatCFA = (num) => num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      doc.text(`Salaire brut: ${formatCFA(grossSalaryCFA)} Francs CFA`, 330, yPos);
      doc.text(`Déductions (20%): -${formatCFA(deductionsCFA)} Francs CFA`, 330, yPos + 15);
      doc.fillColor(primaryColor).font('Helvetica-Bold');
      doc.text(`Salaire net: ${formatCFA(netSalaryCFA)} Francs CFA`, 330, yPos + 45);
    }

    doc.y = titleY + 150; // Set doc.y after the grids with space
  }

  addPayslipSignatures(doc, payslip, primaryColor, secondaryColor) {
    // Employer signature
    doc.fillColor('#000000').fontSize(10).font('Helvetica');
    doc.text('L\'employeur', 350, doc.y + 10); // Lowered a bit
    doc.moveTo(350, doc.y + 30).lineTo(450, doc.y + 30).stroke();

    doc.moveDown(4);

    // Fait le
    doc.fillColor('#000000').fontSize(10).text(`Fait le ${new Date().toLocaleDateString('fr-FR')}`, { align: 'center' });
    doc.moveDown(1);

    // Red stamp PAYER
    doc.fillColor('#FF0000').fontSize(14).font('Helvetica-Bold').text('PAYER', { align: 'center' });

    doc.moveDown(1);
    doc.fontSize(8).fillColor('#666').text(`Document généré le ${new Date().toLocaleString('fr-FR')}`, { align: 'center' });
  }
}

module.exports = new PDFService();