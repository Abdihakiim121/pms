import PDFDocument from 'pdfkit';
import { Payment } from '../entities/payment.entity';
import { PaymentSchedule } from '../../leases/entities/lease.entity';

export class ReceiptPdfService {
  buildReceiptBuffer(payment: Payment, schedule: PaymentSchedule): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];

      doc.on('data', (c) => chunks.push(c as Buffer));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).text('Rent Payment Receipt', { align: 'center' });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Receipt #: ${payment.receiptNumber}`);
      doc.text(`Paid At: ${new Date(payment.paidAt).toISOString()}`);
      doc.text(`Amount: ${payment.amount}`);
      doc.text(`Method: ${payment.method}`);
      if (payment.reference) doc.text(`Reference: ${payment.reference}`);
      doc.moveDown();
      doc.text(`Schedule Due: ${schedule.dueDate}`);
      doc.text(`Amount Due: ${schedule.amountDue}`);
      doc.text(`Amount Paid (total): ${schedule.amountPaid}`);

      doc.end();
    });
  }
}
