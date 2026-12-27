import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

function createPdfBuffer(buildFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    buildFn(doc);
    doc.end();
  });
}

function drawSchoolHeader(doc, school, subtitle) {
  doc.rect(40, 35, 515, 72).fill('#0f2d5e');
  doc.fillColor('#ffffff').fontSize(18).font('Helvetica-Bold').text(school?.name || 'ShikshaSetu Senior Secondary School', 55, 48, { width: 485, align: 'center' });
  doc.fontSize(9.5).font('Helvetica').text(`${school?.address || ''}, ${school?.city || ''}, ${school?.state || ''} ${school?.pincode || ''}`, 55, 71, { width: 485, align: 'center' });
  doc.fontSize(8.5).fillColor('#bfdbfe').text(`School Code: ${school?.code || 'SS-DEMO-01'}  |  ${subtitle}`, 55, 86, { width: 485, align: 'center' });
  doc.fillColor('#0f172a');
  doc.y = 122;
}

export async function generateStudentProfilePdf({ school, student, attendanceSummary, results }) {
  return createPdfBuffer((doc) => {
    drawSchoolHeader(doc, school, 'DIGITAL STUDENT PROFILE');
    doc.fontSize(13).font('Helvetica-Bold').fillColor('#0f2d5e').text('Personal & Academic Details', 40, doc.y);
    doc.moveTo(40, doc.y + 3).lineTo(555, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.7);

    const rows = [
      ['Student ID', student.studentId, 'Admission No.', student.admissionNumber],
      ['Full Name', student.fullName, 'Gender', student.gender],
      ['Date of Birth', new Date(student.dateOfBirth).toLocaleDateString('en-IN'), 'Category', student.category || 'General'],
      ['Class / Section', `${student.classId?.name || ''} - ${student.sectionId?.name || ''}`, 'Stream', student.stream || 'General'],
      ['Academic Session', student.sessionId?.name || '', 'Roll Number', student.rollNumber || '-'],
      ['Father Name', student.fatherName, 'Mother Name', student.motherName],
      ['Guardian Phone', student.guardianPhone, 'Email', student.guardianEmail || '-'],
      ['Status', student.status?.toUpperCase(), 'Admission Date', new Date(student.admissionDate).toLocaleDateString('en-IN')],
    ];

    doc.fontSize(9.5);
    rows.forEach(([k1, v1, k2, v2]) => {
      const y = doc.y;
      doc.font('Helvetica-Bold').fillColor('#475569').text(`${k1}:`, 42, y, { width: 95 });
      doc.font('Helvetica').fillColor('#0f172a').text(String(v1 || '-'), 138, y, { width: 155 });
      doc.font('Helvetica-Bold').fillColor('#475569').text(`${k2}:`, 305, y, { width: 95 });
      doc.font('Helvetica').fillColor('#0f172a').text(String(v2 || '-'), 402, y, { width: 150 });
      doc.y = y + 18;
    });

    doc.font('Helvetica-Bold').fillColor('#475569').text('Address:', 42, doc.y, { width: 95 });
    doc.font('Helvetica').fillColor('#0f172a').text(student.address || '-', 138, doc.y, { width: 410 });
    doc.moveDown(1.5);

    if (attendanceSummary) {
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#0f2d5e').text('Attendance Summary');
      doc.moveTo(40, doc.y + 3).lineTo(555, doc.y + 3).strokeColor('#cbd5e1').stroke();
      doc.moveDown(0.5);
      doc.fontSize(9.5).font('Helvetica').fillColor('#0f172a')
        .text(`Total Instructional Days: ${attendanceSummary.total}   |   Present: ${attendanceSummary.present}   |   Absent: ${attendanceSummary.absent}   |   Leave: ${attendanceSummary.leave}   |   Percentage: ${attendanceSummary.percentage}%`);
      doc.moveDown(1);
    }

    if (results?.length) {
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#0f2d5e').text('Published Examination Results');
      doc.moveTo(40, doc.y + 3).lineTo(555, doc.y + 3).strokeColor('#cbd5e1').stroke();
      doc.moveDown(0.5);
      results.forEach((r) => {
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a')
          .text(`${r.examId?.name || 'Examination'} — ${r.totalMarks}/${r.maxMarks} (${r.percentage}%)  Grade: ${r.grade}  Status: ${r.overallStatus}`);
        doc.moveDown(0.3);
      });
    }

    doc.fontSize(8).fillColor('#64748b').text(
      `Generated via ShikshaSetu Portal on ${new Date().toLocaleString('en-IN')}.`,
      40,
      780,
      { align: 'center', width: 515 }
    );
  });
}

