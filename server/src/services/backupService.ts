import mongoose from "mongoose";
import nodemailer from "nodemailer";
import { gzipSync } from "zlib";
import { BadRequestError } from "../errors/ApiError";
import { logger } from "../utils/logger";

export interface BackupResult {
  database: string;
  recipient: string;
  totalDocuments: number;
  collections: Record<string, number>;
  compressedBytes: number;
  filename: string;
  exportedAt: string;
}

function buildBackupEmailHtml(
  database: string,
  exportedAt: string,
  totalDocuments: number,
  compressedBytes: number,
  counts: Record<string, number>,
  filename: string
): string {
  const clientUrl = (process.env.CLIENT_URL || "https://my-finance-vault.vercel.app").replace(/\/$/, "");
  const logoUrl = `${clientUrl}/icons/icon-192x192.png`;
  const collectionCount = Object.keys(counts).length;
  const formattedDate = new Date(exportedAt).toUTCString();

  const collectionRows = Object.entries(counts)
    .map(
      ([col, count]) => `
        <tr>
          <td style="padding: 10px 14px; border-bottom: 1px solid #262D3D; color: #E2E8F0; font-size: 13px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;">
            ${col}
          </td>
          <td align="right" style="padding: 10px 14px; border-bottom: 1px solid #262D3D; color: #14B8A6; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums;">
            ${count.toLocaleString()}
          </td>
        </tr>
      `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin: 0; padding: 24px 12px; background-color: #0B0D11; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #F8FAFC;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; margin: 0 auto; background-color: #151922; border: 1px solid #262D3D; border-radius: 16px; overflow: hidden;">
    <!-- Header -->
    <tr>
      <td style="padding: 22px 24px; border-bottom: 1px solid #262D3D; background-color: #11151D;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td width="52" valign="middle">
              <img src="${logoUrl}" alt="RideLedger" width="42" height="42" style="display: block; border-radius: 10px; border: 1px solid #262D3D;" />
            </td>
            <td valign="middle" style="padding-left: 10px;">
              <div style="font-size: 17px; font-weight: 700; color: #F8FAFC; line-height: 1.2;">RideLedger</div>
              <div style="font-size: 12px; color: #94A3B8; margin-top: 2px;">Database Backup Snapshot</div>
            </td>
            <td align="right" valign="middle">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background-color: rgba(20, 184, 166, 0.14); border: 1px solid rgba(20, 184, 166, 0.35); color: #14B8A6; font-size: 11px; font-weight: 600;">
                Completed
              </span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- KPI Summary -->
    <tr>
      <td style="padding: 20px 24px 12px 24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Total Records</div>
              <div style="font-size: 18px; font-weight: 700; color: #3B82F6; margin-top: 4px;">${totalDocuments.toLocaleString()}</div>
            </td>
            <td width="2%"></td>
            <td width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Archive Size</div>
              <div style="font-size: 18px; font-weight: 700; color: #14B8A6; margin-top: 4px;">${(compressedBytes / 1024).toFixed(1)} KB</div>
            </td>
            <td width="2%"></td>
            <td width="32%" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; padding: 12px;">
              <div style="font-size: 11px; color: #94A3B8;">Collections</div>
              <div style="font-size: 18px; font-weight: 700; color: #F8FAFC; margin-top: 4px;">${collectionCount}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Collections Table -->
    <tr>
      <td style="padding: 8px 24px 18px 24px;">
        <div style="font-size: 12px; font-weight: 600; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">
          Collection Breakdown
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0B0D11; border: 1px solid #262D3D; border-radius: 12px; overflow: hidden;">
          <tr>
            <th align="left" style="padding: 10px 14px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #94A3B8; font-weight: 600;">Collection</th>
            <th align="right" style="padding: 10px 14px; border-bottom: 1px solid #262D3D; font-size: 11px; color: #94A3B8; font-weight: 600;">Documents</th>
          </tr>
          ${collectionRows}
        </table>
      </td>
    </tr>

    <!-- Attachment Info Box -->
    <tr>
      <td style="padding: 0 24px 20px 24px;">
        <div style="background-color: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.25); border-radius: 12px; padding: 12px 14px; font-size: 12px; color: #CBD5E1; line-height: 1.5;">
          <div><strong style="color: #F8FAFC;">Attachment:</strong> <code style="color: #38BDF8;">${filename}</code></div>
          <div style="margin-top: 4px;"><strong style="color: #F8FAFC;">Database:</strong> ${database} &bull; <strong style="color: #F8FAFC;">Exported:</strong> ${formattedDate}</div>
        </div>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding: 14px 24px; border-top: 1px solid #262D3D; background-color: #11151D; font-size: 11px; color: #64748B;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td>Automated Bi-Monthly Backup &bull; RideLedger</td>
            <td align="right">
              <a href="${clientUrl}" style="color: #14B8A6; text-decoration: none; font-weight: 600;">Open App &rarr;</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function runDatabaseEmailBackup(options?: { previewOnly?: boolean }): Promise<
  BackupResult & { html?: string }
> {
  const previewOnly = Boolean(options?.previewOnly);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const recipient = process.env.BACKUP_EMAIL_TO || smtpUser || "preview@localhost";

  if (!previewOnly && (!smtpUser || !smtpPass || !recipient)) {
    throw BadRequestError("SMTP_USER and SMTP_PASS must be configured for email backups");
  }

  const db = mongoose.connection.db;
  if (!db) {
    throw BadRequestError("MongoDB connection is not ready");
  }

  const collectionInfos = await db.listCollections().toArray();
  const collectionNames = collectionInfos
    .map((c) => c.name)
    .filter((name) => !name.startsWith("system."))
    .sort();

  const collections: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  let totalDocuments = 0;

  for (const name of collectionNames) {
    const docs = await db.collection(name).find({}).toArray();
    collections[name] = docs;
    counts[name] = docs.length;
    totalDocuments += docs.length;
  }

  const exportedAt = new Date().toISOString();
  const dateStamp = exportedAt.slice(0, 10);
  const filename = `rideledger-backup-${dateStamp}.json.gz`;

  const payload = {
    app: "RideLedger",
    database: db.databaseName,
    exportedAt,
    counts,
    collections,
  };

  const jsonBuffer = Buffer.from(JSON.stringify(payload), "utf8");
  const compressed = gzipSync(jsonBuffer);

  const html = buildBackupEmailHtml(
    db.databaseName,
    exportedAt,
    totalDocuments,
    compressed.length,
    counts,
    filename
  );

  if (previewOnly) {
    return {
      database: db.databaseName,
      recipient,
      totalDocuments,
      collections: counts,
      compressedBytes: compressed.length,
      filename,
      exportedAt,
      html,
    };
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  await transporter.sendMail({
    from: `"RideLedger Backup" <${smtpUser}>`,
    to: recipient,
    subject: `RideLedger Database Backup • ${dateStamp} (${totalDocuments.toLocaleString()} docs)`,
    text: `RideLedger MongoDB Backup (${db.databaseName}) on ${exportedAt}\nTotal documents: ${totalDocuments}\nCollections: ${JSON.stringify(counts)}`,
    html,
    attachments: [
      {
        filename,
        content: compressed,
        contentType: "application/gzip",
      },
    ],
  });

  logger.info(
    `[Backup] Emailed ${filename} (${totalDocuments} docs, ${compressed.length} bytes) to ${recipient}`
  );

  return {
    database: db.databaseName,
    recipient,
    totalDocuments,
    collections: counts,
    compressedBytes: compressed.length,
    filename,
    exportedAt,
  };
}
