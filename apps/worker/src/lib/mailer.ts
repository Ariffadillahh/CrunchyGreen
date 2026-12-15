import nodemailer from "nodemailer";

const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error(
      `Konfigurasi SMTP belum terbaca (SMTP_HOST=${host}, SMTP_USER=${user}). Pastikan file CrunchyGreen/.env sudah disimpan (Ctrl+S).`,
    );
  }

  const smtpPort = Number(process.env.SMTP_PORT) || 465;
  const smtpSecure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === "true"
      : smtpPort === 465;

  return nodemailer.createTransport({
    host,
    port: smtpPort,
    secure: smtpSecure,
    auth: { user, pass },
  });
};

export interface SendResetPasswordEmailParams {
  to: string;
  name: string;
  resetUrl: string;
}

export const sendResetPasswordEmail = async ({
  to,
  name,
  resetUrl,
}: SendResetPasswordEmailParams): Promise<void> => {
  const transporter = createTransporter();
  const from =
    process.env.SMTP_FROM || `"Crunchy Green POS" <${process.env.SMTP_USER}>`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; color: #171717;">
      <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700;">Reset Password Akun</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #525252;">
        Halo <strong>${name}</strong>, kami menerima permintaan untuk mengatur ulang password akun Crunchy Green POS Anda.
      </p>
      <div style="margin: 24px 0;">
        <a href="${resetUrl}" style="display: inline-block; background-color: #222222; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 10px;">
          Reset Password Sekarang
        </a>
      </div>
      <p style="margin: 0 0 8px; font-size: 12px; line-height: 1.5; color: #737373;">
        Tautan ini hanya berlaku selama <strong>1 jam</strong>. Jika tombol di atas tidak berfungsi, salin dan tempel URL berikut ke browser Anda:
      </p>
      <p style="margin: 0 0 16px; font-size: 12px; word-break: break-all; color: #2563eb;">
        ${resetUrl}
      </p>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 20px 0;" />
      <p style="margin: 0; font-size: 11px; color: #94a3b8;">
        Jika Anda tidak meminta pengaturan ulang password, abaikan email ini. Akun Anda tetap aman.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from,
    to,
    subject: "Instruksi Reset Password - Crunchy Green POS",
    html,
  });
};

export interface SendMemberCredentialsEmailParams {
  to: string;
  name: string;
  email: string;
  temporaryPassword: string;
  roleLabel: string;
  branchName?: string;
  loginUrl: string;
}

export const sendMemberCredentialsEmail = async ({
  to,
  name,
  email,
  temporaryPassword,
  roleLabel,
  branchName,
  loginUrl,
}: SendMemberCredentialsEmailParams): Promise<void> => {
  const transporter = createTransporter();
  const from =
    process.env.SMTP_FROM || `"Crunchy Green POS" <${process.env.SMTP_USER}>`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; color: #171717;">
      <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700;">Selamat Datang di Crunchy Green POS</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #525252;">
        Halo <strong>${name}</strong>, akun Anda telah dibuat sebagai <strong>${roleLabel}</strong>${branchName ? ` untuk cabang <strong>${branchName}</strong>` : ""}. Berikut adalah kredensial login Anda:
      </p>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
          <strong>Email:</strong> ${email}
        </p>
        <p style="margin: 0; font-size: 13px; color: #475569;">
          <strong>Password Sementara:</strong>
          <span style="font-family: monospace; font-size: 15px; font-weight: 700; color: #171717; background: #e2e8f0; padding: 2px 8px; border-radius: 6px;">${temporaryPassword}</span>
        </p>
      </div>
      <div style="margin: 24px 0;">
        <a href="${loginUrl}" style="display: inline-block; background-color: #222222; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 10px;">
          Masuk ke Aplikasi
        </a>
      </div>
      <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #737373;">
        Demi keamanan akun, segera ubah password sementara Anda melalui menu pengaturan profil setelah berhasil login.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from,
    to,
    subject: "Akun Baru Crunchy Green POS - Informasi Login",
    html,
  });
};

export interface SendLowStockEmailParams {
  to: string;
  name: string;
  branchName: string;
  productName: string;
  sku: string;
  currentStock: number;
  threshold: number;
  reminderCount: number;
  maxReminders: number;
}