export async function generateReportCardPdf({ school, result }) {
  return createPdfBuffer((doc) => {
    drawSchoolHeader(doc, school, 'STUDENT EXAMINATION REPORT CARD');

    const student = result.studentId;
    const exam = result.examId;

    doc.fontSize(12).font('Helvetica-Bold').fillColor('#0f2d5e').text(exam?.name || 'Examination Report Card', 40, doc.y, { align: 'center', width: 515 });
    doc.fontSize(9.5).font('Helvetica').fillColor('#475569').text(`Academic Session: ${result.sessionId?.name || ''}`, 40, doc.y + 2, { align: 'center', width: 515 });
    doc.moveDown(1);

    const startY = doc.y;
    doc.rect(40, startY, 515, 62).fillAndStroke('#f8fafc', '#cbd5e1');
    doc.fontSize(9.5).fillColor('#0f172a');
    doc.font('Helvetica-Bold').text('Student Name:', 52, startY + 10);
    doc.font('Helvetica').text(student?.fullName || '-', 140, startY + 10);
    doc.font('Helvetica-Bold').text('Student ID:', 320, startY + 10);
    doc.font('Helvetica').text(student?.studentId || '-', 405, startY + 10);

    doc.font('Helvetica-Bold').text('Father Name:', 52, startY + 26);
    doc.font('Helvetica').text(student?.fatherName || '-', 140, startY + 26);
    doc.font('Helvetica-Bold').text('Class / Section:', 320, startY + 26);
    doc.font('Helvetica').text(`${result.classId?.name || ''} - ${result.sectionId?.name || ''}`, 405, startY + 26);

    doc.font('Helvetica-Bold').text('Admission No.:', 52, startY + 42);
    doc.font('Helvetica').text(student?.admissionNumber || '-', 140, startY + 42);
    doc.font('Helvetica-Bold').text('Roll Number:', 320, startY + 42);
    doc.font('Helvetica').text(student?.rollNumber || '-', 405, startY + 42);

    doc.y = startY + 80;

    // Table header
    const cols = [40, 210, 285, 355, 425, 490];
    const tableY = doc.y;
    doc.rect(40, tableY, 515, 24).fill('#0f2d5e');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9.5);
    doc.text('Subject', cols[0] + 8, tableY + 7);
    doc.text('Max Marks', cols[1], tableY + 7, { width: 70, align: 'center' });
    doc.text('Pass Marks', cols[2], tableY + 7, { width: 65, align: 'center' });
    doc.text('Obtained', cols[3], tableY + 7, { width: 65, align: 'center' });
    doc.text('Grade', cols[4], tableY + 7, { width: 60, align: 'center' });
    doc.text('Status', cols[5], tableY + 7, { width: 60, align: 'center' });

    let y = tableY + 24;
    doc.font('Helvetica').fontSize(9.5);
    (result.subjects || []).forEach((s, i) => {
      doc.rect(40, y, 515, 24).fillAndStroke(i % 2 === 0 ? '#ffffff' : '#f1f5f9', '#e2e8f0');
      doc.fillColor('#0f172a');
      doc.text(`${s.subjectName} (${s.subjectCode || ''})`, cols[0] + 8, y + 7, { width: 165 });
      doc.text(String(s.maxMarks), cols[1], y + 7, { width: 70, align: 'center' });
      doc.text(String(s.passingMarks), cols[2], y + 7, { width: 65, align: 'center' });
      doc.text(s.isAbsent ? 'AB' : String(s.marksObtained), cols[3], y + 7, { width: 65, align: 'center' });
      doc.text(s.grade, cols[4], y + 7, { width: 60, align: 'center' });
      doc.fillColor(s.passed ? '#15803d' : '#b91c1c').text(s.passed ? 'PASS' : 'FAIL', cols[5], y + 7, { width: 60, align: 'center' });
      y += 24;
    });

    // Summary Box
    y += 18;
    doc.rect(40, y, 515, 56).fillAndStroke('#e8f1fc', '#93c5fd');
    doc.fillColor('#0f2d5e').font('Helvetica-Bold').fontSize(10.5);
    doc.text(`Total Marks: ${result.totalMarks} / ${result.maxMarks}`, 55, y + 12);
    doc.text(`Percentage: ${result.percentage}%`, 235, y + 12);
    doc.text(`Grade: ${result.grade}`, 380, y + 12);
    doc.fillColor(result.overallStatus === 'Pass' ? '#15803d' : '#b91c1c')
      .text(`Result: ${result.overallStatus.toUpperCase()}`, 55, y + 32);
    if (result.rank) {
      doc.fillColor('#0f2d5e').text(`Class Rank: #${result.rank}`, 235, y + 32);
    }

    // Signatures
    const sigY = Math.max(y + 110, 660);
    doc.fillColor('#334155').font('Helvetica').fontSize(9.5);
    doc.moveTo(60, sigY).lineTo(190, sigY).strokeColor('#64748b').stroke();
    doc.text('Class Teacher Signature', 60, sigY + 6, { width: 130, align: 'center' });
    doc.moveTo(390, sigY).lineTo(525, sigY).strokeColor('#64748b').stroke();
    doc.text('Headmaster / Principal', 390, sigY + 6, { width: 135, align: 'center' });

    doc.fontSize(8).fillColor('#64748b').text(
      `Published on: ${result.publishedAt ? new Date(result.publishedAt).toLocaleDateString('en-IN') : 'N/A'}  |  Generated by ShikshaSetu`,
      40,
      780,
      { align: 'center', width: 515 }
    );
  });
}

export async function generateTransferCertificatePdf({ school, tc, student }) {
  return createPdfBuffer((doc) => {
    doc.rect(25, 25, 545, 790).lineWidth(2).strokeColor('#0f2d5e').stroke();
    doc.rect(31, 31, 533, 778).lineWidth(0.75).strokeColor('#93c5fd').stroke();

    drawSchoolHeader(doc, school, 'SCHOOL TRANSFER CERTIFICATE');
    doc.fontSize(15).font('Helvetica-Bold').fillColor('#0f2d5e').text('TRANSFER CERTIFICATE', 40, doc.y, { align: 'center', width: 515 });
    doc.moveDown(0.3);
    doc.fontSize(9).font('Helvetica').fillColor('#b45309').text('ISSUED BY SCHOOL ADMINISTRATION', 40, doc.y, { align: 'center', width: 515 });
    doc.moveDown(1);

    doc.fontSize(10).fillColor('#0f172a');
    const metaY = doc.y;
    doc.font('Helvetica-Bold').text(`TC Number: ${tc.tcNumber}`, 50, metaY);
    doc.font('Helvetica-Bold').text(`Issue Date: ${tc.issueDate ? new Date(tc.issueDate).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN')}`, 350, metaY, { align: 'right', width: 195 });
    doc.y = metaY + 26;

    const items = [
      ['1. Student ID', student.studentId],
      ['2. Admission Number', student.admissionNumber],
      ['3. Name of Student', student.fullName],
      ['4. Father\'s Name', student.fatherName],
      ['5. Mother\'s Name', student.motherName],
      ['6. Date of Birth', new Date(student.dateOfBirth).toLocaleDateString('en-IN')],
      ['7. Gender / Category', `${student.gender} / ${student.category || 'General'}`],
      ['8. Date of Admission', new Date(student.admissionDate).toLocaleDateString('en-IN')],
      ['9. Last Class Studied', tc.lastClassStudied],
      ['10. Promotion Status', tc.promotionStatus],
      ['11. All School Dues Cleared', tc.duesCleared ? 'Yes' : 'No'],
      ['12. General Conduct', tc.conduct],
      ['13. Reason for Leaving', tc.reasonForLeaving],
      ['14. Remarks', tc.remarks || 'Nil'],
    ];

    items.forEach(([label, val]) => {
      const y = doc.y;
      doc.font('Helvetica-Bold').fillColor('#334155').text(label, 52, y, { width: 195 });
      doc.font('Helvetica').fillColor('#0f172a').text(`:  ${val || '-'}`, 250, y, { width: 295 });
      doc.moveTo(52, y + 18).lineTo(542, y + 18).lineWidth(0.5).strokeColor('#e2e8f0').stroke();
      doc.y = y + 25;
    });

    const sigY = 690;
    doc.font('Helvetica').fontSize(9.5).fillColor('#334155');
    doc.moveTo(55, sigY).lineTo(185, sigY).lineWidth(0.75).strokeColor('#475569').stroke();
    doc.text('Prepared By', 55, sigY + 6, { width: 130, align: 'center' });
    doc.moveTo(385, sigY).lineTo(535, sigY).strokeColor('#475569').stroke();
    doc.text('Headmaster / Principal', 385, sigY + 6, { width: 150, align: 'center' });
    doc.fontSize(8).fillColor('#64748b').text(school?.headmasterName || 'Headmaster', 385, sigY + 20, { width: 150, align: 'center' });
  });
}