export const sendLowStockEmail = async ({
  to,
  name,
  branchName,
  productName,
  sku,
  currentStock,
  threshold,
  reminderCount,
  maxReminders,
}: SendLowStockEmailParams): Promise<void> => {
  const transporter = createTransporter();
  const from =
    process.env.SMTP_FROM || `"Crunchy Green POS" <${process.env.SMTP_USER}>`;
  const dashboardUrl = `${process.env.FRONTEND_URL || "http://localhost:3000"}/manager/products`;

  const isFinalReminder = reminderCount >= maxReminders;
  const footerNotice = isFinalReminder
    ? `Ini adalah <strong>pengingat terakhir (${reminderCount}/${maxReminders})</strong>. Untuk mencegah spam, sistem tidak akan mengirim notifikasi atau email lagi untuk produk ini sampai stok diperbarui.`
    : `Ini adalah <strong>pengingat ke-${reminderCount} dari maksimal ${maxReminders} kali</strong>. Jika notifikasi di aplikasi sudah Anda tandai dibaca atau batas ${maxReminders}x email tercapai, sistem akan menghentikan pengingat hingga stok diperbarui.`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #fee2e2; border-radius: 16px; color: #171717;">
      <div style="display: inline-block; background-color: #fef2f2; color: #dc2626; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 999px; margin-bottom: 12px;">
        PERINGATAN STOK MENIPIS (${reminderCount}/${maxReminders})
      </div>
      <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700;">Stok Produk di Bawah Batas Minimum</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #525252;">
        Halo <strong>${name}</strong>, stok produk berikut di cabang <strong>${branchName}</strong> saat ini tersisa kurang dari ${threshold} unit:
      </p>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 20px 0;">
        <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
          <strong>Produk:</strong> ${productName}
        </p>
        <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
          <strong>SKU:</strong> <span style="font-family: monospace;">${sku}</span>
        </p>
        <p style="margin: 0; font-size: 13px; color: #dc2626;">
          <strong>Sisa Stok:</strong> <span style="font-size: 16px; font-weight: 700;">${currentStock} unit</span>
        </p>
      </div>
      <div style="margin: 24px 0;">
        <a href="${dashboardUrl}" style="display: inline-block; background-color: #16a34a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 10px;">
          Kelola Stok Cabang
        </a>
      </div>
      <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 10px; padding: 12px; margin-top: 16px;">
        <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #92400e;">
          ${footerNotice}
        </p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from,
    to,
    subject: `[Stok Menipis ${reminderCount}/${maxReminders}] ${productName} (${currentStock} tersisa) - ${branchName}`,
    html,
  });
};

export interface BranchRecapItem {
  branchName: string;
  branchCode: string;
  transactionCount: number;
  itemsSold: number;
  netRevenue: number;
  topProduct?: string;
}

export interface SendDailySalesRecapEmailParams {
  to: string;
  ownerName: string;
  organizationName: string;
  dateLabel: string;
  totalRevenue: number;
  totalItemsSold: number;
  totalTransactions: number;
  branches: BranchRecapItem[];
}

const formatRupiah = (amount: number): string =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

export const sendDailySalesRecapEmail = async ({
  to,
  ownerName,
  organizationName,
  dateLabel,
  totalRevenue,
  totalItemsSold,
  totalTransactions,
  branches,
}: SendDailySalesRecapEmailParams): Promise<void> => {
  const transporter = createTransporter();
  const from =
    process.env.SMTP_FROM || `"Crunchy Green POS" <${process.env.SMTP_USER}>`;
  const dashboardUrl = `${(process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "")}/admin/dashboard`;

  const branchRowsHtml = branches
    .map(
      (b) => `
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #171717;">
          <strong>${b.branchName}</strong><br/>
          <span style="font-size: 11px; color: #64748b;">${b.branchCode}${b.topProduct ? ` • Terlaris: ${b.topProduct}` : ""}</span>
        </td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: center; color: #334155;">
          ${b.itemsSold} pcs<br/>
          <span style="font-size: 11px; color: #64748b;">(${b.transactionCount} trx)</span>
        </td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 700; text-align: right; color: #16a34a;">
          ${formatRupiah(b.netRevenue)}
        </td>
      </tr>
    `,
    )
    .join("");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; color: #171717;">
      <div style="display: inline-block; background-color: #f0fdf4; color: #16a34a; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; margin-bottom: 10px;">
        REKAP PENJUALAN HARIAN
      </div>
      <h2 style="margin: 0 0 6px; font-size: 20px; font-weight: 700;">${organizationName}</h2>
      <p style="margin: 0 0 20px; font-size: 13px; color: #64748b;">
        Halo <strong>${ownerName}</strong>, berikut ringkasan performa seluruh cabang untuk <strong>${dateLabel}</strong>:
      </p>

      <div style="display: flex; gap: 12px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
        <div style="flex: 1;">
          <div style="font-size: 11px; color: #64748b; text-transform: uppercase;">Total Pendapatan</div>
          <div style="font-size: 18px; font-weight: 800; color: #16a34a; margin-top: 2px;">${formatRupiah(totalRevenue)}</div>
        </div>
        <div style="flex: 1; border-left: 1px solid #e2e8f0; padding-left: 12px;">
          <div style="font-size: 11px; color: #64748b; text-transform: uppercase;">Produk Terjual</div>
          <div style="font-size: 18px; font-weight: 800; color: #171717; margin-top: 2px;">${totalItemsSold} unit</div>
        </div>
        <div style="flex: 1; border-left: 1px solid #e2e8f0; padding-left: 12px;">
          <div style="font-size: 11px; color: #64748b; text-transform: uppercase;">Transaksi</div>
          <div style="font-size: 18px; font-weight: 800; color: #171717; margin-top: 2px;">${totalTransactions}</div>
        </div>
      </div>

      <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 10px 12px; text-align: left; font-size: 11px; color: #475569; text-transform: uppercase;">Cabang</th>
            <th style="padding: 10px 12px; text-align: center; font-size: 11px; color: #475569; text-transform: uppercase;">Terjual</th>
            <th style="padding: 10px 12px; text-align: right; font-size: 11px; color: #475569; text-transform: uppercase;">Pendapatan</th>
          </tr>
        </thead>
        <tbody>
          ${branchRowsHtml}
        </tbody>
      </table>

      <div style="margin: 24px 0 8px;">
        <a href="${dashboardUrl}" style="display: inline-block; background-color: #222222; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 11px 22px; border-radius: 10px;">
          Lihat Laporan Lengkap
        </a>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from,
    to,
    subject: `[Rekap Harian] ${organizationName} - ${formatRupiah(totalRevenue)} (${dateLabel})`,
    html,
  });
};