export async function generateTablePdf({ school, title, subtitle, columns, rows }) {
  return createPdfBuffer((doc) => {
    drawSchoolHeader(doc, school, subtitle || 'SYSTEM REPORT');
    doc.fontSize(13).font('Helvetica-Bold').fillColor('#0f2d5e').text(title, 40, doc.y);
    doc.moveDown(0.6);

    const totalWidth = 515;
    const colWidth = totalWidth / columns.length;
    let y = doc.y;

    const drawHeader = () => {
      doc.rect(40, y, totalWidth, 22).fill('#0f2d5e');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8.5);
      columns.forEach((col, i) => {
        doc.text(col.label, 44 + i * colWidth, y + 7, { width: colWidth - 8, ellipsis: true });
      });
      y += 22;
    };

    drawHeader();
    doc.font('Helvetica').fontSize(8);

    rows.forEach((row, rIdx) => {
      if (y > 740) {
        doc.addPage();
        y = 40;
        drawHeader();
        doc.font('Helvetica').fontSize(8);
      }
      doc.rect(40, y, totalWidth, 20).fillAndStroke(rIdx % 2 === 0 ? '#ffffff' : '#f8fafc', '#e2e8f0');
      doc.fillColor('#0f172a');
      columns.forEach((col, i) => {
        const val = row[col.key] ?? '-';
        doc.text(String(val), 44 + i * colWidth, y + 6, { width: colWidth - 8, ellipsis: true });
      });
      y += 20;
    });

    doc.fontSize(7.5).fillColor('#64748b').text(
      `Generated on ${new Date().toLocaleString('en-IN')} via ShikshaSetu`,
      40,
      785,
      { align: 'center', width: 515 }
    );
  });
}

export async function generateExcelBuffer({ sheetName, columns, rows }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ShikshaSetu School Management System';
  const ws = wb.addWorksheet(sheetName || 'Report');

  ws.columns = columns.map((c) => ({
    header: c.label,
    key: c.key,
    width: c.width || 20,
  }));

  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2D5E' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 22;

  rows.forEach((r) => ws.addRow(r));
  ws.eachRow((row, idx) => {
    if (idx > 1 && idx % 2 === 0) {
      row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    }
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
